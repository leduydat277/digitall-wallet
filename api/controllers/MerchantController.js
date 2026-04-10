/**
 * MerchantController
 *
 * @description :: Server-side logic for managing merchants
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */
const geolib = require('geolib');
const mailController = require('./Core/MailController.js');
let moment = require('moment')
let xlsx = require('node-xlsx')
let RandExp = require('randexp')
let deviceCtrl = require('./Core/DeviceController.js');
const { ObjectId } = require('mongodb');

let self = module.exports = {


    // for Admin Onboard Merchant List
    // Edit By Dev04 3Feb2020 Customer onBoard json format Modify
    getMerchants: async (req, res) => {
        let { search, skip, limit, id, isSubMerchant } = req.body;
        try {
            skip = skip || 0;
            limit = limit || constant.NUM_LIST_ITEM;
            let selectFields = ['id', 'code', 'name', 'type', 'phone'];

            let options = {};
            if (id) {
                options.id = id;
            }

            if (isSubMerchant == true || isSubMerchant == false) {
                options.isSubMerchant = isSubMerchant;
            }

            if (search) {
                options.or = [
                    {
                        phone: { contains: search }
                    },
                    {
                        name: { contains: search }
                    },
                ]
            }

            let objMerchants = await Merchant.find({ select: selectFields, skip, limit }).where(options);
            return res.ok({ data: objMerchants })

        } catch (err) {
            log.logFile('MerchantController', ' getMerchants', err.message);
            return res.serverError();
        }

    },

    createMerchant: async (req, res) => {
        let { user, client } = req.info;

        let db = Merchant.getDatastore().manager;
        let collection = db.collection(Merchant.tableName);

        switch (req.body.kycType) {
            case 'passport': {
                const passportNoExisted = await collection.findOne({
                    'passportInfo.passportNo': req.body.passportInfo?.passportNo,
                });
                if (passportNoExisted) {
                    return res.error(respCode.PASSPORT_EXISTING);
                }
                break;
            }

            case 'idCard': {
                const nirIdNumberExisted = await collection.findOne({
                    'nric.idNumber': req.body.nric?.idNumber,
                });
                if (nirIdNumberExisted) {
                    return res.error(respCode.IDCARD_EXISTING);
                }
                break;
            }

            case 'electoral': {
                const electoralIdNumberExisted = await collection.findOne({
                    'electoral.idNumber': req.body.electoral?.idNumber,
                });
                if (electoralIdNumberExisted) {
                    return res.error(respCode.ELECTION_EXISTING);
                }
                break;
            }

            default:
                break;
        }

        let result = await Merchant.createMerchantGeneral(
            req.body, {
            id: user.id,
            name: user.name,
            phone: user.phone,
            client: client.code,
            roles: user.roles
        }, Merchant.validateFields)
        if (result && result.err) {
            return res.error(result)
        }

        log.logFile('officer', 'createMerchant', 'SUCCESS', {
            "reqId": req.id,
            "type": "admin",
            "category": "operation",
            "action": 'Create Merchant',
            "date": new Date().toISOString(),
            "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
            "feature": "audit",
            "message": "officer createMerchant",
            "input": {
                "headers": {
                    'clientip': req.headers.clientip,
                    'ipSource': req.ipSource,
                    'accept-language': req.headers['accept-language'],
                    'content-length': req.headers['content-length'],
                    'country': req.headers['cloudfront-viewer-country'] || undefined,
                    'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                },
                "body": { ...req.body, client: 'merchant' }
            },
            "output": {
                'statusCode': 200,
                'data': {}
            }
        });

        return res.ok(result)

    },
    /**** For Admin
         * @author  Dev03
         * @function:createSubMerchant
         * @creator  : Dev03: init function
         * @editor1 : Dev02: 08/05/2020 Change format Code. Use pineline
         * @editor2 : Dev02: Add some new fields for submerchant

      */

    createSubMerchant: async (req, res) => {
        let { user, client } = req.info;
        let result = await Merchant.createSubMerchantGeneral(
            req.body, {
            id: user.id,
            name: user.name,
            phone: user.phone,
            client: client.code,
            roles: user.roles
        }, Merchant.validateSubFields)
        if (result && result.err) {
            return res.error(result)
        }

        log.logFile('officer', 'createSubMerchant', 'SUCCESS', {
            "reqId": req.id,
            "type": "admin",
            "category": "operation",
            "action": 'createSubMerchant',
            "date": new Date().toISOString(),
            "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
            "feature": "audit",
            "message": "officer createSubMerchant",
            "input": {
                "headers": {
                    'clientip': req.headers.clientip,
                    'ipSource': req.ipSource,
                    'accept-language': req.headers['accept-language'],
                    'content-length': req.headers['content-length'],
                    'country': req.headers['cloudfront-viewer-country'] || undefined,
                    'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                },
                "body": { ...req.body, client: 'merchant' }
            },
            "output": {
                'statusCode': 200,
                'data': {}
            }
        });
        return res.ok(result)

    },

    updateMerchant: async (req, res) => {
        try {
            let { id } = req.body;
            let { user, client } = req.info;
            if (!id) {
                return res.invalidParams();
            }
            let check = await validateData.validateInput(Merchant.validateUpdateFields, req.body);
            if (check.status) {
                return res.error({
                    err: respCode.INVALID_PARAMS.err, message: check.message
                })
            }
            let valueToSet = common.mappingDataIntoObject(check.fields);
            valueToSet = common.processSpecialData(valueToSet);
            if (valueToSet.kycType) {
                let validateUniqueKYC = await validateData.validateUniqueKYC(valueToSet.kycType, constant.CLIENT.MERCHANT, { nric: valueToSet.nric, oldNric: valueToSet.oldNric, passport: valueToSet.passportInfo, electoral: valueToSet.electoral }, { id: id, type: valueToSet.type || 'merchant' });
                if (!validateUniqueKYC.status) {
                    return res.error({ message: validateUniqueKYC.errMessage });
                }
            }
            valueToSet = Object.assign({
                updatedBy: { id: user.id, name: user.name, roles: user.roles, client: client.code }, modifiedAt: new Date()
            }, valueToSet)

            let db = Merchant.getDatastore().manager;
            let collection = db.collection(Merchant.tableName);

            const passportNoExisted = await collection.findOne({
                'passportInfo.passportNo': valueToSet.passportInfo.passportNo,
                _id: { $ne: ObjectId(id) }
            });

            if (passportNoExisted) {
                return res.error(respCode.PASSPORT_EXISTING);
            }
            let rs = await Merchant.updateOne({ id: id }).set(valueToSet);
            if (!rs) {
                return res.json(respCode.ERR_MERCHANT_NOT_EXITS);

            }

            let objShop = await Shop.updateDefaultShop(rs);
            if (objShop.qrcode) {
                await Merchant.updateOne({ id: rs.id }).set({ qrcode: objShop.qrcode });
            }
            await MerchantStatistic.handleMerchantUpdated(rs);

            await Merchant.recordMerchantHistory(rs, valueToSet.updatedBy, MerchantHistory.ACTION.UPDATE, null);
            return res.ok(rs);
        } catch (err) {
            log.logFile('MerchantController', ' updateMerchant', err.message);
            return res.serverError({ message: err.message });
        }

    },

    updateSubMerchant: async (req, res) => {
        try {
            let { id } = req.body;
            let { user, client } = req.info;
            if (!id) {
                return res.invalidParams();
            }
            let check = await validateData.validateInput(Merchant.validateUpdateSubFields, req.body);
            if (check.status) {
                return res.error({
                    err: respCode.INVALID_PARAMS.err, message: check.message
                })
            }
            let checkExist = await Merchant.findOne({ id: id, isSubMerchant: 1 });
            if (!checkExist) {
                return res.invalidParams();
            }
            let valueToSet = common.mappingDataIntoObject(check.fields);
            if (valueToSet.kycType) {
                let validateUniqueKYC = await validateData.validateUniqueKYC(valueToSet.kycType, constant.CLIENT.MERCHANT, { nric: valueToSet.nric, oldNric: valueToSet.oldNric, passport: valueToSet.passportInfo, electoral: valueToSet.electoral }, { id: "", type: valueToSet.type || 'merchant' }, constant.CLIENT.MERCHANT, true);
                if (!validateUniqueKYC.status) {
                    return res.error({ message: validateUniqueKYC.errMessage });
                }
            }
            valueToSet = Object.assign({
                updatedBy: { id: user.id, name: user.name, roles: user.roles, client: client.code }, modifiedAt: new Date()
            }, valueToSet)
            let rs = await Merchant.updateOne({ id: id }).set(valueToSet);
            if (!rs) {
                return res.json(respCode.ERR_MERCHANT_NOT_EXITS);

            }
            let QRcode = await common.createQRCode(rs.owner, rs, 'merchant')
            let qrcodeImage = {}
            if (QRcode.data) {
                qrcodeImage = await Merchant.generateQRImage({ merchant: { id: rs.id, name: rs.name, qrcode: QRcode.data, phone: rs?.owner?.phone || '' } });
            }
            await Merchant.updateOne({ id: rs.id }).set({ qrcode: QRcode.data, qrcodeImage: qrcodeImage.all && qrcodeImage.all.Location || '' });

            if (!checkExist.owner || checkExist.owner.id != rs.owner.id) {
                await Auth.updateOne({ user: rs.id, code: rs.code }).set({ owner: rs.owner });
            }
            await MerchantStatistic.handleMerchantUpdated(rs);

            await Merchant.recordMerchantHistory(rs, valueToSet.updatedBy, MerchantHistory.ACTION.UPDATE, null);


            log.logFile('officer', 'updateSubMerchant', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'updateSubMerchant',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer updateSubMerchant",
                "input": {
                    "headers": {
                        'clientip': req.headers.clientip,
                        'ipSource': req.ipSource,
                        'accept-language': req.headers['accept-language'],
                        'content-length': req.headers['content-length'],
                        'country': req.headers['cloudfront-viewer-country'] || undefined,
                        'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                    },
                    "body": { ...req.body, client: 'merchant' }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });

            return res.ok(rs);
        } catch (err) {
            log.logFile('MerchantController', ' updateMerchant', err.message);
            return res.serverError({ message: err.message });
        }

    },


    apiSetupMerchant: async (req, res) => {
        let { id, callbackUrl, encryptionKey, redirectUrl } = req.body;
        if (!id || !callbackUrl || !encryptionKey)
            return res.invalidParams();

        try {
            let valueToSet = {
                callbackUrl,
                encryptionKey,
                redirectUrl
            };
            await Merchant.update({ id: id }, valueToSet);


            log.logFile('officer', 'apiSetupMerchant', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'Api Setup Merchant',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer apiSetupMerchant",
                "input": {
                    "headers": {
                        'clientip': req.headers.clientip,
                        'ipSource': req.ipSource,
                        'accept-language': req.headers['accept-language'],
                        'content-length': req.headers['content-length'],
                        'country': req.headers['cloudfront-viewer-country'] || undefined,
                        'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                    },
                    "body": { ...req.body, client: 'merchant' }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });

            res.ok({ data: "API Setup updated." });
        } catch (err) {
            return res.serverError({ message: err.message });
        }
    },

    getMerchantsData: async (req, res) => {
        let { isExport, ownerPhone, ownerCode, method, clientReport, selectRecords, selectFields, isSubMerchant, merchant3rdPt, skip, limit, phone2, contactNumber, maritalStatus, fatherName, motherName, ownerName, code, name, phone, email, type, offer, mcc, roles, status, state, activatedDate, startDate, endDate, kycType, nric = {}, passportInfo = {}, electoral = {}, tinNumber, staffReferral, fromModificationDate, toModificationDate } = req.body;
        let { user, client } = req.info;

        try {
            if (selectRecords && !Array.isArray(selectRecords)) {
                return res.invalidParams();
            }
            let options = {
                where: {
                }
            }
            if (selectRecords && selectRecords.length > 0) {
                options = { id: selectRecords }
            } else {
                if (roles) roles = typeof roles === 'string' ? JSON.parse(roles) : roles;
                if (status) status = typeof status === 'string' ? JSON.parse(status) : status;

                if (code) {
                    options.where.code = code
                }
                if (isSubMerchant == true || isSubMerchant == false) {
                    options.where.isSubMerchant = isSubMerchant;
                }
                if (ownerPhone) {
                    options.where["owner.phone"] = ownerPhone;
                }
                if (ownerCode) {
                    options.where["owner.code"] = ownerCode;

                }

                if (merchant3rdPt == 'merchant' || merchant3rdPt == 'thirdparty') {
                    options.where.type = merchant3rdPt;
                }
                if (name) {
                    options.where.name = { contains: name }
                }
                if (phone) {
                    options.where.phone = { contains: phone }
                }
                if (email) {
                    options.where.email = { contains: email }
                }
                if (roles) {
                    options.where.roles = roles
                }
                if (type) {
                    options.where.type = type
                }
                if (offer) {
                    options.where.offer = offer
                }
                if (status) {
                    options.where.status = status
                }
                if (state) {
                    options.where.state = state
                }
                if (startDate && endDate) {
                    options.where.createdAt = { '>=': common.getDateTimeFormat(startDate, 'start'), '<=': common.getDateTimeFormat(endDate, 'end') }
                }
                if (activatedDate) {
                    options.where.updatedAt = { '>=': common.getDateTimeFormat(activatedDate, 'start'), '<=': common.getDateTimeFormat(activatedDate, 'end') }
                }
                if (kycType && kycType.length) {
                    options.where.kycType = kycType
                }
                if (fromModificationDate && toModificationDate) {
                    options.where.updatedAt = { '>=': common.getDateTimeFormat(fromModificationDate, 'start'), '<=': common.getDateTimeFormat(toModificationDate, 'end') }
                }

                if (mcc) {
                    options.where["mcc.id"] = mcc;
                }

                if (fatherName) {
                    options.where["ownerInfo.fatherName"] = { contains: fatherName };

                }
                if (motherName) {
                    options.where["ownerInfo.motherName"] = { contains: motherName };

                }
                if (ownerName) {
                    options.where.ownerName = { contains: ownerName }
                }
                if (maritalStatus) {
                    options.where.maritalStatus = maritalStatus;
                }
                if (phone2) {
                    options.where.phone2 = { contains: phone2 };
                }
                if (contactNumber) {
                    options.where.contactNumber = { contains: contactNumber };
                }
                if (nric.idNumber) {
                    options.where['nric.idNumber'] = nric.idNumber

                }
                if (nric.oldNric) {
                    options.where.oldNric = nric.oldNric
                }
                if (passportInfo.countryCode) options.where['passportInfo.countryCode'] = passportInfo.countryCode;
                if (passportInfo.passportNo) options.where['passportInfo.passportNo'] = passportInfo.passportNo;
                if (passportInfo.expireDate) options.where['passportInfo.expireDate'] = moment(passportInfo.expireDate).format('YYYY-MM-DD');

                if (electoral.idNumber) {
                    options.where['electoral.idNumber'] = electoral.idNumber;
                }
                if (tinNumber) {
                    options.where.tinNumber = { contains: tinNumber };
                }
                if (staffReferral) {
                    options.where.staffReferral = { contains: staffReferral };
                }
            }

            if (isExport) {
                clientReport = clientReport || 'MERCHANT';
                let exportFields = (Config.data.FILE_UPLOAD_SETTING.subConfigs[clientReport] || {}).value.exportFields || "";
                let maxRow = (Config.data.FILE_UPLOAD_SETTING.subConfigs[`${clientReport}_MAX_ROWS_EXPORT`] || {}).value || constant.MAX_ROWS_EXPORT;

                if (!exportFields) {
                    return res.error(respCode.get(res, respCode.BAD_SYSTEM_CONFIG_INFO));
                }

                let checkFields = exportFile.buildFields(method, exportFields, selectFields);
                if (!checkFields || checkFields.err) {
                    return res.error(checkFields);
                }
                let { listSelectFields, headers } = checkFields;
                let total = await Merchant.count(options).meta({ enableExperimentalDeepTargets: true });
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
                    let listOffer = await OfferFactory.find({ role: 'merchant' }).select(['id', 'name', 'level']);
                    while (true) {
                        let listData = await Merchant.find(options).select(listSelectFields).skip(skip).limit(limit).sort('id DESC').meta({ enableExperimentalDeepTargets: true })
                        if (listData.length == 0) break;
                        let records = [];
                        listData.forEach(obj => {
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
                            if (obj.openHours) {
                                obj.openHours.forEach(item => {
                                    if (item.status && item.openHours) {
                                        obj[item.day] = item.openHours.timeFrom + "-" + item.openHours.timeTo
                                    } else {
                                        obj[item.day] = "closed"
                                    }
                                })
                            }
                            if (obj.kycType) {
                                obj.kycType = constant.KYC_VALUE[obj.kycType];
                            }
                            if (obj.openHoursType) {
                                obj.openHoursType = constant.CUSTOMER_HOUR[obj.openHoursType]
                            }
                            if (obj.shopImages) {
                                obj.shopImages = obj.shopImages.toString();
                            }
                            if (obj.documents && obj.documents.agreementContract) {
                                obj.documents.agreementContract = obj.documents.agreementContract.toString();
                            }
                            if (obj.documents && obj.documents.businessDocuments) {
                                obj.documents.businessDocuments = obj.documents.businessDocuments.toString();
                            }
                            if (obj.documents && obj.documents.bankAccountOpenForm) {
                                obj.documents.bankAccountOpenForm = obj.documents.bankAccountOpenForm.toString();
                            }
                            if (obj.documents && obj.documents.bankLinkageForm) {
                                obj.documents.bankLinkageForm = obj.documents.bankLinkageForm.toString();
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
                        skip += listData.length;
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
                    log.logFile('MerchantController', ' getMerchantsData', err.stack);
                }

            } else {
                let total = await Merchant.count(options).meta({ enableExperimentalDeepTargets: true });
                selectFields = ['id', 'code', 'name', 'ownerName', 'regName', 'type', 'phone', 'phone2', 'email', 'kycType', 'nric', 'oldNric', 'passportInfo', 'township', 'province', 'country', 'address', 'acquirer', 'contractNo', 'mcc', 'lockedBy', 'activatedBy', 'updatedBy', 'ownerInfo', 'openHoursType', 'address', 'owner', 'offer', 'status', 'lockedBy', 'state', 'createdBy', 'lastOnlineAt', 'isSubMerchant', 'approvedAt', 'createdAt', 'updatedAt', 'contactNumber', 'kycType', 'accountType'];
                let listData = await Merchant.find(options).select(selectFields).skip(skip).limit(limit).sort("id DESC").meta({ enableExperimentalDeepTargets: true });
                if (listData.length > 0) {
                    let listOffer = await OfferFactory.find({ role: 'merchant' }).select(['id', 'name', 'level']);
                    listData.map(async (obj) => {
                        listOffer.forEach(item => {
                            if (obj.offer == item.id) {
                                obj.objOffer = item;
                                obj.offerName = item.name;
                            }
                        })
                        obj.createdDate = moment(obj.createdAt).format('YYYY-MMM-DD HH:mm');
                        if (obj.kycType === constant.KYC_TYPE.NEW_NRIC) {
                            if (obj.nric.code && obj.nric.name && obj.nric.type && obj.nric.number)
                                obj.kycInfo = obj.nric.code + "/" + obj.nric.name + "(" + obj.nric.type + ")" + obj.nric.number;
                        }

                        if (obj.kycType === constant.KYC_TYPE.OLD_NRIC) {
                            obj.kycInfo = obj.oldNric;
                        }

                        if (obj.kycType === constant.KYC_TYPE.PASSPORT) {
                            if (obj.passportInfo.countryCode && obj.passportInfo.passportNo && obj.passportInfo.expireDate)
                                obj.kycInfo = obj.passportInfo.countryCode + "-" + obj.passportInfo.passportNo + " Exp:" + obj.passportInfo.expireDate;
                        }
                        obj.link = Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value ? Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value : "";


                    });
                }
                return res.ok({
                    data: listData,
                    count: total
                });
            }
            // return obj;
        } catch (err) {
            log.logFile('MerchantController', ' getMerchantsData', err.message);
            return res.serverError();
        }
    },


    findMerchants: async (req, res) => {
        return self.getMerchantsData(req, res)
    },


    //User for GUI List SubMerchant for admin Portal

    findSubMerchantsInAdmin: async (req, res) => {
        req.body.isSubMerchant = true;
        return self.getMerchantsData(req, res)
    },

    detailMerchant: async (req, res) => {
        let { id, viewQR } = req.body;
        try {
            if (!id) {
                return res.invalidParams();
            }
            let objResult = await Merchant.findOne({ id: id });
            if (objResult) {
                objResult.createdDate = moment(objResult.createdAt).format('YYYY-MMM-DD HH:mm');
                objResult.objOffer = await OfferFactory.findOne({ id: objResult.offer }).select(['id', 'name', 'level']);
                objResult.link = Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value;
                let objStatistic = await MerchantStatistic.findOne({ user: objResult.id });
                objResult.accountNumber = objResult.accountNumber ? common.lastFour(crypto.decrypt(objResult.accountNumber)) : objResult.accountNumber;
                if (objResult.refBank) {
                    let bank = await Bank.findOne({ id: objResult.refBank }).select(['id', 'bankName']);
                    objResult.refBank = bank ? bank.bankName : '';
                }
                let temp = {};
                let week = moment().format('w');
                let month = moment().format('M');
                let day = moment().format('YYYY-MM-DD');
                let year = moment().format('YYYY');
                if (objStatistic) {
                    temp.transRecordsOnService = objStatistic.transRecordsOnService;
                    let tmpByTime = {
                        thisYear: (objStatistic && objStatistic.transRecordsOnTime && objStatistic.transRecordsOnTime.annually) ? objStatistic.transRecordsOnTime.annually[year] : {},
                        thisMonth: (objStatistic && objStatistic.transRecordsOnTime && objStatistic.transRecordsOnTime.monthly) ? objStatistic.transRecordsOnTime.monthly[month] : {},
                        thisWeek: (objStatistic && objStatistic.transRecordsOnTime && objStatistic.transRecordsOnTime.weekly) ? objStatistic.transRecordsOnTime.weekly[week] : {},
                        today: (objStatistic && objStatistic.transRecordsOnTime && objStatistic.transRecordsOnTime.daily) ? objStatistic.transRecordsOnTime.daily[day] : {}
                    };
                    temp.transRecordsOnTime = tmpByTime;
                }
                objResult.statistic = temp;
                if (objResult.roles && objResult.roles.length > 0) {
                    objResult.rolesDetail = await ClientRole.find({ code: objResult.roles }).select(['code', 'name']);
                    objResult.rolesDetail = objResult.rolesDetail[0];

                }
                let owner = objResult.isSubMerchant ? objResult.owner : objResult;
                if (viewQR) {
                    if (objResult.isSubMerchant) {
                        owner = await Merchant.findOne({ id: owner.id });
                    }
                }
                if (objResult.listShop && objResult.listShop.length > 0 && objResult.limitShop) {
                    objResult.listShopDetail = await Shop.find({ id: objResult.listShop }).select(['name', 'shortName', 'qrcode'])
                } else {
                    if (viewQR) {
                        objResult.listShopDetail = await Shop.find({ 'owner.id': owner.id }).select(['name', 'shortName', 'qrcode']).meta({ enableExperimentalDeepTargets: true });
                    }

                }
                if (viewQR) {
                    for (let i = 0; i < objResult.listShopDetail.length; i++) {
                        objResult.listShopDetail[i].qrcode = await QRCode.createQRCode({ method: constant.METHOD_QR.STATIC, client: constant.CLIENT.MERCHANT, user: owner, subUser: objResult, shopId: objResult.listShopDetail[i].id });
                    }

                }
            }
            log.logFile('officer', 'detailMerchant', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'detailMerchant',
                "date": new Date().toISOString(),
                "user": {
                    id: req.info.user.id,
                    email: req.info.user.email,
                    name: req.info.user.name,
                    roles: req.info.user.roles,
                    phone: req.info.user.phone,
                    deviceId: req.body.deviceId,
                    client: req.info.client.code,
                    ip: req.ipSource
                },
                "feature": "audit",
                "message": "officer detail MERCHANT",
                "input": {
                    "headers": {

                        clientip: req.headers.clientip,
                        ipSource: req.ipSource,
                        'accept-language': req.headers['accept-language'],

                        'content-length': req.headers['content-length'],
                        'country': req.headers['cloudfront-viewer-country'] ? req.headers['cloudfront-viewer-country'] : "",
                        host: req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                    },
                    "body": { ...req.body }
                },
                "output": {
                    "statusCode": 200,

                }
            });
            return res.ok({
                data: objResult,
            });

        } catch (err) {
            log.logFile('MerchantController', ' detailMerchant', err.message);
            return res.serverError();
        }
    },


    listDeviceByUser: async (req, res) => {
        return await deviceCtrl.listDeviceByUser(req, res);
    },


    merchantPockets: async (req, res) => {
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
            log.logFile('MerchantController', 'merchantPockets', err.message);
            return res.serverError({ message: err.message });
        }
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
            return BankAccount.find(options).then(async (objBankAccounts) => {
                if (objBankAccounts) {
                    let finalArray = objBankAccounts.map(async (bankAccount) => {
                        let objBank = await Bank.findOne({ id: bankAccount.refBank });
                        bankAccount.bankName = objBank ? objBank.bankName : "";
                        bankAccount.accountNumber = crypto.decrypt(bankAccount.accountNo)
                        bankAccount.logo = objBank && objBank.logo ? Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value + objBank.logo : "";
                        return bankAccount;
                    });
                    const result = await Promise.all(finalArray);
                    return res.ok({ data: result, count });
                }
            }, err => {
                return res.serverError({ message: err.message });
            })
        } catch (err) {
            return res.serverError({ message: err.message });
        }
    },

    listPocketsByUser: async (req, res) => {
        let { userId, client, startDate, endDate, status, skip, limit } = req.body;
        if (!userId)
            return res.badRequest();

        try {
            let options = { where: { user: userId, client: client } };
            if (startDate && endDate) {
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
            log.logFile('MerchantController', ' listPocketsByUser', err.message);
            return res.serverError({ message: err.message });
        }
    },



    exportMerchants: async (req, res) => {
        req.body.isExport = true;
        let { selectFields } = req.body;
        if (!selectFields) {
            return res.invalidParams();
        }

        log.logFile('officer', 'exportMerchants', 'SUCCESS', {
            "reqId": req.id,
            "type": "admin",
            "category": "operation",
            "action": 'Export Merchants',
            "date": new Date().toISOString(),
            "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
            "feature": "audit",
            "message": "officer exportMerchants",
            "input": {
                "headers": {
                    'clientip': req.headers.clientip,
                    'ipSource': req.ipSource,
                    'accept-language': req.headers['accept-language'],
                    'content-length': req.headers['content-length'],
                    'country': req.headers['cloudfront-viewer-country'] || undefined,
                    'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                },
                "body": { ...req.body, client: 'merchant' }
            },
            "output": {
                'statusCode': 200,
                'data': {}
            }
        });



        return self.getMerchantsData(req, res);
    },

    exportSubMerchantsInAdmin: async (req, res) => {
        req.body.isExport = true;
        req.body.isSubMerchant = true;
        req.body.clientReport = 'SUB-MERCHANT'
        let { selectFields } = req.body;
        if (!selectFields) {
            return res.invalidParams();
        }
        return self.getMerchantsData(req, res);
    },

    /**** For Admin
            * @author  Dev04
            * @function:activateMerchant
            * @creator  : Dev04: init function
 
         */
    activateMerchant: async (req, res) => {
        try {
            let { aid, note } = req.body;
            let officer = req.info.user;

            if (!aid)
                return res.badRequest();

            let checkAccountStatus = await Merchant.findOne({ id: aid, status: [Merchant.STATUS.LOCKED, Merchant.STATUS.PENDING, Merchant.STATUS.SUSPEND] });
            if (!checkAccountStatus) {
                return res.error(respCode.get(res, respCode.ERR_ACTIVE_ACCOUNT));
            }

            let modifyUser = { id: officer.id, name: officer.name, roles: officer.roles };
            let valueToSet = {
                status: Merchant.STATUS.ACTIVE,
                activatedBy: modifyUser,
                statusChangedAt: new Date(),
            }

            if (note) valueToSet.note = note;
            let valueAuth = {
                status: constant.STATUS.ACTIVE,
                unLockedAt: new Date(),
            }
            let actAuth = await Auth.update({ user: aid, client: 'merchant' }, valueAuth);
            await Auth.updateOne({ id: actAuth[0].id }).set({ checksum: crypto.GenerateSignature({ input: Auth.getChecksumData(actAuth[0]), key: configEnv.RSA_CHECKSUM_KEY }) })
            let rs = await Merchant.update({ id: aid }, valueToSet);
            await Pocket.update({ user: aid, client: 'merchant' }, { status: Merchant.STATUS.ACTIVE });
            let shopUpdated = await Shop.updateOne({ 'owner.id': aid, isDefault: true }).set({ status: Merchant.STATUS.ACTIVE }).meta({ enableExperimentalDeepTargets: true })
            if (shopUpdated) {
                await Location.updateOne({ user: shopUpdated.id }, { status: constant.STATUS.ACTIVE });
            }
            await UserDocument.update({ user: aid }).set({ status: 'approved', workingState: 'Approved' })
            if (rs.length) {
                pubsub.publish('MERCHANT_ACTIVATED', { merchant: rs[0] })
            }

            await Merchant.recordMerchantHistory(rs[0], modifyUser, MerchantHistory.ACTION.CHANGE_STATUS, "");


            log.logFile('officer', 'activateMerchant', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'Activate Merchant',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer activateMerchant",
                "input": {
                    "headers": {
                        'clientip': req.headers.clientip,
                        'ipSource': req.ipSource,
                        'accept-language': req.headers['accept-language'],
                        'content-length': req.headers['content-length'],
                        'country': req.headers['cloudfront-viewer-country'] || undefined,
                        'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                    },
                    "body": { ...req.body, client: 'merchant' }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });


            res.ok();
        } catch (err) {
            return res.serverError({ message: err.message });
        }
    },

    /**** For Admin
     * @author  Dev04
     * @function: closedMerchant
     * @creator  : Dev04 CreatedDate-4Mar2020
     * @editor1 : Dev02:(2/4/2020) (Add public sub for location)
 
    */
    closedMerchant: async (req, res) => {
        let { id, remark } = req.body;
        let officer = req.info.user;

        if (!id)
            return res.invalidParams();

        let merchant = await Merchant.findOne({ id });
        if (!merchant || merchant.status == Customer.STATUS.CLOSED) {
            return res.badRequest();
        }
        let shopDefault = await Shop.findOne({ "owner.id": id, isDefault: true }).meta({ enableExperimentalDeepTargets: true });
        if (!shopDefault) return res.badRequest();
        let location = await Location.findOne({ user: shopDefault.id, type: 'merchant' });
        if (!location) return res.badRequest();

        let objPockets = await Pocket.find({ user: id, client: "merchant" });
        if (objPockets.length > 0) {
            let accountBalance = objPockets.reduce(function (sum, obj) { return sum + Number(obj.balance.toString()); }, 0);
            if (accountBalance > 0) {
                return res.error(respCode.get(res, respCode.DENIED_CLOSE_ACCOUNT));
            }
        }

        try {
            let modifyUser = { id: officer.id, name: officer.name, roles: officer.roles };
            let valueToSet = {
                status: constant.STATUS.CLOSED,
                updatedBy: modifyUser,
                statusChangedAt: new Date(),
                globalStatus: constant.STATUS.CLOSED + id
            }
            let valueToUpdate = {
                status: constant.STATUS.CLOSED,
                statusChangedAt: new Date(),
            }
            shopDefault.terminals?.map(u => u.status = constant.STATUS.CLOSED);

            let updatedInfo = await Merchant.updateOne({ id: id }, valueToSet);
            let authUpdated = await Auth.updateOne({ user: id, client: 'merchant' }, valueToUpdate);
            if (authUpdated) {
                await Auth.updateOne({ id: authUpdated.id }).set({ checksum: crypto.GenerateSignature({ input: Auth.getChecksumData(authUpdated), key: configEnv.RSA_CHECKSUM_KEY }) })
            }
            await Pocket.update({ user: id, client: 'merchant' }, valueToUpdate);
            valueToUpdate.terminals = shopDefault.terminals;
            await Shop.updateOne({ id: shopDefault.id }, valueToUpdate);
            await Location.updateOne({ id: location.id }, { status: constant.STATUS.CLOSED });
            await UserDocument.update({ user: id }).set({ status: 'closed', workingState: 'Closed' })

            await Merchant.recordMerchantHistory(updatedInfo, modifyUser, MerchantHistory.ACTION.CHANGE_STATUS, remark);

            log.logFile('officer', 'closedMerchant', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'Closed Merchant',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer closedMerchant",
                "input": {
                    "headers": {
                        'clientip': req.headers.clientip,
                        'ipSource': req.ipSource,
                        'accept-language': req.headers['accept-language'],
                        'content-length': req.headers['content-length'],
                        'country': req.headers['cloudfront-viewer-country'] || undefined,
                        'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                    },
                    "body": { ...req.body, client: 'merchant' }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });



            return res.ok()
        } catch (err) {
            log.logFile('MerchantController', 'closedMerchant', err.message);
            return res.serverError({ message: err.message });
        }

    },

    closedSubMerchant: async (req, res) => {
        let { id, remark } = req.body;
        let officer = req.info.user;

        if (!id)
            return res.invalidParams();

        try {
            let modifyUser = { id: officer.id, name: officer.name, roles: officer.roles };
            let valueToSet = {
                status: constant.STATUS.CLOSED,
                updatedBy: modifyUser,
                statusChangedAt: new Date(),
                globalStatus: constant.STATUS.CLOSED + id
            }
            let valueToUpdate = {
                status: constant.STATUS.CLOSED,
                statusChangedAt: new Date(),
            }

            let updatedInfo = await Merchant.updateOne({ id: id, isSubMerchant: true }, valueToSet);
            if (!updatedInfo) {
                return res.error(respCode.get(res, respCode.WRONG_CLOSE_SUB_MERCHANT));
            }
            await Auth.updateOne({ user: id, client: 'merchant' }, valueToUpdate);

            await Merchant.recordMerchantHistory(updatedInfo, modifyUser, MerchantHistory.ACTION.CHANGE_STATUS, remark);


            log.logFile('officer', 'closedSubMerchant', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'closedSubMerchant',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer closedSubMerchant",
                "input": {
                    "headers": {
                        'clientip': req.headers.clientip,
                        'ipSource': req.ipSource,
                        'accept-language': req.headers['accept-language'],
                        'content-length': req.headers['content-length'],
                        'country': req.headers['cloudfront-viewer-country'] || undefined,
                        'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                    },
                    "body": { ...req.body, client: 'merchant' }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });

            return res.ok()
        } catch (err) {
            log.logFile('MerchantController', 'closedMerchant', err.message);
            return res.serverError({ message: err.message });
        }

    },

    /**** For Admin
     * @author  Dev04
     * @function: getMerchantHistory
     * @creator  : Dev04 CreatedDate-5Mar2020
    */
    getMerchantHistory: async (req, res) => {
        let { id, startDate, endDate, skip, limit } = req.body;
        if (!id) {
            return res.invalidParams()
        }

        let objMerchant = await Merchant.findOne({ id: id }).select(['id', 'phone']);
        if (!objMerchant) {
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

            let count = await MerchantHistory.count(options);
            options.skip = skip || 0;
            options.limit = limit || -1;

            let objResult = await MerchantHistory.find(options).sort('id DESC');
            return res.ok({
                data: objResult,
                count: count
            })

        } catch (err) {
            log.logFile('MerchantController', 'getMerchantHistory', err.stack);


        }
    },



    updateBankaccountMerchant: async (req, res) => {
        let { merchant, bankAccount } = req.body;
        let officer = req.info.user;

        if (!merchant || !bankAccount)
            return res.badRequest();
        try {
            let valueToSet = {
                accountName: bankAccount.accountName,
                accountNumber: crypto.encrypt(bankAccount.accountNumber),
                refBank: bankAccount.bank.id,
                status: Merchant.STATUS.ACTIVE,
                activatedBy: { id: officer.id, name: officer.name, roles: officer.roles },
                statusChangedAt: new Date(),
            }



            let updateMerchant = await Merchant.update({ id: merchant.id }, valueToSet)
            await Auth.update({ user: merchant.id }, { status: Auth.STATUS.ACTIVE })

            pubsub.publish('MERCHANT_ACTIVATED', { merchant: updateMerchant[0] })
            pubsub.publish('MERCHANT_NEW_ACTIVATED', { merchant: updateMerchant[0] })

            log.logFile('officer', 'updateBankaccountMerchant', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'Update Bankaccount Merchant',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer updateBankaccountMerchant",
                "input": {
                    "headers": {
                        'clientip': req.headers.clientip,
                        'ipSource': req.ipSource,
                        'accept-language': req.headers['accept-language'],
                        'content-length': req.headers['content-length'],
                        'country': req.headers['cloudfront-viewer-country'] || undefined,
                        'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                    },
                    "body": { ...req.body, client: 'merchant' }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });
            return res.ok();

        } catch (err) {
            return res.serverError({ message: err.message });
        }

    },
    /**** For Admin
       * @author  Dev04
       * @function: lockMerchant
       * @creator  : Dev04 : Init function
       * @editor1 : Dev02:(2/4/2020) (Add public sub for location)
 
      */

    lockMerchant: async (req, res) => {
        try {
            let { aid, status } = req.body;
            let officer = req.info.user;

            if (!aid)
                return res.badRequest();

            let checkAccountStatus = await Merchant.findOne({ id: aid, status: Merchant.STATUS.ACTIVE });
            if (!checkAccountStatus) {
                return res.error(respCode.get(res, respCode.ERR_LOCK_ACCOUNT));
            }

            let modifyUser = { id: officer.id, name: officer.name, roles: officer.roles };
            let valueToSet = {
                status: status,
                activatedBy: modifyUser,
                statusChangedAt: new Date(),
            }
            let valueAuth = {
                status: constant.STATUS.LOCKED,
                lockedAt: new Date(),
            }
            let lockAuth = await Auth.update({ user: aid, client: 'merchant' }, valueAuth);
            await Auth.updateOne({ id: lockAuth[0].id }).set({ checksum: crypto.GenerateSignature({ input: Auth.getChecksumData(lockAuth[0]), key: configEnv.RSA_CHECKSUM_KEY }) })
            let rs = await Merchant.update({ id: aid }, valueToSet);
            if (Merchant.STATUS.LOCKED === status) {
                await Pocket.update({ user: aid, client: 'merchant' }, { status: Merchant.STATUS.LOCKED });
                let shopUpdated = await Shop.updateOne({ 'owner.id': aid, isDefault: true }).set({ status: Merchant.STATUS.LOCKED }).meta({ enableExperimentalDeepTargets: true })
                if (shopUpdated) {
                    await Location.updateOne({ user: shopUpdated?.id }, { status: constant.STATUS.LOCKED });
                }
            }
            await UserDocument.update({ user: aid }).set({ status: status, workingState: common.capitalizeFirstLetter(status) })

            await Merchant.recordMerchantHistory(rs[0], modifyUser, MerchantHistory.ACTION.CHANGE_STATUS, "");


            log.logFile('officer', 'lockMerchant', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'Lock Merchant',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer lockMerchant",
                "input": {
                    "headers": {
                        'clientip': req.headers.clientip,
                        'ipSource': req.ipSource,
                        'accept-language': req.headers['accept-language'],
                        'content-length': req.headers['content-length'],
                        'country': req.headers['cloudfront-viewer-country'] || undefined,
                        'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                    },
                    "body": { ...req.body, client: 'merchant' }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });

            return res.ok();

        } catch (err) {
            return res.serverError({ message: err.message });
        }
    },


    listSubMerchant: async (req, res) => {
        let { merchantId, phone, name, status, start, number } = req.body

        try {
            let options = {
                where: {
                    "owner.id": merchantId,
                }
            }
            if (phone) {
                options.where.phone = { 'like': '%' + phone + '%' }
            }
            if (name) {
                options.where = { or: [{ name: { contains: name } }, { regName: { contains: name } }] }
            }
            if (status && status.length > 0) {
                options.where.status = status
            }
            let total = await Merchant.count(options).meta({ enableExperimentalDeepTargets: true })
            options.skip = start
            options.limit = number
            let data = await Merchant.find(options).meta({ enableExperimentalDeepTargets: true })
            return res.ok({
                total: total,
                data: data
            })
        } catch (err) {
            log.logFile('MerchantController', ' listSubMerchant', err.message);
            return res.serverError({ message: err.message });
        }


    },

    resetPassword: async (req, res) => {
        let { user } = req.body;
        if (!user) {
            return res.invalidParams();
        }
        try {
            let objUser = await Merchant.findOne({ id: user });
            if (!objUser) {
                return res.notFound()
            }
            let regexRule = Config.data.PASSWORD_SETTING.subConfigs.PASSWORD_MERCHANT_RULE.value
            let timeExpire = moment().add(Config.data.PASSWORD_SETTING.subConfigs.PASS_TEMPORARY_TIME_EXPIRE_CUSTOMER.value || 3, 'minutes').add(30, 'seconds').toDate();
            let password = new RandExp(regexRule).gen();
            let hashPwd = auth.hashPassword(password);
            let options = {
                where: {
                    phone: objUser.phone,
                    client: constant.CLIENT.MERCHANT,
                    status: Auth.STATUS.ACTIVE
                }
            };
            let userAuth = await Auth.findOne(options);

            let params = {
                client: "merchant",
                newpassword: password,
                user: objUser,
                expiredAt: moment(timeExpire).format("MMMM Do YYYY, h:mm:ss a")
            }
            let setValue = { password: hashPwd, askChangePwd: true, expiredAt: timeExpire, securityQuestion: {}, changedSecurityQuestionAt: new Date() };
            setValue.checksum = crypto.GenerateSignature({ input: Auth.getChecksumData({ ...userAuth, ...setValue, user: user, client: "merchant", phone: objUser.phone, code: objUser.code }), key: configEnv.RSA_CHECKSUM_KEY })
            let updateAuth = await Auth.update({ user: user, client: "merchant" }, setValue)
            if (updateAuth.length > 0) {
                mailController.sendPassword(params);


                log.logFile('officer', 'resetPassword', 'SUCCESS', {
                    "reqId": req.id,
                    "type": "admin",
                    "category": "operation",
                    "action": 'Reset Password Merchant',
                    "date": new Date().toISOString(),
                    "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                    "feature": "audit",
                    "message": "officer resetPassword Merchant",
                    "input": {
                        "headers": {
                            'clientip': req.headers.clientip,
                            'ipSource': req.ipSource,
                            'accept-language': req.headers['accept-language'],
                            'content-length': req.headers['content-length'],
                            'country': req.headers['cloudfront-viewer-country'] || undefined,
                            'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                        },
                        "body": { ...req.body, client: 'merchant' }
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
            log.logFile('MerchantController', ' resetPassword', err.message);
            return res.serverError({ message: err.message });
        }

    },


    releasedState: async (req, res) => {
        let { id } = req.body;
        let officer = req.info.user;

        if (!id)
            return res.badRequest();

        let valueToSet = {
            state: "released",
            activatedBy: { id: officer.id, name: officer.name, roles: officer.roles },
            statusChangedAt: new Date(),
        }

        await Merchant.update({ id: id }, valueToSet).then(objResult => {

            res.ok({ data: objResult[0] });
            log.logFile('officer', 'releasedState', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'Released State Merchant',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer released State Merchant",
                "input": {
                    "headers": {
                        'clientip': req.headers.clientip,
                        'ipSource': req.ipSource,
                        'accept-language': req.headers['accept-language'],
                        'content-length': req.headers['content-length'],
                        'country': req.headers['cloudfront-viewer-country'] || undefined,
                        'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                    },
                    "body": { ...req.body, client: 'merchant' }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });

        }, err => {
            res.serverError({ message: err.message });
        })
    },



    // Edit by Dev04 15Jan2020 change for submerchant transactions
    getTransactionSummary: async (req, res) => {
        let { id, skip, limit, startDate, endDate, service, status, code, sender, receiver } = req.body;
        skip = skip || 0;
        limit = limit || constant.NUM_LIST_ITEM;
        try {
            if (!id)
                return res.badRequest();

            let processedAt = null;
            if (startDate) {
                processedAt = {
                    ">=": new Date(startDate),
                    "<=": new Date(endDate)
                };
            }
            let checkOjbMerchant = await Merchant.findOne({ id: id }).select(["id", "owner"]);
            let orWhereOwnerId = [
                { "sender.id": id },
                { "receiver.id": id }
            ];
            if (checkOjbMerchant && checkOjbMerchant.owner) {
                orWhereOwnerId = [
                    { "processedBy.id": id },
                    { "processedBy.id": id }
                ];
            }
            let options = {
                where: {
                    or: orWhereOwnerId,
                    'sender.phone': sender,
                    'receiver.phone': receiver,
                    service: service,
                    code: code,
                    status: status,
                    processedAt
                }

            };

            Object.keys(options.where).forEach(key => { (options.where[key] == null || options.where[key] == "") && delete options.where[key] });
            let count = await Transaction.count(options).meta({ enableExperimentalDeepTargets: true })
            options.skip = skip
            options.limit = limit
            let result = await Transaction.find(options).meta({ enableExperimentalDeepTargets: true })
            return res.ok({ data: result, count: count });
        } catch (err) {
            log.logFile('MerchantController', ' getTransactionSummary', err.message);
            return res.serverError({ message: err.message });
        }



    },

    //Edit by Dev04 29Jan2020 (filter Only Owner for Sub merchant create)
    searchMerchant: async (req, res) => {
        let { search, isSubMerchant } = req.body
        try {
            let options = {
                where: {
                    status: Merchant.STATUS.ACTIVE
                },
                limit: 10,
                skip: 0
            }
            if (search) {
                options.where.or = [{
                    name: { 'like': '%' + search + '%' }
                }, {
                    phone: { 'like': '%' + search + '%' }
                }]
            }
            if (isSubMerchant == false || isSubMerchant == true) {
                options.where.isSubMerchant = isSubMerchant;
            }

            let selectFields = ['id', 'name', 'ownerName', 'code', 'phone', 'regName', 'roles'];
            return Merchant.find(options).select(selectFields).then(rs => {
                return res.ok({
                    data: rs
                })
            })
        } catch (err) {
            return res.serverError({ message: err.message });
        }

    },


    findSubMerchants: async (req, res) => {
        let { skip, limit, code, name, phone, email, roles, status } = req.body;
        let { user } = req.info;

        skip = skip || 0;
        limit = limit || constant.NUM_LIST_ITEM;

        try {
            if (roles) roles = typeof roles === 'string' ? JSON.parse(roles) : roles;
            if (status) status = typeof status === 'string' ? JSON.parse(status) : status;


            let options = {
                where: {
                    code: code ? { contains: code } : null,
                    name: name ? { contains: name } : null,
                    phone: phone ? { contains: phone } : null,
                    email: email ? { contains: email } : null,
                    roles: roles || null,
                    status: status || null,
                    'owner.id': (user.merchant ? user.merchant : user).id,
                }

            };

            Object.keys(options.where).forEach(key => { options.where[key] === null && delete options.where[key] });
            let count = await Merchant.count(options).meta({ enableExperimentalDeepTargets: true })
            options.skip = skip
            options.limit = limit
            let merchants = await Merchant.find(options).meta({ enableExperimentalDeepTargets: true })
            return res.ok({ data: merchants, count })

        } catch (err) {
            log.logFile('MerchantController', ' findSubMerchants', err.message);
            return res.serverError();
        }

    },

    activateSubMerchant: (req, res) => {
        let { aid, note } = req.body;
        let { user } = req.info;

        if (!aid)
            return res.badRequest();

        let valueToSet = {
            status: 'active',
            activatedBy: { id: user.id, name: user.name, roles: user.roles },
            statusChangedAt: new Date(),
        }

        if (note) valueToSet.note = note;

        return Merchant
            .update(
                { id: aid, 'owner.id': (user.merchant ? user.merchant : user).id },
                valueToSet
            )
            .meta({ enableExperimentalDeepTargets: true })
            .then(rs => {
                if (rs.length)
                    pubsub.publish('SUBMerchant_ACTIVATED', { merchant: rs[0] })


                log.logFile('officer', 'activateSubMerchant', 'SUCCESS', {
                    "reqId": req.id,
                    "type": "admin",
                    "category": "operation",
                    "action": 'activate Sub Merchant',
                    "date": new Date().toISOString(),
                    "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                    "feature": "audit",
                    "message": "officer activateSubMerchant",
                    "input": {
                        "headers": {
                            'clientip': req.headers.clientip,
                            'ipSource': req.ipSource,
                            'accept-language': req.headers['accept-language'],
                            'content-length': req.headers['content-length'],
                            'country': req.headers['cloudfront-viewer-country'] || undefined,
                            'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                        },
                        "body": { ...req.body, client: 'merchant' }
                    },
                    "output": {
                        'statusCode': 200,
                        'data': {}
                    }
                });
                return res.ok();

            }, err => {
                res.serverError({ message: err.message });
            })
    },

    lockSubMerchant: (req, res) => {
        let { aid, note } = req.body;
        let { user } = req.info;

        if (!aid)
            return res.badRequest();

        let valueToSet = {
            status: 'locked',
            activatedBy: { id: user.id, name: user.name, roles: user.roles },
            statusChangedAt: new Date(),
        }

        if (note) valueToSet.note = note;

        return Merchant
            .update({ id: aid, 'owner.id': (user.merchant ? user.merchant : user).id }, valueToSet)
            .meta({ enableExperimentalDeepTargets: true })
            .then(rs => {
                if (rs.length)
                    pubsub.publish('SUBMerchant_LOCKED', { merchant: rs[0] })



                log.logFile('officer', 'lockSubMerchant', 'SUCCESS', {
                    "reqId": req.id,
                    "type": "admin",
                    "category": "operation",
                    "action": 'lockSubMerchant',
                    "date": new Date().toISOString(),
                    "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                    "feature": "audit",
                    "message": "officer lockSubMerchant",
                    "input": {
                        "headers": {
                            'clientip': req.headers.clientip,
                            'ipSource': req.ipSource,
                            'accept-language': req.headers['accept-language'],
                            'content-length': req.headers['content-length'],
                            'country': req.headers['cloudfront-viewer-country'] || undefined,
                            'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                        },
                        "body": { ...req.body, client: 'merchant' }
                    },
                    "output": {
                        'statusCode': 200,
                        'data': {}
                    }
                });
                res.ok();
            }, err => {
                res.serverError({ message: err.message });
            })
    },

    uploadMerchant: async (req, res) => {
        let user = req.info.user
        try {
            if (req.files && req.files.file) {
                let check = common.validateFileData(req.files.file);
                if (!check) {
                    return res.invalidParams()
                }
                let fileName = (req.files.file) ? req.files.file.name : ""
                common.uploadFile(req.files.file).then(async s3ImageObj => {
                    let options = {
                        type: TaskQueue.TYPE.FILE,
                        meta: { bucket: s3ImageObj.all.Bucket, key: s3ImageObj.all.key, fileName: fileName },
                        status: TaskQueue.STATUS.PENDING,
                        timeout: 20000,
                        funcName: TaskQueue.FUNC.UPLOADMERCHANT,
                        models: 'TaskQueue',
                        uploadFor: TaskQueue.UPLOAD_FOR.MERCHANT,
                        createdBy: { name: user.name, phone: user.phone, email: user.email, client: 'officer' }
                    }
                    let file = await common.getObjectFromStorage({ Bucket: s3ImageObj.all.Bucket, Key: s3ImageObj.all.key });

                    let buffers = [];

                    file.on('data', function (data) {
                        buffers.push(data);
                    });

                    file.on('end', async function () {
                        try {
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


                                log.logFile('officer', 'uploadMerchant', 'SUCCESS', {
                                    "reqId": req.id,
                                    "type": "admin",
                                    "category": "operation",
                                    "action": 'uploadMerchant',
                                    "date": new Date().toISOString(),
                                    "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                                    "feature": "audit",
                                    "message": "officer uploadMerchant",
                                    "input": {
                                        "headers": {
                                            'clientip': req.headers.clientip,
                                            'ipSource': req.ipSource,
                                            'accept-language': req.headers['accept-language'],
                                            'content-length': req.headers['content-length'],
                                            'country': req.headers['cloudfront-viewer-country'] || undefined,
                                            'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                                        },
                                        "body": { ...req.body, client: 'merchant', options }
                                    },
                                    "output": {
                                        'statusCode': 200,
                                        'data': {}
                                    }
                                });

                                return res.error(respCode.get(res, respCode.UPLOAD_FILE_SUCCESS));
                            }
                        } catch (err) {
                            log.logFile('merchantController', ' uploadMerchant', err)
                            options.status = TaskQueue.STATUS.FAIL;
                            try {
                                await TaskQueue.create(options);
                                return res.serverError()

                            } catch (err) {
                                return res.serverError()
                            }


                        }


                    })

                })
            }
            else {
                return res.invalidParams()
            }
        } catch (err) {
            options.status = TaskQueue.STATUS.FAIL
            await TaskQueue.create(options)
            return res.error({ err: 3306, message: err.message })
        }

    },

    getMerchantFee: async (req, res) => {
        let { id } = req.body;
        if (!id) return res.invalidParams();
        try {
            let selectFields = ['id', 'code', 'phone', 'name', 'fee'];
            let objResult = await Merchant.findOne({ id: id }).select(selectFields);
            return res.ok({ data: objResult })
        } catch (err) {
            log.logFile('MerchantController', ' getMerchantFee', err.message);
            return res.serverError();
        }
    },
    updateMerchantFee: async (req, res) => {
        let { id, fee } = req.body;
        let { user, client } = req.info;
        if (!id) return res.invalidParams();
        try {
            if (fee && ((fee.max && isNaN(fee.max)) || (fee.fixed && isNaN(fee.fixed)) || (fee.percentage && isNaN(fee.percentage)) || (fee.type && fee.type != Fee.TYPE.STANDARD && fee.type != Fee.TYPE.ADVANCE))) {
                return res.invalidParams();
            }
            if (fee && fee.type && fee.type == Fee.TYPE.STANDARD) {
                if (((fee.max && isNaN(fee.max)) || (fee.fixed && isNaN(fee.fixed)) || (fee.percentage && isNaN(fee.percentage)))) {
                    return res.invalidParams();
                }
                fee.value = "percentage * amount + fixed";
            }
            if (fee && fee.type && fee.type == Fee.TYPE.ADVANCE) {
                if (!fee.value || (fee.max && isNaN(fee.max))) {
                    return res.invalidParams();
                }
                try {
                    expression.parse(fee.value).evaluate({
                        amount: 0,
                        discountAmount: 0
                    })
                } catch (err) {
                    return res.invalidParams();
                }
            }

            let dataSet = {
                fee: !fee || !fee.type ? {} : {
                    fixed: fee.fixed ? fee.fixed : 0,
                    value: fee.value ? fee.value : "",
                    percentage: fee.percentage ? fee.percentage : 0,
                    max: fee.max ? fee.max : "",
                    type: fee.type
                }
            };
            let objResult = await Merchant.update({
                id: id
            }, dataSet)
            await Merchant.recordMerchantHistory(objResult[0], { id: user.id, name: user.name, roles: user.roles, client: client.code }, MerchantHistory.ACTION.UPDATE, '');

            log.logFile('officer', 'updateMerchantFee', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'updateMerchantFee',
                "date": new Date().toISOString(),
                "user": {
                    id: user.id,
                    email: user.email,
                    name: user.name,
                    roles: user.roles,
                    phone: user.phone,
                    deviceId: req.body.deviceId,
                    client: client.code,
                    ip: req.ipSource
                },
                "feature": "audit",
                "message": "officer update merchant fee",
                "input": {
                    "headers": {

                        clientip: req.headers.clientip,
                        ipSource: req.ipSource,
                        'accept-language': req.headers['accept-language'],

                        'content-length': req.headers['content-length'],
                        'country': req.headers['cloudfront-viewer-country'] ? req.headers['cloudfront-viewer-country'] : "",
                        host: req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                    },
                    "body": req.body
                },
                "output": {
                    "statusCode": 200,
                    data: {}
                }
            });

            return res.ok();
        } catch (err) {
            log.logFile('MerchantController', ' updateMerchantFee', err.message);
            return res.serverError();
        }
    },
    /****
          * @author  Dev02
       * @function: getUser
          * @creator  : Dev02: init function (05/06/2020)
          * @editor1  : Dev02:fix search get user by condition (30/11/2020)
 
       */
    getUser: async (req, res) => {
        let { search, start, number, shopId } = req.body;
        try {
            let { user, client } = req.info;
            let skip = start || 0;
            let limit = number || constant.NUM_LIST_ITEM;
            search = search || "";
            let options = {
                where: {
                    or: [{
                        'owner.id': user.owner && user.owner.id ? user.owner.id : user.id,
                    }, {
                        id: user.id
                    }
                    ],

                },
                select: Merchant.SHORT_FIELDS,
                skip,
                limit,
            }
            if (shopId) {

                options.where.or.limitShop = false;
                options.where.or.listShop = shopId;

            }
            if (search) {
                options.where.name = { 'contains': search }
            }
            Object.keys(options.where.or).forEach(key => {
                options.where.or[key] === null && delete options.where.or[key]
                Object.keys(options.where.or[key]).forEach(item => {
                    options.where.or[key][item] === null && delete options.where.or[key][item]
                })
            })

            let data = await Merchant.find(options).meta({ enableExperimentalDeepTargets: true });
            return res.ok({ data: data });
        } catch (err) {
            log.logFile('MerchantController', 'getUser', err.stack);
            return res.serverError();
        }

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

            await Device.update({ id: id, 'user.id': userId }, {
                user: {},
                firebaseToken: '',
                status: constant.STATUS.PENDING,
                lockedEvents: {}
            }).meta({ enableExperimentalDeepTargets: true });

            try {
                let authQuery = { user: userId, status: "active", client: "merchant" };
                let objAuth = await Auth.findOne(authQuery).select(["id", "lockedDevices"]);
                objAuth.lockedDevices[checkDevice.deviceId] = {};
                let lockedDevicesInfo = objAuth.lockedDevices;
                await Auth.updateOne(authQuery, { lockedDevices: lockedDevicesInfo });

            } catch (e) {
                console.log("@@@@@@##################Error Merchant: Update Auth for LockedDevice.", e.message);
            }

            let objUserInfo = {
                id: userId,
                deviceId: checkDevice.deviceId,
                client: 'merchant'
            }

            let qParams = { user: userId, client: 'merchant', deviceId: checkDevice.deviceId };
            await Token.delete(qParams);
            await RefreshToken.delete(qParams);
            pubsub.publish('DEL_FINGER_PRINT_ON_DEVICE', { user: objUserInfo ? objUserInfo : "" });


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


            log.logFile('officer', 'removeDevice', 'SUCCESS', {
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
                    "body": { ...req.body, client: 'merchant' }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });

            return res.ok();
        } catch (err) {
            log.logFile('MerchantController', 'removeDevice', err.stack);
            return res.serverError();
        }
    },

    fnUpdateAdvanceConfig: async (req, res) => {
        try {
            let { id, type, n } = req.body;
            if (!id || !type || ['internal', 'external'].indexOf(type) == -1) return res.invalidParams();
            if (type == 'internal' && !n) return res.invalidParams();

            let info = await Merchant.findOne({ id });
            if (!info) return res.notFound();

            await Merchant.updateOne({ id }).set({ accountType: { type, n: n && Number(n) || '' } });

            log.logFile(req.info.client.code, 'fnUpdateAdvanceConfig merchant', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'fnUpdateAdvanceConfig',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer update AdvanceConfig of merchant",
                "input": {
                    "headers": {
                        'clientip': req.headers.clientip,
                        'ipSource': req.ipSource,
                        'accept-language': req.headers['accept-language'],
                        'content-length': req.headers['content-length'],
                        'country': req.headers['cloudfront-viewer-country'] || undefined,
                        'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                    },
                    "body": { ...req.body, client: 'merchant' }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });
            return res.ok();
        } catch (err) {
            log.logFile('MerchantController', 'fnUpdateAdvanceConfig', 'ERROR', err.stack);
            return res.serverError();
        }
    },


    // new function import
    importMerchant: async (req, res) => {
        let user = req.info.user;
        let { importType } = req.body;
        try {
            if (req.files && req.files.file) {
                let check = common.validateFileData(req.files.file);
                if (!check) {
                    return res.invalidParams()
                }
                let funcName = importType && importType == 'update' ? 'bulkEditMerchant' : 'importMerchant';

                let options = {
                    funcName: funcName,
                    models: "merchant",
                    uploadFor: "merchant",
                    configName: "MERCHANT",
                    user, file: req.files.file, fileName: (req.files.file) ? req.files.file.name : "",
                    cronjobEvent: {
                        className: 'merchant',
                        cronjobFunc: funcName
                    }
                }
                let result = await TaskQueue.importFile(options);
                if (result.err || result.errorCode) {
                    return res.error(result)
                } else {


                    log.logFile('officer', 'importMerchant', 'SUCCESS', {
                        "reqId": req.id,
                        "type": "admin",
                        "category": "operation",
                        "action": 'importMerchant',
                        "date": new Date().toISOString(),
                        "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                        "feature": "audit",
                        "message": "officer importMerchant",
                        "input": {
                            "headers": {
                                'clientip': req.headers.clientip,
                                'ipSource': req.ipSource,
                                'accept-language': req.headers['accept-language'],
                                'content-length': req.headers['content-length'],
                                'country': req.headers['cloudfront-viewer-country'] || undefined,
                                'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                            },
                            "body": { ...req.body, client: 'merchant' }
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
            let result = await TaskQueue.getListImport({ skip, limit, text, type: 'file', models: constant.CLIENT.MERCHANT });


            log.logFile('officer', 'getListImport', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'getListImport merchant',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer getListImport",
                "input": {
                    "headers": {
                        'clientip': req.headers.clientip,
                        'ipSource': req.ipSource,
                        'accept-language': req.headers['accept-language'],
                        'content-length': req.headers['content-length'],
                        'country': req.headers['cloudfront-viewer-country'] || undefined,
                        'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                    },
                    "body": { ...req.body, client: 'merchant' }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });

            return res.ok(result);

        } catch (err) {
            log.logFile('MerchantController', 'getListImport', err.stack);
            return res.serverError();
        }

    },
    getDetailImport: async (req, res) => {
        try {
            let { parent } = req.body;
            if (!parent) {
                return res.invalidParams()
            }
            req.body.models = 'merchant'
            req.body.exportClient = 'MERCHANT'
            return await TaskQueue.getDetailImport(req, res);
        } catch (err) {
            log.logFile('MerchantController', 'getDetailImport', err.stack);
            return res.serverError();
        }

    },

    downloadQRCode: async (req, res) => {
        try {
            let { merchantId } = req.body;
            if (!merchantId) return res.invalidParams();

            let merchant = await Merchant.findOne({ id: merchantId });
            if (!merchant) return res.notFound();

            let result = await Merchant.generateQRImage({ merchant });
            if (result && result.all && result.all.Location) {
                await Merchant.updateOne({ id: merchantId }).set({ qrcodeImage: result.all.Location });


                log.logFile('officer', 'downloadQRCode', 'SUCCESS', {
                    "reqId": req.id,
                    "type": "admin",
                    "category": "operation",
                    "action": 'Download QRCode Merchant',
                    "date": new Date().toISOString(),
                    "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                    "feature": "audit",
                    "message": "officer downloadQRCode",
                    "input": {
                        "headers": {
                            'clientip': req.headers.clientip,
                            'ipSource': req.ipSource,
                            'accept-language': req.headers['accept-language'],
                            'content-length': req.headers['content-length'],
                            'country': req.headers['cloudfront-viewer-country'] || undefined,
                            'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                        },
                        "body": { ...req.body, client: 'merchant' }
                    },
                    "output": {
                        'statusCode': 200,
                        'data': {}
                    }
                });

                return res.ok({ data: result.all.Location })
            }

            return res.badRequest();
        } catch (error) {
            log.logFile('MerchantController', 'downloadQRCode', 'error', error.stack);
            return res.serverError();
        }
    }

};