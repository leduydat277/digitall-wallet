module.exports = (req, res, next) => {
    let auths = req.headers.apikey || req.headers.authorization || `Basic ${req.query.token}`;
    if (!auths || !auths.startsWith('Basic '))
        return res.basicAuthFail();
    let token = auths.split(' ')[1];
    Client.findOne({ token, code: 'corporate' }).then(client => {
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