/**
 * RequestDeviceController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */

const moment = require('moment');

const ACTIONS = {
    APPROVE: 'approve',
    REJECT: 'reject'
}

const OPTIONS = {
    NONE: 'none',
    BANDEVICE: 'banDevice'
}

const STATUS = {
    approve: 'approved',
    reject: 'rejected'
}

module.exports = {
    authorizedDeviceResponse: async function (req, res) {
        let { requestId, action, deviceId, option } = req.body;
        let { user, client } = req.info;

        try {
            if (!requestId || !action || !deviceId) {
                return res.invalidParams();
            }

            if (['approve', 'reject'].indexOf(action) == -1 || (action == 'reject' && option && ['none', 'banDevice'].indexOf(option) == -1)) {
                return res.badRequest()
            }

            let request = await RequestDevice.findOne({ id: requestId });
            //validate request data
            let checksumMask = crypto.GenerateSignature({ input: RequestDevice.getChecksumData(request), key: configEnv.RSA_CHECKSUM_KEY });
            if (checksumMask != request.checksum) {
                return res.error({ message: 'Request is invalid' })
            }

            //validate device make approval is valid device
            if (request.authorizedDevice.deviceId != deviceId) {
                return res.badRequest()
            }

            //check expired
            if (!request || (action == ACTIONS.APPROVE && moment().diff(moment(request.expiredAt), 'seconds') > 0)) {
                return res.error({ message: 'Login request was timeout' })
            }

            await RequestDevice.updateOne({ id: requestId }, { status: STATUS[action] });

            let notificationTemplateCode = null, deviceWillBePushing = null;
            //if approve, update new device to authorized, disbale current device, remove all current device token
            if (action == ACTIONS.APPROVE) {
                deviceWillBePushing = await Device.updateOne({
                    deviceId: request.device.deviceId,
                    client: client.code,
                    'user.id': user.id
                }, {
                    state: Device.STATE.AUTHORIZED,
                    stateChangedAt: new Date()
                }).meta({ enableExperimentalDeepTargets: true });
                await Device.updateOne({
                    deviceId: request.authorizedDevice.deviceId,
                    client: client.code,
                    'user.id': user.id
                }, {
                    state: Device.STATE.UNAUTHORIZED,
                    stateChangedAt: new Date()
                }).meta({ enableExperimentalDeepTargets: true });
                await User.destroyToken({ user: user.id, client: client.code, deviceId: deviceId });

                //push noti to new device
                notificationTemplateCode = (Config.data.NOTIFICATION.subConfigs.REQUEST_LOGIN_NEW_DEVICE_APPROVED || {}).value;

            } else {
                if (option == OPTIONS.BANDEVICE) {
                    //locked device make request
                    deviceWillBePushing = await Device.updateOne({ deviceId: request.device.deviceId, client: client.code }, { status: constant.STATUS.LOCKED, lockedAt: new Date() });

                    let currentDevice = await Device.findOne({ deviceId: request.authorizedDevice.deviceId, client: client.code, 'user.id': user.id }).meta({ enableExperimentalDeepTargets: true });
                    let valueToSet = { status: Device.STATUS.PENDING }
                    valueToSet.checksum = crypto.GenerateSignature({ input: Device.getChecksumData({ ...currentDevice, status: valueToSet.status }), key: configEnv.RSA_CHECKSUM_KEY })
                    await Device.updateOne({ id: currentDevice.id }).set(valueToSet);
                } else {
                    deviceWillBePushing = await Device.findOne({ deviceId: request.device.deviceId, client: client.code, 'user.id': user.id }).meta({ enableExperimentalDeepTargets: true })
                }

                notificationTemplateCode = (Config.data.NOTIFICATION.subConfigs.REQUEST_LOGIN_NEW_DEVICE_REJECTED || {}).value;
            }

            if (notificationTemplateCode) {
                let notif = await Notification.findOne({
                    where: {
                        code: notificationTemplateCode
                    }
                });
                if (notif) {
                    user.client = client.code
                    Notification.pushTemplateToDevice({ templateId: notif.id, user: user, device: deviceWillBePushing, data: request }).then(rs => { });
                }
            }
            if (action == ACTIONS.REJECT && option && option == OPTIONS.BANDEVICE) {
                await Auth.updateOne({ user: user.id, client: client.code }).set({ askChangePwd: true });
            }

            return res.ok({ needToChangePIN: action != ACTIONS.APPROVE });
        } catch (e) {
            sails.log(e);
            log.logFile('RequestDeviceController', 'authorizedDeviceResponse', 'ERROR', { err: e.stack, requestId, action, deviceId, option });
        }
    }
};

