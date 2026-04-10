/**
 * Core/DeviceController
 *
 * @description :: Server-side logic for managing core/devices
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */
const ObjectId = require('mongodb').ObjectId;

const moment = require('moment');

module.exports = {

    /**
      * @author Dev02
    * @function: listDevice
      * @creator  : Dev02: init function
      * @editor1 : Dev02: 18/06/2020(customize code)


    */
    listDevice: async (req, res) => {
        let { skip, limit, search, createdAt } = req.body;
        let { user } = req.info;
        try {
            skip = skip || 0;
            limit = limit || constant.NUM_LIST_ITEM;
            if (createdAt) {
                if (createdAt['>=']) createdAt['>='] = moment(createdAt['>=']).startOf('date').toDate();
                if (createdAt['<=']) createdAt['<='] = moment(createdAt['<=']).endOf('date').toDate();
            }
            let options = {
                where: {
                    'user.id': user.id
                }
            }
            if (search) {
                options.where.or = [
                    {
                        os: { contains: search }
                    },
                    {
                        osVersion: { contains: search }
                    }
                ]
            }
            let count = await Device.count(options).meta({ enableExperimentalDeepTargets: true });
            options.skip = skip
            options.limit = limit
            options.select = Device.PUBLIC_FIELDS;
            let dt = await Device.find(options).sort('lastLoginAt DESC').meta({ enableExperimentalDeepTargets: true });

            for (let device of dt) {
                if (!device.state || (device.state && device.state !== 'AUTHORIZED')) {
                    const reqAuthorize = await RequestDevice.find({ 'device.deviceId': device.deviceId }).meta({ enableExperimentalDeepTargets: true }).sort('createdAt desc').limit(1);
                    device.reqAuthorize = reqAuthorize[0]
                }
            }

            return res.ok({ data: dt, count });
        } catch (err) {
            log.logFile('DeviceController', 'listDevice', err.message);
            return res.serverError();
        }
    },

    // for DeviceManagementInfo at customerDetailPage
    // Edit by Dev03 05/10/2019 
    listDeviceByUser: async (req, res) => {
        try {
            let { userId, startDate, endDate, loginAtSt, loginAtEd, search, limit, skip } = req.body;

            let options = {
                where: { 'user.id': userId }
            }
            if (!userId)
                return res.badRequest();

            if (startDate || endDate) {
                let checkCreatedDate = validateData.validateFilterRequest("DEVICE_FILTER", req)
                startDate = checkCreatedDate.startDate
                endDate = checkCreatedDate.endDate
                options.where.createdAt = { '>=': common.getDateTimeFormat(startDate, 'start'), '<=': common.getDateTimeFormat(endDate, 'end') }
            }

            if (loginAtSt || loginAtEd) {
                req.body.startDate = loginAtSt
                req.body.endDate = loginAtEd
                let checkLoginDate = validateData.validateFilterRequest("DEVICE_FILTER", req)
                loginAtSt = checkLoginDate.startDate
                loginAtEd = checkLoginDate.endDate
                options.where.lastLoginAt = { '>=': common.getDateTimeFormat(loginAtSt, 'start'), '<=': common.getDateTimeFormat(loginAtEd, 'end') }
            }

            if (search) {
                options.where.or = [
                    { deviceName: { 'like': '%' + search + '%' } },
                    { os: { 'like': '%' + search + '%' } },
                    { osVersion: { 'like': '%' + search + '%' } },
                    { appVersion: { 'like': '%' + search + '%' } },
                    { browser: { 'like': '%' + search + '%' } },
                    { browserVersion: { 'like': '%' + search + '%' } },
                    { deviceId: { 'like': '%' + search + '%' } }
                ]
            }

            let count = await Device.count(options).meta({ enableExperimentalDeepTargets: true })
            options.select = ['client', 'user', 'os', 'osVersion', 'browser', 'browserVersion', 'deviceId', 'appVersion', 'lastLoginAt', 'address', 'ip', 'lat', 'long', 'deviceName', 'status', 'lockedEvents', 'language', 'createdAt', 'updatedAt', 'state'];
            options.skip = skip || 0;
            options.limit = limit || constant.NUM_LIST_ITEM;
            let result = await Device.find(options).sort('lastLoginAt DESC').meta({ enableExperimentalDeepTargets: true })
            if (result && result.length > 0) {
                let promises = await result.map(async (obj) => {
                    let options = {
                        skip: 0, limit: 1,
                        where: {
                            user: userId,
                            status: { '!=': constant.STATUS.CLOSED }
                        },
                        select: ["id", "user", "lockedEvents", "lockedDevices", "status"]
                    }

                    let verifyOtpURL = "/api/user/loginVerifyOTP";
                    if (obj.lockedEvents && obj.lockedEvents[verifyOtpURL] && moment().diff(moment(obj.lockedEvents[verifyOtpURL].lockedUntil), 'seconds') <= 0) {
                        obj.lockAccOnDevice = respCode.ERR_TEMP_LOCKED_ACCOUNT.message + moment(obj.lockedEvents[verifyOtpURL].lockedUntil).format('YYYY-MM-DD HH:mm:ss');
                        obj.lockUrlAction = "loginVerifyOTP";
                    }

                    let lobinWithIdURL = "/api/user/loginWithId";
                    if (obj.lockedEvents && obj.lockedEvents[lobinWithIdURL] && moment().diff(moment(obj.lockedEvents[lobinWithIdURL].lockedUntil), 'seconds') <= 0) {
                        obj.lockAccOnDevice = respCode.ERR_TEMP_LOCKED_ACCOUNT.message + moment(obj.lockedEvents[lobinWithIdURL].lockedUntil).format('YYYY-MM-DD HH:mm:ss');
                        obj.lockUrlAction = "loginWithId";
                    }

                    let authObj = await Auth.find(options);
                    if (authObj && authObj.length > 0) {
                        let auth = authObj[0];
                        let deviceId = obj.deviceId;
                        let url = "/api/user/login";
                        if (auth.lockedDevices) {

                            if (auth.lockedDevices[deviceId] && auth.lockedDevices[deviceId].events && auth.lockedDevices[deviceId].events[url] && moment().diff(moment(auth.lockedDevices[deviceId].events[url].lockedUntil), 'seconds') <= 0) {
                                obj.lockAccOnDevice = respCode.ERR_TEMP_LOCKED_ACCOUNT.message + moment(auth.lockedDevices[deviceId].events[url].lockedUntil).format('YYYY-MM-DD HH:mm:ss');
                                obj.lockUrlAction = "login";
                            }
                            if (auth.lockedDevices[deviceId] && auth.lockedDevices[deviceId].events && auth.lockedDevices[deviceId].events[url] && auth.lockedDevices[deviceId].events[url].status == constant.STATUS.LOCKED) {
                                obj.lockAccOnDevice = respCode.ERR_LOCKED_ACCOUNT_ON_DEVICE.message;
                                obj.lockUrlAction = "login";
                            }

                        }
                    }
                    return obj;
                });

                result = await Promise.all(promises);
            }
            return res.ok({ data: result, count });

        } catch (err) {
            log.logFile('DeviceController', ' listDeviceByUser', err.message);
            return res.serverError({ message: err.message });
        }
    },


    removeDevice: async (req, res) => {
        try {
            let { id } = req.body;
            let { user, client } = req.info;
            if (!id || !user) {
                return res.invalidParams();
            }
            let rs = await Device.update({ id: id, 'user.phone': user.phone, 'user.client': client.code }, {
                user: {},
                firebaseToken: '',
                status: constant.STATUS.PENDING
            }).meta({ enableExperimentalDeepTargets: true });
            if (rs && rs.length > 0) {
                let delToken = await Token.delete({ user: user.id, client: client.code, deviceId: rs[0].deviceId });
                let delRefreshToken = await RefreshToken.delete({ user: user.id, client: client.code, deviceId: rs[0].deviceId });
                user.deviceId = rs[0].deviceId;
                pubsub.publish('DEL_FINGER_PRINT_ON_DEVICE', { user: user ? user : "" });
            }

            log.logFile(client.code, 'removeDevice', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'removeDevice',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer removeDevice",
                "input": {
                    "headers": {
                        'clientip': req.headers.clientip,
                        'ipSource': req.ipSource,
                        'accept-language': req.headers['accept-language'],
                        'content-length': req.headers['content-length'],
                        'country': req.headers['cloudfront-viewer-country'] || undefined,
                        'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                    },
                    "body": { ...req.body, }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });

            return res.ok();
        } catch (err) {
            log.logFile('DeviceController', 'removeDevice', err.message);
            return res.serverError();
        }
    },


    // Dev02 - LogOutDevice
    logOutDevice: async (req, res) => {
        try {
            let { id } = req.body;
            let { user, client } = req.info;

            if (!id || !user)
                return res.badRequest();

            await Device
                .update({ id: id, 'user.id': user.id, client: client.code }, { status: constant.STATUS.LOCKED })
                .meta({ enableExperimentalDeepTargets: true })
            log.logFile(client.code, 'logOutDevice', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'logOutDevice',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": client.code + " logOutDevice",
                "input": {
                    "headers": {
                        'clientip': req.headers.clientip,
                        'ipSource': req.ipSource,
                        'accept-language': req.headers['accept-language'],
                        'content-length': req.headers['content-length'],
                        'country': req.headers['cloudfront-viewer-country'] || undefined,
                        'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                    },
                    "body": { ...req.body, }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });
            return res.ok()
        } catch (error) {
            log.logFile('DeviceController', 'logOutDevice', error.message);
            return res.serverError();

        }
    },


    /**
    * @author Dev02
    * @function: listDeviceAdmin
    * @creator  : Dev02: init function(17/09/2020)
    
    */
    listDeviceAdmin: async (req, res) => {
        try {
            let { skip, limit, status, name, phone, deviceName, deviceId, appVersion, os, channel, startLockedUntil, endLockedUntil, startCreated, endCreated, startLockedAt, endLockedAt, ip, lockedEvents, startLockedEnvent, endLockedEnvent, startLockedEnventAt, endLockedEnventAt } = req.body;
            skip = skip && !isNaN(skip) ? skip : 0;
            limit = limit && !isNaN(limit) ? limit : constant.NUM_LIST_ITEM;
            let db = Device.getDatastore().manager;
            let collection = db.collection(Device.tableName);
            let options = {

                lockedUntil: {
                    "$gte": startLockedUntil ? new Date(moment(startLockedUntil).startOf('day').format()) : null,
                    "$lte": endLockedUntil ? new Date(moment(endLockedUntil).endOf('day').format()) : null
                },
                createdAt: {
                    "$gte": startCreated ? new Date(moment(startCreated).startOf('day').format()) : null,
                    "$lte": endCreated ? new Date(moment(endCreated).endOf('day').format()) : null
                },
                lockedAt: {
                    "$gte": startLockedAt ? new Date(moment(startLockedAt).startOf('day').format()) : null,
                    "$lte": endLockedAt ? new Date(moment(endLockedAt).endOf('day').format()) : null
                },
                deviceName: deviceName ? {
                    $regex: new RegExp(deviceName, 'i')
                } : null,
                deviceId: deviceId ? {
                    $regex: new RegExp(deviceId, 'i')
                } : null,
                status: status ? status : null,
                "user.phone": phone ? {
                    $regex: new RegExp(phone, 'i')
                } : null,
                "user.name": name ? {
                    $regex: new RegExp(name, 'i')
                } : null,
                client: channel ? channel : null,
                appVersion: appVersion ? appVersion : null,
                os: os ? os : null,
                ip: ip ? ip : null,
                // lockedEvents: lockedEvents ? {
                //     $regex: new RegExp(lockedEvents, 'i')
                // } : null,


            }
            if (lockedEvents) {
                options[`lockedEvents.${lockedEvents}.lockedUntil`] = {
                    "$gte": startLockedUntil ? new Date(moment(startLockedUntil).startOf('day').format()) : null,
                    "$lte": endLockedUntil ? new Date(moment(endLockedUntil).endOf('day').format()) : null
                };
                options[`lockedEvents.${lockedEvents}.lockedAt`] = {
                    "$gte": startLockedEnventAt ? new Date(moment(startLockedEnventAt).startOf('day').format()) : null,
                    "$lte": endLockedEnventAt ? new Date(moment(endLockedEnventAt).endOf('day').format()) : null
                };
                Object.keys(options[`lockedEvents.${lockedEvents}.lockedUntil`]).forEach(item => {
                    options[`lockedEvents.${lockedEvents}.lockedUntil`][item] === null && delete options[`lockedEvents.${lockedEvents}.lockedAt`][item]
                })
                Object.keys(options[`lockedEvents.${lockedEvents}.lockedAt`]).forEach(item => {
                    options[`lockedEvents.${lockedEvents}.lockedAt`][item] === null && delete options[`lockedEvents.${lockedEvents}.lockedAt`][item]
                })

            }
            Object.keys(options).forEach(item => {
                options[item] === null && delete options[item];
                if (options[item]) {
                    Object.keys(options[item]).forEach(newitem => {
                        options[item][newitem] === null && delete options[item][newitem];
                    })

                }
                if (options[item] && Object.keys(options[item]).length === 0 && options[item].constructor === Object) {
                    delete options[item];
                }
            })
            let count = await collection.countDocuments(options)
            let dt = await collection.find(options).skip(skip).limit(limit).sort({ _id: -1 }).toArray()
            for (let item of dt) {
                item.id = item._id.toString()
                delete item._id
            }
            if (dt && dt.length > 0) {
                dt.forEach(item => {
                    if (item.deviceId) {
                        item.deviceIdCrypt = crypto.encryptAdvance(item.deviceId, configEnv.ENCRYPT_DEVICE);
                        const shortDevice = item.deviceId.slice(0, 4);
                        item.deviceId = shortDevice.padEnd(item.deviceId.length, 'x');
                    }

                })

            }
            return res.ok({ data: dt, count });
        } catch (err) {
            log.logFile('DeviceController', 'listDeviceAdmin', err.stack);
            return res.serverError();
        }
    },


    /**
   * @author Dev02
   * @function: deviceHistory
    * @creator  : Dev02: init function(17/09/2020)

   */
    deviceHistory: async (req, res) => {
        try {
            let { skip, limit, channel, phone, deviceName, deviceId, type, status, lockEvent, startCreated, endCreated, ip, transRefId, userId } = req.body;
            skip = (skip && !isNaN(skip)) ? skip : 0;
            limit = (limit && !isNaN(limit)) ? limit : constant.NUM_LIST_ITEM;
            if (!deviceId) {
                return res.invalidParams();
            }
            deviceId = crypto.decryptAdvance(deviceId, configEnv.ENCRYPT_DEVICE);
            let options = {
                createdAt: {
                    ">=": startCreated ? new Date(moment(startCreated).startOf('day').format()) : null,
                    "<=": endCreated ? new Date(moment(endCreated).endOf('day').format()) : null
                },
                deviceName: deviceName ? {
                    'contains': deviceName
                } : null,
                deviceId: deviceId ? {
                    'contains': deviceId
                } : null,
                status: status ? status : null,
                phone: phone ? {
                    'contains': phone
                } : null,
                lockEvent: lockEvent ? {
                    'contains': lockEvent
                } : null,
                client: channel ? channel : null,
                ip: ip ? ip : null,
                transRefId: transRefId ? transRefId : null,
                type: type ? type : null

            }
            if (channel === 'officer' && userId) options.user = userId;
            Object.keys(options).forEach(item => {
                options[item] === null && delete options[item];
                if (options[item]) {
                    Object.keys(options[item]).forEach(newitem => {
                        options[item][newitem] === null && delete options[item][newitem];
                    })

                }
                if (options[item] && Object.keys(options[item]).length === 0 && options[item].constructor === Object) {
                    delete options[item];
                }
            })
            let count = await AuthHistory.count({ where: options }).meta({ enableExperimentalDeepTargets: true });
            let dt = await AuthHistory.find({ where: options, skip: skip, limit: limit }).select(AuthHistory.PUBLIC_FIELDS).meta({ enableExperimentalDeepTargets: true });
            return res.ok({ data: dt, count });
        } catch (err) {
            log.logFile('DeviceController', 'deviceHistory', err.stack);
            return res.serverError();
        }
    },

    /**
       * @author Dev02
       * @function: removeDevice
        * @creator  : Dev02: init function(17/09/2020)
       */

    removeDeviceAdmin: async (req, res) => {
        try {
            let { id, note } = req.body;
            let { user, client, deviceId } = req.info;
            if (!id || !user || !note) {
                return res.invalidParams();
            }
            let checkDevice = await Device.findOne({ id: id });
            if (!checkDevice) {
                return res.error(respCode.get(res, respCode.ERR_DATA_INVALID));
            }
            if (checkDevice && checkDevice.client == "officer" && checkDevice.deviceId == deviceId && checkDevice.user && checkDevice.user.id == user.id) {
                return res.error(respCode.get(res, respCode.ERR_WRONG_DELETE_OWNER_DEVICE
                ));

            }
            const dbSession = mongoConnector.getSession();
            await dbSession.withTransaction(async function () {
                let deviceCollection = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection('device');
                let rs = await deviceCollection.remove({ _id: ObjectId(id) }, { session: dbSession });
                if (!rs || (rs.resut && rs.resut.n == 0)) {
                    return res.error(respCode.get(res, respCode.ERR_DATA_INVALID));
                }
                else {
                    let deviceHisParams = {
                        action: "removed",
                        refId: id,
                        data: checkDevice,
                        note: note || "",
                        createdBy: {
                            id: user.id,
                            name: user.name,
                            phone: user.phone,
                            client: client.code,
                            role: user.role
                        }
                    }
                    let deviceHistoryCollection = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection('devicehistory');

                    await deviceHistoryCollection.insertOne(deviceHisParams, { session: dbSession })
                    if (rs && checkDevice.user) {
                        let tokenCollection = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection('token');
                        let refreshTokenCollection = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection('refreshtoken');
                        await tokenCollection.remove({ client: checkDevice.client, deviceId: checkDevice.deviceId }, { session: dbSession })
                        await refreshTokenCollection.remove({ user: checkDevice.user.id, client: checkDevice.client, deviceId: checkDevice.deviceId }, { session: dbSession });
                        checkDevice.user.deviceId = checkDevice.deviceId;
                        pubsub.publish('DEL_FINGER_PRINT_ON_DEVICE', { user: checkDevice.user ? checkDevice.user : "" });
                    }
                }
            })

            log.logFile(client.code, 'removeDeviceAdmin', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'removeDeviceAdmin',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": client.code + " removeDeviceAdmin",
                "input": {
                    "headers": {
                        'clientip': req.headers.clientip,
                        'ipSource': req.ipSource,
                        'accept-language': req.headers['accept-language'],
                        'content-length': req.headers['content-length'],
                        'country': req.headers['cloudfront-viewer-country'] || undefined,
                        'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                    },
                    "body": { ...req.body, }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });

            return res.ok();


        } catch (err) {
            log.logFile('DeviceController', 'removeDeviceAdmin', err.stack);
            return res.serverError();
        }
    },

    /**
      * @author Dev02
      * @function: viewDevice
       * @creator  : Dev02: init function(17/09/2020)
      */

    viewDevice: async (req, res) => {
        try {
            let { deviceId } = req.body;
            let { user } = req.info;
            if (!deviceId || !user) {
                return res.invalidParams();
            }
            deviceId = crypto.decryptAdvance(deviceId, configEnv.ENCRYPT_DEVICE);
            return res.ok({ data: deviceId });
        } catch (err) {
            log.logFile('DeviceController', 'viewDevice', err.stack);
            return res.serverError();
        }
    },
    lockDevice: async (req, res) => {
        try {
            let { id, note } = req.body;
            let { user, client, deviceId } = req.info;
            if (!id || !user || !note) {
                return res.invalidParams();
            }
            let checkDevice = await Device.findOne({ id: id });
            if (!checkDevice) {
                return res.error(respCode.get(res, respCode.ERR_DATA_INVALID));
            }
            if (checkDevice && checkDevice.client == "officer" && checkDevice.deviceId == deviceId && checkDevice.user && checkDevice.user.id == user.id) {
                return res.error(respCode.get(res, respCode.ERR_WRONG_DELETE_OWNER_DEVICE
                ));

            }
            let checksum = crypto.GenerateSignature({ input: Device.getChecksumData({ ...checkDevice, status: constant.STATUS.LOCKED }), key: configEnv.RSA_CHECKSUM_KEY })
            let rs = await Device.updateOne({ id: id }).set({ status: constant.STATUS.LOCKED, checksum })
            if (rs) {
                let deviceHisParams = {
                    action: "locked",
                    refId: id,
                    data: rs,
                    note: note || "",
                    createdBy: {
                        id: user.id,
                        name: user.name,
                        phone: user.phone,
                        client: client.code,
                        role: user.role
                    }
                }
                await DeviceHistory.create(deviceHisParams);
                log.logFile(client.code, 'lockDevice', 'SUCCESS', {
                    "reqId": req.id,
                    "type": "admin",
                    "category": "operation",
                    "action": 'Lock Device',
                    "date": new Date().toISOString(),
                    "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                    "feature": "audit",
                    "message": client.code + " lockDevice",
                    "input": {
                        "headers": {
                            'clientip': req.headers.clientip,
                            'ipSource': req.ipSource,
                            'accept-language': req.headers['accept-language'],
                            'content-length': req.headers['content-length'],
                            'country': req.headers['cloudfront-viewer-country'] || undefined,
                            'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                        },
                        "body": { ...req.body, }
                    },
                    "output": {
                        'statusCode': 200,
                        'data': {}
                    }
                });

                return res.ok();

            }
            return res.error(respCode.get(res, respCode.ERR_DATA_INVALID));

        } catch (err) {
            log.logFile('DeviceController', 'lockDevice', err.message);
            return res.serverError();
        }
    },

    /**
     * @author Dev02
     * @function: activeDevice
      * @creator  : Dev02: init function(17/09/2020)
     */
    activeDevice: async (req, res) => {
        try {
            let { id, note } = req.body;
            let { user, client } = req.info;
            if (!id || !user || !note) {
                return res.invalidParams();
            }
            let checkDevice = await Device.findOne({ id: id });
            if (!checkDevice) {
                return res.error(respCode.get(res, respCode.ERR_DATA_INVALID));
            }

            let checksum = crypto.GenerateSignature({ input: Device.getChecksumData({ ...checkDevice, status: constant.STATUS.ACTIVE }), key: configEnv.RSA_CHECKSUM_KEY })
            let rs = await Device.updateOne({ id: id, status: constant.STATUS.LOCKED }).set({ status: constant.STATUS.ACTIVE, checksum })
            if (rs) {

                let deviceHisParams = {
                    action: "active",
                    refId: id,
                    data: rs,
                    note: note || "",
                    createdBy: {
                        id: user.id,
                        name: user.name,
                        phone: user.phone,
                        client: client.code,
                        role: user.role
                    }
                }
                await DeviceHistory.create(deviceHisParams);
                log.logFile(client.code, 'activeDevice', 'SUCCESS', {
                    "reqId": req.id,
                    "type": "admin",
                    "category": "operation",
                    "action": 'activeDevice',
                    "date": new Date().toISOString(),
                    "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                    "feature": "audit",
                    "message": client.code + " activeDevice",
                    "input": {
                        "headers": {
                            'clientip': req.headers.clientip,
                            'ipSource': req.ipSource,
                            'accept-language': req.headers['accept-language'],
                            'content-length': req.headers['content-length'],
                            'country': req.headers['cloudfront-viewer-country'] || undefined,
                            'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                        },
                        "body": { ...req.body, }
                    },
                    "output": {
                        'statusCode': 200,
                        'data': {}
                    }
                });

                return res.ok();
            }
            return res.error(respCode.get(res, respCode.ERR_DATA_INVALID));
        } catch (err) {
            log.logFile('DeviceController', 'activeDevice', err.message);
            return res.serverError();
        }
    },

    /**
    * @author Dev02
    * @function: logOutDevice
     * @creator  : Dev02: init function user for Admin(5/12/2020)
    */
    logOutDeviceAdmin: async (req, res) => {
        try {
            let { id, note } = req.body;
            let { user, client } = req.info;
            if (!id) {
                return res.invalidParams();
            }
            let rs = await Device.findOne({
                id: id
            });
            if (!rs) {
                return res.error(respCode.get(res, respCode.ERR_LOG_OUT_DEVICE));

            }
            if (rs.user && rs.user.id) {
                let auth = await Auth.findOne({
                    where: {
                        user: rs.user.id
                    }
                }).select(['code', 'user', 'phone', 'client', 'lockedDevices', 'lockedEvents', 'owner', 'status', 'createdAt', 'lockedUntil']);
                if (!auth) {
                    return res.error(respCode.get(res, respCode.ERR_DATA_INVALID));
                }
                let checkEventAuth = 0;
                if (auth.lockedEvents) {
                    Object.keys(auth.lockedEvents).forEach(key => {
                        if (key) {
                            checkEventAuth = 1;
                        }
                    });
                }
                let checkDeviceAuth = 0;
                if (auth.lockedDevices) {
                    Object.keys(auth.lockedDevices).forEach(key => {
                        if (key) {
                            checkDeviceAuth = 1;
                        }
                    });
                }
                let diffAuth = moment().diff(moment(auth.lockedUntil), 'seconds');

                if (diffAuth > 0 || checkEventAuth || checkDeviceAuth) {
                    let valueSet = {
                        lockedEvents: {},
                        lockedDevices: {},
                        lockedUntil: new Date(),
                        unlockedAt: new Date(),
                    }


                    let upt = await Auth.updateOne({ id: auth.id }).set(valueSet);
                    auth.lockedEvents = {};
                    auth.lockedDevices = {};
                    auth.lockedUntil = upt.lockedUntil;


                }
            }

            let diff = moment().diff(moment(rs.lockedUntil), 'seconds');
            let checkEvent = 0;
            if (rs.lockedEvents) {
                Object.keys(rs.lockedEvents).forEach(key => {
                    if (key) {
                        checkEvent = 1;
                    }
                });
            }
            let valueHistory = {
                user: rs.user && rs.user.id ? rs.user.id : null,
                deviceId: rs.deviceId,
                client: rs.client,
                status: constant.STATUS.ACTIVE,

            }
            Object.keys(valueHistory).keys(key => { valueToSet[key] === null || valueToSet[key] === undefined && delete valueToSet[key] });
            let updateAuth = await AuthHistory.update(valueHistory).set({ status: constant.STATUS.EXPIRED })


            if (rs.status != 'pending' || diff > 0 || checkEvent) {
                let updateDvValue = {
                    lockedUntil: new Date(),
                    lockedEvents: {},
                    unLockedAt: new Date(),
                    status: 'pending',
                    state: 'UNAUTHORIZED',
                    stateChangedAt: new Date()
                }
                if (rs.client !== 'officer') updateDvValue.user = "";
                updateDvValue.checksum = crypto.GenerateSignature({ input: Device.getChecksumData({ ...rs, ...updateDvValue }), key: configEnv.RSA_CHECKSUM_KEY })
                let uptDevice = await Device.updateOne({ id: rs.id }).set(updateDvValue)
                let deviceHisParams = {
                    action: "logOutDeviceInDevice",
                    refId: id,
                    data: rs,
                    note: note || "",
                    createdBy: {
                        id: user.id,
                        name: user.name,
                        phone: user.phone,
                        client: client.code,
                        role: user.role
                    },
                    valueSet: {
                        lockedUntil: '',
                        user: "",
                        lockedEvents: {},
                        unLockedAt: new Date(),
                        status: 'pending'

                    }
                }
                await DeviceHistory.create(deviceHisParams);

                log.logFile(client.code, 'logOutDeviceAdmin', 'SUCCESS', {
                    "reqId": req.id,
                    "type": "admin",
                    "category": "device",
                    "action": "logOutDeviceAdmin",
                    "date": new Date().toISOString(),
                    "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                    "feature": "audit",
                    "message": client.code + " logOutDeviceAdmin device",
                    "input": {
                        "headers": {
                            'clientip': req.headers.clientip,
                            'ipSource': req.ipSource,
                            'accept-language': req.headers['accept-language'],
                            'content-length': req.headers['content-length'],
                            'country': req.headers['cloudfront-viewer-country'] || undefined,
                            'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                        },
                        "body": { ...req.body }
                    },
                    "output": {
                        'errorCode': 200,
                        'data': {}
                    }
                });

                return res.ok();

            }
            else {
                log.logFile(client.code, 'logOutDeviceAdmin', 'SUCCESS', {
                    "reqId": req.id,
                    "type": "admin",
                    "category": "operation",
                    "action": 'logOutDeviceAdmin',
                    "date": new Date().toISOString(),
                    "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                    "feature": "audit",
                    "message": client.code + " logOutDeviceAdmin",
                    "input": {
                        "headers": {
                            'clientip': req.headers.clientip,
                            'ipSource': req.ipSource,
                            'accept-language': req.headers['accept-language'],
                            'content-length': req.headers['content-length'],
                            'country': req.headers['cloudfront-viewer-country'] || undefined,
                            'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                        },
                        "body": { ...req.body, }
                    },
                    "output": {
                        'statusCode': 200,
                        'data': {}
                    }
                });
                return res.ok();
            }



        } catch (err) {
            log.logFile('AuthHistoryController', 'lockOutDevice', err.stack);
            return res.serverError();
        }

    }


};
