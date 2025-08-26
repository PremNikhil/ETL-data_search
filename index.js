const { Constants } = require("./src/constants")
const { searchApi } = require("./src/api/search-api")
const { dataIngestApi } = require("./src/api/data-ingest-api")

const express = require('express');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const app = express();
app.use(express.json());


app.use((req, res, next) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ message: 'Token missing' });

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET_KEY);
        req.user = decoded;
        next();
    } catch {
        return res.status(403).json({ message: 'Invalid token' });
    }
});

app.post('/search', async (req, res) => {
    try{
        const response = await searchApi(req,res);
        
        if(!response || !response.status){
            res.status(500).json({ error: 'Search failed' });
        } else {
            res.json({ results: response.results });
        }
    } catch (err) {
        console.error(err);
    }
    res.status(500).json({ error: 'Search failed' });
});

app.post('/ingest', async (req, res) => {
    try{
        const response = await dataIngestApi(req,res);
        
        if(!response || !response.status){
            res.status(500).json({ error: 'Ingest failed' });
        } else {
            res.json({ ...response } );
        }
    } catch (err) {
        console.error(err);
    }
    res.status(500).json({ error: 'Ingest failed' });
});

app.listen(Constants.SERVER_PORT, () => console.log(`Search and Ingest API running on port ${Constants.SERVER_PORT}`));
