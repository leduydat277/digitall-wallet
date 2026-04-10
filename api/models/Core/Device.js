/**
 * Core/Device.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

const moment = require('moment');
const ObjectId = require('mongodb').ObjectId;

module.exports = {
    // triggerAction: ['history'],//history',

    STATUS: {
        ACTIVE: 'active',// status of active user, after finish all registration
        LOGOUT: 'logout',// status when user's locked by admin
        PENDING: 'pending'// user havenot verified yet
    },

    STATE: {
        AUTHORIZED: 'AUTHORIZED',
        UNAUTHORIZED: 'UNAUTHORIZED'
    },

    PUBLIC_FIELDS: ['firebaseToken', 'client', 'user', 'os', 'osVersion', 'browser', 'browserVersion', 'deviceId', 'appVersion', 'lastLoginAt', 'address', 'ip', 'lat', 'long', 'deviceName', 'status', 'language', 'createdAt', 'state'],

    attributes: {
        firebaseToken: { type: 'string', allowNull: true },//
        client: { type: 'string', required: true }, // is client code. Use to discern who call API (Example: officer, customer, agent)
        user: { type: 'json' }, //{id, code, name, phone, client, citizenId}
        os: { type: 'string', defaultsTo: '', allowNull: true }, //operating system ,example : ios or Android
        osVersion: { type: 'string', defaultsTo: '', allowNull: true }, // version of operating system Example : 1.0.1
        browser: { type: 'string', defaultsTo: '', allowNull: true }, //browser which device use
        browserVersion: { type: 'string', defaultsTo: '', allowNull: true }, //browser Version which device use
        deviceId: { type: 'string', defaultsTo: '', allowNull: true }, // Identify device:  Example: 28-56-5a-25-59-97
        appVersion: { type: 'string', defaultsTo: '', allowNull: true }, // version application mobile : 1.0.0
        lastLoginAt: { type: 'ref', columnType: 'datetime' },   // the last login
        address: { type: 'string', defaultsTo: '', allowNull: true },// {lat,long, address} // address the last login
        lat: { type: 'number', defaultsTo: 0 },
        long: { type: 'number', defaultsTo: 0 },
        deviceName: { type: 'string', defaultsTo: '', allowNull: true },
        ip: { type: 'string', defaultsTo: '', allowNull: true },
        status: { type: 'string', isIn: ['active', 'logout', 'pending', 'locked'], defaultsTo: 'pending' },
        lockedAt: { type: 'ref', columnType: 'datetime' }, //  locked at => user is locked at time
        lockedUntil: { type: 'ref', columnType: 'datetime' },// locked Until => time to open account
        // lockedEvents: { type: 'json', columnType: 'array', defaultsTo: [] },  //[{event: is url of event, lockedUntil:time is locked until, lockedAt: Time is locked}]
        unLockedAt: { type: 'ref', columnType: 'datetime' }, //  locked at => user is locked at time
        language: { type: 'string', defaultsTo: 'en', allowNull: true },
        lockedEvents: { type: 'json', defaultsTo: {} },  //[{event: is url of event, lockedUntil:time is locked until, lockedAt: Time is locked}]
        channel: { type: 'string', defaultsTo: 'mobile' }, // mobile, web , admin,intergation
        createdBy: { type: 'json', defaultsTo: {} }, //{id, name, phone,code}
        updatedBy: { type: 'json', defaultsTo: {} }, //{id, name, phone,code},

        checksum: { type: 'string', required: true },
        state: { type: 'string', isIn: ['AUTHORIZED', 'UNAUTHORIZED'], defaultsTo: 'UNAUTHORIZED' }, //AUTHORIZED/UNAUTHORIZED
        stateChangedAt: { type: 'ref', columnType: 'datetime' }
    },


    updateDevice: async (user, firebaseToken, client, deviceId, status, os, osVersion, deviceName, ip, address, browser, browserVersion, lat, long) => {
        try {
            if (auth.checkPhoneTest(user.phone)) {
                status = Device.STATUS.ACTIVE;
            }
            let devices = await Device.find({ where: { deviceId: deviceId, client: client }, skip: 0, limit: 1 });
            if (devices && devices.length > 0) {
                if (
                    devices[0].state === Device.STATE.AUTHORIZED &&
                    devices[0].status === Device.STATUS.ACTIVE &&
                    devices[0].user.id !== user.id) {
                    return respCode.ERR_DEVICE_AUTHORIZED_WITH_OTHER_ACCOUNT;
                }
                if (!devices[0].user || !devices[0].user.id || devices[0].user.id != user.id || !devices[0].state || devices[0].state != Device.STATE.AUTHORIZED) {
                    devices[0].status = Device.STATUS.PENDING;
                }
                devices[0].user = {
                    id: user.id, code: user.code, phone: user.phone, name: user.name, client: client, citizenId: user.citizenId
                }
                let valueToUpdate = {
                    user: {
                        id: user.id, code: user.code, phone: user.phone, name: user.name, client: client, citizenId: user.citizenId
                    },
                    client: devices[0].client,
                    os: os ? os : devices[0].os, osVersion: osVersion ? osVersion : devices[0].osVersion,
                    deviceName: deviceName ? deviceName : devices[0].deviceName,
                    firebaseToken: firebaseToken || devices[0].firebaseToken, lastLoginAt: new Date(), ip: ip ? ip : devices[0].ip, address: address ? address : devices[0].address,
                    status: status ? status : devices[0].status,
                    browser: browser ? browser : devices[0].browser,
                    browserVersion: browserVersion ? browserVersion : devices[0].browserVersion,
                    lat: lat ? lat : devices[0].lat,
                    long: long ? long : devices[0].long,

                }
                valueToUpdate.state = valueToUpdate.status == Device.STATUS.PENDING ? Device.STATE.UNAUTHORIZED : Device.STATE.AUTHORIZED;
                valueToUpdate.stateChangedAt = new Date();
                valueToUpdate.checksum = crypto.GenerateSignature({ input: Device.getChecksumData({ ...devices[0], ...valueToUpdate, deviceId }), key: configEnv.RSA_CHECKSUM_KEY });
                return await Device.updateOne({ id: devices[0].id }, valueToUpdate);
            } else {
                let valueToCreate = {
                    deviceId,
                    user: {
                        id: user.id, code: user.code, phone: user.phone, name: user.name, client: client, citizenId: user.citizenId
                    },
                    client: client,
                    os: os ? os : '', osVersion: osVersion ? osVersion : '',
                    deviceName: deviceName ? deviceName : '',
                    firebaseToken, lastLoginAt: new Date(),
                    status: status ? status : Device.STATUS.PENDING,
                    ip: ip ? ip : '',
                    address: address ? address : '',
                    browser: browser ? browser : '',
                    browserVersion: browserVersion ? browserVersion : '',
                    lat: lat ? lat : 0,
                    long: long ? long : 0,
                    state: Device.STATE.UNAUTHORIZED,
                    stateChangedAt: new Date()
                }
                valueToCreate.checksum = crypto.GenerateSignature({ input: Device.getChecksumData(valueToCreate), key: configEnv.RSA_CHECKSUM_KEY });
                return await Device.create(valueToCreate)
            }
        } catch (err) {
            log.logFile('Device', 'updateDevice', 'error', err.stack);
            return err.stack;
        }
    },

    /**
     *  Add passcode registration process
     *  2023-12-11
     *  Transaction-signing function
     *  2025-03-06
     */
    updateDeviceV1: async (user, firebaseToken, client, deviceId) => {
        try {
            let status, os, osVersion, deviceName, ip, address, browser, browserVersion, lat, long 
            if (auth.checkPhoneTest(user.phone)) {
                status = Device.STATUS.ACTIVE;
            }
            let devices = await Device.find({ where: { deviceId: deviceId, client: client }, skip: 0, limit: 1 });
            if (devices && devices.length > 0) {
                if (!devices[0].user || !devices[0].user.id || devices[0].user.id != user.id || !devices[0].state || devices[0].state != Device.STATE.AUTHORIZED) {
                    devices[0].status = Device.STATUS.PENDING;
                }
                devices[0].user = {
                    ...(devices[0].user || {}), id: user.id, code: user.code, phone: user.phone, name: user.name, client: client
                }
                let valueToUpdate = {
                    user: {
                        ...(devices[0].user || {}), id: user.id, code: user.code, phone: user.phone, name: user.name, client: client
                    },
                    client: devices[0].client,
                    os: os ? os : devices[0].os, osVersion: osVersion ? osVersion : devices[0].osVersion,
                    deviceName: deviceName ? deviceName : devices[0].deviceName,
                    firebaseToken, lastLoginAt: new Date(), ip: ip ? ip : devices[0].ip, address: address ? address : devices[0].address,
                    status: status ? status : devices[0].status,
                    browser: browser ? browser : devices[0].browser,
                    browserVersion: browserVersion ? browserVersion : devices[0].browserVersion,
                    lat: lat ? lat : devices[0].lat,
                    long: long ? long : devices[0].long,

                }
                valueToUpdate.state = valueToUpdate.status == Device.STATUS.PENDING ? Device.STATE.UNAUTHORIZED : devices[0].state;
                valueToUpdate.stateChangedAt = new Date();
                valueToUpdate.checksum = crypto.GenerateSignature({ input: Device.getChecksumData({ ...devices[0], ...valueToUpdate, deviceId }), key: configEnv.RSA_CHECKSUM_KEY });
                return await Device.updateOne({ id: devices[0].id }, valueToUpdate);
            } else {
                let valueToCreate = {
                    deviceId,
                    user: {
                        id: user.id, code: user.code, phone: user.phone, name: user.name, client: client
                    },
                    client: client,
                    os: os ? os : '', osVersion: osVersion ? osVersion : '',
                    deviceName: deviceName ? deviceName : '',
                    firebaseToken, lastLoginAt: new Date(),
                    status: status ? status : Device.STATUS.PENDING,
                    ip: ip ? ip : '',
                    address: address ? address : '',
                    browser: browser ? browser : '',
                    browserVersion: browserVersion ? browserVersion : '',
                    lat: lat ? lat : 0,
                    long: long ? long : 0,
                    state: Device.STATE.UNAUTHORIZED,
                    stateChangedAt: new Date()
                }
                valueToCreate.checksum = crypto.GenerateSignature({ input: Device.getChecksumData(valueToCreate), key: configEnv.RSA_CHECKSUM_KEY });
                return await Device.create(valueToCreate)
            }
        } catch (err) {
            log.logFile('Device', 'updateDevice', 'error', err.stack);
            return err.stack;
        }
    },


   


    /**
      * @author  Dev02
     * @edit Dev01
      * @function: updateOrCreateDevice
      * @creator : Dev02: init function
      * @editor1 : Dev03 (30/10/2019)
      * @editor2 : Dev02: 07/1/2019 (add phone test not need OTP)

   */
    updateOrCreateDevice: async (user, firebaseToken, client, deviceId, status, os, osVersion, deviceName, ip, address, browser, browserVersion, lat, long) => {
        if (auth.checkPhoneTest(user.phone)) {
            status = Device.STATUS.ACTIVE;
        }

        let query = { deviceId, client };
        let valueToSet = {
            client: client,
            os: os ? os : '', osVersion: osVersion ? osVersion : '',
            deviceName: deviceName ? deviceName : '',
            firebaseToken, lastLoginAt: new Date(),
            status: status ? status : Device.STATUS.PENDING,
            ip: ip ? ip : '',
            address: address ? address : '',
            browser: browser ? browser : '',
            browserVersion: browserVersion ? browserVersion : '',
            lat: lat ? lat : 0,
            long: long ? long : 0
        }

        let device = null;
        try {
            device = await Device.updateOne(query, valueToSet);
        } catch (e) {
            device = await Device.update(query, valueToSet);
            device = device && device.length ? device[0] : null;
        }

        if (device) {
            //compare user
            if (!device.user || device.user.id != user.id)
                device.status = Device.STATUS.PENDING;
            return device;
        }

        return (await Device.create(Object.assign(query, valueToSet, {
            id: user.id, code: user.code, phone: user.phone, name: user.name, client: client
        })));
    },


    /**
      * @author  Dev02
      * @function: updateOrCreateDeviceForAdmin use for create device for admin and merchant portal
      * @creator : Dev02: init function
      * @editor1 : Dev01: 27/08/2021 (Edit flow for find device)
    
    */

    updateOrCreateDeviceForAdmin: async (user, firebaseToken, client, deviceId, status, os, osVersion, deviceName, ip, browser, browserVersion, lat, long, channel) => {
        let data = await Device.find({ deviceId, client, "user.id": user.id, "user.client": client }).meta({ enableExperimentalDeepTargets: true }).limit(1);
        if (data && data.length > 0) {
            let opts = {
                client: client,
                user: {
                    id: user.id, code: user.code, phone: user.phone, name: user.name, client: client
                },
                os: os ? os : data[0].os, osVersion: osVersion ? osVersion : data[0].osVersion,
                deviceName: deviceName ? deviceName : data[0].deviceName,
                firebaseToken, lastLoginAt: new Date(), ip: ip ? ip : data[0].ip,
                // address: address ? address : data.address,
                // status: status ? status : data[0].status,
                browser: browser ? browser : data[0].browser,
                browserVersion: browserVersion ? browserVersion : data[0].browserVersion,
                lat: lat ? lat : data[0].lat,
                long: long ? long : data[0].long,
                channel: channel ? channel : constant.CHANNEL_APPLICATION.ADMIN
            }
            opts.checksum = crypto.GenerateSignature({ input: Device.getChecksumData({ ...data[0], ...opts }), key: configEnv.RSA_CHECKSUM_KEY });
            let result = await Device.updateOne({ id: data[0].id }).set(opts);

            return result;
        } else {
            let opts = {
                deviceId,
                user: {
                    id: user.id, code: user.code, phone: user.phone, name: user.name, client: client
                },
                client: client,
                os: os ? os : '', osVersion: osVersion ? osVersion : '',
                deviceName: deviceName ? deviceName : '',
                firebaseToken, lastLoginAt: new Date(),
                status: Device.STATUS.PENDING,
                ip: ip ? ip : '',
                // address: address ? address : '',
                browser: browser ? browser : '',
                browserVersion: browserVersion ? browserVersion : '',
                lat: lat ? lat : 0,
                long: long ? long : 0,
                channel: channel ? channel : constant.CHANNEL_APPLICATION.ADMIN
            }
            opts.checksum = crypto.GenerateSignature({ input: Device.getChecksumData(opts), key: configEnv.RSA_CHECKSUM_KEY });
            let result = await Device.create(opts)
            return result;

        }


    },

    updateOrCreateDeviceForOneDevice: async (opts) => {
        try {
            let { user, firebaseToken, client, deviceId, status, os, osVersion, deviceName, ip, browser, browserVersion, lat, long, channel } = opts
            let data = await Device.find({ deviceId, client, "user.id": user.id, "user.client": client, channel: channel }).meta({ enableExperimentalDeepTargets: true }).limit(1);
            let objectDevice = null
            if (data && data.length > 0) {
                data = data[0];
                objectDevice = data;
                if (data.os != os || data.deviceName != deviceName || data.firebaseToken != firebaseToken || data.browser != browser || data.lat != lat || data.long != long) {
                    objectDevice = await Device.updateOne({ id: data.id }).set({
                        client: client,
                        user: {
                            id: user.id, code: user.code, phone: user.phone, name: user.name, client: client
                        },
                        os: os ? os : data.os, osVersion: osVersion ? osVersion : data.osVersion,
                        deviceName: deviceName ? deviceName : data.deviceName,
                        firebaseToken, lastLoginAt: new Date(), ip: ip ? ip : data.ip,
                        // address: address ? address : data.address,
                        // status: status ? status : data.status,
                        browser: browser ? browser : data.browser,
                        browserVersion: browserVersion ? browserVersion : data.browserVersion,
                        lat: lat ? lat : data.lat,
                        long: long ? long : data.long,
                        channel: channel ? channel : constant.CHANNEL_APPLICATION.MOBILE
                    });
                }


            } else {
                objectDevice = await Device.create({
                    deviceId,
                    user: {
                        id: user.id, code: user.code, phone: user.phone, name: user.name, client: client
                    },
                    client: client,
                    os: os ? os : '', osVersion: osVersion ? osVersion : '',
                    deviceName: deviceName ? deviceName : '',
                    firebaseToken, lastLoginAt: new Date(),
                    status: status ? status : Device.STATUS.PENDING,
                    ip: ip ? ip : '',
                    // address: address ? address : '',
                    browser: browser ? browser : '',
                    browserVersion: browserVersion ? browserVersion : '',
                    lat: lat ? lat : 0,
                    long: long ? long : 0,
                    channel: channel ? channel : constant.CHANNEL_APPLICATION.MOBILE

                })
            }
            let deviceHisParams = {
                action: "login",
                refId: objectDevice.id,
                data: data,
                createdBy: {
                    id: user.id,
                    name: user.name,
                    phone: user.phone,
                    client: client.code,
                },
                valueSet: objectDevice
            }
            await DeviceHistory.create(deviceHisParams);
            return objectDevice;
        } catch (err) {
            log.logFile('Device', ' updateOrCreateDeviceForOneDevice', err.stack);
            return false

        }


    },

    // Edit by Dev03 06/10/2019 
    findDevices: async function (user) {
        if (!user.id || !user.client) {
            return []
        }
        let devices = [];
        try {
            devices = await Device.find({
                where: {
                    "user.id": user.id,
                    // "user.client": user.client,
                    status: 'active',
                    client: user.client
                },
                select: ['firebaseToken', 'client', 'user', 'os', 'osVersion', 'browser', 'browserVersion', 'deviceId', 'appVersion', 'lastLoginAt', 'deviceName', 'status', 'language']
            }).meta({ enableExperimentalDeepTargets: true })

            // return devices
            devices = devices.length <= 1 ? devices : unquidDevice(devices, item => item.deviceId);
            return devices;
        } catch (err) {
            log.logFile('DeviceController', ' createAgent', err.message);
            return devices;
        }

    },

    getChecksumData: (device) => {
        device.user = device.user || {};
        return device.user.id + '-' +
            device.user.name + '-' +
            device.user.phone + '-' +
            device.user.client + '-' +
            device.client + '-' +
            device.os + '-' +
            device.deviceId + '-' +
            (device.status || 'pending') + '-' +
            (device.state || 'UNAUTHORIZED') + '-' +
            (device.stateChangedAt ? device.stateChangedAt.toISOString() : '');
        
    },

    initChecksumForExisted: async () => {
        try {
            const limitRecord = 500;
            let skip = 0;

            while (true) {
                const devices = await Device.find({ where: { or: [{ checksum: '' }, { checksum: null }] } }).skip(skip).limit(limitRecord);

                devices.forEach(device => {
                    eventStream.publishEvent(eventStream.EVENT_TYPE.PARALLEL, {
                        className: 'device',
                        funcName: 'initChecksum',
                        metadata: { device: device }
                    });
                })

                skip += devices.length;
                if (devices.length < limitRecord) break;
            }

            console.log('device-initChecksumForExisted finished')
        } catch (e) { }
    },
    initChecksum: async (meta) => {
        try {
            let { device } = meta;
            if (!device) return;

            device.stateChangedAt = device.stateChangedAt ? moment(device.changedSecurityQuestionAt) : ''
            let checksum = crypto.GenerateSignature({ input: Device.getChecksumData(device), key: configEnv.RSA_CHECKSUM_KEY });
            return await Device.getDatastore().manager.collection(Device.tableName).updateOne({ _id: ObjectId(device.id) }, { $set: { checksum, updatedAt: new Date() } });
        } catch (e) {
            console.log('device - initChecksum error ', e.message);
        }
    },
    updateDeviceUser: async (otps) => {
        try {
            let { DEVICEID, CLIENT, USERID, firebaseToken } = otps

            if (!DEVICEID || !CLIENT || !USERID) return { ...respCode.INVALID_PARAMS }
            let user = await sails.models[CLIENT].findOne({ id: USERID })
            if (!user?.id) return { ...respCode.NOT_FOUND }
            let authorizedDevice = await Device.update({ deviceId: DEVICEID, client: CLIENT }, {
                user: {
                    id: user.id, code: user.code, phone: user.phone, name: user.name, client: CLIENT
                },
                status: Device.STATUS.ACTIVE,
                state: Device.STATE.AUTHORIZED, stateChangedAt: new Date(),
                firebaseToken: firebaseToken || user.firebaseToken,
                lastOnlineAt: new Date()
            });
            let checksum = crypto.GenerateSignature({ input: Device.getChecksumData(authorizedDevice[0]), key: configEnv.RSA_CHECKSUM_KEY });
            await Device.updateOne({ id: authorizedDevice[0].id }).set({ checksum });
            return { ...respCode.OK, data: {} }
        } catch (error) {
            log.logFile('User', 'updateDeviceUser', 'ERROR', error.stack);
            return respCode.INTERNAL_SERVER_ERROR
        }
    },

    compareUserInfoWithDevice: async (opts) => {
        const { deviceId, citizenId, phone, client } = opts;
        if (!deviceId || !citizenId || !phone || !client) return respCode.INVALID_PARAMS;

        try {
            let pendingDevice = await Device.find({ deviceId, client, status: [Device.STATUS.PENDING] }).limit(1);
            let userDevice = await Device.find({ 'user.phone': phone, 'user.citizenId': citizenId, client, status: [Device.STATUS.ACTIVE] })
                .meta({ enableExperimentalDeepTargets: true }).limit(1)
            pendingDevice = pendingDevice[0]
            userDevice = userDevice[0]

            return {
                err: 0, message: 'Success',
                data: {
                    isValid: (pendingDevice && !userDevice) || (!!userDevice && userDevice.deviceId === deviceId),
                    isNeededOTP: pendingDevice && !userDevice && pendingDevice.status === Device.STATUS.PENDING
                }
            }
        } catch (e) {
            log.logFile('Device', 'compareUserInfoWithDevice', 'error', e);
            return respCode.INTERNAL_SERVER_ERROR;
        }

    }

};
let unquidDevice = (data, key) => {
    return [...new Map(data.map(x => [key(x), x])).values()];

}







