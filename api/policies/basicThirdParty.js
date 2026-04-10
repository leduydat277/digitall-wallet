module.exports = function(req, res, next) {
    let auth = req.headers.apikey || `Basic ${req.query.apikey}`;
    if (!auth || !auth.startsWith('Basic '))
        return res.basicAuthFail();
    let token = auth.split(' ')[1];
    let codes = (req.url || req.originalUrl).split('/');
    if(Client.cache){
        let client = Client.cache['thirdparty'];
        if(client && client.token == token){
            client.thirdPartyCode = codes[2]
            if (!req.info) req.info = {};
            req.info.client = client;
            next();
            return;
        }
    }
    Client.findOne({ token }).then(client => {
        if (!client || client.code != 'thirdparty')
            return res.basicAuthFail();
        client.thirdPartyCode = codes[2]
        if (!req.info) req.info = {};
        req.info.client = client;
        next();
    })
};
