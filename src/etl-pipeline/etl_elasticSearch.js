require('dotenv').config();

const { Constants } = require("../constants")

const { client } = require("../clients/elasticsearch_client.js");

exports.ingestData = async(data) => {
    try{
        const { pdfId, paragraphs, tables, images } = data;
        const body = [];

        paragraphs.forEach((content, i) => {
            body.push({ index: { _index: Constants.SEARCH_API_INDEX } });
            body.push({ pdfId, type: 'paragraph', content, order: i });
        });

        tables.forEach((table, i) => {
            body.push({ index: { _index: Constants.SEARCH_API_INDEX } });
            body.push({
                pdfId,
                type: 'table',
                content: JSON.stringify(table),
                order: i
            });
        });

        images.forEach((img, i) => {
            body.push({ index: { _index: Constants.SEARCH_API_INDEX } });
            body.push({
                pdfId,
                type: 'image',
                content: img.altText || '',
                order: i,
                metadata: { page: img.page, filePath: img.filePath }
            });
        });

        await client.bulk({ refresh: true, body });
        console.log(`Data indexed for PDF ID: ${pdfId}`);
    } catch (error) {
        console.error("Error ingesting data into Elasticsearch:", error);
        throw error;
    }
}
