const moment = require('moment');
const requestIp = require('request-ip');
const apm = require('../../apmHelper')

/**
      * @author  Dev02
      * @function: auth policy
      * @creator  : Dev02: init function
      * @editor1 : Dev02: changed for sails v1 (22/1/2020)


  */
module.exports = async (req, res, next) => {
    try {
        let { code, phone, password, deviceId } = req.body;
        let client = req.info.client.code;

        if ((!phone && !code) || !password || typeof password != 'string' || (phone && typeof phone != 'string') || (code && typeof code != 'string'))
            return res.invalidParams();
        if (client != 'officer' && client != 'bank') {
            let checkPhone = auth.checkPhone(phone, client)
            if (!checkPhone) {
                return res.error(respCode.get(res, respCode.ERR_FORMAT_PHONE));
            }
        }

        let authQuery = { or: [{ phone: phone }, { code: phone }], client: req.info.client.code, status: { '!=': constant.STATUS.CLOSED } };

        let span = apm.startSpan('Find Auth', 'Verify Auth');
        let auths = await Auth.find(authQuery).skip(0).limit(1);
        if (span) span.end();
        if (!auths || auths.length == 0) {
            return res.error(respCode.get(res, respCode.ERR_WRONG_LOGIN));
        }
        else {
            let auth = auths[0];
            if (auth.status && auth.status != constant.STATUS.ACTIVE) {
                return res.error(respCode.get(res, respCode.ERR_INVALID_ACCOUNT));
            }

            if (auth.lockedUntil && moment().diff(moment(auth.lockedUntil), 'seconds') <= 0) {
                return res.error(respCode.get(res, respCode.ERR_TEMP_LOCKED_ACCOUNT, moment(auth.lockedUntil).format('YYYY-MM-DD HH:mm')));
            }


            if (auth.lockedDevices) {
                if (auth.lockedDevices[deviceId] && auth.lockedDevices[deviceId].status == constant.STATUS.LOCKED) {
                    return res.error(respCode.get(res, respCode.ERR_LOCKED_ACCOUNT_ON_DEVICE));
                }
                if (auth.lockedDevices[deviceId] && auth.lockedDevices[deviceId].lockedUntil && moment().diff(moment(auth.lockedDevices[deviceId].lockedUntil), 'seconds') <= 0) {
                    return res.error(respCode.get(res, respCode.ERR_TEMP_LOCKED_ACCOUNT, moment(auth.lockedDevices[deviceId].lockedUntil).format('YYYY-MM-DD HH:mm')));
                }
                if (auth.lockedDevices[deviceId] && auth.lockedDevices[deviceId].events && auth.lockedDevices[deviceId].events[req.url] && moment().diff(moment(auth.lockedDevices[deviceId].events[req.url].lockedUntil), 'seconds') <= 0) {
                    return res.error(respCode.get(res, respCode.ERR_TEMP_LOCKED_ACCOUNT, moment(auth.lockedDevices[deviceId].events[req.url].lockedUntil).format('YYYY-MM-DD HH:mm')));
                }
                if (auth.lockedDevices[deviceId] && auth.lockedDevices[deviceId].events && auth.lockedDevices[deviceId].events[req.url] && auth.lockedDevices[deviceId].events[req.url].status == constant.STATUS.LOCKED) {
                    return res.error(respCode.get(res, respCode.ERR_LOCKED_ACCOUNT_ON_DEVICE));
                }
            }
            if (auth.lockedEvents) {
                if (auth.lockedEvents[req.url] && auth.lockedEvents[req.url].status && auth.lockedEvents[req.url].status == constant.STATUS.LOCKED) {
                    return res.error(respCode.get(res, respCode.ERR_LOCKED_ACCOUNT));
                }
                if (auth.lockedEvents[req.url] && auth.lockedEvents[req.url].lockedUntil && moment().diff(moment(auth.lockedEvents[req.url].lockedUntil), 'seconds') <= 0) {
                    return res.error(respCode.get(res, respCode.ERR_TEMP_LOCKED_ACCOUNT, moment(auth.lockedEvents[req.url].lockedUntil).format('YYYY-MM-DD HH:mm')));
                }
            }
            if (auth.expiredAt) {
                if (new Date(auth.expiredAt) <= new Date()) {
                    return res.error(respCode.get(res, respCode.ERR_PASSWORD_TEMPORARY_EXPIRED));
                }
                req.body.isTemporaryPass = true
            }
            if (sails.services.auth.comparePassword(password, auth.password)) {
                if (!Auth.isValidAuth(auth)) {
                    pubsub.publish('LOGIN_FAILED_NEW_DEVICE', { deviceId: req.body.deviceId ? req.body.deviceId : '', action: req.path, user: { id: auth.user, client } });

                    let authenFailureLogs = await AuthHistory.handleAuthorizationFailure({
                        user: auth.user, phone: phone, client, lockEvent: req.url, type: constant.AUTH_METHOD.PIN, deviceId, ip: req.ipSource, createdBy: { user: auth.user, client: auth.client }
                    })
                    return res.error(respCode.get(res, { ...respCode.ERR_WRONG_LOGIN, authenFailureLogs: authenFailureLogs }));
                }
                pubsub.publish('RESET_PIN_OTP_FAILED', {
                    user: auth.user, phone: phone, client, lockEvent: req.url, type: constant.AUTH_METHOD.PIN, deviceId, ip: req.ipSource, createdBy: { user: auth.user, client: auth.client }
                });
                let span = apm.startSpan('Find User Object', 'Verify Auth');
                let users = await sails.models[client].find({ id: auth.user }).limit(1);
                if (span) span.end();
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
                let msgError = {};
                pubsub.publish('LOGIN_FAILED_NEW_DEVICE', { deviceId: req.body.deviceId ? req.body.deviceId : '', action: req.path, user: { id: auth.user, client } });
        
                let authenFailureLogs = await AuthHistory.handleAuthorizationFailure({
                    user: auth.user, phone: phone, client, lockEvent: req.url, type: constant.AUTH_METHOD.PIN, deviceId, ip: req.ipSource, createdBy: { user: auth.user, client: auth.client }
                })
                if (client != 'officer') msgError = respCode.ERR_WRONG_USER_OR_PASSWORD;
                else msgError = respCode.ADMIN_ERR_WRONG_PASSWORD;
                return res.error(respCode.get(res, { ...msgError, authenFailureLogs: authenFailureLogs }));
            }
        }
    } catch (err) {
        log.logFile('Policy', 'auth', err);
        sails.log(err)
        return res.serverError();
    }

};
