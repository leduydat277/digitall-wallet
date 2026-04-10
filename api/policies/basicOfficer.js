
module.exports = function (req, res, next) {
    let auth = req.headers.authorization || req.headers.apikey || `Basic ${req.query.token}`;
    if (!auth || !auth.startsWith('Basic '))
        return res.basicAuthFail();

    let token = auth.split(" ")[1];

    if (Client.cache && Object.keys(Client.cache).length > 0) {
        let clients = Object.keys(Client.cache);
        for (let i = 0; i < clients.length; i++) {
            if (Client.cache[clients[i]].token == token) {
                if (!req.info) req.info = {};
                req.info.client = Client.cache[clients[i]];
                return next();
            }
        }
        return res.basicAuthFail();
    } else {
        Client.findOne({ token, code: 'officer' }).then(client => {
            if (!client)
                return res.basicAuthFail();
            if (!req.info) req.info = {};
            req.info.client = client;
            next();
        })
    }
};
