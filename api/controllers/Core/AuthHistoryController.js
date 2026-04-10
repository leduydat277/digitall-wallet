/**
 * AuthHistoryController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */

const moment = require('moment');
module.exports = {
    listHistory: async (req, res) => {
        try {
            let dataReq;
            try {
                dataReq = validateData.validateFilterRequest("TRANSACTION_REPORT", req);
            } catch (error) {
                return res.error({ err: 9098, message: error.message });
            }
            let { skip, limit, status, userId, name, phone, deviceId, channel, ip, transRefId, type, lockEvent, startCreated, endCreated, deviceName } = dataReq;
            skip = skip && !isNaN(skip) ? skip : 0;
            limit = limit && !isNaN(limit) ? limit : constant.NUM_LIST_ITEM;
            let db = AuthHistory.getDatastore().manager;
            let collection = db.collection(AuthHistory.tableName);

            let options = {
                createdAt: {
                    "$gte": startCreated ? new Date(moment(startCreated).startOf('day').format()) : null,
                    "$lte": endCreated ? new Date(moment(endCreated).endOf('day').format()) : null
                },
                deviceId: deviceId ? {
                    $regex: new RegExp(deviceId, 'i')
                } : null,
                deviceName: deviceName ? {
                    $regex: new RegExp(deviceName, 'i')
                } : null,
                status: status ? status : null,
                "phone": phone ? {
                    $regex: new RegExp(phone, 'i')
                } : null,
                "name": name ? {
                    $regex: new RegExp(name, 'i')
                } : null,
                user: userId ? userId : null,
                client: channel ? channel : null,
                ip: ip ? ip : null,
                type: type ? type : null,
                transRefId: transRefId ? transRefId : null,
                lockEvent: lockEvent ? {
                    $regex: new RegExp(lockEvent, 'i')
                } : null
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
            log.logFile('AuthHistoryController', 'listHistory', err.stack);
            return res.serverError();
        }
    },

    detailHistory: async (req, res) => {
        try {
            
            let { id } = req.body;
            let auth = await AuthHistory.findOne({ id: id });
            if (!auth) {
                return res.error(respCode.get(res, respCode.ERR_DATA_INVALID));
            }
            let options = {
                deviceId: auth.deviceId, client: auth.client
            }
            if (auth.client == 'officer') {
                options = {
                    deviceId: auth.deviceId, client: auth.client, 'user.id': auth.user
                }
            }

            let valueAuth = auth.user ? { user: auth.user } : {
                phone: auth.phone, client: auth.client, status: { '!=': constant.STATUS.CLOSED }
            }
            let objectAuth = await Auth.find(valueAuth)
            let devices = await Device.find(options).meta({ enableExperimentalDeepTargets: true }).limit(1);
            let device = devices && devices.length > 0 ? devices[0] : ""
            let listEventAuth = '';
            let listEventAuthInAcc = '';
            if (!device) {
                return res.error(respCode.get(res, respCode.ERR_DEVICE_INVALID));
            }
            if (device && device.deviceId) {
                device.deviceIdCrypt = crypto.encryptAdvance(device.deviceId, configEnv.ENCRYPT_DEVICE);
                const shortDevice = device.deviceId.slice(0, 4);
                device.deviceId = shortDevice.padEnd(device.deviceId.length, 'x');
            }
            if (objectAuth && objectAuth.length > 0 && objectAuth[0].lockedDevices && objectAuth[0].lockedDevices) {
                // listEventAuth = objectAuth[0].lockedDevices;
                listEventAuth = objectAuth[0] && objectAuth[0].lockedDevices[auth.deviceId] ? objectAuth[0].lockedDevices[auth.deviceId].events : '';
            }
            if (objectAuth && objectAuth.length > 0 && objectAuth[0].lockedEvents && objectAuth[0].lockedEvents) {
                // listEventAuth = objectAuth[0].lockedDevices;
                listEventAuthInAcc = [];
                Object.keys(objectAuth[0].lockedEvents).forEach(item => {
                    listEventAuthInAcc.push({
                        event: item,
                        status: objectAuth[0].lockedEvents[item].status,
                        lockedUntil: objectAuth[0].lockedEvents[item].lockedUntil,
                        lockedAt: objectAuth[0].lockedEvents[item].lockedAt,
                    });
                })
            }
            delete auth.deviceId;
            return res.ok({ data: device, auth: auth, listEventAuth: listEventAuth, listEventAuthInAcc });
        } catch (err) {
            log.logFile('AuthHistoryController', 'detailHistory', err.stack);
            return res.serverError();
        }
    },

    logOutDeviceAdmin: async (req, res) => {
        try {
            let { id, note } = req.body;
            let { user, client } = req.info;
            if (!id) {
                return res.invalidParams();
            }
            let auth = await AuthHistory.findOne({ id: id });
            if (!auth) {
                return res.error(respCode.get(res, respCode.ERR_DATA_INVALID));
            }
            let valueAuth = auth.user ? { user: auth.user } : {
                phone: auth.phone, client: auth.client, status: { '!=': constant.STATUS.CLOSED }
            }
            let objectAuth = await Auth.findOne(valueAuth);
            if (objectAuth && objectAuth.lockedDevices && objectAuth.lockedDevices[auth.deviceId]) {
                delete objectAuth.lockedDevices[auth.deviceId];
                let uptAuth = await Auth.updateOne({ id: objectAuth.id }).set({ lockedDevices: objectAuth.lockedDevices });
            }
            let rs = await Device.findOne({
                deviceId: auth.deviceId, client: auth.client, 'user.id': objectAuth?.user || ""
            }).meta({ enableExperimentalDeepTargets: true });

            if (rs) {
                let diff = moment().diff(moment(rs.lockedUntil), 'seconds');
                let checkEvent = 0;
                if (rs.lockedEvents) {
                    Object.keys(rs.lockedEvents).forEach(key => {
                        if (key) {
                            checkEvent = 1;
                        }
                    });
                }

                if (rs.status == 'locked' || diff < 0 || checkEvent) {
                    let valueToUpdateDv = {
                        lockedUntil: new Date(),
                        user: "",
                        lockedEvents: {},
                        unLockedAt: new Date(),
                        status: 'pending',
                        state: 'UNAUTHORIZED',
                        stateChangedAt: new Date()
                    }
                    valueToUpdateDv.checksum = crypto.GenerateSignature({ input: Device.getChecksumData({ ...rs, ...valueToUpdateDv }), key: configEnv.RSA_CHECKSUM_KEY })
                    let uptDevice = await Device.updateOne({ id: rs.id }).set(valueToUpdateDv)
                    let deviceHisParams = {
                        action: "logOutDevice",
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
                            unLockedAt: new Date()
                        }
                    }
                    await DeviceHistory.create(deviceHisParams);
                }
                if (objectAuth && (objectAuth.user || objectAuth.phone) && objectAuth.client) {
                    let valueHistory = {
                        user: objectAuth.user ? objectAuth.user : null,
                        deviceId: rs.deviceId,
                        client: objectAuth.client,
                        status: constant.STATUS.ACTIVE
                    }
                    if (!valueHistory.user) {
                        valueHistory.phone = objectAuth.phone ? objectAuth.phone : null
                    }
                    Object.keys(valueHistory).keys(key => { valueToSet[key] === null || valueToSet[key] === undefined && delete valueToSet[key] });
                    let updateAuth = await AuthHistory.update(valueHistory).set({ status: constant.STATUS.EXPIRED })

                    log.logFile(client.code, 'logOutDeviceAdmin', 'SUCCESS', {
                        "reqId": req.id,
                        "type": client.code,
                        "category": "authentication",
                        "action": "logOutDeviceAdmin",
                        "date": new Date().toISOString(),
                        "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                        "feature": "audit",
                        "message": client.code + " logOutDeviceAdmin authentication",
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
            }


        } catch (err) {
            log.logFile('AuthHistoryController', 'lockOutDevice', err.stack);
            return res.serverError();
        }

    }


};

