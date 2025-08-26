require('dotenv').config();

const { Constants } = require("../constants")

const { client: elasticClient } = require("../clients/elasticsearch_client")
const { client: opensearchClient } = require("../clients/opensearch_client")

exports.searchApi = async(req, res) => {
    const { query, pdfId } = req.body;
    try {
        let currentClient = undefined
        
        if (process.env.enabledClient) {
            switch(process.env.enabledClient.toLowerCase()) {
                    case "elasticsearch":
                        currentClient = elasticClient;
                        break;
                    case "opensearch":
                        currentClient = opensearchClient;
                        break;
                default:{
                    console.log("Invalid search client", process.env.enabledClient.toLocaleLowerCase())
                    return {
                        status: false,
                        error: "Invalid search client"
                    };
                }
            }
        } else {
            console.log("Search client environment variable is invalid.")
            return {
                status: false,
                error: "Search client environment variable is invalid."
            };
        }

        if (!currentClient) {
            console.log("Search client is not initialized.")
            return {
                status: false,
                error: "Search client is not initialized."
            };
        }

        const result = await currentClient.search({
            index: Constants.SEARCH_API_INDEX,
            body: {
                query: {
                    bool: {
                        must: [
                            { match: { content: query } },
                            { match: { pdfId } }
                        ]
                    }
                }
            }
        });

        const hits = result.hits.hits.map(hit => hit._source);
        return {
            status : true,
            results : hits
        }
    } catch (err) {
        console.log(err);
    }
    
    return {
        status : false,
        error : "Search failed"
    }
}