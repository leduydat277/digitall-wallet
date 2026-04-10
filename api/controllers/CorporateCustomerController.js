/**
 * CorporateCustomerController
 *
 * @description :: Server-side logic for managing customers
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

let moment = require('moment');
let mmgeoCtrl = require('./MMGeoController.js');
let createCsvWriter = require('csv-writer').createArrayCsvWriter;
const ObjectId = require('mongodb').ObjectId;

let self = module.exports = {
  getCorporateData: async (req, res) => {
        let { clientReport, isExport, selectRecords, selectFields, nationality, skip, limit, code, name, organizationId, organizationName, phone, email, kycType, nric, oldNric, state, regFrom, regTo, status, offer, balanceFrom, balanceTo, channel, province, district, township, village, passport, fromModificationDate, toModificationDate, startDate, endDate, exportStatus, electoral, tinNumber, passportInfo = {}, staffReferral } = req.body;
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
                if (organizationId) {
                    options.where.organizationId = { 'contains': organizationId }
                }
                if (organizationName) {
                    options.where.organizationName = { 'contains': organizationName }
                }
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
                    options.where['electoral.idNumber'] = { 'contains': electoral.idNumber };
                }
                if (oldNric) {
                    options.where['oldNric'] = { 'contains': oldNric }
                }

                // if (passport) {
                //     options.where['passportInfo.passportNo'] = { 'contains': passport };
                // }
                if (passportInfo.countryCode) options.where['passportInfo.countryCode'] = passportInfo.countryCode;
                if (passportInfo.passportNo) options.where['passportInfo.passportNo'] = passportInfo.passportNo;
                if (passportInfo.expireDate) options.where['passportInfo.expireDate'] = moment(passportInfo.expireDate).format('YYYY-MM-DD');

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
                if (province) {
                    options.where.province = province
                }

                if (district) {
                    options.where.district = district
                }

                if (township) {
                    options.where.township = township
                }

                if (village) {
                    options.where.village = village
                }
                if (tinNumber) {
                    options.where.tinNumber = tinNumber
                }
                if (staffReferral) {
                    options.where.staffReferral = staffReferral
                }
            }


            if (isExport) {
                clientReport = clientReport || 'CORPORATE';
                let filename = common.buildNameFile(constant.EXPORT_NAME[clientReport], '.csv');
                let dir = constant.DIR_EXPORT + filename;
                let exportFields = (Config.data.FILE_UPLOAD_SETTING.subConfigs[clientReport] || {}).value.exportFields || "";
                let maxRow = (Config.data.FILE_UPLOAD_SETTING.subConfigs[`${clientReport}_MAX_ROWS_EXPORT`] || {}).value || constant.MAX_ROWS_EXPORT;

                if (!exportFields) {
                    return respCode.BAD_SYSTEM_CONFIG_INFO;
                }
                let headers = [];
                let listSelectFields = [];
                selectFields.forEach(item => {
                    let resultObject = exportFields.filter(item2 => item2.value == item);
                    if (resultObject.length > 0) {
                        headers.push(resultObject[0].name || "_");
                        if (resultObject[0].field && listSelectFields.indexOf(resultObject[0].field) === -1) {
                            listSelectFields.push(resultObject[0].field);
                        }
                    }
                })
                if (listSelectFields.length == 0) {
                    return respCode.BAD_SYSTEM_CONFIG_INFO;

                }
                let total = await Corporate.count(options).meta({ enableExperimentalDeepTargets: true });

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
                res.ok();
                skip = 0;
                limit = constant.EXPORT_LIMIT;
                let listOffer = await OfferFactory.find({ role: 'corporate' }).select(['id', 'name', 'level']);
                let csvWriter = createCsvWriter({
                    header: headers,
                    path: dir,
                    alwaysQuote: true
                });
                while (true) {
                    let objectData = await Corporate.find(options).select(listSelectFields).skip(skip).limit(limit).sort('id DESC').meta({ enableExperimentalDeepTargets: true })
                    if (objectData.length == 0) break;
                    // if (skip == 0) {
                    //     csvWriter = createCsvWriter({
                    //         header: headers,
                    //         path: dir,
                    //         alwaysQuote: true
                    //     });
                    // }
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
                        if (obj.passportInfo) {
                            obj.passportInfo.expireDate = moment(obj.passportInfo.expireDate).format('YYYY-MM-DD') || obj.passportInfo.expireDate;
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
                        if (obj.openHoursType) {
                            obj.openHoursType = constant.CUSTOMER_HOUR[obj.openHoursType]
                        }
                        if (obj.shopImages) {
                            obj.shopImages = obj.shopImages.toString();
                        }
                        selectFields.forEach(field => {
                            let columValue = common.mappingField(obj, field) || "";
                            row.push(columValue);

                        })
                        records.push(row);

                    })
                    await csvWriter.writeRecords(records);
                    skip += objectData.length;
                }
                await exportFile.moveFile('csv', user, dir, constant.EXPORT_NAME[clientReport], filename, objReportSummary, `EXPORT_${clientReport}`);
                return;

            } else {
                let total = await Corporate.count(options).meta({ enableExperimentalDeepTargets: true });

                selectFields = ["id", "code", "name", "gender", "phone", "organizationId", "organizationName", "email", "province", "district", "township", "village", "address", "birth", "city", "company", "avatar", "offer", "onBoard", "regAt", "channel", "status", 'state', 'lang', 'lastOnlineAt', 'nricType', 'typeRegister', 'type', 'kycType', 'nric', 'oldNric', 'passportInfo', 'createdAt', 'updatedAt', 'accountType', 'country', 'category'];
                let objectData = await Corporate.find(options).select(selectFields).skip(skip).limit(limit).sort("id DESC").meta({ enableExperimentalDeepTargets: true });
                if (objectData.length > 0) {
                    let listOffer = await OfferFactory.find({ role: 'corporate' }).select(['id', 'name', 'level']);
                    objectData.map(async (obj) => {
                        listOffer.forEach(item => {
                            if (obj.offer == item.id) {
                                obj.objOffer = item;
                                obj.offerName = item ? item.name : "";

                            }
                        })
                        obj.createdDate = moment(obj.createdAt).format('YYYY-MMM-DD HH:mm');
                        obj.link = (Config.data.AMAZONE_S3.subConfigs.LINK_STATIC || {}).value ? Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value : "";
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
                    });
                }
                return res.ok({
                    data: objectData,
                    count: total
                });
            }
            // return obj;
        } catch (err) {
            log.logFile('CorporateCustomerController', ' getCorporateData', err.message);
            return res.serverError({ message: err.message });
        }
    },

    getStateRegion: async (req, res) => {
        let stateRegions = await mmgeoCtrl.getStateRegion(req, res);
        return res.ok({ data: stateRegions });
    },

    getDistrictByState: async (req, res) => {
        let { stateRegion } = req.body;
        if (!stateRegion) {
            return res.ok({ data: [] });
        }

        let districts = await mmgeoCtrl.getDistrictByState(req, res);
        return res.ok({ data: districts });
    },

    getTownshipByDistrict: async (req, res) => {
        let { district } = req.body;
        if (!district) {
            return res.ok({ data: [] });
        }

        let townships = await mmgeoCtrl.getTownshipByDistrict(req, res);
        return res.ok({ data: townships });
    },

    getVillageByTownship: async (req, res) => {
        let { township } = req.body;
        if (!township) {
            return res.ok({ data: [] });
        }

        let villages = await mmgeoCtrl.getVillageByTownship(req, res);
        return res.ok({ data: villages });
    },

    findCorporateCustomer: async (req, res) => {
        return await self.getCorporateData(req, res);


    },
    exportCorporateCustomers: async (req, res) => {
        req.body.isExport = true;
        let { selectFields } = req.body;
        if (!selectFields) {
            return res.invalidParams();
        }
        return self.getCorporateData(req, res);
    },

    createCorporateCustomer: async (req, res) => {
        let { user, client } = req.info;
        let result = await Corporate.createCorporateGeneral(
            req.body, {
            id: user.id,
            name: user.name,
            phone: user.phone,
            client: client.code,
            roles: user.roles
        }, Corporate.validateFieldsCorporate)
        if (result && result.err) {
            return res.error(result)
        }
        return res.ok(result)

    },

    updateCorporateCustomer: async (req, res) => {
        try {
            let { id, email } = req.body;
            let { user, client } = req.info;
            if (!id) {
                return res.invalidParams();
            }
            let oldData = await Corporate.findOne({ id: id });
            if (!oldData || oldData.type != constant.CLIENT.CORPORATE) {
                return res.error(respCode.get(res, respCode.ERR_CUSTOMER_NOT_EXITS));

            }
            if (oldData.status == constant.STATUS.INIT) {
                return res.error(respCode.get(res, respCode.ERR_CUSTOMER_REGISTERING));

            }
            let check = await validateData.validateInput(Corporate.validateUpdateFieldsCorporate, req.body);
            if (check.status) {
                return res.error({
                    err: respCode.INVALID_PARAMS.err, message: check.message
                })
            }
            let checkExist = await Corporate.find({ email: email, status: { '!=': [constant.STATUS.CLOSED] }, id: { '!=': id } }).limit(1);
            if (checkExist && checkExist.length) {
                return res.error(respCode.get(res, respCode.ERR_EMAIL_EXIST));
            }
            let modifyUser = { id: user.id, name: user.name, roles: user.roles, client: client.code };
            let valueToSet = common.mappingDataIntoObject(check.fields);
            valueToSet = common.processSpecialData(valueToSet);
            if (valueToSet.kycType) {
                let validateUniqueKYC = await validateData.validateUniqueKYC(valueToSet.kycType, constant.CLIENT.CORPORATE, { nric: valueToSet.nric, oldNric: valueToSet.oldNric, passport: valueToSet.passportInfo, electoral: valueToSet.electoral }, { id: oldData.id, type: valueToSet.type || 'corporate' });
                if (!validateUniqueKYC.status) {
                    return res.error({ message: validateUniqueKYC.errMessage });
                }
            }
            valueToSet = Object.assign({
                updatedBy: modifyUser, modifiedAt: new Date()
            }, valueToSet);
            let QRcode = await common.createQRCode(oldData.id, null, constant.CLIENT.CUSTOMER);
            if (QRcode && QRcode.data) {
                valueToSet.qrcode = QRcode.data;
            }
            let updated = await Corporate.updateOne({ id: id }).set(valueToSet);
            if (!updated) {
                return res.error(respCode.get(res, respCode.ERR_CUSTOMER_NOT_EXITS));

            }
            updated.objectType = constant.CLIENT.CUSTOMER;
            if (oldData.organizationName != updated.organizationName) {
                await Auth.update({ user: id }).set({ organizationName: updated.organizationName });
            }

            // await UserDocument.createDocumentAuto(updated, modifyUser, oldData);
            await self.recordCustomerHistory(updated, modifyUser, CustomerHistory.ACTION.UPDATE, '');
            return res.ok(updated);
        } catch (err) {
            log.logFile('AgentController', ' updateAgent', err.message);
            return res.serverError({ message: err.message });
        }

    },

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

    fnUpdateAdvanceConfig: async (req, res) => {
        try {
            let { id, type, n } = req.body;
            if (!id || !type || ['internal', 'external'].indexOf(type) == -1) return res.invalidParams();
            if (type == 'internal' && !n) return res.invalidParams();

            let info = await Corporate.findOne({ id, type: 'corporate' });
            if (!info) return res.notFound();

            await Corporate.updateOne({ id }).set({ accountType: { type, n: n && Number(n) || '' } });

            return res.ok();
        } catch (error) {
            log.logFile('CorporateCustomerController', 'fnUpdateAdvanceConfig', 'ERROR', err.stack);
            return res.serverError();
        }
    },

    createCorpProduct: async (req, res) => {
        let { corpId, name, serviceId, feeId } = req.body;
        let { user, client } = req.info;
        if (!corpId || !name || typeof name != 'string' || !serviceId) {
            return res.invalidParams();
        }

        try {
            let isExist = await CorpProduct.find({ name: name.trim() }).limit(1);
            if (isExist.length) return res.error(respCode.get(res, respCode.ERR_EXISTED_DATA));

            let corporate = await Corporate.findOne({ where: { id: corpId }, select: ['name', 'services'] });
            if (!corporate) {
                return res.notFound();
            }

            let srvCodes = (Config.data.SERVICE.subConfigs.CASH_COLLECTION || {}).value || []
            let service = await Service.findOne({ where: { id: serviceId }, select: ['code'] });
            if (!service || srvCodes.indexOf(service.code) == -1) {
                return res.badRequest();
            }

            if (feeId) {
                let fee = await Fee.findOne({ id: feeId });
                if (!fee) return res.badRequest();
            }

            let rs = await CorpProduct.create({ name, service: serviceId, user: corpId, fee: feeId, createdBy: { id: user.id, name: user.name, roles: user.roles, client: client.code } });

            let valueToUpdate = {};
            valueToUpdate[`services.${serviceId}.${rs.id}`] = {
                "productId": rs.id,
                "name": name.trim(),
                "fee": feeId || "",
                "status": "active"
            };
            await Corporate.getDatastore().manager.collection(Corporate.tableName).updateOne({ _id: ObjectId(corpId) }, { $set: valueToUpdate });

            res.ok();
        } catch (e) {
            sails.log(e);
            return res.badRequest();
        }

    },

    updateCorpProduct: async (req, res) => {
        let { corpId, name, serviceId, feeId, productId } = req.body;
        let { user, client } = req.info;
        if (!corpId || !name || typeof name != 'string' || !serviceId || !productId) {
            return res.invalidParams();
        }

        try {
            let corpProduct = await CorpProduct.findOne({ id: productId });
            if (!corpProduct) return res.notFound();

            let isExist = await CorpProduct.find({ id: { '!=': productId }, name: name.trim() }).limit(1);
            if (isExist.length) return res.error(respCode.get(res, respCode.ERR_EXISTED_DATA));

            let corporate = await Corporate.findOne({ where: { id: corpId }, select: ['name', 'services'] });
            if (!corporate) {
                return res.notFound();
            }

            let srvCodes = (Config.data.SERVICE.subConfigs.CASH_COLLECTION || {}).value || []
            let service = await Service.findOne({ where: { id: serviceId }, select: ['code'] });
            if (!service || srvCodes.indexOf(service.code) == -1) {
                return res.badRequest();
            }

            if (feeId) {
                let fee = await Fee.findOne({ id: feeId });
                if (!fee) return res.badRequest();
            }

            await CorpProduct.updateOne({ id: productId }).set({ name: name.trim(), service: serviceId, fee: feeId, updatedBy: { id: user.id, name: user.name, roles: user.roles, client: client.code } })

            let valueToUpdate = {}, valueToDel = {}
            if (serviceId !== corpProduct.service && corporate.services[corpProduct.service][productId]) {
                valueToDel[`services.${corpProduct.service}.${productId}`] = {}
            }
            valueToUpdate[`services.${serviceId}.${productId}`] = {
                "productId": productId,
                "name": name,
                "fee": feeId || "",
                "status": corpProduct.status
            }
            await Corporate.getDatastore().manager.collection(Corporate.tableName).updateOne({ _id: ObjectId(corpId) }, { $set: valueToUpdate, $unset: valueToDel })

            res.ok();
        } catch (error) {
            sails.log(error);
            return res.badRequest();
        }
    },

    deleteCorpProduct: async (req, res) => {
        let { corpId, serviceId, productId } = req.body;
        if (!corpId || !productId || !serviceId) {
            return res.invalidParams();
        }

        let corporate = await Corporate.findOne({ where: { id: corpId }, select: ['name', 'services'] });
        if (!corporate) {
            return res.notFound();
        }

        try {
          

            await CorpProduct.destroy({ id: productId });

            let valueToUpdate = {};
            valueToUpdate[`services.${serviceId}.${productId}`] = null;
            await Corporate.getDatastore().manager.collection(Corporate.tableName).updateOne({ _id: ObjectId(corpId) }, { $unset: valueToUpdate });

            res.ok();
        } catch (e) {
            sails.log(e);
            return res.badRequest();
        }

    },

    updateStatusCorpProduct: async (req, res) => {
        try {
            let { corpId, serviceId, productId, status } = req.body;
            let { user, client } = req.info;
            if (!corpId || !productId || !serviceId || !status || ['active', 'inactive'].indexOf(status) == -1) {
                return res.invalidParams();
            }

            let corporate = await Corporate.findOne({ where: { id: corpId }, select: ['name', 'services'] });
            if (!corporate || !corporate.services || !corporate.services[serviceId] || !corporate.services[serviceId][productId]) {
                return res.notFound();
            }

            let corpProduct = await CorpProduct.findOne({ id: productId });
            if (!corpProduct) return res.notFound();

            let srvCodes = (Config.data.SERVICE.subConfigs.CASH_COLLECTION || {}).value || []
            let service = await Service.findOne({ where: { id: serviceId }, select: ['code'] });
            if (!service || srvCodes.indexOf(service.code) == -1) {
                return res.badRequest();
            }

            await CorpProduct.updateOne({ id: productId }).set({ status, updatedBy: { id: user.id, name: user.name, roles: user.roles, client: client.code } });

            let valueToUpdate = {}
            valueToUpdate[`services.${serviceId}.${productId}`] = {
                "productId": productId,
                "name": corpProduct.name,
                "fee": corpProduct.fee || "",
                "status": status
            };
            await Corporate.getDatastore().manager.collection(Corporate.tableName).updateOne({ _id: ObjectId(corpId) }, { $set: valueToUpdate });

            res.ok();
        } catch (error) {
            sails.log(error);
            res.serverError();
        }
    },

    getMISScheduler: async (req, res) => {
        try {
            let { corpId } = req.body;
            if (!corpId) return res.invalidParams();

            let corporate = await Corporate.findOne({ where: { id: corpId } }).select(['reportConfig']);
            if (!corporate) {
                return res.notFound();
            }

            res.ok({ data: corporate })
        } catch (error) {
            sails.log(error);
            res.serverError();
        }
    },

    updateMISScheduler: async (req, res) => {
        try {
            let { corpId, scheduler } = req.body;
            if (!corpId || !scheduler || ['10|minutes', '30|minutes', '1|hours', '6|hours', '24|hours'].indexOf(scheduler) == -1) return res.invalidParams();

            let corporate = await Corporate.findOne({ where: { id: corpId } });
            if (!corporate) {
                return res.notFound();
            }

            let valueToUpdate = {}
            valueToUpdate['reportConfig.reportScheduler'] = scheduler;

            await Corporate.getDatastore().manager.collection(Corporate.tableName).updateOne({ _id: ObjectId(corpId) }, { $set: valueToUpdate });

            res.ok();
        } catch (error) {
            sails.log(error);
            res.serverError();
        }
    },

    findCorpProduct: async (req, res) => {
        try {
            let { skip, limit, corpId, serviceId } = req.body;
            let query = {
                where: { user: corpId }
            }
            if (serviceId) query.where.service = serviceId


            let total = await CorpProduct.count(query);
            query.skip = skip || 0
            query.limit = limit || constant.NUM_LIST_ITEM
            let data = await CorpProduct.find(query).sort("id DESC");

            if (!serviceId)
                data = data.sort((a, b) => {
                    if (a.service < b.service) { return -1; }
                    if (a.service > b.service) { return 1; }
                    return 0;
                })


            res.ok({ data, total })
        } catch (error) {
            return res.serverError();
        }
    },

    getCorporateFee: async (req, res) => {
        let { corporateId } = req.body;
        if (!corporateId) return res.invalidParams();

        let corporate = await Corporate.findOne({ id: corporateId }).select(['fee']);
        if (!corporate) return res.notFound();

        res.ok({ data: corporate })
    },

    updateCorporateFee: async (req, res) => {
        let { corporateId, serviceId, fee } = req.body;
        if (!corporateId || !serviceId) return res.invalidParams();

        fee = fee || null
        if (fee) {
            try {
                fee = typeof fee === 'string' ? JSON.parse(fee) : fee
            } catch (e) { return res.badRequest() }
            if (!fee.type || ['standard', 'advance'].indexOf(fee.type) === -1) return res.invalidParams();
        }

        try {
            let corporate = await Corporate.findOne({ id: corporateId });
            if (!corporate) return res.notFound({ message: 'Corporate not found' });
            if (corporate.status !== Corporate.STATUS.ACTIVE) return res.invalidParams({ message: 'Corporate is locked or closed!' })

            let service = await Service.findOne({ id: serviceId, status: constant.STATUS_INT.ACTIVE });
            if (!service) return res.notFound({ message: 'Service not found' });

            let valueToUpdate = {}
            valueToUpdate[`fee.${serviceId}`] = fee

            await Corporate.getDatastore().manager.collection(Corporate.tableName).updateOne({ _id: ObjectId(corporateId) }, { $set: valueToUpdate });

            res.ok();
        } catch (e) {
            log.logFile('CorporateCustomerController', 'updateCorporateFee', 'error', e.stack);
            res.serverError();
        }
    },
    importCorporate: async (req, res) => {
        let user = req.info.user
        let { importType } = req.body;
        try {
            if (req.files && req.files.file) {
                let check = common.validateFileData(req.files.file);
                if (!check) {
                    return res.invalidParams()
                }
                let funcName = importType && importType == 'update' ? 'bulkEditCorporate' : 'importCorporate'
                let options = {
                    funcName: funcName,
                    models: "corporate",
                    uploadFor: "corporate",
                    configName: "CORPORATE",
                    user, file: req.files.file, fileName: (req.files.file) ? req.files.file.name : "",
                    cronjobEvent: {
                        className: 'corporate',
                        cronjobFunc: funcName
                    }
                }
                let result = await TaskQueue.importFile(options);
                if (result.err || result.errorCode) {
                    return res.error(result)
                } else {
                    return res.ok({ data: result })

                }

            }
            return res.invalidParams()
        } catch (err) {
            log.logFile('CorporateCustomerController', ' importCorporate', err.message);
            return res.serverError();
        }

    },
    getDetailImport: async (req, res) => {
        try {
            let { parent } = req.body;
            if (!parent) {
                return res.invalidParams()
            }
            req.body.models = 'corporate'
            req.body.exportClient = 'CORPORATE'
            return await TaskQueue.getDetailImport(req, res);
        } catch (err) {
            log.logFile('CorporateCustomerController', 'getDetailImport', err.stack);
            return res.serverError();
        }

    },
    getListImport: async (req, res) => {
        try {
            let { skip, limit, text } = req.body;
            let result = await TaskQueue.getListImport({ skip, limit, text, type: 'file', funcName: ['importCorporate', 'bulkEditCorporate'] });
            return res.ok(result);

        } catch (err) {
            log.logFile('CorporateCustomerController', 'getListImport', err.stack);
            return res.serverError();
        }

    },
    linkCorporateSystem: async (req, res) => {
        try {
            let { corporateId } = req.body;
            let corporate = await Corporate.findOne({ id: corporateId });
            if (!corporate) return res.serverError();
            let result = await Corporate.linkCorporateSystem(corporate);
            if (!result.err || result.errorCode)
                result = {
                    err: result.errorCode != 0 ? 7001 : 200,
                    message: result.errorMsg
                }
            return res.json(result);
        } catch (error) {
            return res.serverError();
        }
    },
    getDetailCorporate: async (req, res) => {
        let { id } = req.body;
        try {
            let objResult = await Corporate.findOne({ id: id });
            if (objResult) {
                objResult.createdDate = moment(objResult.createdAt).format('YYYY-MMM-DD HH:mm');
                objResult.objOffer = await OfferFactory.findOne({ id: objResult.offer }).select(['id', 'name', 'level']);
                objResult.link = Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value;
            }
            return res.ok({ data: objResult });
        } catch (err) {
            log.logFile('CorporateCustomerController', ' getCustomerDetail', err.message);
            return res.serverError({ message: err.message });
        }
    },
    activeCorporate: async (req, res) => {
        try {
            let { cid, status } = req.body;
            let officer = req.info.user;

            if (!cid)
                return res.badRequest();

            let checkAccountStatus = await Corporate.findOne({ id: cid, status: { nin: [Customer.STATUS.INIT, Customer.STATUS.CLOSED, status] } });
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
            let actAuth = await Auth.update({ user: cid, client: 'corporate' }, valueAuth);
            await Auth.updateOne({ user: cid, client: 'corporate' }).set({ checksum: crypto.GenerateSignature({ input: Auth.getChecksumData(actAuth[0]), key: configEnv.RSA_CHECKSUM_KEY }) })
            await Pocket.update({ user: cid, client: 'corporate' }, { status: Customer.STATUS.ACTIVE });
            let rs = await Corporate.update({ id: cid }, valueToSet);
            if (rs.length)
                pubsub.publish('CUSTOMER_ACTIVATED', { customer: rs[0] })

            await self.recordCustomerHistory(rs[0], modifyUser, CustomerHistory.ACTION.CHANGE_STATUS, '');
            log.logFile('officer', 'activeCorporate', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'Active Corporate',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer active Corporate",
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
    lockCorporate: async (req, res) => {
        try {
            let { cid, status } = req.body;
            let officer = req.info.user;

            if (!cid)
                return res.badRequest();

            let checkAccountStatus = await Corporate.findOne({ id: cid, status: Customer.STATUS.ACTIVE });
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

            let rs = await Corporate.update({ id: cid }, valueToSet);
            if (rs.length)
                pubsub.publish('CUSTOMER_LOCKED', { customer: rs[0] })

            await self.recordCustomerHistory(rs[0], modifyUser, CustomerHistory.ACTION.CHANGE_STATUS, '');

            log.logFile('officer', 'lockCorporate', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'Lock Corporate',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer Lock Corporate",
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
    closedCorporate: async (req, res) => {
        let { id, remark } = req.body;
        let officer = req.info.user;

        if (!id)
            return res.badRequest();

        //check user status
        let user = await Corporate.findOne({ id: id });
        if (!user || user.status == Customer.STATUS.CLOSED) {
            return res.error(respCode.get(res, respCode.NOT_FOUND));
        }

        //check pocket
        let objPockets = await Pocket.find({ user: id, client: "corporate" });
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

            let updatedInfo = await Corporate.update({ id: id }, valueToSet);
            let updated = await Auth.update({ user: id, client: 'corporate' }, valueToUpdate);
            await Auth.updateOne({ user: id, client: 'corporate' }).set({ checksum: crypto.GenerateSignature({ input: Auth.getChecksumData(updated[0]), key: configEnv.RSA_CHECKSUM_KEY }) })
            await Pocket.update({ user: id, client: 'corporate' }, valueToUpdate);

            await self.recordCustomerHistory(updatedInfo[0], modifyUser, CustomerHistory.ACTION.CHANGE_STATUS, remark);

            log.logFile('officer', 'closedCorporate', 'SUCCESS', {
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
            log.logFile('CorporateCustomerController', 'closedCorporate', err.message);
            return res.serverError({ message: err.message });
        }

    },
    corporatePockets: async (req, res) => {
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
            log.logFile('CorporateCustomerController', 'corporatePockets', err.message);
        }
    },

    releasedState: async (req, res) => {
        let { id } = req.body;
        let officer = req.info.user;

        if (!id)
            return res.badRequest();
        try {
            let valueToSet = {
                state: "released",
                actedBy: { id: officer.id, name: officer.name, roles: officer.roles },
                statusChangedAt: new Date(),
            }

            let objResult = await Corporate.update({ id: id }, valueToSet)


            log.logFile('officer', 'releasedState', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'releasedState',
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
                "message": "officer release CORPORATE STATE",
                "input": {
                    "headers": {
                        // authorization: req.headers.authorization,
                        clientip: req.headers.clientip,
                        ipSource: req.ipSource,
                        // key: req.headers.key,
                        'country': req.headers['cloudfront-viewer-country'] ? req.headers['cloudfront-viewer-country'] : "",
                        host: req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                    },
                    "body": { ...req.body, client: "corporate" }
                },
                "output": {
                    "statusCode": 200,
                    data: {}
                }
            });


            return res.ok({ data: objResult[0] });

        } catch (err) {
            log.logFile('AgentController', ' releasedState', err.message);
            return res.serverError({ message: err.message });
        }

    },
};