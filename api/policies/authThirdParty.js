const moment = require('moment');
const requestIp = require('request-ip');

module.exports = async (req, res, next) => {
    try {
        let { code, phone, password, deviceId } = req.body;
        let client = req.info.client.code;
        let thirdPartyCode = req.info.client.thirdPartyCode;

        if ((!phone && !code) || !password || !thirdPartyCode) return res.badRequest();


        let authQuery = { or: [{ phone: phone }, { code: phone }], client: thirdPartyCode, status: { '!=': constant.STATUS.CLOSED } };

        let auths = await Auth.find(authQuery).skip(0).limit(1);
        if (!auths || auths.length == 0) {
            return res.error(respCode.get(res, respCode.ERR_WRONG_LOGIN));
        }
        else {
            let auth = auths[0];
            if (auth.status && auth.status != constant.STATUS.ACTIVE) {
                return res.error(respCode.get(res, respCode.ERR_INVALID_ACCOUNT));
            }
            if (sails.services.auth.comparePassword(password, auth.password) && Auth.isValidAuth(auth)) {
                let users = await sails.models[thirdPartyCode].find({ id: auth.user }).limit(1);
                if (!users || users.length == 0) {
                    return Auth.delete({ id: auth.id }).then(rs => {
                        return res.error(respCode.get(res, respCode.ERR_WRONG_LOGIN));
                    })
                }
                let user = users[0];

                if (!req.info) req.info = {};
                req.info.user = user;
                req.info.auth = { changePw: auth.askChangePwd, id: auth.id };
                next();

            } else {
                return res.error(respCode.get(res, respCode.ERR_WRONG_USER_OR_PASSWORD));
            }
        }
    } catch (err) {
        log.logFile('Policy', 'auth', err);
        sails.log(err)
        return res.serverError();
    }

};
