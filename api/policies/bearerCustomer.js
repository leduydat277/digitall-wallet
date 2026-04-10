const moment = require('moment');

module.exports = async (req, res, next) => {

    try {
        let auth = req.headers.authorization || `Bearer ${req.query.token}`;
        if (!auth || !auth.startsWith('Bearer ')) {
            return res.bearerAuthFail();
        }
        let tokenInput = auth.split(' ')[1];
        let tokens = await Token.find({ where: { client: 'customer', token: tokenInput, status: Token.STATUS.ACCESS } }).limit(1);
        if (!tokens || tokens.length == 0) {
            return res.bearerAuthFail();
        }
        let token = tokens[0];
        if (moment().diff(moment(token.expiredAt), 'seconds') >= 0) {
            return res.bearerAuthFail();
        }

        let user = await Customer.findOne({ where: { id: token.user, status: constant.STATUS.ACTIVE } });
        if (!user) {
            return res.bearerAuthFail()
        }
        if (!req.info) req.info = {};
        user.deviceId = token.deviceId;
        // req.body.deviceId = token.deviceId;
        req.body.url = req.url;
        req.body.ip = req.ipSource;
        req.info.user = user;
        req.info.client = {
            code: token.client,
            channel: token.channel
        }
        next();
    } catch (err) {
        log.logFile('Policy', 'bearerCustomer', err.message);
        return res.serverError();

    }


}