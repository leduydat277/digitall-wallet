const moment = require('moment');
module.exports = (req, res, next) => {
    let auth = req.headers.authorization || `Bearer ${req.query.token}`;
    if (!auth || !auth.startsWith('Bearer '))
        return res.bearerAuthFail();
    let token = auth.split(' ')[1];
    log.logFile('bearerTemp', 'token', token)

    Token.findOne({ token, status: Token.STATUS.TEMP }).then(token => {
        if (!token || !Token.isValidToken(token)) {
            return res.bearerAuthFail();
        }
        log.logFile('bearerTemp', 'token2', token.expiredAt)
        log.logFile('bearerTemp', 'newdate', moment().format('YYYY-MM-DD HH:mm:ss'))

        if (moment().diff(moment(token.expiredAt), 'seconds') >= 0) {
            return res.bearerAuthFail();
        }

        sails.models[token.client].findOne({ id: token.user }).then(user => {
            if (!user)
                return res.bearerAuthFail()
            if (!req.info) req.info = {};
            user.deviceId = token.deviceId;
            req.body = req.body || {};
            req.body.url = req.url;
            req.info.user = user;
            req.info.client = {
                code: token.client,
                channel: token.channel
            }
            next();
        })
    })
}