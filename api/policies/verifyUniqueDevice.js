const moment = require('moment');
/**** 
         * @author  Dev02
         * @function: policy verifyUniqueDevice (use for Pos, admin)
         * @creator  : Dev02: init function
      
      */

module.exports = async function (req, res, next) {
    try {
        let { user, client } = req.info;
        let deviceId = req.headers.deviceid;
        if (!deviceId) return res.error(respCode.get(res, respCode.ERR_DEVICEID));
        let options = {
            "user.id": user.id,
            client: client.code
        }
        let dt = await Device.find(options).meta({ enableExperimentalDeepTargets: true })
        if (dt && dt.length > 0) {
            let check = 0;
            dt.forEach(el => {
                if (el.deviceId == deviceId) {
                    if (el.status == constant.STATUS.LOCKED) {
                        return res.error(respCode.get(res, respCode.ERR_LOCKED_DEVICE));
                    }

                    if (el.lockedUntil && moment().diff(moment(el.lockedUntil), 'seconds') <= 0) {
                        return res.error(respCode.get(res, respCode.ERR_TEMP_LOCKED_DEVICE, moment(el.lockedUntil).format('YYYY-MM-DD HH:mm')));
                    }
                    if (el.lockedEvents && el.lockedEvents[req.url]) {
                        if (el.lockedEvents[req.url].status && el.lockedEvents[req.url].status == constant.STATUS.LOCKED) {
                            return res.error(respCode.get(res, respCode.ERR_LOCKED_DEVICE));
                        }
                        if (el.lockedEvents[req.url].lockedUntil && moment().diff(moment(el.lockedEvents[req.url].lockedUntil), 'seconds') <= 0) {
                            return res.error(respCode.get(res, respCode.ERR_TEMP_LOCKED_DEVICE, moment(el.lockedEvents[req.url].lockedUntil).format('YYYY-MM-DD HH:mm')));
                        }

                    }

                    req.info.device = el;
                    check = 1;
                    if (req.options && req.options.record == true) {
                        let input = Object.assign({}, req.body);
                        if (req.options.encrypt) {
                            req.options.attribute.forEach(key => {
                                input[key] = '******';
                            })
                        }
                        pubsub.publish('CREATE_ACTIVITY', {
                            device: { deviceId: el.deviceId, deviceName: el.deviceName, client: el.client, browser: el.browser, browserVersion: el.browserVersion },
                            createdBy: user,
                            meta: input,
                            client: client.code,
                            action: req.path,
                            type: req.path,
                            ip: req.ipSource
                        });
                    }
                }
            });
            if (check) {
                next();
            }
            else {
                return res.error(respCode.get(res, respCode.ERR_DEVICEID))

            }
        }
        else {
            next();
        }
    } catch (err) {
        return res.serverError();
    }


}



