
const moment = require('moment');
module.exports = (req, res, next) => {
    let auth = req.headers.authorization || `Bearer ${req.query.token}`;
    if (!auth || !auth.startsWith('Bearer '))
        return res.bearerAuthFail();
    if (!req.body.deviceId) {
        return res.invalidParams();
    }
    let token = auth.split(' ')[1];
    Token.findOne({ token, status: Token.STATUS.RESET_PWD, deviceId: req.body.deviceId }).then(token => {
        if (!token) {
            return res.error(respCode.get(res, respCode.ERR_TOKEN_RESET_PWD_EXPIRED));
        }
        if (moment().diff(moment(token.expiredAt), 'seconds') >= 0) {
            return res.error(respCode.get(res, respCode.ERR_TOKEN_RESET_PWD_EXPIRED));
        }
        sails.models[token.client].findOne({ id: token.user, status: constant.STATUS.ACTIVE }).then(user => {
            if (!user)
                return res.error(respCode.get(res, respCode.ERR_TOKEN_RESET_PWD_EXPIRED));
            if (!req.info) req.info = {};
            req.info.user = user;
            req.info.token = token;
            req.info.client = {
                code: token.client,
                channel: token.channel
            }
            next();
        })
    })
}