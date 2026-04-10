/**
 * CustomerController
 *
 * @description :: Server-side logic for managing customers
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

const moment = require('moment');

let xlsx = require('node-xlsx')
let RandExp = require('randexp')
const mailController = require('./Core/MailController.js');
let deviceCtrl = require('./Core/DeviceController.js');

let self = module.exports = {

    getCustomerData: async (req, res) => {
        let { method, clientReport, isExport, selectRecords, selectFields, skip, limit, code, name, phone, email, kycType, oldNric, nric, state, nationality, status, offer, fromModificationDate, toModificationDate, startDate, endDate, channel, passport, electoral } = req.body;
        let { user, client } = req.info;

        try {
            if (selectRecords && !Array.isArray(selectRecords)) {
                return res.invalidParams();
            }
            let options = {
                where: {
                    "type": 'retail'
                }
            }
            if (selectRecords && selectRecords.length > 0) {
                options = { id: selectRecords }
            } else {

                if (code) {
                    options.where.code = { 'contains': code }
                }
                if (name) {
                    options.where.name = { 'like': '%' + name + '%' }
                }
                if (phone) {
                    options.where.phone = phone
                }
                if (email) {
                    options.where.email = { 'like': '%' + email + '%' }
                }
                if (kycType) {
                    options.where.kycType = kycType;

                }
                if (nric && nric.idNumber) {
                    options.where['nric.idNumber'] = { 'contains': nric.idNumber }
                }
                if (electoral && electoral.idNumber) {
                    options.where['electoral.idNumber'] = { 'contains': electoral.idNumber }
                }
                if (oldNric) {
                    options.where['oldNric'] = { 'contains': oldNric }
                }

                if (passport) {
                    options.where['passportInfo.passportNo'] = { 'contains': passport };
                }

                if (status) {
                    options.where.status = status
                }

                if (channel) {
                    options.where.channel = channel
                }

                if (state) { options.where.state = state }


                if (startDate && endDate) {
                    options.where.createdAt = { '>=': common.getDateTimeFormat(startDate, 'start'), '<=': common.getDateTimeFormat(endDate, 'end') }
                }

                if (fromModificationDate && toModificationDate) {
                    options.where.updatedAt = { '>=': common.getDateTimeFormat(fromModificationDate, 'start'), '<=': common.getDateTimeFormat(toModificationDate, 'end') }
                }
                if (offer) {
                    options.where.offer = offer
                }
                if (nationality) {
                    options.where.nationality = { 'contains': nationality };
                }
            }


            if (isExport) {
                clientReport = clientReport || 'CUSTOMER';

                let exportFields = (Config.data.FILE_UPLOAD_SETTING.subConfigs[clientReport] || {}).value.exportFields || "";
                let maxRow = (Config.data.FILE_UPLOAD_SETTING.subConfigs[`${clientReport}_MAX_ROWS_EXPORT`] || {}).value || constant.MAX_ROWS_EXPORT;

                if (!exportFields) {
                    return respCode.BAD_SYSTEM_CONFIG_INFO;
                }
                let checkFields = exportFile.buildFields(method, exportFields, selectFields);
                if (!checkFields || checkFields.err) {
                    return res.error(checkFields);
                }
                let { listSelectFields, headers } = checkFields;

                let total = await Customer.count(options).meta({ enableExperimentalDeepTargets: true });

                if (!total) {
                    return res.error(respCode.get(res, respCode.ERR_NO_DATA_EXPORT))
                } else if (total > maxRow) {
                    return res.error(respCode.get(res, respCode.ERR_DATA_TOO_BIG))
                }

                let objReportSummary = await ReportSummary.create({
                    name: constant.EXPORT_NAME[`REPORT_${clientReport}`],
                    user: {
                        id: user.id,
                        phone: user.phone,
                        name: user.name,
                        client: client.code
                    },
                    status: constant.STATUS.PROCESSING
                });
                let checkMethod = exportFile.buildMethod(method, constant.EXPORT_NAME[clientReport], headers, '')
                if (!checkMethod || checkMethod.err) {
                    return res.error(checkMethod)
                }
                let { workbook, worksheet, csvWriter, dir, filename } = checkMethod;
                res.ok();
                try {
                    skip = 0;
                    limit = constant.EXPORT_LIMIT;
                    let listOffer = await OfferFactory.find({ role: 'customer' }).select(['id', 'name', 'level']);
                    while (true) {
                        let objectData = await Customer.find(options).select(listSelectFields).skip(skip).limit(limit).sort('id DESC').meta({ enableExperimentalDeepTargets: true })
                        if (objectData.length == 0) break;
                        let records = [];
                        objectData.forEach(obj => {
                            let row = [];
                            listOffer.forEach(item => {
                                if (obj.offer == item.id) {
                                    obj.offer = item.name || "_";
                                }
                            })
                            obj.createdAt = moment(obj.createdAt).format('YYYY-MM-DD HH:mm');
                            obj.updatedAt = moment(obj.updatedAt).format('YYYY-MM-DD HH:mm');
                            obj.birth = moment(obj.birth).format('YYYY-MM-DD');

                            if (obj.passportInfo && obj.passportInfo.expireDate) {
                                obj.passportInfo.expireDate = moment(obj.passportInfo.expireDate).format('YYYY-MM-DD');
                            }
                            if (obj.nric && obj.nric.code && obj.nric.name && obj.nric.type && obj.nric.number) {
                                obj.newNric = obj.nric.code + "/" + obj.nric.name + "(" + obj.nric.type + ")" + obj.nric.number;
                            }

                            if (csvWriter) {
                                selectFields.forEach(field => {
                                    let columValue = common.mappingField(obj, field) || "";
                                    row.push(columValue);

                                })
                                records.push(row);
                            }
                            if (worksheet) {
                                let objectData = {};
                                selectFields.forEach(field => {
                                    let columValue = common.mappingField(obj, field) || "";
                                    objectData[field] = columValue;

                                })
                                worksheet.addRow(objectData).commit();
                            }

                        })
                        if (csvWriter) {
                            await csvWriter.writeRecords(records);
                        }
                        skip += objectData.length;
                    }
                    if (worksheet && workbook) {
                        worksheet.commit();
                        await workbook.commit();
                    }
                    await exportFile.moveFile(method, user, dir, constant.EXPORT_NAME[clientReport], filename, objReportSummary, `EXPORT_${clientReport}`);
                    return;
                } catch (err) {
                    pubsub.publish('EXPORT_FILE', {
                        report: objReportSummary, status: constant.STATUS.FAILED, user, link: "", template: `${clientReport}_FAILED`, desc: err.message
                    });
                    log.logFile('CustomerController', ' getCustomerData', err.stack);
                }

            } else {
                let total = await Customer.count(options).meta({ enableExperimentalDeepTargets: true });

                selectFields = ["id", "code", "name", "gender", "phone", "email", "address", "birth", "city", "company", "avatar", "offer", "onBoard", "regAt", "channel", "status", 'state', 'lang', 'lastOnlineAt', 'nricType', 'typeRegister', 'type', 'createdAt', 'updatedAt', 'accountType'];
                let objectData = await Customer.find(options).select(selectFields).skip(skip).limit(limit).sort("id DESC").meta({ enableExperimentalDeepTargets: true });
                if (objectData.length > 0) {
                    let listOffer = await OfferFactory.find({ role: 'customer' }).select(['id', 'name', 'level']);
                    objectData.map(async (obj) => {
                        listOffer.forEach(item => {
                            if (obj.offer == item.id) {
                                obj.objOffer = item;
                                obj.offerName = item ? item.name : "";

                            }
                        })
                        obj.createdDate = moment(obj.createdAt).format('YYYY-MMM-DD HH:mm');
                        obj.link = (Config.data.AMAZONE_S3.subConfigs.LINK_STATIC || {}).value ? Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value : "";
                    });
                }
                return res.ok({
                    data: objectData,
                    count: total
                });
            }
            // return obj;
        } catch (err) {
            log.logFile('CustomerController', ' getCustomerData', err.stack);
            return res.serverError();
        }
    },

       findCustomers: async (req, res) => {
        return self.getCustomerData(req, res);

    },

    fnByTimeQuery: async (dateFormat, groupFormat, senderId) => {
        return [
            {
                '$match': {
                    'processedAt': {
                        "$gte": new Date(moment().startOf(dateFormat).format()),
                        "$lte": new Date(moment().endOf(dateFormat).format())
                    },
                    '$or': [
                        { 'sender.id': senderId },
                        { 'receiver.id': senderId }
                    ],
                    'status': 'done'
                }
            },
            {
                '$group': {
                    '_id': {
                        '$dateToString':
                        {
                            'format': groupFormat,
                            'date': "$processedAt",
                            'timezone': Config.data.TIME && Config.data.TIME.subConfigs.TIME_ZONE ? Config.data.TIME.subConfigs.TIME_ZONE.value : '+0630'
                        }
                    },
                    'count': { '$sum': 1 },
                    'totalAmount': { '$sum': '$origAmount' }
                }
            }
        ]
    },

    fnTxnSummaryByTimeData: async (id) => {
        let db = Transaction.getDatastore().manager;
        let dbcollection = db.collection(Transaction.tableName);

        let senderId = id;
        let yearlyQuery = await self.fnByTimeQuery('year', '%Y', senderId);
        let monthlyQuery = await self.fnByTimeQuery('month', '%m', senderId);
        let weeklyQuery = await self.fnByTimeQuery('W', '%V', senderId);
        let dailyQuery = await self.fnByTimeQuery('day', '%d', senderId);

        let resObj = {};
        let yearlyData = await dbcollection.aggregate(yearlyQuery).toArray();
        let monthlyData = await dbcollection.aggregate(monthlyQuery).toArray();
        let weeklyData = await dbcollection.aggregate(weeklyQuery).toArray();
        let dailyData = await dbcollection.aggregate(dailyQuery).toArray();

        resObj.yearly = yearlyData ? yearlyData[0] : {};
        resObj.monthly = monthlyData ? monthlyData[0] : {};
        resObj.weekly = weeklyData ? weeklyData[0] : {};
        resObj.daily = dailyData.length > 0 ? dailyData[0] : {};
        return resObj;
    },


    /*
    * Description:    Get Detail Customer Data
    * @since 16Mar2020
    * @author
    * @link
    * @memberof
    * @see  -- relied on
    * @edited   :Dev04: 4Apr2020 for KYC New_Old Nric and Passport
    */
    fnCustomerDetail: async (req, res) => {
        let { id } = req.body;

        try {
            let selectFields = ['id', 'phone', 'code', 'name', 'organizationId', 'organizationName', 'email', 'gender', 'country', 'province', 'district', 'township', 'village', 'address', 'city', 'avatar', 'offer', 'note', 'status', 'lockedBy', 'state', 'lang', 'channel', 'batchStatus', 'type', 'qrcode', 'birth', 'deviceId', 'firebaseToken', 'lastOnlineAt', 'kycType', 'nric', 'nricImages', 'oldNric', 'passportInfo', 'statusChangedAt', 'portrait', 'livePhoto', 'onBoard', 'createdAt', 'updatedAt', 'documents', 'regAt', 'introducerDetail', 'callbackUrl', 'encryptionKey', 'redirectUrl', 'portraitLeft', 'portraitRight', 'electoral', 'electoralImages', 'isResident'];
            let objResult = await Customer.findOne({ id: id }).select(selectFields);
            if (objResult) {
                objResult.createdDate = moment(objResult.createdAt).format('YYYY-MMM-DD HH:mm');
                objResult.objOffer = await OfferFactory.findOne({ id: objResult.offer }).select(['id', 'name', 'level']);
                objResult.link = Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value;
                // objResult.statistic = await CustomerStatistic.findOne({user: objResult.id});
                // objResult.txnSummaryByTime = await self.fnTxnSummaryByTimeData(id);
            }

            return objResult;
        } catch (err) {
            log.logFile('CustomerController', ' getCustomerDetail', err.message);
            return res.serverError({ message: err.message });
        }
    },

    /*
    * Description:    Get Customer Detail
    * @since 16Mar2020
    * @author Dev04
    * @link  /admin/customer/detailCustomer
    * @memberof -
    * @see  fnCustomerDetail [relied on]
    */
    detailCustomer: async (req, res) => {
        let { id } = req.body;
        if (!id) {
            return res.invalidParams();
        }
        let objData = await self.fnCustomerDetail(req, res);

        objData.id && log.logFile(req.info.client.code, 'detailCustomer', 'SUCCESS', {
            "reqId": req.id,
            "type": "admin",
            "category": "operation",
            "action": 'Detail customer',
            "date": new Date().toISOString(),
            "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
            "feature": "audit",
            "message": "officer get detail customer",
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
                'statusCode': 200,
                'data': {}
            }
        });


        return res.ok({
            data: objData,
        });
    },

    /*
    * Description:    Devices History
    * @since 18Mar2020
    * @author Dev04
    * @link  /admin/customer/devicesHistory
    * @memberof -
    * @see  [relied on]
    */
    devicesHistory: async (req, res) => {
        try {
            let { id, action, startDate, endDate, lastLoginStDate, lastLoginEdDate, status, search, skip, limit } = req.body;
            if (!id) {
                return res.invalidParams();
            }

            let options = { where: { 'data.user.id': id } };

            if (startDate || endDate) {
                let checkCreatedDate = validateData.validateFilterRequest("DEVICE_FILTER", req)
                startDate = checkCreatedDate.startDate
                endDate = checkCreatedDate.endDate
                options.where['data.createdAt'] = { '>=': common.getDateTimeFormat(startDate, 'start'), '<=': common.getDateTimeFormat(endDate, 'end') }
            }

            if (lastLoginStDate || lastLoginEdDate) {
                req.body.startDate = lastLoginStDate
                req.body.endDate = lastLoginEdDate
                let checkLoginDate = validateData.validateFilterRequest("DEVICE_FILTER", req)
                lastLoginStDate = checkLoginDate.startDate
                lastLoginEdDate = checkLoginDate.endDate
                options.where['data.lastLoginAt'] = { '>=': common.getDateTimeFormat(lastLoginStDate, 'start'), '<=': common.getDateTimeFormat(lastLoginEdDate, 'end') }
            }

            if (status) {
                if (status === 'logout')
                    status = ['logout', 'logOut'];

                options.where['action'] = status;
            }

            if (search) {
                options.where.or = [
                    { 'data.deviceName': { 'like': '%' + search + '%' } },
                    { 'data.os': { 'like': '%' + search + '%' } },
                    { 'data.osVersion': { 'like': '%' + search + '%' } },
                    { 'data.appVersion': { 'like': '%' + search + '%' } },
                    { 'data.browser': { 'like': '%' + search + '%' } },
                    { 'data.browserVersion': { 'like': '%' + search + '%' } },
                    { 'data.deviceId': { 'like': '%' + search + '%' } }
                ]

            }

            let count = await DeviceHistory.count(options).meta({ enableExperimentalDeepTargets: true });
            options.skip = skip || 0;
            options.limit = limit || constant.NUM_LIST_ITEM;
            let objData = await DeviceHistory.find(options).meta({ enableExperimentalDeepTargets: true });
            let objResult = [];
            if (objData.length > 0) {
                let promises = objData.map(obj => {
                    if (Array.isArray(obj.data)) {
                        obj.data = obj.data[0];
                    }
                    let temp = {};
                    temp.id = obj.id;
                    temp.action = obj.action;
                    temp.deviceInfo = {};
                    temp.deviceInfo.id = obj.data.id;
                    temp.deviceInfo.createdAt = obj.data.createdAt;
                    temp.deviceInfo.updatedAt = obj.data.updatedAt;
                    temp.deviceInfo.user = obj.data.user;
                    temp.deviceInfo.os = obj.data.os;
                    temp.deviceInfo.osVersion = obj.data.osVersion;
                    temp.deviceInfo.deviceId = obj.data.deviceId;
                    temp.deviceInfo.appVersion = obj.data.appVersion;
                    temp.deviceInfo.lastLoginAt = obj.data.lastLoginAt;
                    temp.deviceInfo.address = obj.data.address;
                    temp.deviceInfo.lat = obj.data.lat;
                    temp.deviceInfo.long = obj.data.long;
                    temp.deviceInfo.deviceName = obj.data.deviceName;
                    temp.deviceInfo.ip = obj.data.ip;
                    temp.deviceInfo.status = obj.data.status;
                    temp.createdAt = obj.createdAt;
                    temp.note = obj.note;
                    temp.createdBy = obj.createdBy;
                    // temp.deviceInfo.lockedEvents = obj.data.lockedEvents;
                    return temp;
                });

                objResult = await Promise.all(promises);
            }
            return res.ok({
                data: objResult,
                count
            });
        } catch (error) {
            return res.serverError({ message: error.message });
        }
    },

    /*
    * Description:    Get Document List By User
    * @since 17Mar2020
    * @author Dev04
    * @link  /admin/customer/getDocumentList
    * @memberof -
    * @see  [relied on]
    */
    getDocumentList: async (req, res) => {
        try {
            let { user, client } = req.info;
            let { skip, limit, status, search, userId, startDate, endDate, approvedStDate, approvedEdDate, kycType, kycNumber } = req.body;

            skip = skip || 0;
            limit = limit > 0 ? limit : constant.NUM_LIST_ITEM;
            search = search || "";
            let selectFields = ['id', 'name', 'email', 'user', 'gender', 'birth', 'kycType', 'nric', 'oldNric', 'passportInfo', 'photo', 'client', 'status', 'remark', 'createdAt', 'updatedAt', 'statusChangedAt', 'statusChangedBy', 'address', 'electoral'];

            let objCustomer = await Customer.findOne({ phone: search }).select(['id', 'name']);
            let sUserId = objCustomer ? objCustomer.id : null;

            let options = {
                where: {
                    or: [
                        {
                            name: { 'contains': search }
                        },
                        {
                            'nric.number': { 'contains': search }
                        },
                        {
                            'nric.name': { 'contains': search }
                        },
                        {
                            'statusChangedBy.name': { 'contains': search }
                        }
                    ],
                    type: constant.TYPE_DOCUMENT.KYC
                }
            }



            if (startDate && endDate) {
                options.where.createdAt = { '>=': common.getDateTimeFormat(startDate, 'start'), '<=': common.getDateTimeFormat(endDate, 'end') }
            }

            if (approvedStDate && approvedEdDate) {
                options.where.statusChangedAt = { '>=': common.getDateTimeFormat(approvedStDate, 'start'), '<=': common.getDateTimeFormat(approvedEdDate, 'end') }
            }

            if (!userId && sUserId) {
                userId = sUserId;
                options.where.or.push({ user: userId });
            }

            if (userId) {
                options.where.user = userId
            }

            if (status && status.length > 0) {
                options.where.status = status
            }

            if (kycType) {
                options.where.kycType = kycType
                if(kycType == 'idCard'){
                    options.where['nric.idNumber'] = { 'contains': kycNumber || ''   }
                }
                if(kycType == 'electoral'){
                    options.where['electoral.idNumber'] = { 'contains': kycNumber || ''   }
                }
                if(kycType == 'passport'){
                    options.where['passportInfo.passportNo'] = { 'contains': kycNumber || ''   }
                }
            }

            let userInfo = {};
            let count = await UserDocument.count(options).meta({ enableExperimentalDeepTargets: true })
            options.skip = skip
            options.limit = limit
            options.select = selectFields;
            let objDocuments = await UserDocument.find(options).sort('id DESC').meta({ enableExperimentalDeepTargets: true })

            let data = [];
            for (let item of objDocuments) {
                item.link = Config.data.AMAZONE_S3.subConfigs.LINK_URL.value ? Config.data.AMAZONE_S3.subConfigs.LINK_URL.value : "";
                // item.photo = Config.data.AMAZONE_S3.subConfigs.LINK_URL.value + item.photo
                item.userInfo = await Customer.findOne({ where: { id: item.user }, select: ['id', 'name', 'phone'] })
            }

            //for export data
            if (req.body.exportdata) {
                objDocuments.map(obj => {
                    obj.birthDate = moment(obj.birth).format('YYYY-MMM-DD');
                    obj.createdDate = moment(obj.createdAt).format('YYYY-MMM-DD HH:mm');
                    obj.approvedDate = moment(obj.statusChangedAt).format('YYYY-MMM-DD HH:mm');
                    obj.nricNo = obj.nric.code + "/" + obj.nric.name + "(" + obj.nric.type + ")" + obj.nric.number;
                    obj.link = Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value;
                });
                return { data: objDocuments };
            } else {
                return res.ok({ data: objDocuments, count: count });
            }
        } catch (error) {
            return res.serverError();
        }
    },

    /*
    * Description:    Get Detail Document
    * @since 19Mar2020
    * @author Dev04
    * @link  /admin/customer/detailDocument
    * @memberof -
    * @see  [relied on]
    */
    detailDocument: async (req, res) => {
        let { id } = req.body;
        if (!id) {
            return res.invalidParams();
        }

        let objData = await UserDocument.findOne({ id: id });
        let offers = await OfferFactory.find().select(['id', 'name']);
        if (objData) {
            objData.link = Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value;
            objData.customerInfo = await Customer.findOne({ id: objData.user }).select(['id', 'name', 'phone', 'birth', 'nric', 'type', 'gender', 'createdAt', 'updatedAt']);

        }
        offers.forEach(item => {
            if (item.id == objData.offerOld) {
                objData.offerOldName = item.name;
            }
            if (item.id == objData.offerNew) {
                objData.offerNewName = item.name;
            }
        })
        return res.ok({
            data: objData,
        });
    },

    /*
    * Description:    Get Device List By User
    * @since 17Mar2020
    * @author Dev04
    * @link  /admin/customer/listDeviceByUser
    * @memberof -
    * @see  [relied on]
    */

    listDeviceByUser: async (req, res) => {
        return await deviceCtrl.listDeviceByUser(req, res);
    },

    removeDevice: async (req, res) => {
        try {
            let { id, userId, note } = req.body;
            let { user, client } = req.info;
            if (!id || !user || !userId || !note) {
                return res.invalidParams();
            }

            let checkDevice = await Device.findOne({ id: id, 'user.id': userId }).meta({ enableExperimentalDeepTargets: true });
            if (!checkDevice) {
                return res.error({
                    err: 400,
                    message: "Device not found with this user. Please check params."
                });
            }
            let valueToUpdate = {
                user: {},
                firebaseToken: '',
                status: constant.STATUS.PENDING,
                lockedEvents: {},
                state: 'UNAUTHORIZED',
                stateChangedAt: new Date()
            }
            valueToUpdate.checksum = crypto.GenerateSignature({ input: Device.getChecksumData({ ...checkDevice, ...valueToUpdate }), key: configEnv.RSA_CHECKSUM_KEY })
            await Device.update({ id: id, 'user.id': userId }, valueToUpdate).meta({ enableExperimentalDeepTargets: true });

            try {
                let authQuery = { user: userId, status: "active", client: "customer" };
                let objAuth = await Auth.findOne(authQuery).select(["id", "lockedDevices"]);
                objAuth.lockedDevices[checkDevice.deviceId] = {};
                let lockedDevicesInfo = objAuth.lockedDevices;
                await Auth.updateOne(authQuery, { lockedDevices: lockedDevicesInfo });

            } catch (e) {
                console.log("@@@@@@##################Error Update Auth for LockedDevice.", e.message);
            }


            let lockedDeviceKeyData = {};
            lockedDeviceKeyData[`lockedDevices.${checkDevice.deviceId}`] = {};
            await Auth.update({ user: userId, client: "customer" }, { lockedDeviceKeyData });

            let objCustomer = {
                id: userId,
                deviceId: checkDevice.deviceId,
                client: 'customer'
            }

            let qParams = { user: userId, client: 'customer', deviceId: checkDevice.deviceId };
            let delToken = await Token.delete(qParams);
            let delRefreshToken = await RefreshToken.delete(qParams);
            pubsub.publish('DEL_FINGER_PRINT_ON_DEVICE', { user: objCustomer ? objCustomer : "" });


            let deviceHisParams = {
                action: "removed",
                refId: id,
                data: checkDevice,
                note: note,
                createdBy: {
                    id: user.id,
                    name: user.name,
                    phone: user.phone,
                    client: client.code,
                    role: user.role
                }
            }

            await DeviceHistory.create(deviceHisParams);
            log.logFile(req.info.client.code, 'removeDevice', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'removeDevice',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer remove Device for customer",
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
                    'statusCode': 200,
                    'data': {}
                }
            });
            return res.ok();
        } catch (err) {
            return res.serverError();
        }
    },



    /*
    * Description:    Get Transaction summary by Time
    * @since 17Mar2020
    * @author Dev04
    * @link  /admin/customer/txnSummaryByTime
    * @memberof -
    * @see  fnCustomerDetail [relied on]
    */
    txnSummaryByTime: async (req, res) => {
        let { id } = req.body;
        if (!id) {
            return res.invalidParams();
        }

        let objCustomer = await Customer.findOne({ id: id }).select(['id', 'name', 'phone']);
        objCustomer.txnByTime = await self.fnTxnSummaryByTimeData(id);
        return res.ok({
            data: objCustomer,
        });
    },

    /*
    * Description:    Get Customer Pockets
    * @since 16Mar2020
    * @author Dev04
    * @link  /admin/customer/customerPockets
    * @memberof -
    * @see  - [relied on]
    */
    customerPockets: async (req, res) => {
        let { userId, client } = req.body;
        if (!userId)
            return res.badRequest();

        try {
            let options = { where: { user: userId, client: client, isDefault: true } };
            Object.keys(options.where).forEach(key => { (options[key] == null || options[key] == "") && delete options[key] });

            let selectFields = ['id', 'user', 'phone', 'client', 'name', 'category', 'type', 'isDefault', 'balance', 'suspend', 'currency', 'status', 'transDate', 'createdAt', 'updatedAt'];
            let result = await Pocket.find(options).select(selectFields);
            result.forEach(el => { el.balance = Number(el.balance.toString()) });
            return res.ok({ data: result });

        } catch (err) {
            log.logFile('CustomerController', 'customerPockets', err.message);
            return res.serverError({ message: err.message });
        }

    },

    /*
    * Description:    qurey depend on count or data
    * @since 16Mar2020
    * @author Dev04
    * @link  -
    * @memberof -getTxnSummaryByService
    * @see  -common.getDateTimeFormat [relied on]
    */
    fnTxnSmrBySrvQuery: async (params, countOrData) => {
        let { id, startDate, endDate, status, service, skip, limit } = params;
        status = status ? status : "done";
        service = service || "";
        startDate = startDate ? startDate : moment().format();
        endDate = endDate ? endDate : moment().format();

        let query = [
            {
                '$match': {
                    'processedAt': {
                        "$gte": common.getDateTimeFormat(startDate, 'start'),
                        "$lte": common.getDateTimeFormat(endDate, 'end')
                    },
                    '$or': [
                        { 'sender.id': id },
                        { 'receiver.id': id }
                    ],
                    'status': status
                }
            },
            {
                '$group': {
                    '_id': '$service',
                    'count': { '$sum': 1 },
                    'totalAmount': { '$sum': '$origAmount' }
                }
            }
        ];

        if (service) {
            query[0]['$match'].service = service;
        }

        if (countOrData == 'count') {
            query.push({
                $group: {
                    _id: null, count: { $sum: 1 }
                }
            });
        } else {
            query.push(
                { "$sort": { "_id": -1 } },
                { "$skip": skip || 0 },
                { "$limit": limit || constant.NUM_LIST_ITEM }
            );
        }
        return query;
    },


    /*
    * Description:   Transaction Summary By Service
    * @since 16Mar2020
    * @author Dev04
    * @link  -
    * @memberof -getTxnSummaryByService
    * @see  -[relied on]
    */
    fnTxnSummaryByServiceData: async (params) => {
        let db = Transaction.getDatastore().manager;
        let dbcollection = db.collection(Transaction.tableName);
        let query = await self.fnTxnSmrBySrvQuery(params, 'data');

        let result = await dbcollection.aggregate(query).toArray();
        if (result.length > 0) {
            let promises = result.map(async (obj) => {
                let objService = await Service.findOne({ id: obj._id }).select(['id', 'name']);
                obj.serviceName = objService ? objService.name : "";
                return obj;
            })

            result = await Promise.all(promises);
        }
        return result;
    },


    /*
    * Description:   Count Data Only for Txn Summary By Service
    * @since 16Mar2020
    * @author Dev04
    * @link  -
    * @memberof -getTxnSummaryByService
    * @see  -[relied on]
    */
    fnTxnSummaryByServiceCount: async (params) => {
        let db = Transaction.getDatastore().manager;
        let dbcollection = db.collection(Transaction.tableName);
        let query = await self.fnTxnSmrBySrvQuery(params, 'count');
        let result = await dbcollection.aggregate(query).toArray();
        let count = result.length > 0 ? result[0].count : 0;
        return count;
    },

    /*
    * Description:   Transaction Summary By Service
    * @since 16Mar2020
    * @author Dev04
    * @link  -/admin/customer/getTxnSummaryByService
    * @memberof -
    * @see  -fnTxnSummaryByServiceData,fnTxnSummaryByServiceCount [relied on]
    */
    getTxnSummaryByService: async (req, res) => {
        let { id, startDate, endDate, status, service, skip, limit } = req.body;
        startDate = startDate ? startDate : moment().format();
        endDate = endDate ? endDate : moment().format();
        service = service || "";
        skip = skip || 0;
        limit = limit || constant.NUM_LIST_ITEM;

        if (!id) {
            return res.invalidParams();
        }
        let params = { id, startDate, endDate, status, service, skip, limit };
        let objData = await self.fnTxnSummaryByServiceData(params);
        let count = await self.fnTxnSummaryByServiceCount(params);
        return res.ok({
            data: objData,
            count
        });
    },

    exportCustomers: async (req, res) => {
        req.body.isExport = true;
        let { selectFields } = req.body;
        if (!selectFields) {
            return res.invalidParams();
        }
        log.logFile('officer', 'exportCustomers', 'SUCCESS', {
            "reqId": req.id,
            "type": "admin",
            "category": "operation",
            "action": 'exportCustomers',
            "date": new Date().toISOString(),
            "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
            "feature": "audit",
            "message": "officer export Customers",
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
                'statusCode': 200,
                'data': {}
            }
        });
        return self.getCustomerData(req, res);
    },


    findCustomer: (req, res) => {
        let { phone } = req.body;

        if (!phone)
            return res.badRequest();
        Customer.findOne({
            phone, status: { '!=': [constant.STATUS.INIT] }
        }).then(customer => {
            if (!customer)
                return res.notFound({ message: res.i18n('err_account_not_found') });

            Balance.findOne({ user: customer.id }).then(balance => {
                //let profile = common.filterPublicFields (req.info.client.code, user);
                customer.balance = balance.wallets[Config.data.LOCAL_CURRENCY.value].value;
                res.ok({ data: customer });
            })
          
        })
    },

    /**** For Admin
     * @author  Dev04
     * @function: recordCustomerHistory
     * @creator  : Dev04 CreatedDate-5Mar2020
     * @used_In :activeCustomer, lockCustomer, closedCustomer
    */
    recordCustomerHistory: async (objCustomer, modifyUser, action, remark = '') => {
        let statusData = {
            status: objCustomer.status,
            name: objCustomer.name,
            phone: objCustomer.phone,
            createdAt: objCustomer.createdAt
        };

        let historyData = {
            action: action,
            refId: objCustomer.id,
            data: action == CustomerHistory.ACTION.UPDATE ? objCustomer : statusData,
            note: remark,
            createdBy: modifyUser,
            createdAt: new Date()
        }

        //To Record CustomerHistory
        pubsub.publish('CUSTOMER_UPDATED', { data: historyData });
    },

    activeCustomer: async (req, res) => {
        try {
            let { cid, status } = req.body;
            let officer = req.info.user;

            if (!cid)
                return res.badRequest();

            let checkAccountStatus = await Customer.findOne({ id: cid, status: { nin: [Customer.STATUS.INIT, Customer.STATUS.CLOSED, status] } });
            if (!checkAccountStatus) {
                return res.error(respCode.get(res, respCode.ERR_ACTIVE_ACCOUNT));
            }

            let modifyUser = { id: officer.id, name: officer.name, roles: officer.roles };
            let valueToSet = {
                prevStatus: checkAccountStatus.status,
                status: status,
                actedBy: modifyUser,
                statusChangedAt: new Date(),
            }
            let valueAuth = {
                status: constant.STATUS.ACTIVE,
                unLockedAt: new Date(),
            }
            let actAuth = await Auth.update({ user: cid, client: 'customer' }, valueAuth);
            await Auth.updateOne({ user: cid, client: 'customer' }).set({ checksum: crypto.GenerateSignature({ input: Auth.getChecksumData(actAuth[0]), key: configEnv.RSA_CHECKSUM_KEY }) })
            await Pocket.update({ user: cid, client: 'customer' }, { status: Customer.STATUS.ACTIVE });
            let rs = await Customer.update({ id: cid }, valueToSet);
            if (rs.length)
                pubsub.publish('CUSTOMER_ACTIVATED', { customer: rs[0] })

            await self.recordCustomerHistory(rs[0], modifyUser, CustomerHistory.ACTION.CHANGE_STATUS, '');
            log.logFile('officer', 'activeCustomer', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'Active Customer',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer active Customer",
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
                    'statusCode': 200,
                    'data': {}
                }
            });
            res.ok({ data: rs[0] });
        } catch (err) {
            return res.serverError();
        }

    },

    lockCustomer: async (req, res) => {
        try {
            let { cid, status } = req.body;
            let officer = req.info.user;

            if (!cid)
                return res.badRequest();

            let checkAccountStatus = await Customer.findOne({ id: cid, status: Customer.STATUS.ACTIVE });
            if (!checkAccountStatus) {
                return res.error(respCode.get(res, respCode.ERR_LOCK_ACCOUNT));
            }
            let checkAuthStatus = await Auth.findOne({ user: cid, status: Customer.STATUS.ACTIVE });
            if (!checkAuthStatus)
                return res.error(respCode.get(res, respCode.ERR_LOCK_ACCOUNT));

            let modifyUser = { id: officer.id, name: officer.name, roles: officer.roles };
            let valueToSet = {
                status: status,
                actedBy: modifyUser,
                statusChangedAt: new Date(),
            }
            let valueAuth = {
                status: constant.STATUS.LOCKED,
                lockedAt: new Date(),
            }
            valueAuth.checksum = crypto.GenerateSignature({ input: Auth.getChecksumData({ ...checkAuthStatus, ...valueAuth }), key: configEnv.RSA_CHECKSUM_KEY })
            await Auth.update({ user: cid, client: 'customer' }, valueAuth);
            await Pocket.update({ user: cid, client: 'customer' }, { status: Customer.STATUS.LOCKED });

            let rs = await Customer.update({ id: cid }, valueToSet);
            if (rs.length)
                pubsub.publish('CUSTOMER_LOCKED', { customer: rs[0] })

            await self.recordCustomerHistory(rs[0], modifyUser, CustomerHistory.ACTION.CHANGE_STATUS, '');

            log.logFile('officer', 'lockCustomer', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'Lock Customer',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer lock Customer",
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
                    'statusCode': 200,
                    'data': {}
                }
            });
            return res.ok()

        } catch (err) {
            return res.serverError();
        }

    },

    // change status to suspend/CFR6/CFR7
    changeStatusOfCustomer: async (req, res) => {
        try {
            let { cid, status } = req.body;
            let officer = req.info.user;

            if (!cid)
                return res.badRequest();
            let checkAccountStatus = await Customer.findOne({ id: cid, status: { nin: [Customer.STATUS.INIT, Customer.STATUS.CLOSED, status] } });
            if (!checkAccountStatus) {
                return res.error(respCode.get(res, respCode.ERR_ACTIVE_ACCOUNT));
            }
            let modifyUser = { id: officer.id, name: officer.name, roles: officer.roles };
            let valueToSet = {
                prevStatus: checkAccountStatus.status,
                status,
                statusChangedBy: modifyUser,
                statusChangedAt: new Date(),
            }
            let valueAuth = {
                status
            }
            let actAuth = await Auth.update({ user: cid, client: 'customer' }, valueAuth);
            await Auth.updateOne({ user: cid, client: 'customer' }).set({ checksum: crypto.GenerateSignature({ input: Auth.getChecksumData(actAuth[0]), key: configEnv.RSA_CHECKSUM_KEY }) })
            await Pocket.update({ user: cid, client: 'customer' }, { status: status });
            let rs = await Customer.update({ id: cid }, valueToSet);
            if (rs.length)
                pubsub.publish('CHANGE_STATUS_CUSTOMER', { customer: rs[0] })

            await self.recordCustomerHistory(rs[0], modifyUser, CustomerHistory.ACTION.CHANGE_STATUS, '');
            log.logFile('officer', 'changeStatusOfCustomer', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'Change Status of Customer',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer change status of Customer",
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
                    'statusCode': 200,
                    'data': {}
                }
            });
            res.ok({ data: rs[0] });
        } catch (err) {
            return res.serverError();
        }

    },

    deleteCustomer: async (req, res) => {
        try {
            let { cid } = req.body;
            let officer = req.info.user;

            if (!cid)
                return res.badRequest();
            let checkExist = await Customer.findOne({ id: cid, status: Customer.STATUS.INIT });
            if (!checkExist) {
                return res.error(respCode.get(res, respCode.ERR_INIT_ACCOUNT));
            }
            await Auth.destroy({ user: cid, client: 'customer' })
            await Pocket.destroy({ user: cid, client: 'customer' })
            let rs = await Customer.destroy({ id: cid });
            pubsub.publish('CHANGE_STATUS_CUSTOMER', { customer: rs[0] })

            log.logFile('officer', 'deleteCustomer', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'Delete Customer',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer delete Customer",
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
                    'statusCode': 200,
                    'data': {}
                }
            });
            res.ok();
        } catch (err) {
            return res.serverError();
        }

    },

    /**** For Admin
     * @author  Dev04
     * @version: 1.0.1 add check pending cashcode
     * @creator  : Dev04 CreatedDate-4Mar2020
    */
    closedCustomer: async (req, res) => {
        let { id, remark } = req.body;
        let officer = req.info.user;

        if (!id)
            return res.badRequest();

        //check user status
        let user = await Customer.findOne({ id: id });
        if (!user || user.status == Customer.STATUS.CLOSED) {
            return res.error(respCode.get(res, respCode.NOT_FOUND));
        }

        //check pocket
        let objPockets = await Pocket.find({ user: id, client: "customer" });
        if (objPockets.length > 0) {
            let accountBalance = objPockets.reduce(function (sum, obj) { return sum + Number(obj.balance.toString()); }, 0);
            if (accountBalance > 0) {
                return res.error(respCode.get(res, respCode.DENIED_CLOSE_ACCOUNT));
            }
        }

        //check pending cashcode
        let cashcodes = await CashCode.getDatastore().manager.collection(CashCode.tableName).find({ 'sender.id': id, status: CashCode.STATUS.PENDING }).toArray();
        if (cashcodes && cashcodes.length > 0) {
            return res.error(respCode.get(res, respCode.DENIED_CLOSE_ACCOUNT_CASHCODE));
        }

        try {
            let modifyUser = { id: officer.id, name: officer.name, roles: officer.roles };
            let valueToSet = {
                status: Customer.STATUS.CLOSED,
                updatedBy: modifyUser,
                statusChangedAt: new Date(),
                globalStatus: Customer.STATUS.CLOSED + id
            }
            let valueToUpdate = {
                status: Customer.STATUS.CLOSED,
                statusChangedAt: new Date()

            }

            let updatedInfo = await Customer.update({ id: id }, valueToSet);
            let updated = await Auth.update({ user: id, client: 'customer' }, valueToUpdate);
            await Auth.updateOne({ user: id, client: 'customer' }).set({ checksum: crypto.GenerateSignature({ input: Auth.getChecksumData(updated[0]), key: configEnv.RSA_CHECKSUM_KEY }) })
            await Pocket.update({ user: id, client: 'customer' }, valueToUpdate);

            await self.recordCustomerHistory(updatedInfo[0], modifyUser, CustomerHistory.ACTION.CHANGE_STATUS, remark);

            log.logFile('officer', 'closedCustomer', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'Closed Customer',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer close account customer",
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
                    'statusCode': 200,
                    'data': {}
                }
            });
            return res.ok()
        } catch (err) {
            log.logFile('CustomerController', 'closedCustomer', err.message);
            return res.serverError({ message: err.message });
        }

    },

    /**** For Admin
     * @author  Dev04
     * @function: getCustomerHistory
     * @creator  : Dev04 CreatedDate-5Mar2020
    */
    getCustomerHistory: async (req, res) => {
        let { id, startDate, endDate, skip, limit } = req.body;
        if (!id) {
            return res.invalidParams()
        }

        let objCustomer = await Customer.findOne({ id: id }).select(['id', 'phone']);
        if (!objCustomer) {
            return res.invalidParams()
        }

        startDate = startDate || moment().startOf('year').format("YYYY-MM-DD");
        endDate = endDate || moment().endOf('day').format("YYYY-MM-DD");

        try {
            let options = {
                where: {
                    refId: id,
                    createdAt: { '>=': common.getDateTimeFormat(startDate, 'start'), '<=': common.getDateTimeFormat(endDate, 'end') }
                }
            }

            let count = await CustomerHistory.count(options);
            options.skip = skip || 0;
            options.limit = limit || -1;

            let objResult = await CustomerHistory.find(options).sort('id DESC');
            return res.ok({
                data: objResult,
                count: count
            })

        } catch (err) {

        }
    },

    addFavourite: (req, res) => {
        let { favourites } = req.body;
        let userModelType = req.info.client.code;
        let userModelID = req.info.user.id;
        let condition = { id: userModelID };
        // let favouritesJson = [];
        if (!favourites) {
            res.badRequest({ message: "Please Check Params." });
        }

        let srvSelectFields = ["id", "name", "code", "desc", "channel", "status"];
        let srvCondition = { id: favourites };
        Service.find({ select: srvSelectFields })
            .where(srvCondition)
            .then(objService => {
                let valueToSet = {
                    favourites: objService
                };
                if (objService.length < 1) {
                    let noSrvResponse = { err: 400, data: [], message: "favourites id list is wrong." };
                    return res.json(400, noSrvResponse)
                }
                sails.models[userModelType].update(condition, valueToSet).then(objResult => {
                    res.ok({ data: objResult[0] });
                });
            });
    },

    getFavourite: (req, res) => {
        let userModelType = req.info.client.code;
        let userModelID = req.info.user.id;
        let condition = { id: userModelID };
        let selectFields = ["id", "code", "phone", "name", "favourites"];
        sails.models[userModelType].find(condition, { select: selectFields }).then(objResult => {
            res.ok({ data: objResult[0] });
        });
    },
    // Dev01 edit 4/11 - upgrate sails 1.0
    getTransactionSummary: async (req, res) => {
        let { userId, skip, limit, startDate, endDate, service, status, code, sender, receiver } = req.body;
        skip = skip || 0;
        limit = limit || constant.NUM_LIST_ITEM;
        try {
            if (!userId)
                return res.badRequest();

            let processedAt = null;
            if (startDate) {
                processedAt = {
                    ">=": new Date(moment(startDate).startOf('day').format()),
                    "<=": new Date(moment(endDate).endOf('day').format())
                };
            }
            let options = {
                where: {
                    or: [{ 'sender.id': userId }, { 'receiver.id': userId }],
                    'sender.phone': { 'contains': sender || "" },
                    'receiver.phone': { 'contains': receiver || "" },
                    code: { 'contains': code || "" },
                }

            };
            if (service) {
                options.where.service = service;
            }
            if (processedAt) {
                options.where.processedAt = processedAt;
            }

            if (status && status.length > 0) {
                options.where.status = status;
            }

            Object.keys(options).forEach(key => { (options.where[key] == null || options.where[key] == "") && delete options.where[key] });
            let count = await Transaction.count(options.where).meta({ enableExperimentalDeepTargets: true });
            options.skip = skip
            options.limit = limit
            let result = await Transaction.find(options).meta({ enableExperimentalDeepTargets: true });
            res.ok({ data: result, count: count });
        } catch (err) {
            return res.serverError();
        }

    },
  
    createCustomer: async (req, res) => {
        let { user, client } = req.info;
        let result = await Customer.createCustomerGeneral(
            req.body, {
            id: user.id,
            name: user.name,
            phone: user.phone,
            client: client.code,
            roles: user.roles
        }, Customer.validateFields)
        if (result && result.err) {
            return res.error(result)
        }
        log.logFile('officer', 'createCustomer', 'SUCCESS', {
            "reqId": req.id,
            "type": "admin",
            "category": "operation",
            "action": 'Create Customer',
            "date": new Date().toISOString(),
            "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
            "feature": "audit",
            "message": "officer create Customer",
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
                'statusCode': 200,
                'data': { ...result }
            }
        });
        return res.ok(result)

    },

    /****
           * @author  Dev04
           * @function: updateCustomer
           * @creator  : Dev04: init function
            @edited1  Edit by Dev03 04/10/2019 
            @edited2 : 23Jan2020 Modify nricValue for NRIC New formats
            @edited3 : Dev04: 3Feb2020 Customer onBoard json format Modify
            @edited4  : Dev04: 4Apr2020 for KYC New_Old Nric and Passport
            @edited5  : Dev02: mofify code (9/4/2020)
     
        */

    updateCustomer: async (req, res) => {
        try {
            let { id, isChangeLivePhoto } = req.body;
            let { user, client } = req.info;
            if (!id) {
                return res.invalidParams();
            }
            let oldData = await Customer.findOne({ id: id });
            if (!oldData) {
                return res.error(respCode.get(res, respCode.ERR_CUSTOMER_NOT_EXITS));

            }
            if (oldData.status == constant.STATUS.INIT) {
                return res.error(respCode.get(res, respCode.ERR_CUSTOMER_REGISTERING));

            }
            let validateFields = Customer.validateUpdateFields
            if (!isChangeLivePhoto) {
                validateFields = validateFields.filter(i => !['portraitRight', 'portraitLeft'].includes(i.field))
            }
            let check = await validateData.validateInput(validateFields, req.body);
            if (check.status) {
                return res.error({
                    err: respCode.INVALID_PARAMS.err, message: check.message
                })
            }
            let modifyUser = { id: user.id, name: user.name, roles: user.roles, client: client.code };
            let valueToSet = common.mappingDataIntoObject(check.fields);
            valueToSet = common.processSpecialData(valueToSet);
            valueToSet = Object.assign({
                updatedBy: modifyUser, modifiedAt: new Date()
            }, valueToSet)

            if (valueToSet.kycType) {
                let validateUniqueKYC = await validateData.validateUniqueKYC(valueToSet.kycType, constant.CLIENT.CUSTOMER, { nric: valueToSet.nric, oldNric: valueToSet.oldNric, passport: valueToSet.passportInfo, electoral: valueToSet.electoral }, oldData);
                if (!validateUniqueKYC.status) {
                    return res.error({ message: validateUniqueKYC.errMessage });
                }
            }

            let QRcode = await common.createQRCode(oldData.id, null, constant.CLIENT.CUSTOMER);
            if (QRcode && QRcode.data) {
                valueToSet.qrcode = QRcode.data;
            }
            // dev 06 remove for code base
            // if (valueToSet.portrait && valueToSet.portraitLeft && valueToSet.portraitRight) {
            //     let livePhotoRs = await common.generateVideoV2(
            //         [
            //             valueToSet.portrait.substring(Config.data.AMAZONE_S3.subConfigs.BUCKET_FOLDER_UPLOADS.value.length + 1),
            //             valueToSet.portraitLeft.substring(Config.data.AMAZONE_S3.subConfigs.BUCKET_FOLDER_UPLOADS.value.length + 1),
            //             valueToSet.portraitRight.substring(Config.data.AMAZONE_S3.subConfigs.BUCKET_FOLDER_UPLOADS.value.length + 1)
            //         ],
            //         {
            //             accessKeyId: Config.data.AMAZONE_S3.subConfigs.ACCESS_KEY_ID_AMAZONE.value,
            //             secretAccessKey: Config.data.AMAZONE_S3.subConfigs.SECRET_ACCESS_KEY.value
            //         },
            //         Config.data.AMAZONE_S3.subConfigs.BUCKET_NAME.value,
            //         Config.data.AMAZONE_S3.subConfigs.BUCKET_NAME.value);
            //     if (!livePhotoRs || livePhotoRs.err !== 200) {
            //         return respCode.WRONG_PORTRAIT_PHOTO;
            //     }
            //     valueToSet.livePhoto = livePhotoRs.data
            // }
            let updated = await Customer.updateOne({ id: id }).set(valueToSet);
            if (!updated) {
                return res.error(respCode.get(res, respCode.ERR_CUSTOMER_NOT_EXITS));

            }
            updated.objectType = constant.CLIENT.CUSTOMER;
            await UserDocument.createDocumentAuto(updated, modifyUser, oldData);
            await self.recordCustomerHistory(updated, modifyUser, CustomerHistory.ACTION.UPDATE, '');


            log.logFile('officer', 'updateCustomer', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'updateCustomer',
                "date": new Date().toISOString(),
                "user": {
                    id: req.info.user.id,
                    email: req.info.user.email,
                    name: req.info.user.name,
                    roles: req.info.user.roles,
                    client: req.info.client.code,
                    deviceId: req.body.deviceId,
                    ip: req.ipSource
                },
                "feature": "audit",
                "message": "officer update CUSTOMER",
                "input": {
                    "headers": {
                        
                        clientip: req.headers.clientip,
                        ipSource: req.ipSource,
                       
                        'country': req.headers['cloudfront-viewer-country'] ? req.headers['cloudfront-viewer-country'] : "",
                        host: req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                    },
                    "body": { ...req.body }
                },
                "output": {
                    "statusCode": 200,
                    data: {}
                }
            });


            return res.ok(updated);
        } catch (err) {
            log.logFile('CustomerController', ' updateCustomer', err.message);
            return res.serverError({ message: err.message });
        }

    },

    resetPassword: async (req, res) => {
        let { user } = req.body;
        if (!user) {
            return res.invalidParams();
        }
        try {
            let objUser = await Customer.findOne({ id: user });
            if (!objUser) {
                return res.notFound()
            }
            let objAuth = await Auth.findOne({ user });
            if (!objAuth) {
                return res.notFound()
            }
            let regexRule = Config.data.PASSWORD_SETTING.subConfigs.PASSWORD_CUSTOMER_RULE.value;
            let timeExpire = moment().add(Config.data.PASSWORD_SETTING.subConfigs.PASS_TEMPORARY_TIME_EXPIRE_CUSTOMER.value || 3, 'minutes').add(30, 'seconds').toDate();
            let password = new RandExp(regexRule).gen();
            let hashPwd = auth.hashPassword(password);
            let params = {
                client: "customer",
                newpassword: password,
                user: objUser,
                expiredAt: moment(timeExpire).format("MMMM Do YYYY, h:mm:ss a")
            }

            let setValue = { password: hashPwd, askChangePwd: true, securityQuestion: {}, changedSecurityQuestionAt: new Date(), expiredAt: timeExpire };
            setValue.checksum = crypto.GenerateSignature({ input: Auth.getChecksumData({ ...objAuth, ...setValue }), key: configEnv.RSA_CHECKSUM_KEY })
            let updateAuth = await Auth.update({ user: user, client: "customer" }, setValue)
            if (updateAuth.length > 0) {
                mailController.sendPassword(params);
                log.logFile('officer', 'resetPassword', 'SUCCESS', {
                    "reqId": req.id,
                    "type": "admin",
                    "category": "operation",
                    "action": 'Reset Password',
                    "date": new Date().toISOString(),
                    "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                    "feature": "audit",
                    "message": "officer  resetPassword for customer",
                    "input": {
                        "headers": {
                            'clientip': req.headers.clientip,
                            'ipSource': req.ipSource,
                            'accept-language': req.headers['accept-language'],
                            'content-length': req.headers['content-length'],
                            'country': req.headers['cloudfront-viewer-country'] || undefined,
                            'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                        },
                        "body": { ...req.body, client: 'customer' }
                    },
                    "output": {
                        'statusCode': 200,
                        'data': {}
                    }
                });
                return res.ok();
            }
            else {
                return res.error(respCode.get(res, respCode.RESET_PASSWORD_FAILED));
            }
        } catch (err) {
            log.logFile('CustomerController', ' resetPassword', err.message);
            return res.serverError({ message: err.message });
        }

    },


    releasedState: (req, res) => {
        let { id } = req.body;
        let officer = req.info.user;

        if (!id)
            return res.badRequest();

        let valueToSet = {
            state: "released",
            actedBy: { id: officer.id, name: officer.name, roles: officer.roles },
            statusChangedAt: new Date(),
        }

        Customer.update({ id: id }, valueToSet).then(objResult => {
            res.ok({ data: objResult[0] });
            log.logFile('officer', 'releasedState', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'releasedState',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer releasedState customer",
                "input": {
                    "headers": {
                        'clientip': req.headers.clientip,
                        'ipSource': req.ipSource,
                        'accept-language': req.headers['accept-language'],
                        'content-length': req.headers['content-length'],
                        'country': req.headers['cloudfront-viewer-country'] || undefined,
                        'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                    },
                    "body": { ...req.body, client: 'customer' }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });
            return
        }, err => {
            res.serverError({ message: err.message });
        })
    },

    listBankAccountsByUser: async (req, res) => {
        let { userId, startDate, endDate, search, status, state, skip, limit } = req.body;
        if (!userId)
            return res.badRequest();
        try {
            let options = { where: { user: userId, status: { '!=': BankAccount.STATUS.DELETED } } }
            if (startDate && endDate) {
                options.where.createdAt = { '>=': common.getDateTimeFormat(startDate, 'start'), '<=': common.getDateTimeFormat(endDate, 'end') }
            }

            if (status) {
                options.where.status = status;
            }

            if (state) {
                options.where.state = state;
            }

            if (search) {
                options.where.or = [
                    { accountName: { 'like': '%' + search + '%' } },
                    { accountNoShowed: { 'like': '%' + search + '%' } },
                ]
            }

            let count = await BankAccount.count(options);
            options.skip = skip || 0;
            options.limit = limit || constant.NUM_LIST_ITEM;
            BankAccount.find(options).then(async (objBankAccounts) => {
                if (objBankAccounts) {
                    let finalArray = objBankAccounts.map(async (bankAccount) => {
                        let objBank = await Bank.findOne({ id: bankAccount.refBank });
                        bankAccount.bankName = objBank ? objBank.bankName : "";
                        bankAccount.accountNumber = crypto.decrypt(bankAccount.accountNo)
                        bankAccount.logo = objBank && objBank.logo ? Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value + objBank.logo : "";
                        return bankAccount;
                    });
                    const result = await Promise.all(finalArray);
                    res.ok({ data: result, count });
                }
            }, err => {
                res.serverError({ message: err.message });
            })
        } catch (err) {
            res.serverError({ message: err.message });
        }

    },


    listPocketsByUser: async (req, res) => {
        let { userId, client, startDate, endDate, status, skip, limit } = req.body;
        if (!userId)
            return res.badRequest();

        try {
            let options = { where: { user: userId, client: client } };
            if (startDate || endDate) {
                let checkCreatedDate = validateData.validateFilterRequest("POCKET_FILTER", req)
                startDate = checkCreatedDate.startDate
                endDate = checkCreatedDate.endDate
                options.where.createdAt = { '>=': common.getDateTimeFormat(startDate, 'start'), '<=': common.getDateTimeFormat(endDate, 'end') }
            }
            if (status) {
                options.where.status = status;
            }
            let selectFields = ['id', 'user', 'phone', 'client', 'name', 'category', 'type', 'isDefault', 'balance', 'suspend', 'currency', 'status', 'transDate', 'createdAt', 'updatedAt'];
            let count = await Pocket.count(options);
            options.skip = skip || 0;
            options.limit = limit || constant.NUM_LIST_ITEM;
            let objPocket = await Pocket.find(options).select(selectFields);
            objPocket.forEach(el => { el.balance = Number(el.balance.toString()) });
            return res.ok({ data: objPocket, count });

        } catch (err) {
            log.logFile('MerchantController', ' createSubMerchant', err.message);
            return res.serverError({ message: err.message });
        }
    },

    uploadCustomer: (req, res) => {
        let user = req.info.user
        try {
            if(!req?.files?.file) return res.invalidParams()
            let check = common.validateFileData(req.files.file);
            if (!check) {
                return res.invalidParams()
            }
            let fileName = (req.files.file) ? req.files.file.name : ""
            common.uploadFile(req.files.file).then(async s3ImageObj => {
                console.log('s3ImageObj', s3ImageObj)
                if (!s3ImageObj || !s3ImageObj.all || !s3ImageObj.all.Key || !s3ImageObj.all.Bucket) {
                    return res.error(respCode.get(res, respCode.UPLOAD_FILE_ERR));
                }
                console.log('s3ImageObj', s3ImageObj)
                let options = {
                    type: TaskQueue.TYPE.FILE,
                    meta: { bucket: s3ImageObj.all.Bucket, key: s3ImageObj.all.key, fileName: fileName },
                    status: TaskQueue.STATUS.PENDING,
                    timeout: 20000,
                    funcName: TaskQueue.FUNC.UPLOADCUSTOMER,
                    models: 'TaskQueue',
                    uploadFor: TaskQueue.UPLOAD_FOR.CUSTOMER,
                    createdBy: { name: user.name, phone: user.phone, email: user.email, client: 'officer' }

                }
                let file = await common.getObjectFromStorage({Bucket: s3ImageObj.all.Bucket, Key:s3ImageObj.all.key});

                let buffers = [];

                file.on('data', function (data) {
                    buffers.push(data);
                });

                file.on('end', async function () {
                    let buffer = Buffer.concat(buffers);
                    let workbook = xlsx.parse(buffer);
                    let worksheet = workbook[0]
                    if (Config.data.FILE_UPLOAD_SETTING.subConfigs.MAX_ROWS_UPLOAD.value < worksheet.data.length) {
                        options.status = TaskQueue.STATUS.FAIL
                        await TaskQueue.create(options)
                        return res.error(respCode.get(res, respCode.UPLOAD_FILE_TO_MAX));
                    } else {
                        await TaskQueue.create(options)
                        TaskQueue.getJobToPerform();
                        log.logFile('officer', 'uploadCustomer', 'SUCCESS', {
                            "reqId": req.id,
                            "type": "admin",
                            "category": "operation",
                            "action": 'uploadCustomer',
                            "date": new Date().toISOString(),
                            "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                            "feature": "audit",
                            "message": "officer upload Customer",
                            "input": {
                                "headers": {
                                    'clientip': req.headers.clientip,
                                    'ipSource': req.ipSource,
                                    'accept-language': req.headers['accept-language'],
                                    'content-length': req.headers['content-length'],
                                    'country': req.headers['cloudfront-viewer-country'] || undefined,
                                    'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                                },
                                "body": { ...req.body, client: 'customer' }
                            },
                            "output": {
                                'statusCode': 200,
                                'data': {}
                            }
                        });
                        return res.error(respCode.get(res, respCode.UPLOAD_FILE_SUCCESS));
                    }

                })
            }, err => {
                return res.error(respCode.get(res, respCode.UPLOAD_FILE_ERR));
            })
        } catch (err) {
            return res.serverError({ message: err.message });
        }

    },
    changeOffer: async (req, res) => {
        try {
            let { offer, userId, note } = req.body;
            let { user, client } = req.info;

            if (!offer || !userId || !note || !user)
                return res.invalidParams();
            let change = await Customer.updateOne({ id: userId, status: { '!=': [constant.STATUS.INIT, constant.STATUS.CLOSED] } }).set({ offer: offer, note, updatedBy: { id: user.id, code: user.code, phone: user.phone, name: user.name, client: client.code } });
            if (change) {
                await self.recordCustomerHistory(change, { id: user.id, code: user.code, phone: user.phone, name: user.name, client: client.code }, CustomerHistory.ACTION.CHANGE_OFFER, note);

                log.logFile(req.info.client.code, 'changeOffer', 'SUCCESS', {
                    "reqId": req.id,
                    "type": "admin",
                    "category": "operation",
                    "action": 'Change Offer',
                    "date": new Date().toISOString(),
                    "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                    "feature": "audit",
                    "message": "officer changeOffer for customer",
                    "input": {
                        "headers": {
                            'clientip': req.headers.clientip,
                            'ipSource': req.ipSource,
                            'accept-language': req.headers['accept-language'],
                            'content-length': req.headers['content-length'],
                            'country': req.headers['cloudfront-viewer-country'] || undefined,
                            'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                        },
                        "body": { ...req.body, client: 'customer' }
                    },
                    "output": {
                        'statusCode': 200,
                        'data': {}
                    }
                });

                return res.ok();
            }
            else {
                return res.error(respCode.get(res, respCode.ERR_CHANGE_OFFER));
            }

        } catch (err) {
            log.logFile('CustomerController', 'changeOffer', err.stack);
            return res.serverError({ message: err.message });
        }
    },

    getOfferCustomer: async (req, res) => {
        try {
            let result = await OfferFactory.find({ role: 'customer', isDeleted: false }).select(['id', 'name']);
            return res.ok({ data: result });
        } catch (err) {
            log.logFile('OfferFactoryController', 'getOfferFactory', err.stack);
            return res.serverError();
        }

    },

    fnUpdateAdvanceConfig: async (req, res) => {
        try {
            let { id, type, n } = req.body;
            if (!id || !type || ['internal', 'external'].indexOf(type) == -1) return res.invalidParams();
            if (type == 'internal' && !n) return res.invalidParams();

            let info = await Customer.findOne({ id });
            if (!info) return res.notFound();

            await Customer.updateOne({ id }).set({ accountType: { type, n: n && Number(n) || '' } });
            log.logFile('officer', 'UpdateAdvanceConfig', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'UpdateAdvanceConfig',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer Update Advance Config for customer",
                "input": {
                    "headers": {
                        'clientip': req.headers.clientip,
                        'ipSource': req.ipSource,
                        'accept-language': req.headers['accept-language'],
                        'content-length': req.headers['content-length'],
                        'country': req.headers['cloudfront-viewer-country'] || undefined,
                        'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                    },
                    "body": { ...req.body, client: 'customer' }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });
            return res.ok();
        } catch (error) {
            log.logFile('CustomerController', 'fnUpdateAdvanceConfig', 'ERROR', err.stack);
            return res.serverError();
        }
    },

    importCustomer: async (req, res) => {
        let user = req.info.user
        let { importType } = req.body;
        try {
            if (req.files && req.files.file) {
                let check = common.validateFileData(req.files.file);
                if (!check) {
                    return res.invalidParams()
                }
                let funcName = importType && importType == 'update' ? 'bulkEditCustomer' : 'importCustomer'
                let options = {
                    funcName: funcName,
                    models: "customer",
                    uploadFor: "customer",
                    configName: "CUSTOMER",
                    user, file: req.files.file, fileName: (req.files.file) ? req.files.file.name : "",
                    cronjobEvent: {
                        className: 'customer',
                        cronjobFunc: funcName
                    }
                }
                let result = await TaskQueue.importFile(options);
                if (result.err || result.errorCode) {
                    return res.error(result)
                } else {

                    log.logFile('officer', 'importCustomer', 'SUCCESS', {
                        "reqId": req.id,
                        "type": "admin",
                        "category": "operation",
                        "action": 'Import Customer',
                        "date": new Date().toISOString(),
                        "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                        "feature": "audit",
                        "message": "officer import Customer",
                        "input": {
                            "headers": {
                                'clientip': req.headers.clientip,
                                'ipSource': req.ipSource,
                                'accept-language': req.headers['accept-language'],
                                'content-length': req.headers['content-length'],
                                'country': req.headers['cloudfront-viewer-country'] || undefined,
                                'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                            },
                            "body": { ...req.body, client: 'customer' }
                        },
                        "output": {
                            'statusCode': 200,
                            'data': {}
                        }
                    });
                    return res.ok({ data: result })

                }

            }
            return res.invalidParams()
        } catch (err) {
            log.logFile('AgentController', ' importAgent', err.message);
            return res.serverError();
        }

    },


    getListImport: async (req, res) => {
        try {
            let { skip, limit, text } = req.body;
            let result = await TaskQueue.getListImport({ skip, limit, text, type: 'file', funcName: ['importCustomer', 'bulkEditCustomer', 'changeCustomerOffer'] });

            log.logFile('officer', 'getListImport', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'Get List Import',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer getListImport customer",
                "input": {
                    "headers": {
                        'clientip': req.headers.clientip,
                        'ipSource': req.ipSource,
                        'accept-language': req.headers['accept-language'],
                        'content-length': req.headers['content-length'],
                        'country': req.headers['cloudfront-viewer-country'] || undefined,
                        'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                    },
                    "body": { ...req.body, client: 'customer' }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });

            return res.ok(result);

        } catch (err) {
            log.logFile('CustomerController', 'getListImport', err.stack);
            return res.serverError();
        }

    },
    getDetailImport: async (req, res) => {
        try {
            let { parent } = req.body;
            if (!parent) {
                return res.invalidParams()
            }
            req.body.models = 'customer'
            req.body.exportClient = 'CUSTOMER'
            return await TaskQueue.getDetailImport(req, res);
        } catch (err) {
            log.logFile('CustomerController', 'getDetailImport', err.stack);
            return res.serverError();
        }

    },

    changeOfferByBatch: async (req, res) => {
        let user = req.info.user;
        let { offerId } = req.body;
        if (!offerId) return res.invalidParams();
        try {
            if (req.files && req.files.file) {
                let check = common.validateFileData(req.files.file);
                if (!check) {
                    return res.invalidParams()
                }
                let options = {
                    funcName: TaskQueue.FUNC.CHANGECUSTOMEROFFER,
                    models: "customer",
                    uploadFor: "customer",
                    configName: "CUSTOMER",
                    subFieldName: 'changeOfferFields',
                    user, file: req.files.file, fileName: (req.files.file) ? req.files.file.name : "",
                    cronjobEvent: {
                        className: 'customer',
                        cronjobFunc: TaskQueue.FUNC.CHANGECUSTOMEROFFER
                    }, offerId
                }
                let result = await TaskQueue.importFile(options);
                if (result.err || result.errorCode) {
                    return res.error(result)
                } else {
                    log.logFile('officer', 'changeOfferByBatch', 'SUCCESS', {
                        "reqId": req.id,
                        "type": "admin",
                        "category": "operation",
                        "action": 'Change Offer By Batch',
                        "date": new Date().toISOString(),
                        "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                        "feature": "audit",
                        "message": "officer change Offer By Batch customer",
                        "input": {
                            "headers": {
                                'clientip': req.headers.clientip,
                                'ipSource': req.ipSource,
                                'accept-language': req.headers['accept-language'],
                                'content-length': req.headers['content-length'],
                                'country': req.headers['cloudfront-viewer-country'] || undefined,
                                'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                            },
                            "body": { ...req.body, client: 'customer' }
                        },
                        "output": {
                            'statusCode': 200,
                            'data': { ...result }
                        }
                    });
                    return res.ok({ data: result })
                }
            }
            res.invalidParams()
        } catch (err) {
            log.logFile('CustomerController', 'changeOfferByBatch', 'ERROR', err.stack);
            res.serverError();
        }
    },

    dynamicScreen: async (req, res) => {
        try {
            let { screen } = req.body
            let responsefields = Config.data.CONFIG_QRCODE.subConfigs.RESPONSE_FIELD.value[screen].FIELD
            let display = common.mappingDataFromObject(req.body, JSON.parse(JSON.stringify(responsefields)));

            return res.ok({ data: display })
        } catch (error) {
            return res.serverError();
        }
    },

    inquiryUser: async (req, res) => {
        try {
            let { promptpayId, deviceId } = req.body
            let { user, client } = req.info;
            user.client = client.code;
            if (!promptpayId) return res.error(respCode.INVALID_PARAMS)
            let query = {
                where: {
                    or: [
                        { phone: promptpayId },
                        { citizenId: promptpayId }
                    ],
                    status: 'active'
                },
            }
            let customer = await Customer.findOne(query)
            if (!customer) {
                return res.error(respCode.ERR_CUSTOMER_NOT_FOUND)
            }
            let data = {
                deviceId,
                promptpayId,
                title: 'PromptPay ID',
                senderClient: user.client,
                senderPhone: user.phone,
                walletId: customer.walletId,
                walletName: customer.name,
                channelId: '06',
                proxyType: 'MSISDN',
                proxyValue: customer.phone
            }

            let responsefields = Config.data.CONFIG_QRCODE.subConfigs.RESPONSE_FIELD.value.PROMPTPAYOUTONUS.FIELD
            let display = common.mappingDataFromObject(data, JSON.parse(JSON.stringify(responsefields)));

            return res.ok({ err: 0, data: display })
        } catch (error) {
            return res.serverError();
        }
    }
};
