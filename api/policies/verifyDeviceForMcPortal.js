const moment = require('moment');
module.exports = async function (req, res, next) {
    try {
        let { userId, phone, firebaseToken, deviceId, DEVICEID, os, osVersion, deviceName, ip, lat, long, browser, browserVersion, status } = req.body;
        let { user = {}, client } = req.info;
        if (!deviceId && !DEVICEID) {
            return res.invalidParams();
        }

        deviceId = deviceId || DEVICEID
        let query = {
            skip: 0, limit: 1,
            where: {
                deviceId,
                client: client.code,
                ['user.phone']: user.phone || phone,
                ['user.client']: client.code
            }

        }

        let dt = await Device.find(query).meta({ enableExperimentalDeepTargets: true });
       
        

        if (dt && dt.length > 0) {
            if (dt[0].status && dt[0].status == constant.STATUS.LOCKED) {
                return res.error(respCode.get(res, respCode.ERR_LOCKED_DEVICE));
            }
            else {
                if (dt[0].lockedUntil && moment().diff(moment(dt[0].lockedUntil), 'seconds') <= 0) {
                    return res.error(respCode.get(res, respCode.ERR_TEMP_LOCKED_DEVICE, moment(dt[0].lockedUntil).format('YYYY-MM-DD HH:mm')));
                }

                if (dt[0].lockedEvents && dt[0].lockedEvents[req.url]) {
                    if (dt[0].lockedEvents[req.url].status && dt[0].lockedEvents[req.url].status == constant.STATUS.LOCKED) {
                        return res.error(respCode.get(res, respCode.ERR_LOCKED_DEVICE));
                    }
                    if (dt[0].lockedEvents[req.url].lockedUntil && moment().diff(moment(dt[0].lockedEvents[req.url].lockedUntil), 'seconds') <= 0) {
                        return res.error(respCode.get(res, respCode.ERR_TEMP_LOCKED_DEVICE, moment(dt[0].lockedEvents[req.url].lockedUntil).format('YYYY-MM-DD HH:mm')));
                    }

                }
 

                let checksum = crypto.GenerateSignature({ input: Device.getChecksumData(dt[0]), key: configEnv.RSA_CHECKSUM_KEY })
                if (checksum != dt[0].checksum) {
                    return res.error(respCode.get(res, respCode.ERR_INVALID_DEVICE));
                }

                if (['merchant', 'officer'].indexOf(client.code) == -1 && device.state != Device.STATE.AUTHORIZED) {
                    return res.error(respCode.get(res, respCode.ERR_INVALID_DEVICE));
                }
                next();
            }
        }
        else {
            return res.error(respCode.get(res, respCode.ERR_NOT_EXITS_DEVICE));
        }
    } catch (err) {
        log.logFile('Policy', 'verifyDeviceForMcPortal', err.message);
        sails.log(err);
        return res.serverError();
    }
};
