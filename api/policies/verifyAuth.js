const moment = require('moment');
const apm = require('../../apmHelper');


module.exports = async (req, res, next) => {
    try {
        let { deviceId } = req.body;
        deviceId = deviceId || req.info.deviceId;
        let { user, client } = req.info;
        let options = {
            skip: 0, limit: 1,
            where: {
                user: user.id,
                client: client.code,
                status: { '!=': constant.STATUS.CLOSED }
            }
        }
        let span = apm.startSpan('Find Auth', 'verifyAuth');
        let auths = await Auth.find(options);
        if (span) span.end();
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
                //console.log('333333333333333: ', new Date().toLocaleString());
                next();
            }
        }

        else {
            return res.invalidParams();

        }
    } catch (err) {
        log.logFile('Policy', 'verifyAuth', err.message);
        return res.serverError();
    }

};
