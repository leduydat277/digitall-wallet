const moment = require('moment');

/**** 
         * @author  Dev02
         * @function: policy VerifyDeviceForAdmin
         * @creator  : Dev02: init function
      
      */

module.exports = async function (req, res, next) {
    try {

        let { user, client, deviceId } = req.info;

        deviceId = deviceId ? deviceId : req.body.deviceId;
        if (!deviceId) return res.invalidParams();
        let options = {
            "user.id": user.id,
            client: client.code
        }
        let dt = await Device.find(options).meta({ enableExperimentalDeepTargets: true });
        if (!dt || dt.length === 0) {
            // Returning the error when the device is not found
            return res.error(respCode.get(res, respCode.ERR_ADMIN_NOT_EXITS_DEVICE));
        }
        let isDeviceFound = false;
        let numDeviceActive = dt.filter(el => el.status === constant.STATUS.ACTIVE).length;
        for (let el of dt) {
            if (el.deviceId === deviceId) {
                isDeviceFound = true;

                if (el.status === constant.STATUS.LOCKED) {
                    return res.error(respCode.get(res, respCode.ERR_LOCKED_DEVICE));
                }
                if (el.status === constant.STATUS.PENDING) {
                    return res.error(respCode.get(res, respCode.ERR_DEVICE_INVALID_ADMIN));
                }
                if (el.state != Device.STATE.AUTHORIZED) {
                    return res.error(respCode.get(res, respCode.ERR_DEVICE_INVALID_ADMIN));
                }

                if (el.lockedUntil && moment().diff(moment(el.lockedUntil), 'seconds') <= 0) {
                    return res.error(respCode.get(res, respCode.ERR_TEMP_LOCKED_DEVICE, moment(el.lockedUntil).format('YYYY-MM-DD HH:mm')));
                }
                if (el.lockedEvents && el.lockedEvents[req.url]) {
                    const lockedEvent = el.lockedEvents[req.url];
                    if (lockedEvent.status === constant.STATUS.LOCKED) {
                        return res.error(respCode.get(res, respCode.ERR_LOCKED_DEVICE));
                    }
                    if (lockedEvent.lockedUntil && moment().diff(moment(lockedEvent.lockedUntil), 'seconds') <= 0) {
                        return res.error(respCode.get(res, respCode.ERR_TEMP_LOCKED_DEVICE, moment(lockedEvent.lockedUntil).format('YYYY-MM-DD HH:mm')));
                    }
                }

                req.info.device = el;

                if (req.options && req.options.record === true) {
                    let input = { ...req.body };
                    if (req.options.encrypt) {
                        req.options.attribute.forEach(key => {
                            input[key] = '******';
                        });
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
                break;
            }
        }

        if (!isDeviceFound) {
            return res.error(respCode.get(res, respCode.ERR_ADMIN_NOT_EXITS_DEVICE));
        }

        if (numDeviceActive > 1) {
            let objConfig = await Config.findOne({ code: "LOGIN" }).select(['id', 'code', 'name', 'subConfigs']);
            if (objConfig.subConfigs.ALLOW_MULTI_DEVICE.value === "true") {
                return next();
            } else {
                return res.error(respCode.get(res, respCode.ERR_MULTI_DEVICE_NOT_ALLOWED));
            }
        } else {
            return next();
        }
    } catch (err) {
        return res.serverError();
    }


}



