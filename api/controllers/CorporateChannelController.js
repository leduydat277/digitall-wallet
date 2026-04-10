/**
 * CorporateChannelController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */
const moment = require('moment');
const respCode = require('../services/respCode');

const fs = require('fs');

module.exports = {
  
    login: async (req, res) => {
        let { organizationId, organizationName } = req.body;//phone maybe username
        let { user, client } = req.info;

        //delete token of device
        try {
            let objectToken = await ExtendableToken.findOne({ organizationId: organizationId, status: constant.STATUS.STATUS_EXTOKEN, client: client.code });
            let DIFF_TIME = Config.data && Config.data.CORPORATE && Config.data.CORPORATE.subConfigs && Config.data.CORPORATE.subConfigs.DIFF_TIME ? Config.data.CORPORATE.subConfigs.DIFF_TIME.value : constant.CORPORATE.DIFF_TIME;
            let UNIT = Config.data && Config.data.CORPORATE && Config.data.CORPORATE.subConfigs && Config.data.CORPORATE.subConfigs.UNIT ? Config.data.CORPORATE.subConfigs.UNIT.value : constant.CORPORATE.UNIT;
            let EXPIRE_TIME = Config.data && Config.data.CORPORATE && Config.data.CORPORATE.subConfigs && Config.data.CORPORATE.subConfigs.EXPIRE_TIME ? Config.data.CORPORATE.subConfigs.EXPIRE_TIME.value : constant.CORPORATE.EXPIRE_TIME;
            let valueToSet = {};
            let data = {};
            let upt = {};
            if (objectToken) {
                if (moment().diff(moment(objectToken.expiredAt), UNIT) >= DIFF_TIME) {
                    valueToSet = {
                        expiredAt: moment().add(EXPIRE_TIME, UNIT).toDate()
                    }
                    valueToSet.checksum = crypto.GenerateSignature({ input: ExtendableToken.getChecksumData({ ...objectToken, expiredAt: valueToSet.expiredAt }), key: configEnv.RSA_CHECKSUM_KEY });
                    upt = await ExtendableToken.updateOne({ id: objectToken.id }).set(valueToSet);
                }
                data = { token: objectToken.token, expiredAt: upt && upt.expiredAt ? upt.expiredAt : objectToken.expiredAt }
            } else {
                let token = sails.services.auth.createTokenString();

                valueToSet = {
                    token,
                    user: user.id,
                    client: client.code,
                    channel: client.channelCode,
                    organizationId, organizationName,
                    status: 1,
                    expiredAt: moment().add(EXPIRE_TIME, UNIT).toDate()
                }
                valueToSet.checksum = crypto.GenerateSignature({ input: ExtendableToken.getChecksumData(valueToSet), key: configEnv.RSA_CHECKSUM_KEY });
                let crt = await ExtendableToken.create(valueToSet).set(valueToSet);
                data = { token: crt.token, expiredAt: valueToSet.expiredAt }
            }
            return res.ok({ data: data })
        } catch (err) {
            log.logFile('CorporateChannelController', 'login', err.stack);
            return res.serverError();
        }
    },

    listCorporate: async (req, res) => {
        let { search, skip, limit } = req.body;
        try {
            skip = skip || 0;
            limit = limit || constant.NUM_LIST_ITEM;
            search = search || "";
            let options = {
                where: {
                    or: [
                        { name: { 'contains': search } },
                        { organizationName: { 'contains': search } },
                    ],
                    status: 'active',
                },

                select: ['avatar', 'name', "organizationName", "organizationId"],
                skip,
                limit,
            }

            // search by province and distric

            let list = await Corporate.find(options)
            list.map((item, index) => {
                if (item.avatar) {
                    item.avatar = Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value + item.avatar;
                }

            })
            res.ok({ data: list });

        } catch (err) {
            log.logFile('CorporateChannelController', 'listCorporate', err.stack);
            return res.serverError();
        }
    },
    /**** For Coporate
        * @author  Dev02
        * @function: listCorporate
        * @creator  : Dev02: init function(03/12/2020)
        **/
    detailCorporate: async (req, res) => {
        let { organizationId } = req.body;
        if (!organizationId)
            return res.invalidParams();
        try {
            let objectData = await Corporate.findOne({ organizationId: organizationId }).select(['name', 'organizationId', 'organizationName', 'avatar'])
            objectData.avatar = objectData.avatar ? Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value + objectData.avatar : "";
            let objectAuth = await Auth.findOne({ user: objectData.id }).select(['longpassword']);
            let data = Object.assign({ password: crypto.decryptAdvance(objectAuth.longpassword, configEnv.ENCRYPT_PASSWORD) }, objectData)
            res.ok({ data: data });

        } catch (err) {
            log.logFile('CorporateChannelController', 'listCorporate', err.stack);
            return res.serverError();
        }
    },


    findBankAccount: async function (req, res) {
        let bankCtrl = require('../controllers/BankAccountController');
        return await bankCtrl.findBankAccount(req, res)

    },

    /**** For Coporate
         * @author  Dev02
         * @function: confirmTransaction
         * @creator  : Dev02: init function(03/12/2020)
         **/
    confirmTransaction: async function (req, res) {
        try {
            let { serviceCode } = req.body;
            let ip = req.headers.ip;
            if (!serviceCode || !ip) {
                return res.invalidParams();
            }
            let objectService = await Service.findOne({ code: serviceCode });
            req.body.serviceId = objectService.id;
            req.body.DEVICEID = ip;
            // let transCtrl = require('../controllers/TransactionController');
            // let request = await transCtrl.requestTransaction(req, res);
            // let request = await transCtrl.requestTransaction(req, res, { ok: (data) => { console.log('OK: ', data) }, error: (data) => { console.log('ERROR: ', data) } });
            let request = await Transaction.engineRequestTransaction(req.headers, req.body, req.info.user, req.info.client);
            if (request.err != 200) {
                return res.error(request)
            }
            let options = {
                MessageType: "FO",
                TRANSREFID: request.data.transRefId,
                DEVICEID: ip
            }
            let confirm = await Transaction.engineConfirmTransaction(req.headers, options, req.info.user, req.info.client);
            if (confirm.err != 200) {
                return res.error(confirm)
            }
            let result = await Transaction.engineVerifyTransaction(req.headers, options, req.info.user, req.info.client);
            if (result.err != 200) {
                return res.error(result)
            }
            return res.ok(result)
        } catch (err) {
            log.logFile('CorporateChannelController', 'confirmTransaction', err.stack);
            return res.serverError();
        }
    },

    requestTransaction: async (req, res) => {
        let { amount, currency, receiverPhone, message, messageType, beneficiaryBankAccountNo, beneficiaryBankAccountName, serviceCode } = req.body;
        if (!serviceCode) return res.invalidParams();

        let service = await Service.findOne({ code: serviceCode }).select(Service.PUBLIC_FIELDS);
        if (!service) return res.badRequest();

        let rs = await Transaction.engineRequestTransaction(req.header, {
            SERVICEID: service.id, AMOUNT: amount, CURRENCY: currency, RECEIVERPHONE: receiverPhone, MESSAGE: message, MessageType: messageType, DEVICEID: req.ipSource,
            BENEFICIARYACCOUNTNO: beneficiaryBankAccountNo, BENEFICIARYACCOUNTNAME: beneficiaryBankAccountName
        }, req.info.user, req.info.client)

        if (rs.err == 200) {
            let result = rs.data;
            rs.data = {
                errorCode: 0, errorMsg: '', amount: result.amount, totalAmount: result.totalAmount, transRefId: result.transRefId, totalFee: result.totalFee, totalDiscount: result.totalDiscount, debitFee: result.debitFee, creditFee: result.creditFee, creditDiscount: result.creditDiscount, debitDiscount: result.debitDiscount
            }
        }

        if (rs && rs.err && rs.err != 200)
            return res.error({ err: rs.err, message: rs.message });
        return res.ok(rs);
    },

    verifyTransaction: async (req, res) => {
        let { transRefId, otp, pin, deviceId, messageType } = req.body;

        let rs = await Transaction.engineVerifyTransaction(req.header, {
            TRANSREFID: transRefId, PIN: pin, OTP: otp, MessageType: messageType, DEVICEID: req.ipSource
        }, req.info.user, req.info.client)

        if (rs.err != 200) {
            return res.error(rs)
        }
        return res.ok(rs)
    },

    checkPhone: async (req, res) => {
        return require('./RequestController').checkPhone(req, res);
    },
    checkBankAccount: async (req, res) => {
        try {
            let { bankAccount } = req.body;
            if (!bankAccount) return res.invalidParams();

            let url = Config.data.BANK_CONFIGURATION.subConfigs.URL.value + Config.data.BANK_CONFIGURATION.subConfigs.VALIDATE_BANK_ACCOUNT.value
            let accInfo = await restApi.request(url, null, { USERACCOUNT: bankAccount, USERID: Config.data.BANK_CONFIGURATION.subConfigs.USERID.value, queryOnly: true });
            if (!accInfo || accInfo.err !== 0) return res.error(accInfo);
            let data = {};
            data.bankAccountNo = bankAccount;
            data.bankAccountName = accInfo.data.INVIDUAL.NAME;
            return res.ok({ data: data })
        } catch (error) {
            log.logFile('UserController', 'queryBankInfo', 'error', error.stack);
        }
    },

    transHistory: async (req, res) => {
        //return require('./TransHistoryController').transHistory(req, res);
        let { startDate, endDate, serviceId, start, number } = req.body
        if (!startDate || !endDate || start == null || start == undefined || !number) {
            return res.invalidParams()
        }
        try {
            let { user, client } = req.info
            let processedAt = {
                ">=": startDate ? new Date(moment(startDate).startOf('day').format()) : null,
                "<=": endDate ? new Date(moment(endDate).endOf('day').format()) : null

            }
            let options = {
                where: {
                    or: [{
                        "sender.id": user.id,
                        "sender.client": client.code,
                    },
                    {
                        "receiver.id": user.id,
                        "receiver.client": client.code
                    },
                    {
                        "processedBy.id": user.id,
                        "processedBy.client": client.code
                    },
                    ],
                    processedAt,
                 
                },
            }

            if (serviceId) {
                options.where.service = serviceId
            };

            options.select = ['id', 'code', 'name', 'origAmount', 'amount', 'sender', 'currency', 'receiver', 'status', 'processedAt', 'transRefId', 'message', 'transType', 'originTransRefId'];

            let trans = await Transaction.find(options).meta({ enableExperimentalDeepTargets: true }).skip(Number(start)).limit(Number(number)).sort('id DESC');

            return res.ok({
                data: trans
            })
        } catch (err) {
            sails.log(err);
            return res.serverError();
        }
    },

    profile: async function (req, res) {
        let { user } = req.info

        try {
            let objectData = await Corporate.findOne({ id: user.id }).select(['name', 'organizationId', 'organizationName', 'avatar'])
            objectData.avatar = objectData.avatar ? Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value + objectData.avatar : "";
            let objectPocket = await Pocket.findOne({ user: objectData.id }).select(['balance']);
            objectData.balance = Number(objectPocket.balance.toString())
            res.ok({ data: objectData });
        } catch (err) {
            log.logFile('CorporateChannelController', 'profile', err.stack);
            return res.serverError();
        }
    },


    listCashCode: async (req, res) => {
        try {
            let { batchId, skip, limit, beneficiaryPhone, status, transRefId } = req.body
            if (!batchId || !limit || skip === null) {
                return res.invalidParams()
            }
            let options = {
                where: {
                    "refFields.BATCHID": batchId,
                    transType: 'normal'
                },

            }
            if (status) {
                options.where.codeStatus = status
            }
            if (transRefId) {
                options.where.transRefId =  { 'contains': transRefId }
            }
            if (beneficiaryPhone) {
                options.where['beneficiary.phone'] = { 'contains': beneficiaryPhone }
            }
            let total = await Transaction.count(options).meta({ enableExperimentalDeepTargets: true })
            options.select = ['name', 'transRefId', 'origAmount', 'amount', 'cashcode', 'codeStatus', 'beneficiary']
            options.skip = skip
            options.limit = limit
            let data = await Transaction.find(options).meta({ enableExperimentalDeepTargets: true })
            return res.ok({ total: total, data: data })
        } catch (error) {
            log.logFile('CorporateChannelController', 'listCashCode', err.stack)
            return res.serverError();
        }

    },

    /**** For Coporate
      * @author  Dev03
      * @function: get list cashcode report transaction
      * @creator  : Dev03: init function(08/09/2021)
      **/

    exportCashCode: async (req, res) => {
        try {
            let { batchId, skip, limit, beneficiaryPhone, status, transRefId } = req.body
            if (!batchId || !limit || skip === null) {
                return res.invalidParams()
            }
            let maxRow = (Config.data.FILE_UPLOAD_SETTING.subConfigs['CORPORATE_EXPORT_MAX_ROWS_EXPORT'] || {}).value || constant.MAX_ROWS_EXPORT;
            let options = {
                where: {
                    "refFields.BATCHID": batchId,
                    transType: 'normal'
                },

            }
            if (status) {
                options.where.codeStatus = status
            }
            if (transRefId) {
                options.where.transRefId = transRefId
            }
            if (beneficiaryPhone) {
                options.where['beneficiary.phone'] = beneficiaryPhone
            }
            let total = await Transaction.count(options).meta({ enableExperimentalDeepTargets: true })
            if (!total) {
                return res.error(respCode.get(res, respCode.ERR_NO_DATA_EXPORT))
            } else if (total > maxRow) {
                return res.error(respCode.get(res, respCode.ERR_DATA_TOO_BIG))
            }
            options.select = ['name', 'transRefId', 'origAmount', 'amount', 'cashcode', 'codeStatus', 'beneficiary']
            let data = await Transaction.find(options).meta({ enableExperimentalDeepTargets: true })
            let objData = []
            data.forEach((item, index) => {
                objData.push({
                    no: index + 1,
                    expiredAt: item.cashcode ? moment(item.cashcode.cashcode.expiredAt).format('DD-MM-YYYY HH:mm') : '',
                    transRefId: item.transRefId,
                    name: item.name,
                    origAmount: item.origAmount,
                    // amount: item.amount,
                    cashcode: item.cashcode,
                    codeStatus: item.codeStatus,
                    amount: item.amount,
                    beneficiary: item.beneficiary,
                })
            })
            let dt = await exportFile.genFile({ data: objData }, constant.EXPORT_TEMP.CORPORATE_EXPORT_CASHCODE, constant.EXPORT_NAME.CORPORATE_EXPORT_CASHCODE);
            return res.ok(dt);

            // return res.ok({ data: data })
        } catch (error) {
            console.log(error.stack)
            return res.serverError();
        }

    },

    getCashCollectionList: async (req, res) => {
        let result = await cashCollectionReport(req, res);
        if (!result || result.err !== 200) {
            return res.error(result);
        }

        res.ok(result);
    },

    exportCashCollectionList: async (req, res) => {
        let result = await cashCollectionReport(req, res, 'export');
        if (!result || result.err !== 200) {
            res.error(result);
        }
    },
    inquiryAccountBalance: async (req, res) => {
        try {
            let { accountNo } = req.body;
            if (!accountNo) { return res.invalidParams() }
            let rs = await restApi.request(
                Config.data.BANK_CONFIGURATION.subConfigs.URL.value + Config.data.BANK_CONFIGURATION.subConfigs.QUERY_BALANCE.value,
                null,
                {
                    USERID: Config.data.BANK_CONFIGURATION.subConfigs.USERID.value,
                    USERACCOUNT: accountNo
                }
            )
            if (!rs || rs.err != 0) return res.error(rs);
            return res.ok({ data: rs.data || {} });
        } catch (error) {
            return res.serverError();
        }
    },
    calculateFee: async (req, res) => {
        let { serviceCode } = req.body;
        if (!serviceCode) {
            return res.invalidParams();
        }
        let objectService = await Service.findOne({ code: serviceCode });
        req.body.serviceId = objectService.id;
        return require('./TransactionController').calculateAmountByVoucher(req, res);
    },
    checkExistedCustomerByPhone: async (req, res) => {
        try {
            let { phones } = req.body
            if (!phones || !phones.length) {
                return res.invalidParams({ message: "Phones can not be null" });
            }
            let objectData = await Corporate.find({
                where: {
                    phone: phones,
                    status: { "!=": [Corporate.STATUS.INIT, Corporate.STATUS.CLOSED] },
                    type: "retail"
                },
                select: ['phone'],
            }).meta({
                enableExperimentalDeepTargets: true,
            }) || []
            return res.ok({ data: objectData.map(el => el.phone) });
        } catch (error) {
            console.log(error)
            return res.serverError();
        }

    },
    getReportTransToCorporate: async (req, res) => {
        try {
            let { phone, serviceIds, query, limit = 10, skip = 0, select, sort = '{}' } = req.body
            query = query ? JSON.parse(query) : {}
            let queryInput = {}

            Object.entries(query).forEach(([key, value]) => {
                if (key === 'createdAt') {
                    if (value['>=']) {
                        queryInput['createdAt'] = {
                            ...queryInput['createdAt'],
                            $gte: moment(value['>=']).startOf('day').toDate()
                        };
                    }
                    if (value['<=']) {
                        queryInput['createdAt'] = {
                            ...queryInput['createdAt'],
                            $lte: moment(value['<=']).endOf('day').toDate()
                        };
                    }
                } else {
                    queryInput[key] = value.contains
                        ? new RegExp(value.contains.toString().trim(), "i")
                        : value;
                }
            });

            let params = {
                $or: [
                    { "sender.phone": phone },
                    { "receiver.phone": phone }
                ],
                ...queryInput
            }
            if (serviceIds && serviceIds.length > 0) {
                params["service"] = { "$in": serviceIds }
            }
            let trans = []

            let numTrans = await Transaction.getDatastore().manager.collection("transaction").count(params)

            if (numTrans > 0) {
                trans = await Transaction.getDatastore().manager.collection("transaction").find(params, JSON.parse(select)).limit(Number(limit)).skip(Number(skip)).sort(JSON.parse(sort)).toArray()
                trans.forEach(tran => {
                    if (tran.refFields && tran.refFields.BANKACCNO) {
                        tran.refFields.BANKACCNO = crypto.decrypt(tran.refFields.BANKACCNO) || '';
                    }
                    tran.discount = (tran.discounts.creditDiscount || 0) + (tran.discounts.debitDiscount || 0)
                })
            }
            return res.ok({ data: trans, count: numTrans })
        }
        catch (err) {
            console.log("getReportTransToCorporate", JSON.stringify(err))
            return res.serverError()
        }
    },
};

