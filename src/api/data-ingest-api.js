require('dotenv').config();
const AWS = require('aws-sdk');
const s3 = new AWS.S3({"region": process.env.AWS_REGION});

const { Constants } = require("../constants")


const {ingestData: elasticIngest} = require("../etl-pipeline/etl_elasticSearch")
const {ingestData: opensearchIngest} = require("../etl-pipeline/etl_opensearch")
const sampleData = require('../../sample-data.json');

exports.dataIngestApi = async(req, res) => {
    const {s3Url, ingestionClient } = req.body;
    try {
        
        if(s3Url){
            data = await fetchDataFromS3(s3Url);
        } else{
            data = sampleData
        }

        if (ingestionClient) {
            switch(ingestionClient.toLowerCase()) {
                    case Constants.ELASTIC_SEARCH:
                        await elasticIngest(data);
                        return {
                            status: true,
                            message: "Data ingested in elasticsearch"
                        };
                    case Constants.OPEN_SEARCH:
                        await opensearchIngest(data);
                        return {
                            status: true,
                            message: "Data ingested in OpenSearch"
                        };
                    case Constants.GLOBALINGEST:
                        await elasticIngest(data);
                        await opensearchIngest(data);
                        return {
                            status: true,
                            message: "Data ingested in both Elasticsearch and OpenSearch"
                        };
                    default:{
                        console.log("Invalid ingestion client", ingestionClient.toLocaleLowerCase())
                        return {
                            status: false,
                            error: "Invalid ingestion client"
                        };
                    }
            }
        } else {
            console.log("ingestionClient client variable is invalid.")
            return {
                status: false,
                error: "ingestionClient client variable is invalid."
            };
        }
        
        
    } catch (err) {
        console.log(err);
    }
    
    return {
        status : false,
        error : "Search failed"
    }
}

const fetchDataFromS3 = async (s3Url) => {
    const match = s3Url.match(/^s3:\/\/([^/]+)\/(.+)$/);
    if (!match) {
        throw new Error("Invalid S3 URL format. Use s3://bucket/key");
    }

    const bucket = match[1];
    const key = match[2];

    try {
        const result = await s3.getObject({ Bucket: bucket, Key: key }).promise();
        const jsonData = JSON.parse(result.Body.toString("utf-8"));
        return jsonData;
    } catch (error) {
        console.error("Error fetching data from S3:", error);
        throw error;
    }
}