const moment = require('moment');
const apm = require('../../apmHelper')

module.exports = async function (req, res, next) {
    try {
        let { deviceId, DEVICEID } = req.body;
        let { user, client } = req.info;
        if (!deviceId && !DEVICEID) {
            return res.invalidParams();
        }
        req.body.url = req.url;
        deviceId = deviceId || DEVICEID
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
            req.body.device = dt[0]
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
