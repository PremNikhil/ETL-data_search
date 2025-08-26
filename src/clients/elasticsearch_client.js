const { Client } = require('@elastic/elasticsearch');
require('dotenv').config();

// Elastic search client initalization
exports.client = new Client({ node: process.env.ES_ENDPOINT, compatibility: true });