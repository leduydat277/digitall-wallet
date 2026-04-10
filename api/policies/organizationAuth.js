const moment = require('moment');
const requestIp = require('request-ip');

module.exports = async (req, res, next) => {
    try {
        let { organizationId, organizationName, password, deviceId } = req.body;
        let client = req.info.client.code;
        // let channelCode = req.info.client.channelCode;
        if (!organizationId || !organizationName || !password)
            return res.invalidParams();
        password = crypto.encryptAdvance(password, configEnv.ENCRYPT_PASSWORD);
        let authQuery = { organizationId: organizationId, client: client, status: { '!=': constant.STATUS.CLOSED } };

        let objectAuth = await Auth.findOne(authQuery)
        if (!objectAuth) {
            return res.error(respCode.get(res, respCode.ERR_WRONG_LOGIN));
        }
        else {
            if (objectAuth.status && objectAuth.status != constant.STATUS.ACTIVE) {
                return res.error(respCode.get(res, respCode.ERR_INVALID_ACCOUNT));
            }
            if (objectAuth.organizationName && objectAuth.organizationName != organizationName) {
                return res.error(respCode.get(res, respCode.ERR_INVALID_ACCOUNT));
            }
            // if (sails.services.auth.comparePassword(password, objectAuth.pin)) {
            if (password == objectAuth.longpassword) {
                if (!Auth.isValidAuth(objectAuth)) {
                    return res.error(respCode.get(res, respCode.ERR_WRONG_USER_OR_PASSWORD));
                }
                let users = await sails.models[client].find({ id: objectAuth.user }).limit(1);
                if (!users || users.length == 0) {
                    return Auth.delete({ id: objectAuth.id }).then(rs => {
                        return res.error(respCode.get(res, respCode.ERR_WRONG_LOGIN));
                    })
                }
                let user = users[0];

                if (!req.info) req.info = {};
                req.info.user = user;
                req.info.auth = { changePw: objectAuth.askChangePwd, id: objectAuth.id };
                next();

            } else {
                //log.logFile('Auth', 'bcrypt', 'request ...', sails.services.objectAuth.comparePassword(password, objectAuth.password));
                return res.error(respCode.get(res, respCode.ERR_WRONG_USER_OR_PASSWORD));
            }
        }
    } catch (err) {
        log.logFile('Policy', 'auth', err);
        sails.log(err)
        return res.serverError();
    }

};
