const moment = require('moment');

module.exports = async (req, res, next) => {
    try {
        let { deviceId, phone, citizenId } = req.body;
        let { authuser, client } = req.info;
        if (!deviceId || !phone || !citizenId) return res.invalidParams();
        let options = {
            where: {
                citizenId,
                phone: phone,
                client: client.code, status: { '!=': constant.STATUS.CLOSED }
            }
        }
        let auths = await Auth.find(options).meta({ enableExperimentalDeepTargets: true }).skip(0).limit(1);
        if (auths && auths.length > 0) {
            let auth = auths[0];
            if (auth.status && auth.status == constant.STATUS.LOCKED) {
                return res.error(respCode.get(res, respCode.ERR_LOCKED_ACCOUNT));
            }
            if (auth.lockedUntil && moment().diff(moment(auth.lockedUntil), 'seconds') <= 0) {
                return res.error(respCode.get(res, respCode.ERR_TEMP_LOCKED_ACCOUNT, moment(auth.lockedUntil).format('YYYY-MM-DD HH:mm')));
            }
            else {
                if (auth.lockedDevices) {
                    if (auth.lockedDevices[deviceId] && auth.lockedDevices[deviceId].status && auth.lockedDevices[deviceId].status == constant.STATUS.LOCKED) {
                        return res.error(respCode.get(res, respCode.ERR_LOCKED_ACCOUNT_ON_DEVICE));
                    }
                    if (auth.lockedDevices[deviceId] && auth.lockedDevices[deviceId].lockedUntil && moment().diff(moment(auth.lockedDevices[deviceId].lockedUntil), 'seconds') <= 0) {
                        return res.error(respCode.get(res, respCode.ERR_TEMP_LOCKED_ACCOUNT, moment(auth.lockedDevices[deviceId].lockedUntil).format('YYYY-MM-DD HH:mm')));
                    }
                    if (auth.lockedDevices[deviceId] && auth.lockedDevices[deviceId].events && auth.lockedDevices[deviceId].events[req.url] && moment().diff(moment(auth.lockedDevices[deviceId].events[req.url].lockedUntil), 'seconds') <= 0) {
                        // let b = moment().diff(moment(auth.lockedDevices[deviceId].events[req.url].lockedUntil), 'seconds');
                        return res.error(respCode.get(res, respCode.ERR_TEMP_LOCKED_ACCOUNT, moment(auth.lockedDevices[deviceId].events[req.url].lockedUntil).format('YYYY-MM-DD HH:mm')));
                    }
                    if (auth.lockedDevices[deviceId] && auth.lockedDevices[deviceId].events && auth.lockedDevices[deviceId].events[req.url] && auth.lockedDevices[deviceId].events[req.url].status == constant.STATUS.LOCKED) {
                        return res.error(respCode.get(res, respCode.ERR_LOCKED_ACCOUNT_ON_DEVICE));
                    }

                }
                if (auth.lockedEvents) {
                    if (auth.lockedEvents[req.url] && auth.lockedEvents[req.url].status == constant.STATUS.LOCKED) {
                        return res.error(respCode.get(res, respCode.ERR_LOCKED_ACCOUNT));
                    }
                    if (auth.lockedEvents[req.url] && auth.lockedEvents[req.url].lockedUntil && moment().diff(moment(auth.lockedEvents[req.url].lockedUntil), 'seconds') <= 0) {
                        return res.error(respCode.get(res, respCode.ERR_TEMP_LOCKED_ACCOUNT, moment(auth.lockedEvents[req.url].lockedUntil).format('YYYY-MM-DD HH:mm')));
                    }



                }
                req.info.infoAuth = auth;
                next();
            }
        }
        else {
            return res.error(respCode.get(res, respCode.ERR_ACCOUNT_USERID));

        }
    } catch (err) {
        log.logFile('Policy', 'verifyAccount', err);
        return res.serverError();
    }

};
