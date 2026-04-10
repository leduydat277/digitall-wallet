module.exports = (req, res, next) => {
    let auth = req.headers.authorization || `Basic ${req.query.token}`;
    if (!auth || !auth.startsWith('Basic '))
        return res.basicAuthFail();
    let token = auth.split(' ')[1];
    Client.findOne({ token, code: 'merchantPortal' }).then(client => {
        if (!client)
            return res.basicAuthFail();
        if (!req.info) req.info = {};
        req.info.client = {
            code: client.model,
            channel: client.channel,
            channelCode: client.code
        }
        next();
    })
};