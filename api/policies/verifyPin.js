
module.exports = function (req, res, next) {
    let { pin } = req.body;
    let { client, user } = req.info;
    let phone = user.phone;
    if (!pin) return res.invalidParams();

    let authQuery = {
        user: user.id, phone, client: req.info.client.code, status: { '!=': constant.STATUS.CLOSED }
    }
    Auth.find(authQuery).limit(1).then(async (auths) => {
        if (!auths || auths.length == 0) return res.basicAuthFail({ message: 'Account not found' });
        if (sails.services.auth.comparePassword(pin, auths[0].password)) {
            if (!Auth.isValidAuth(auths[0])) {
               
                let authenFailureLogs = await AuthHistory.handleAuthorizationFailure({
                    phone: user.phone, client: client.code, lockEvent: req.url, type: constant.AUTH_METHOD.PIN, deviceId: req.body.deviceId, ip: req.body.ip, createdBy: { phone: user.phone, client: client.code }, user: user.id
                })
                return res.error(respCode.get(res, { ...respCode.ERR_WRONG_PASSWORD, authenFailureLogs: authenFailureLogs }));
            }
            pubsub.publish('RESET_PIN_OTP_FAILED', {
                phone: user.phone, client: client.code, lockEvent: req.url, type: constant.AUTH_METHOD.PIN, deviceId: req.body.deviceId, ip: req.body.ip, createdBy: { phone: user.phone, client: client.code }, user: user.id
            });
            next();
        } else {
            
            let authenFailureLogs = await AuthHistory.handleAuthorizationFailure({
                phone: user.phone, client: client.code, lockEvent: req.url, type: constant.AUTH_METHOD.PIN, deviceId: req.body.deviceId, ip: req.body.ip, createdBy: { phone: user.phone, client: client.code }, user: user.id
            })
            return res.error(respCode.get(res, { ...respCode.ERR_WRONG_PASSWORD, authenFailureLogs: authenFailureLogs }));
        }
    }, err => {
        log.logFile('Policy', 'verifyPin', err.message);
        return res.serverError();
    })

};