
const moment = require('moment');

module.exports = async (req, res, next) => {
    let auth = req.headers.authorization || `Bearer ${req.query.token}`;
    try {
        if (!auth || !auth.startsWith('Bearer ')) {
            return res.bearerAuthFail();
        }
        let tokenTemp = auth.split(' ')[1];
        let token = await Token.findOne({ token: tokenTemp, client: 'officer' });
        if (!token) {
            return res.bearerAuthFail();

        }
        if (moment().diff(moment(token.expiredAt), 'seconds') >= 0) {
            return res.bearerAuthFail();
        }

        let user = await Officer.findOne({ id: token.user, status: constant.STATUS.ACTIVE });
        if (!user) {
            return res.bearerAuthFail()

        }
        if (user.status != constant.STATUS.ACTIVE) {
            return res.error(respCode.get(res, respCode.ERR_LOCKED_ACCOUNT));

        }
        if (!req.info) req.info = {};
        req.info.user = user;
        
        req.info.deviceId = token.deviceId;
        req.info.client = {
            code: token.client,
            channel: token.channel
        }
        if (req.body.limit && req.body.limit > 500)
            req.body.limit = 500;

        next();
    } catch (err) {
        log.logFile('Policy', 'bearerOfficer', err.message);
        return res.serverError();
    }


};