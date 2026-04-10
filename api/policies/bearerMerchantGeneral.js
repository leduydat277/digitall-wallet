const moment = require('moment');

module.exports = async function (req, res, next) {
    try {
        let auth = req.headers.authorization || `Bearer ${req.query.token}`;
        if (!auth || !auth.startsWith('Bearer '))
            return res.bearerAuthFail();
        let tokenInput = auth.split(' ')[1];
        let token = await Token.findOne({ token: tokenInput, client: 'merchant', channel: 'mobile' });
        if (!token || !Token.isValidToken(token))
            return res.bearerAuthFail();
        if (moment().diff(moment(token.expiredAt), 'seconds') >= 0) {
            return res.bearerAuthFail();
        }

        let user = await Merchant.findOne({ id: token.user, status: constant.STATUS.ACTIVE });
        if (!user)
            return res.bearerAuthFail()

        if (user.isSubMerchant) {
            let ownerInfo = await Merchant.findOne({ id: user.owner.id }).select(['offer'])
            user.offer = ownerInfo.offer
        }

        if (!req.info) req.info = {};
        req.info.user = user;
        req.info.client = {
            code: token.client,
            channel: token.channel
        }
        next();
    } catch (err) {
        log.logFile('policy', 'bearerMerchantGeneral', err.stack)
        return res.serverError();

    }

};