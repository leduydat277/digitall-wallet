const moment = require('moment');
const apm = require('../../apmHelper')
// Edit by Dev03 30/10/2019 -Dev01 edited in 04/11
module.exports = async function (req, res, next) {
    try {
        let { deviceId, DEVICEID, phone } = req.body;
        let { user, client } = req.info;
        if (!deviceId && !DEVICEID) {
            return res.invalidParams();
        }

        deviceId = DEVICEID || deviceId;
        if (user && user.deviceId && user.deviceId != deviceId) {
            return res.error(respCode.get(res, respCode.ERR_INVALID_DEVICE));
        }

        let query = {
            skip: 0, limit: 1,
            where: {
                deviceId,
                client: client.code
            }

        }

        let span = apm.startSpan('Find Device', 'verifyDevice');
        let dt = await Device.find(query);
        if (span) span.end();
        if (dt && dt.length > 0) {
            let device = dt[0];
            if (device.status && device.status == constant.STATUS.LOCKED) {
                return res.error(respCode.get(res, respCode.ERR_LOCKED_DEVICE));
            }
            else {
                if (device.lockedUntil && moment().diff(moment(device.lockedUntil), 'seconds') <= 0) {
                    return res.error(respCode.get(res, respCode.ERR_TEMP_LOCKED_DEVICE, moment(device.lockedUntil).format('YYYY-MM-DD HH:mm')));
                }
  
                if (device.lockedEvents && device.lockedEvents[req.url]) {
                    if (device.lockedEvents[req.url].status && device.lockedEvents[req.url].status == constant.STATUS.LOCKED) {
                        return res.error(respCode.get(res, respCode.ERR_LOCKED_DEVICE));
                    }
                    if (device.lockedEvents[req.url].lockedUntil && moment().diff(moment(device.lockedEvents[req.url].lockedUntil), 'seconds') <= 0) {
                        return res.error(respCode.get(res, respCode.ERR_TEMP_LOCKED_DEVICE, moment(device.lockedEvents[req.url].lockedUntil).format('YYYY-MM-DD HH:mm')));
                    }

                }

                //check sum
                let checksum = crypto.GenerateSignature({ input: Device.getChecksumData(dt[0]), key: configEnv.RSA_CHECKSUM_KEY })
                if (checksum != dt[0].checksum) {
                    return res.error(respCode.get(res, respCode.ERR_INVALID_DEVICE));
                }

                if (device.state != Device.STATE.AUTHORIZED) {
                    return res.error(respCode.get(res, respCode.ERR_INVALID_DEVICE));
                }

                next();
            }
        }
        else {
            return res.error(respCode.get(res, respCode.ERR_NOT_EXITS_DEVICE));

        }
    } catch (err) {
        log.logFile('Policy', 'verifyDevice', err.message);
        sails.log(err);
        return res.serverError();
    }

};
