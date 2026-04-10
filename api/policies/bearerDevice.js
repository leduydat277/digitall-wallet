const moment = require('moment');
const apm = require('../../apmHelper')

module.exports = async (req, res, next) => {
    try {
        let auth = req.headers.authorization || `Bearer ${req.query.token}`;
        if (!auth || !auth.startsWith('Bearer ')) {
            return res.bearerAuthFail();
        }
        let deviceId = req.headers.deviceid;
        if (!deviceId) return res.error(respCode.get(res, respCode.ERR_DEVICEID));
        let tokenInput = auth.split(' ')[1];
        let span = apm.startSpan('Find Token', 'bearer');
        let tokens = await Token.find({ where: { token: tokenInput, status: Token.STATUS.ACCESS } }).limit(1);
        if (span) span.end();
        if (!tokens || tokens.length == 0 || !Token.isValidToken(tokens[0])) {
            return res.bearerAuthFail();
        }
        let token = tokens[0];
        if (deviceId != token.deviceId || (req.body.deviceId && token.deviceId != req.body.deviceId)) { return res.error(respCode.get(res, respCode.ERR_DEVICEID)) };
        if (moment().diff(moment(token.expiredAt), 'seconds') >= 0) {
            return res.bearerAuthFail();
        }
        span = apm.startSpan('Find User Account', 'bearer');
        let user = await sails.models[token.client].findOne({ where: { id: token.user } });
        if (span) span.end();
        if (!user) {
            return res.bearerAuthFail()
        }
        if (!req.info) req.info = {};

        req.body.url = req.url;
        req.body.ip = req.ipSource;
        req.info.user = user;
        req.info.client = {
            code: token.client,
            channel: token.channel
        };
        next();
    } catch (err) {
        log.logFile('Policy', 'bearer', err.message);
        sails.log(e);
        return res.serverError();

    }


}