const cashCollectionReport = async (req, res, type = 'get_list') => {
    try {
        let { skip, limit, corpProduct, sender, transRefId, transName, startDate, endDate, corpProductID } = req.body;
        let { user } = req.info;

        let services = await Service.find({ code: Config.data.SERVICE.subConfigs.CASH_COLLECTION.value }).select(["id"]);
        let serviceIds = services.map(i => i.id);

        let query = {
            where: {
                service: serviceIds,
                "receiver.id": user.id
            }
        }
        if (corpProduct) query.where['refFields.CORPORATEPRODUCT'] = corpProduct
        if (sender) query.where.or = [{ 'sender.phone': { contains: sender } }, { 'sender.name': { contains: sender } }]
        if (transRefId) query.where.transRefId = transRefId
        if (transName) query.where.name = { contains: transName }
        if (startDate) {
            endDate = endDate || new Date();
            query.where.createdAt = {
                '>=': common.getDateTimeFormat(startDate, 'start'),
                '<=': common.getDateTimeFormat(endDate, 'end')
            }
        }
        if (corpProductID) query.where['refFields.PRODUCTID'] = corpProductID

        const additionalVals = ["VALUEFIELD19", "VALUEFIELD20", "VALUEFIELD18", "VALUEFIELD10", "VALUEFIELD16", "VALUEFIELD17", "VALUEFIELD4", "VALUEFIELD12", "VALUEFIELD5", "VALUEFIELD2", "VALUEFIELD3", "VALUEFIELD8", "VALUEFIELD1", "VALUEFIELD7", "VALUEFIELD15", "VALUEFIELD9", "VALUEFIELD11", "VALUEFIELD13", "VALUEFIELD6", "VALUEFIELD14"]
        if (type === 'export') {
            const maxRow = (Config.data.FILE_UPLOAD_SETTING.subConfigs.JOURNAL_ENTRY_MAX_ROWS_EXPORT || {}).value || constant.MAX_ROWS_EXPORT;
            const count = await Transaction.count(query).meta({ enableExperimentalDeepTargets: true });
            if (!count) {
                return respCode.ERR_NO_DATA_EXPORT;
            } else if (count > maxRow) {
                return respCode.ERR_DATA_TOO_BIG;
            }

            let headers = ["#", "Processed At", "Transaction RefID", "MFS_Trx_Status", "Biller Name", "Service Selected", "Transaction Amount", "Fees Collected", "Net Amount"];
            let checkMethod = exportFile.buildMethod('csv', constant.EXPORT_NAME.CASH_COLLECTION_REPORT, headers, '')
            if (corpProductID) {
                headers = ["#", "Transaction code", "Transaction name", "Transaction RefID", "Corporate product", "Date&Time", "Sender phone", "Sender name", "Origin amount", "Remarks", "Client ID", "Staff Name", "Staff Phone Number", "NRC", "Company Name"];
                checkMethod = exportFile.buildMethod('csv', constant.EXPORT_NAME.SHWE_MFI_REPORT, headers, '')
            }

            if (!checkMethod || checkMethod.err || !checkMethod.csvWriter) {
                return checkMethod;
            }
            res.ok();
            let { csvWriter, dir, filename } = checkMethod;
            const numRecord = constant.EXPORT_LIMIT;
            skip = 0;

            while (true) {
                query.select = Transaction.PUBLIC_FIELDS;
                query.skip = skip;

                let data = await Transaction.find(query).sort("createdAt DESC").meta({ enableExperimentalDeepTargets: true });

                // let productIds = data.map(i => i.refFields.PRODUCTID);
                // let billerForms = await BillerForm.find({ productId: productIds, userId: user.id })

                let records = []
                data.forEach((item, index) => {
                    let record = []
                    if (corpProductID)
                        record = [index + 1, item.code, item.name, item.transRefId, item.refFields.CORPORATEPRODUCT || '', moment(item.createdAt).format('YYYY-MM-DD HH:mm:ss'), item.sender.phone, item.sender.name, item.origAmount, item.message, item.refFields.VALUEFIELD1 || '', item.refFields.VALUEFIELD2 || '', item.refFields.VALUEFIELD3 || '', item.refFields.VALUEFIELD4 || '', item.refFields.VALUEFIELD5 || ''];
                    else record = [index + 1, moment(item.createdAt).format('YYYY-MM-DD HH:mm:ss'), item.transRefId, item.status, item.refFields.CORPORATEPRODUCT || '',
                    item.name, item.origAmount, item.fees.creditFee, item.amount];

                    // let billerForm = billerForms.find(bf => bf.productId === item.refFields.PRODUCTID);
                    // if (billerForms) {
                    //     for (let field of billerForm.fieldList) {
                    //         if (additionalVals.indexOf(field.fieldName) !== -1 && item.refFields[field.fieldName] && field.isIncludedInMIS) {
                    //             // let positionInHeader = headers.findIndex(i => i.includes("Name Field") && i.split(" ")[2] && i.split(" ")[2] == Number(field.fieldName.slice(-1)));
                    //             let positionInHeader = headers.findIndex(i => i === 'Biller Name');

                    //             record[positionInHeader] = field.label.en
                    //             record[positionInHeader + 1] = item.refFields[field.fieldName]
                    //         }
                    //     }
                    // }

                    records.push(record);
                })

                await csvWriter.writeRecords(records);

                if (data.length < numRecord) break;
                skip += data.length
            }


            let exportedFile = await fs.readFileSync(dir);
            exportedFile = "\uFEFF" + exportedFile;

            common.uploadFile('', Config.data.AMAZONE_S3.subConfigs.BUCKET_DOWNLOAD.value, filename, exportedFile, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet').then(s3 => {
                fs.unlinkSync(dir);
                console.log('Export Cash Collection Report Success...');
                if (s3 && s3.all) {
                    Notification.findOne({ code: Config.data.NOTIFICATION.subConfigs.CASH_COLLECTION.value }).then(ntf => {
                        if (ntf) {
                            let body = {
                                name: user.name,
                                phone: user.phone,
                                filename: filename,
                                processedAt: moment().format('YYYY-MM-DD HH:mm:ss'),
                                link: s3.all.Location
                            }
                            Notification.pushTemplateToSingleUser({ templateId: ntf.id, user: user, data: body })
                        }
                    }, err => {
                        log.logFile('CorporateChannelController', 'cashCollectionReport', 'find_notification', err.stack);
                    })
                }
            }, err => {
                log.logFile('CorporateChannelController', 'cashCollectionReport', 'exportFail', err.stack);
            })

            return { err: 200 };
        } else {
            let total = await Transaction.count(query).meta({ enableExperimentalDeepTargets: true });
            if (total) {
                query.skip = skip || 0;
                query.limit = limit || constant.NUM_LIST_ITEM;
                query.select = Transaction.PUBLIC_FIELDS
                let data = await Transaction.find(query).sort("createdAt DESC").meta({ enableExperimentalDeepTargets: true });

                // let productIds = data.map(i => i.refFields.PRODUCTID);
                // let billerForms = await BillerForm.find({ productId: productIds, userId: user.id })

                // for (let item of data) {
                //     let billerForm = billerForms.find(bf => bf.productId === item.refFields.PRODUCTID);
                //     if (billerForms) {
                //         for (let field of billerForm.fieldList) {
                //             if (additionalVals.indexOf(field.fieldName) !== -1 && item.refFields[field.fieldName] && field.isIncludedInMIS) {
                //                 item.refFields[`NAMEFIELD${field.fieldName.slice(-1)}`] = field.label.en
                //             }
                //         }
                //     }
                // }

                return { err: 200, data, total };
            } else {
                return { err: 200, data: [], total: 0 };
            }
        }
    } catch (error) {
        log.logFile('CorporateChannelController', 'cashCollectionReport', type, error.stack);
        return respCode.INTERNAL_SERVER_ERROR;
    }
}