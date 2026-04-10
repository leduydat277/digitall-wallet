const moment = require('moment');
const apm = require('../../apmHelper')

module.exports = async (req, res, next) => {
    try {
        let key = req.headers.key;
        let auth = req.headers.authorization;
        let token;
        let user;
        if (req.query.token) {
            auth = `Bearer${req.query.token}`;
        }
        if ((!auth || !auth.startsWith('Bearer ')) && !key) {
            return res.unauthorized();
        }
        if (key) {
            token = await ApiKey.findOne({ key: crypto.encrypt(key), status: 1 });
            if (!token)
                return res.unauthorized();
            let span = apm.startSpan('Find User Account', 'bearer');
            user = await sails.models[token.client].findOne({ where: { id: token.user, status: constant.STATUS.ACTIVE } });
            if (span) span.end();
            if (!user) {
                return res.unauthorized();
            }
        } else {
            let tokenInput = auth.split(' ')[1];
            let span = apm.startSpan('Find Token', 'bearer');
            let tokens = await Token.find({ where: { token: tokenInput, status: Token.STATUS.ACCESS } }).limit(1);
            if (span) span.end();
            if (!tokens || tokens.length == 0) {
                return res.bearerAuthFail();
            }
            token = tokens[0];
            if (moment().diff(moment(token.expiredAt), 'seconds') >= 0) {
                return res.bearerAuthFail();
            }


            span = apm.startSpan('Find User Account', 'bearer');
            user = await sails.models[token.client].findOne({ where: { id: token.user, status: constant.STATUS.ACTIVE } });
            if (span) span.end();
            if (!user) {
                return res.bearerAuthFail()
            }
        }

        if (!req.info) req.info = {};
        user.deviceId = token.deviceId;
        req.info.apiKey = key ? token : "";
        req.body.deviceId = token.deviceId;
        req.body.url = req.url;
        req.body.ip = req.ipSource;
        req.info.user = user;
        req.info.client = {
            code: token.client,
            channel: token.channel

        };
        next();

    } catch (err) {
        log.logFile('Policy', 'bearerOrApiKey', err.message);
        sails.log(e);
        return res.serverError();

    }


}
