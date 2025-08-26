const { Client, Connection } = require('@opensearch-project/opensearch');
const AWS = require('aws-sdk');
require('dotenv').config();

/**
 * Get AWS credentials (from env vars, IAM role, or EC2/ECS metadata)
 */
async function awsGetCredentials() {
  return new Promise((resolve, reject) => {
    const chain = new AWS.CredentialProviderChain();
    chain.resolve((err, creds) => {
      if (err) reject(err);
      else resolve(creds);
    });
  });
}

/**
 * Create AWS SigV4 signing connector for OpenSearch
 */
function createAwsConnector({ region, credentials }) {
  class AmazonConnection extends Connection {
    buildRequestObject(params) {
      const request = super.buildRequestObject(params);

      // Sign with AWS SigV4
      const signer = new AWS.Signers.V4(request, 'es');
      signer.region = region;
      signer.addAuthorization(credentials, new Date());

      return request;
    }
  }

  return {
    Connection: AmazonConnection
  };
}

let clientPromise;

/**
 * Lazy-init OpenSearch client
 */
async function getClient() {
  if (!clientPromise) {
    clientPromise = (async () => {
      const awsConfig = {
        region: process.env.AWS_REGION,
        credentials: await awsGetCredentials()
      };

      const connector = createAwsConnector(awsConfig);

      return new Client({
        ...connector,
        node: process.env.OPENSEARCH_ENDPOINT
      });
    })();
  }
  return clientPromise;
}

// Proxy: lets you call client.<method> directly
const client = new Proxy(
  {},
  {
    get: (_, prop) => async (...args) => {
      const realClient = await getClient();
      return realClient[prop](...args);
    }
  }
);

module.exports = { client };
