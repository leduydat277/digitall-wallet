module.exports = function (req, res, next) {
    let auth = req.headers.authorization || `Basic ${req.query.token}`;
    if (!auth || !auth.startsWith('Basic '))
        return res.basicAuthFail();

    let token = auth.split(" ")[1];
    if (Client.cache) {
        let client = Client.cache['loyalty'];
        if (client && client.token == token) {
            if (!req.info) req.info = {};
            req.info.client = client;
            next();
            return;
        }
    }
    Client.findOne({ token }).then(client => {
        if (!client || client.code != 'loyalty')
            return res.basicAuthFail();
        if (!req.info) req.info = {};
        req.info.client = client;
        next();
    })
};
