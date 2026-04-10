const elasticsearch = require('elasticsearch');



module.exports = {


    query: async (req) => {
        let client = new elasticsearch.Client({
            host: Config.data.ELASTIC_SEARCH.subConfigs.LINK.value,
            log: 'trace',
            // apiVersion: '7.2', // use the same version of your Elasticsearch instance
        });
        try {
            let response = await client.search(req);
            return response;

            // if (response && response.hits && response.hits.hits)
            //     return response.hits.hits;
        } catch (err) {
            return false;
        }
    },
    count: async (req) => {
        let client = new elasticsearch.Client({
            host: Config.data.ELASTIC_SEARCH.subConfigs.LINK.value,
            log: 'trace',
            // apiVersion: '7.2', // use the same version of your Elasticsearch instance
        });
        try {
            let response = await client.count(req);
            let count = response && response.count ? response.count : 0
            return count;
        } catch (err) {
            return false;
        }
    }


}


