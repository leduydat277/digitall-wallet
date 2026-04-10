/**
 * TransactionHistoryController
 *
 * @description :: Server-side logic for managing transactionhistories
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */
const moment = require('moment');
const _ = require('lodash');

const ObjectId = require('mongodb').ObjectID;

let self = module.exports = {



    getTransactionGroupService: async (req, res) => {
        try {
            let { startDate, endDate, typeTime } = req.body;

            let { user, client } = req.info;

            if (!typeTime) {
                return res.invalidParams();

            }
            if (typeTime == 'daily') {
                startDate = moment().startOf('day').format();
                endDate = moment().endOf('day').format();


            }
            if (typeTime == 'quarter') {
                startDate = moment().startOf('quarter').format();
                endDate = moment().endOf('quarter').format();

            }
            if (typeTime == 'weekly') {
                startDate = moment().startOf('isoWeek').format();;
                endDate = moment().endOf('isoWeek').format();
            }
            if (typeTime == 'monthly') {
                startDate = moment().startOf('month').format();
                endDate = moment().endOf('month').format();
            }
            if (typeTime == 'annually') {
                startDate = moment().startOf('year').format();
                endDate = moment().endOf('year').format();
            }



            if (!startDate || !endDate) {
                return res.invalidParams();
            }




            let query = [
                {
                    '$match': {
                        'createdAt': {
                            "$gte": new Date(moment(startDate).startOf('day').format()),
                            "$lte": new Date(moment(endDate).endOf('day').format())
                        },
                        'transType': { $in: [constant.STATUS.NORMAL, constant.STATUS.REFUND] },
                        $or: [{
                            "sender.id": user.id,
                            "sender.client": client.code
                        }, {
                            "receiver.id": user.id,
                            "receiver.client": client.code
                        },
                        { 'refFields.MASTERAGENTUSERID': user.id }]
                    }
                }, {
                    '$group': {
                        '_id': {
                            'name': '$name',
                            'currency': '$currency',
                            'serviceId': '$service'
                        },
                        'amount': {
                            '$sum': '$amount'
                        },
                        'numTrans': {
                            '$sum': 1
                        }
                    }
                },
                { $sort: { "_id": -1 } }
            ]
            Object.keys(query).forEach(key => { (query[key] == null || query[key] == "") && delete query[key] })
            try {
                let db = Transaction.getDatastore().manager;
                let collection = db.collection(Transaction.tableName);


                collection.aggregate(query).toArray(function (err, results) {
                    if (err) return res.serverError()
                    results.forEach(item => {
                        item.serviceId = item._id.serviceId,
                            item.name = item._id.name;

                    })
                    return res.ok({ data: results })
                })
            } catch (err) {
                return res.serverError()
            }

        } catch (err) {
            res.serverError()

        }

    },

    transHistory: async (req, res) => {
        let { startDate, endDate, serviceId, start, number, shopId, processedBy, transRefId, type = "all" } = req.body
        if (!startDate || !endDate || start == null || start == undefined || !number) {
            return res.invalidParams()
        }
        try {
            let { user, client } = req.info
            let arr = [];
            let processedAt = {
                ">=": startDate ? new Date(moment(startDate).startOf('day').format()) : null,
                "<=": endDate ? new Date(moment(endDate).endOf('day').format()) : null

            }
            let options = {
                where: {
                    or: [{ 'refFields.MASTERAGENTUSERID': user.id }],
                    processedAt,
                    status: [constant.STATUS.DONE, constant.STATUS.REFUNDED, constant.STATUS.REVERSED],
                    transType: [constant.TRANS_TYPE.NORMAL, constant.TRANS_TYPE.REFUND, constant.TRANS_TYPE.ADJUSTMENT, constant.TRANS_TYPE.CASHBACK],

                },
            }
            if (type == 'out') {
                options.where.or.push(
                    { "sender.id": user.id, "sender.client": client.code, },
                    { "processedBy.id": user.id, "processedBy.client": client.code },
                    { "processedBy.owner.id": user.id, "processedBy.owner.client": client.code })

            }
            else if (type == 'in') {
                options.where.or.push(
                    { "receiver.id": user.id, "receiver.client": client.code })

            }
            else {
                options.where.or.push(
                    { "sender.id": user.id, "sender.client": client.code, },
                    { "receiver.id": user.id, "receiver.client": client.code },
                    { "processedBy.id": user.id, "processedBy.client": client.code },
                    { "processedBy.owner.id": user.id, "processedBy.owner.client": client.code })

            }
            if (processedBy) {
                options.where.processedBy.id = processedBy
            }

            if (serviceId) {
                options.where.service = serviceId
            };
            if (shopId) {
                options.where["refFields.SHOPID"] = shopId
            }
            if (transRefId) {
                options.where.transRefId = transRefId
            }

            let total = await Transaction.count(options).meta({ enableExperimentalDeepTargets: true });
            options.select = Transaction.PUBLIC_FIELDS;

            let trans = await Transaction.find(options).meta({ enableExperimentalDeepTargets: true }).skip(Number(start)).limit(Number(number)).sort('id DESC');
            if (trans) {

                trans.forEach(item => {
                    let serviceObj = Object.keys(Service.cache).map(g => Service.cache[g]).find(s => s.id == item.service);
                    if (serviceObj.icon) item.icon = Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value + serviceObj.icon
                    if (serviceObj.historyResult && serviceObj.historyResult.length) {
                        let publicFields = _.cloneDeep(serviceObj.historyResult)
                        let obj = common.mappingDataFields(item, publicFields, configEnv.ENCRYPT_KEY);
                        obj.icon = item.icon
                        obj.transRefId = item.transRefId
                        obj.isV2 = true
                        obj.service = item.service
                        obj.currency = item.currency
                        obj.sender = item.sender
                        obj.receiver = item.receiver

                        arr.push(obj)
                    } else {
                        if (!item.depositor || !item.depositor.phone) {
                            item.depositor = item.sender;
                        }
                        if (!item.beneficiary || (!item.beneficiary.phone && !item.beneficiary.nric)) {
                            item.beneficiary = item.receiver;
                        }
                        if (item.cashcode && item.cashcode.cashcode) {
                            item.cashcode.cashcode.code = crypto.decrypt(item.cashcode.cashcode.code)
                        }

                        delete item.billerTrans;
                        delete item.bankTrans;

                        arr.push(item)
                    }
                })
            }

            log.logFile(req.info.client?.code, 'transHistory', 'SUCCESS', {
                "reqId": req.id,
                "type": req.info.client?.code,
                "category": "operation",
                "action": 'View transaction history',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": `${req.info.client?.code}: View transaction history`,
                "input": {
                    "headers": common.getHeadersLog(req),
                    "body": { ...req.body }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });


            return res.ok({
                data: arr,
                total: total
            })
        } catch (err) {
            sails.log(err);
            log.logFile('TransHistoryController', 'transHistory', 'err', err.stack)
            return res.serverError();
        }

    },


    // ******** Dev01 deleted from system 12/9/2019 (removed)

    getRevenue: async (req, res) => {
        try {
            let { startDate, endDate, typeTime } = req.body;

            let { user, client } = req.info;
            let service = Service.cache;
            let result = [];


            if (!typeTime) {
                return res.invalidParams();

            }

            let services = {};

            Object.keys(Service.cache).forEach(code => {
                if (code == Service.id.PAY_MERCHANT) {
                    services = {
                        id: Service.cache[code].id,
                        name: Service.cache[code].name,
                        code: Service.cache[code].code,
                        amount: 0,
                        numTrs: 0
                    }
                }

            })

            if (typeTime == 'searchDate') {
                let sDate = moment(new Date(startDate)).format('YYYY-MM-DD 00:00:00')
                let eDate = moment(new Date(endDate)).format('YYYY-MM-DD 23:59:00')

                if (!startDate || startDate == "") {
                    return res.invalidParams();
                }
                let processedAt = {
                    ">=": sDate,
                    "<=": eDate
                }

                let options = {
                    or: [{
                        "sender.id": user.id,
                        "sender.client": client.code
                    }, {
                        "receiver.id": user.id,
                        "receiver.client": client.code
                    }],
                    service: services.id,
                    status: 'done',
                    processedAt
                }

                Object.keys(options).forEach(key => { (options[key] == null || options[key] == "") && delete options[key] })
                let trans = await Transaction.find(options).meta({ enableExperimentalDeepTargets: true });


                for (let item of trans) {
                    if (item.service == services.id) {
                        services.numTrs++;
                        services.amount += item.amount;
                    }
                }
                return res.ok({ data: services })

            } else {
                if (typeTime == 'daily' || typeTime == 'weekly' || typeTime == 'monthly' || typeTime == 'quarter' || typeTime == 'lifetime' || typeTime == 'annually') {
                    let pockets = await Pocket.find({ user: user.id, client: client.code });
                    pockets.forEach(pocket => {
                        let reportTrans = user.reportTrans[pocket.id];
                        if (reportTrans) {
                            if (reportTrans[services.id] && reportTrans[services.id][typeTime]) {
                                reportTrans[services.id][typeTime].name = data.name;
                                reportTrans[services.id][typeTime].serviceId = data.id;

                                result.push(reportTrans[services.id][typeTime]);
                                services.amount += reportTrans[services.id][typeTime] ? reportTrans[services.id][typeTime].amount : 0;
                                services.numTrs += reportTrans[services.id][typeTime] ? reportTrans[services.id][typeTime].numTrs : 0;


                            }
                        }
                    })

                    return res.ok({ data: services })



                } else {
                    return res.invalidParams();
                }
            }
        } catch (err) {
            return res.serverError();
        }
    },


    // get info for Wallet -Dev01
    // Edit by Dev03 16/10/2019 
    getSummaryEmoney: async (req, res) => {
        let { startDate, endDate } = req.body
        if (!startDate || !endDate) {
            return res.invalidParams()
        }
        let { user, client } = req.info;
        let arrs = [];
        let data = [];



        let processedAt = {
            ">=": new Date(moment(startDate).startOf('day').format()),
            "<=": new Date(moment(endDate).endOf('day').format())
        }
        let options = {
            where: {
                or: [{
                    "sender.id": user.id,
                    "sender.client": client.code
                }, {
                    "receiver.id": user.id,
                    "receiver.client": client.code
                }],
                processedAt,
                status: constant.STATUS.DONE,


            },
            select: Transaction.PUBLIC_FIELDS,
        }
        try {

            let pocket = await Pocket.findOne({ where: { user: user.id, client: client.code, type: Pocket.TYPE.PRIMARY, isDefault: true }, select: ['id'] });
            if (!pocket) {
                res.serverError();

            }
            let trans = await Transaction.find(options).meta({ enableExperimentalDeepTargets: true });
            if (trans) {
                trans.forEach(item => {
                    arrs.push(item.transRefId);

                })
            }
            let transTrail = await TransactionTrail.find({ where: { id: arrs }, select: ['transStepLog', 'createdAt'] });
            transTrail.forEach(item => {
                if (item && item.transStepLog && item.transStepLog[3].glPostingLog) {
                    item.debitAmount = 0;
                    item.creditAmount = 0;
                    item.transStepLog[3].glPostingLog.forEach(el => {
                        item.debitAmount += (el.debit && el.debit.pocketId == pocket.id) ? el.amount : 0;
                        item.creditAmount += (el.credit && el.credit.pocketId == pocket.id) ? el.amount : 0;
                    })
                    data.push({
                        createdAt: item.createdAt,
                        debit: item.debitAmount,
                        credit: item.creditAmount
                    })
                }
            })
            return res.ok({
                data: data
            })

        } catch (err) {
            res.serverError({ message: err.message })
        }
    },


    // get info for  list activitiees of Wallet -Dev01
    getEmoneyActivity: async (req, res) => {
        let { startDate, endDate, serviceId, start, number } = req.body
        if (!startDate || !endDate) {
            return res.invalidParams()
        }

        let { user, client } = req.info;
        let arrs = [];
        // let data = [];
        let skip = start || 0;
        let limit = number || constant.NUM_LIST_ITEM;


        let processedAt = {
            ">=": new Date(moment(startDate).startOf('day').format()),
            "<=": new Date(moment(endDate).endOf('day').format())
        }
        let options = {
            where: {
                or: [{
                    "sender.id": user.id,
                    "sender.client": client.code
                }, {
                    "receiver.id": user.id,
                    "receiver.client": client.code
                }],
                processedAt,
                status: constant.STATUS.DONE,
            },

            select: ['id', 'code', 'name', 'desc', 'sender', 'currency', 'receiver', 'depositor', 'beneficiary', 'service', 'bankAccountNo', 'status', 'processedAt', 'createdAt', 'transRefId'],
            skip, limit
        }

        try {

            let pocket = await Pocket.findOne({ where: { user: user.id, client: client.code, type: Pocket.TYPE.PRIMARY, isDefault: true }, select: ['id'] });
            if (!pocket) {
                res.serverError();

            }
            let trans = await Transaction.find(options).meta({ enableExperimentalDeepTargets: true });
            if (trans) {
                trans.forEach(item => {
                    arrs.push(item.transRefId);

                })
            }

            let transTrail = await TransactionTrail.find({ where: { id: arrs }, select: ['transStepLog', 'createdAt'] });
            transTrail.forEach(item => {
                if (item && item.transStepLog && item.transStepLog[3].glPostingLog) {
                    item.debitAmount = 0;
                    item.creditAmount = 0;
                    item.transStepLog[3].glPostingLog.forEach(el => {
                        item.debitAmount += (el.debit && el.debit.type == 'productLevel' && el.debit.pocketId == pocket.id) ? el.amount : 0;
                        item.creditAmount += (el.credit && el.credit.type == 'productLevel' && el.credit.pocketId == pocket.id) ? el.amount : 0;
                    })

                }
            })

            trans.forEach(item => {
                item.debit = 0;
                item.credit = 0;
                let check = transTrail.filter(it => it.id == item.transRefId);
                item.debit = (check && check[0]) ? check[0].debitAmount : item.debit;
                item.credit = (check && check[0]) ? check[0].creditAmount : item.credit;
                if (item && (!item.depositor || !item.depositor.phone)) {
                    item.depositor = item.sender;
                }

                if (item && (!item.beneficiary || (!item.beneficiary.phone && !item.beneficiary.nric))) {
                    item.beneficiary = item.receiver;
                }
                if (item.bankTrans && item.bankTrans.data) {
                    item.bankTrans = {
                        err: item.bankTrans.err,
                        message: item.bankTrans.message,
                        debitAccount: item.bankTrans.data.FACCTNO,
                        creditAccount: item.bankTrans.data.TACCTNO
                    }
                }
                item.amount = item.credit - item.debit;

            });



            return res.ok({
                data: trans
            })

        } catch (err) {
            res.serverError({ message: err.message })
        }
    },

    // getBookkeeping: async (req, res) => {
    //     let { startDate, endDate, type } = req.body
    //     if (!startDate || !endDate || !type
    //         || (type == 'daily' && moment(endDate).diff(startDate, 'days') > 4)
    //         || (type == 'weekly' && moment(endDate).diff(startDate, 'weeks') > 4)
    //         || (type == 'monthly' && moment(endDate).diff(startDate, 'months') > 4)) {
    //         return res.invalidParams()
    //     }
    //     let { user, client } = req.info;
    //     try {
    //         let result = { type, data: {} }, dateFactor = 0;
    //         switch (type) {
    //             case 'daily':
    //                 dateFactor = moment(endDate).diff(moment(startDate), 'days');
    //                 for (let i = 0; i <= dateFactor; i++) {
    //                     let startTime = moment(endDate).subtract(i, 'day').format('YYYY-MM-DD');
    //                     let endTime = moment(endDate).subtract(i, 'day').format('YYYY-MM-DD');

    //                     let rs = await calculateBookkeeping({ startDate: startTime, endDate: endTime }, user, client)
    //                     result.data[moment(startTime).format('DD-MM')] = rs;
    //                 }
    //                 break;
    //             case 'weekly':
    //                 dateFactor = moment(endDate).diff(moment(startDate), 'weeks');
    //                 for (let i = 0; i <= dateFactor; i++) {
    //                     let startTime = moment(endDate).subtract(i + 1, 'weeks').add(1, 'days').format('YYYY-MM-DD');
    //                     let endTime = moment(endDate).subtract(i, 'weeks').format('YYYY-MM-DD');

    //                     let rs = await calculateBookkeeping({ startDate: startTime, endDate: endTime }, user, client)
    //                     result.data[moment(startTime).format('DD') + '-' + moment(endTime).format('DD')] = rs;
    //                 }
    //                 break;
    //             case 'monthly':
    //                 dateFactor = moment(endDate).diff(moment(startDate), 'months');
    //                 for (let i = 0; i <= dateFactor; i++) {
    //                     let startTime = moment(endDate).subtract(i, 'month').startOf('months').format('YYYY-MM-DD');
    //                     let endTime = moment(endDate).subtract(i, 'month').endOf('months').format('YYYY-MM-DD');

    //                     let rs = await calculateBookkeeping({ startDate: startTime, endDate: endTime }, user, client)
    //                     result.data[moment(startTime).format('MMM')] = rs;
    //                 }
    //                 break;
    //             default:
    //                 break;
    //         }
    //         return res.ok(result)
    //     } catch (err) {
    //         res.serverError()
    //     }
    // },



    /**** For Admin 
       * @author  Dev02
       * @function: listTransactionForAdmin ( Use for Transaction 360)
       * @creator  : Dev02: init function
       * @editor1 : Dev03: changed for sails v1 (26/10/2019)
       * @editor2 : Dev02: fix get data from transaction when status=done (13/12/2019)
       * @editor3 : Dev02: search by errormsg and errorCode (17/09/2020)
    */
    listTransactionForAdmin: async function (req, res) {
        try {
            let dataReq = validateData.validateFilterRequest("TXN_360", req);
            let { startDate, endDate, serviceId, start, limit, status, name, phone, channel, code, sortCreatedAt, transType, errorCode, errorMessage, originTransRefId } = dataReq
            let { user, client } = req.info
            let total = 0;
            let dt = [];

            let skip = start || 0;
            if ((errorCode && isNaN(errorCode)) || (code && code.length != 24)) {
                return res.ok({
                    data: dt,
                    total: 0
                })
            }
            let db = TransactionTrail.getDatastore().manager;
            let collection = db.collection(TransactionTrail.tableName);

            let options = {}
            if (serviceId && serviceId.length != 0) options.serviceId = { $in: serviceId }
            if (channel) options.client = channel
            if (status) options.status = status
            if (code) options._id = ObjectId(code)
            if (transType) options.transType = transType
            if (originTransRefId) options.originTransRefId = originTransRefId
            if (!isNaN(errorCode) && errorCode) options.errorCode = Number(errorCode)
            if (errorMessage) options.errorMsg = { '$regex': new RegExp(errorMessage, 'i') }

            if (phone) {
                options.$or = [
                    { ['outputMessage.SENDERPHONE']: { '$regex': new RegExp(phone, 'i') } },
                    { ['outputMessage.RECEIVERPHONE']: { '$regex': new RegExp(phone, 'i') } },
                    { ['outputMessage.TRANSBODY.DEPOSITORPHONE']: { '$regex': new RegExp(phone, 'i') } },
                    { ['outputMessage.TRANSBODY.BENEFICIARYPHONE']: { '$regex': new RegExp(phone, 'i') } }
                ]
            }

            if (startDate && endDate) {
                options.createdAt = {
                    "$gte": new Date(moment(startDate).startOf('day').format()),
                    "$lte": new Date(moment(endDate).endOf('day').format())
                }
            }

            let sort = (sortCreatedAt == "1") ? { createdAt: 1 } : { _id: -1 }

            total = await collection.countDocuments(options)
            // options.select = TransactionTrail.PUBLIC_FIELDS;
            if (total != null || total != undefined) {
                let selected = {}
                for (let item of TransactionTrail.PUBLIC_FIELDS) {
                    selected[item] = 1
                }
                let data = await collection.find(options).project(selected).sort(sort).skip(skip).limit(limit).toArray();
                for (let item of data) {
                    item.id = item._id.toString()
                    delete item._id
                }
                data.forEach(item => {
                    item.outputMessage.RECEIVERPHONE = item.outputMessage.RECEIVERPHONE ? item.outputMessage.RECEIVERPHONE : "_";
                    dt.push({
                        id: item.id,
                        code: item.code,
                        serviceName: item.serviceName ? item.serviceName : '_',
                        status: item.status,
                        client: item.outputMessage.CLIENT ? item.outputMessage.CLIENT : '_',
                        amount: (item.outputMessage.AMOUNT != null && item.outputMessage.AMOUNT != undefined) ? item.outputMessage.AMOUNT : '_',
                        senderPhone: item.outputMessage.SENDERPHONE ? item.outputMessage.SENDERPHONE : '_',
                        senderClient: item.outputMessage.SENDERCLIENT ? item.outputMessage.SENDERCLIENT : '_',
                        receiverPhone: item.outputMessage.BENEFICIARYPHONE ? item.outputMessage.BENEFICIARYPHONE : item.outputMessage.RECEIVERPHONE,
                        receiverClient: item.outputMessage.RECEIVERCLIENT ? item.outputMessage.RECEIVERCLIENT : '_',
                        receiverNric: item.outputMessage.BENEFICIARYNRIC ? item.outputMessage.BENEFICIARYNRIC : '_',
                        createdAt: item.createdAt,
                        deviceId: item.outputMessage.DEVICEID ? item.outputMessage.DEVICEID : '_',
                        transType: item.transType
                    })
                })
            }
            return res.ok({
                data: dt,
                total: total
            })
        } catch (err) {
            log.logFile('TransHistoryController', 'listTransactionForAdmin', err.stack)
            return res.serverError();
        }
    },



    /**
        * @author  Dev02
        * @function: Detail Transaction for Admin ( Use for Transaction 360)
        * @creator  : Dev02: init function
        * @editor1 : Dev03: changed for sails v1 (6/10/2019)
    * @editor3 : Dev02: add glReversalLog (17/09/2020)
    
    */
    detailTransactionForAdmin: async function (req, res) {
        let { transRefId } = req.body;
        if (!transRefId) {
            return res.invalidParams();
        }
        else {
            let pocketId = [];
            let gl = [];
            let trans = {};
            let listGL = '';
            let listPocket = '';
            try {
                // let transInfo = await Transaction.findOne({ transRefId })
                trans = await TransactionTrail.findOne({ id: transRefId });
                if (trans) {

                    if (trans.status == constant.STATUS.DONE) {
                        let transaction = await Transaction.findOne({ where: { transRefId: trans.id }, select: ['id', 'code', 'codeStatus', 'codeTransRefId'] });
                        trans.transaction = transaction ? transaction : '';
                        trans.service = await Service.findOne({ where: { id: trans.serviceId }, select: ['id', 'code', 'name'] });
                        if (trans.service && Config.data.SERVICE.subConfigs.AGENT_SEND_MONEY_NRIC_TO_NRIC && trans.service.code == Config.data.SERVICE.subConfigs.AGENT_SEND_MONEY_NRIC_TO_NRIC.value) {
                            trans.renewCashCode = ['pending', 'expired'].includes(transaction.codeStatus) ? true : false;
                        }
                    }
                    trans.sender = {
                        phone: trans.outputMessage && trans.outputMessage.SENDERPHONE ? trans.outputMessage.SENDERPHONE : '',
                        client: trans.outputMessage && trans.outputMessage.SENDERCLIENT ? trans.outputMessage.SENDERCLIENT : '',
                        id: trans.outputMessage && trans.outputMessage.SENDERID ? trans.outputMessage.SENDERID : '',
                        nirc: trans.outputMessage && trans.outputMessage.SENDERNRIC ? trans.outputMessage.SENDERNRIC : '',
                    }
                    trans.receiver = {
                        phone: trans.outputMessage && trans.outputMessage.RECEIVERPHONE ? trans.outputMessage.RECEIVERPHONE : '',
                        client: trans.outputMessage && trans.outputMessage.RECEIVERCLIENT ? trans.outputMessage.RECEIVERCLIENT : '',
                        id: trans.outputMessage && trans.outputMessage.RECEIVERID ? trans.outputMessage.RECEIVERID : '',
                        nirc: trans.outputMessage && trans.outputMessage.RECEIVERNRIC ? trans.outputMessage.RECEIVERNRIC : '',
                    }
                    trans.beneficiary = {
                        phone: trans.outputMessage && trans.outputMessage.TRANSBODY && trans.outputMessage.TRANSBODY.BENEFICIARYPHONE ? trans.outputMessage.TRANSBODY.BENEFICIARYPHONE : '',
                        client: trans.outputMessage && trans.outputMessage.TRANSBODY && trans.outputMessage.TRANSBODY.BENEFICIARYCLIENT ? trans.outputMessage.TRANSBODY.BENEFICIARYCLIENT : '',
                        id: trans.outputMessage && trans.outputMessage.TRANSBODY && trans.outputMessage.TRANSBODY.BENEFICIARYID ? trans.outputMessage.TRANSBODY.BENEFICIARYID : '',
                        nirc: trans.outputMessage && trans.outputMessage.TRANSBODY && trans.outputMessage.TRANSBODY.BENEFICIARYNRIC ? trans.outputMessage.TRANSBODY.BENEFICIARYNRIC : '',
                    }
                    trans.depositor = {
                        phone: trans.outputMessage && trans.outputMessage.TRANSBODY && trans.outputMessage.TRANSBODY.DEPOSITORPHONE ? trans.outputMessage.TRANSBODY.DEPOSITORPHONE : '',
                        client: trans.outputMessage && trans.outputMessage.TRANSBODY && trans.outputMessage.TRANSBODY.DEPOSITORCLIENT ? trans.outputMessage.TRANSBODY.DEPOSITORCLIENT : '',
                        id: trans.outputMessage && trans.outputMessage.TRANSBODY && trans.outputMessage.TRANSBODY.DEPOSITORID ? trans.outputMessage.TRANSBODY.DEPOSITORID : '',
                        nirc: trans.outputMessage && trans.outputMessage.TRANSBODY && trans.outputMessage.TRANSBODY.DEPOSITORNRIC ? trans.outputMessage.TRANSBODY.DEPOSITORNRIC : '',
                    }
                    trans.deviceId = trans.outputMessage && trans.outputMessage.DEVICEID ? trans.outputMessage.DEVICEID : '';


                    if (trans.outputMessage.TRANSBODY && trans.outputMessage.TRANSBODY.BANKACCOUNTID) {
                        let bankAccount = await BankAccount.findOne({ id: trans.outputMessage.TRANSBODY.BANKACCOUNTID });
                        trans.bankAccountNo = bankAccount ? bankAccount.accountNoShowed : "_";
                        if (bankAccount) {
                            let bank = await Bank.findOne({ id: bankAccount.refBank });
                            trans.bankName = bank ? bank.bankName : "_";
                        }

                    }
                    if (trans.transStepLog[3] && trans.transStepLog[3].serviceActionLog) {
                        delete trans.transStepLog[3].serviceActionLog.request;
                        delete trans.transStepLog[3].serviceActionLog.data;

                    }
                    if (trans.transStepLog[1] && trans.transStepLog[1].validateServiceAction && trans.transStepLog[1].validateServiceAction.billerEnquiry) {
                        delete trans.transStepLog[1].validateServiceAction.billerEnquiry.request;
                        delete trans.transStepLog[1].validateServiceAction.billerEnquiry.data;

                    }



                    if (trans.transStepLog && trans.transStep == 3 && trans.transStepLog[3] && trans.transStepLog[3].glPostingLog) {
                        trans.transStepLog[3].glPostingLog.forEach(el => {
                            if (el && el.debit && el.debit.type == 'productLevel') {
                                pocketId.push(el.debit.pocketId)

                            }
                            if (el && el.credit && el.credit.type == 'productLevel') {
                                pocketId.push(el.credit.pocketId)

                            }
                            if (el && el.debit && el.debit.type == 'glLevel') {
                                gl.push(el.debit.target)

                            }
                            if (el && el.credit && el.credit.type == 'glLevel') {
                                gl.push(el.credit.target)

                            }

                        });

                        listPocket = await Pocket.find({ id: pocketId })
                        listGL = await Account.find({ code: gl, currency: Config.data.LOCAL_CURRENCY.value });


                        trans.transStepLog[3].glPostingLog.forEach(el => {
                            if (listPocket) {
                                let pocketdr = listPocket.filter(item => el.debit.pocketId == item.id);
                                if (pocketdr.length > 0) {
                                    el.debit.phone = pocketdr[0].phone ? pocketdr[0].phone : null;
                                    el.debit.client = pocketdr[0].client ? pocketdr[0].client : null;


                                }
                                let pocketcr = listPocket.filter(item => el.credit.pocketId == item.id);
                                if (pocketcr.length > 0) {
                                    el.credit.phone = pocketcr[0].phone ? pocketcr[0].phone : null;
                                    el.credit.client = pocketcr[0].client ? pocketcr[0].client : null;

                                }
                            }
                            if (listGL) {
                                let gldr = listGL.filter(item => el.debit.target == item.code);
                                if (gldr.length > 0) {
                                    el.debit.glName = gldr[0].name ? gldr[0].name : null;
                                }
                                let glcr = listGL.filter(item => el.credit.target == item.code);
                                if (glcr.length > 0) {
                                    el.credit.glName = glcr[0].name ? glcr[0].name : null;
                                }
                            }


                        })
                        if (trans.transStepLog[3].glReversalLog) {
                            trans.transStepLog[3].glReversalLog.forEach(el => {
                                if (listPocket) {
                                    let pocketdr = listPocket.filter(item => el.debit.pocketId == item.id);
                                    if (pocketdr.length > 0) {
                                        el.debit.phone = pocketdr[0].phone ? pocketdr[0].phone : null;
                                        el.debit.client = pocketdr[0].client ? pocketdr[0].client : null;


                                    }
                                    let pocketcr = listPocket.filter(item => el.credit.pocketId == item.id);
                                    if (pocketcr.length > 0) {
                                        el.credit.phone = pocketcr[0].phone ? pocketcr[0].phone : null;
                                        el.credit.client = pocketcr[0].client ? pocketcr[0].client : null;

                                    }
                                }
                                if (listGL) {
                                    let gldr = listGL.filter(item => el.debit.target == item.code);
                                    if (gldr.length > 0) {
                                        el.debit.glName = gldr[0].name ? gldr[0].name : null;
                                    }
                                    let glcr = listGL.filter(item => el.credit.target == item.code);
                                    if (glcr.length > 0) {
                                        el.credit.glName = glcr[0].name ? glcr[0].name : null;
                                    }
                                }


                            })
                            Object.keys(trans.transStepLog[3].glReversalLog).forEach(key => { trans.transStepLog[3].glPostingLog[key] === null && delete trans.transStepLog[3].glReversalLog[key] });

                        }
                        Object.keys(trans.transStepLog[3].glPostingLog).forEach(key => { trans.transStepLog[3].glPostingLog[key] === null && delete trans.transStepLog[3].glPostingLog[key] });

                    }

                    let serviceId = (Config.data.SERVICE.subConfigs.ADJUSTMENT_TRANSACTION || {}).value
                    let adjTxns = await TransactionTrail.find({ serviceId, originTransRefId: transRefId }).select(['id']);
                    if (adjTxns.length) trans.adjTxns = adjTxns

                    return res.ok({ data: trans })
                }
                else {
                    return res.ok({ data: trans })
                }

            } catch (err) {
                log.logFile('TransactionTrailController', 'getDetail', 'TransactionTrail', err);
                res.serverError({ message: err.message });
            }


        }

    },




    /** For Admin 
          * @author  Dev02
          * @function: getHistoryTransactionAdmin ( Use for Transaction History)
          * @creator  : Dev02: init function 14/12/2019
          * @editor1 Dev02( 14/12/1999)
       */
    getHistoryTransactionAdmin: async function (req, res) {
        try {
            let { fromDate, toDate, skip, limit, status, codeStatus, serviceName, phone, refCode, refId, channel, originTransRefId } = req.body

            skip = skip || 0;
            limit = limit || constant.NUM_LIST_ITEM;
            let db = Transaction.getDatastore().manager;
            let collection = db.collection(Transaction.tableName);

            let options = {}
            createdAt = {}
            if (fromDate || toDate) {
                options.createdAt = {};
                if (fromDate) {
                    options.createdAt.$gte = new Date(moment(fromDate).startOf('day').toISOString());
                }
                if (toDate) {
                    options.createdAt.$lte = new Date(moment(toDate).endOf('day').toISOString());
                }
            }

            if (status) {
                options.status = status
            }
            if (codeStatus) {
                options.codeStatus = codeStatus
            }
            if (serviceName && serviceName.length > 0) {
                options.service = { $in: serviceName }

            }
            if (phone) {
                options.$or = [
                    { ['sender.phone']: { '$regex': new RegExp(phone, 'i') } },
                    { ['receiver.phone']: { '$regex': new RegExp(phone, 'i') } },
                    { ['beneficiary.phone']: { '$regex': new RegExp(phone, 'i') } },
                    { ['depositor.phone']: { '$regex': new RegExp(phone, 'i') } }
                ]
            }
            if (refCode) {
                options.code = { '$regex': new RegExp(refCode, 'i') }
            }
            if (refId) {
                options.transRefId = { '$regex': new RegExp(refId, 'i') }
            }
            if (channel) {
                options['processedBy.client'] = channel
            }
            if (originTransRefId) options.originTransRefId = originTransRefId


            let total = await collection.countDocuments(options)
            let data = await collection.find(options).skip(skip).limit(limit).sort({ _id: -1 }).toArray()
            for (let item of data) {
                item.id = item._id.toString()
                delete item._id
            }

            return res.ok({ data, total })
        } catch (err) {
            return res.serverError({ message: err.message });
        }

    },

    findTransByTransRefId: async (req, res) => {
        try {
            let { transRefId } = req.body;
            if (!transRefId) return res.badRequest()

            let trans = await TransactionTrail.findOne({ id: transRefId })
            if (!trans) return res.notFound()
            if (trans) {
                let transaction = await Transaction.findOne({ where: { transRefId } });
                if (trans.status == constant.STATUS.DONE) {

                    trans.transaction = transaction ? transaction : '';
                    trans.service = await Service.findOne({ where: { id: trans.serviceId }, select: ['id', 'code', 'name'] });
                    if (trans.service && Config.data.SERVICE.subConfigs.AGENT_SEND_MONEY_NRIC_TO_NRIC && trans.service.code == Config.data.SERVICE.subConfigs.AGENT_SEND_MONEY_NRIC_TO_NRIC.value) {
                        trans.renewCashCode = ['pending', 'expired'].includes(transaction.codeStatus) ? true : false;
                    }
                }

                trans.sender = {
                    name: transaction.sender.name,
                    phone: trans.outputMessage && trans.outputMessage.SENDERPHONE ? trans.outputMessage.SENDERPHONE : '',
                    client: trans.outputMessage && trans.outputMessage.SENDERCLIENT ? trans.outputMessage.SENDERCLIENT : '',
                    id: trans.outputMessage && trans.outputMessage.SENDERID ? trans.outputMessage.SENDERID : '',
                    nirc: trans.outputMessage && trans.outputMessage.SENDERNRIC ? trans.outputMessage.SENDERNRIC : '',
                }
                trans.receiver = {
                    name: transaction.receiver.name,
                    phone: trans.outputMessage && trans.outputMessage.RECEIVERPHONE ? trans.outputMessage.RECEIVERPHONE : '',
                    client: trans.outputMessage && trans.outputMessage.RECEIVERCLIENT ? trans.outputMessage.RECEIVERCLIENT : '',
                    id: trans.outputMessage && trans.outputMessage.RECEIVERID ? trans.outputMessage.RECEIVERID : '',
                    nirc: trans.outputMessage && trans.outputMessage.RECEIVERNRIC ? trans.outputMessage.RECEIVERNRIC : '',
                }
                trans.beneficiary = {
                    name: transaction.beneficiary.name,
                    phone: trans.outputMessage && trans.outputMessage.TRANSBODY && trans.outputMessage.TRANSBODY.BENEFICIARYPHONE ? trans.outputMessage.TRANSBODY.BENEFICIARYPHONE : '',
                    client: trans.outputMessage && trans.outputMessage.TRANSBODY && trans.outputMessage.TRANSBODY.BENEFICIARYCLIENT ? trans.outputMessage.TRANSBODY.BENEFICIARYCLIENT : '',
                    id: trans.outputMessage && trans.outputMessage.TRANSBODY && trans.outputMessage.TRANSBODY.BENEFICIARYID ? trans.outputMessage.TRANSBODY.BENEFICIARYID : '',
                    nirc: trans.outputMessage && trans.outputMessage.TRANSBODY && trans.outputMessage.TRANSBODY.BENEFICIARYNRIC ? trans.outputMessage.TRANSBODY.BENEFICIARYNRIC : '',
                }
                trans.depositor = {
                    name: transaction.depositor.name,
                    phone: trans.outputMessage && trans.outputMessage.TRANSBODY && trans.outputMessage.TRANSBODY.DEPOSITORPHONE ? trans.outputMessage.TRANSBODY.DEPOSITORPHONE : '',
                    client: trans.outputMessage && trans.outputMessage.TRANSBODY && trans.outputMessage.TRANSBODY.DEPOSITORCLIENT ? trans.outputMessage.TRANSBODY.DEPOSITORCLIENT : '',
                    id: trans.outputMessage && trans.outputMessage.TRANSBODY && trans.outputMessage.TRANSBODY.DEPOSITORID ? trans.outputMessage.TRANSBODY.DEPOSITORID : '',
                    nirc: trans.outputMessage && trans.outputMessage.TRANSBODY && trans.outputMessage.TRANSBODY.DEPOSITORNRIC ? trans.outputMessage.TRANSBODY.DEPOSITORNRIC : '',
                }
                trans.creditFee = trans.outputMessage.CREDITFEE
                trans.debitFee = trans.outputMessage.DEBITFEE
                trans.amount = trans.outputMessage.AMOUNT
                trans.totalAmount = trans.outputMessage.TOTALAMOUNT
            }


            return res.ok({ data: trans })
        } catch (err) {
            return res.serverError({ message: err.message })
        }
    },

    findTxnoprtCashOut: async (req, res) => {
        try {
            let { fromDate, toDate, skip, limit, status, createdBy, name, phone, service } = req.body
            skip = skip || 0;
            limit = limit || constant.NUM_LIST_ITEM;

            let configs = (Config.data.SERVICE.subConfigs.OPERATOR_CASHOUT_SERVICES || {}).value
            if (!configs) return res.ok({ data: [], total: 0 })

            let services = await Service.find({ where: { code: configs.map(c => c.serviceCode) }, select: ['id'] })

            let db = Transaction.getDatastore().manager;
            let collection = db.collection(Transaction.tableName);

            let options = { service: { $in: services.map(s => s.id) } }

            if (status) {
                options.status = status
            }
            if (fromDate) {
                options.createdAt = {
                    "$gte": new Date(moment(fromDate).startOf('day').format()),
                    "$lte": toDate ? new Date(moment(toDate).endOf('day').format()) : new Date(moment(new Date()).endOf('day').format())
                }
            }

            if (createdBy) {
                options['processedBy.name'] = { '$regex': new RegExp(createdBy, 'i') }
            }

            if (name) {
                options['sender.name'] = { '$regex': new RegExp(name, 'i') }
            }

            if (phone) {
                options['sender.phone'] = { '$regex': new RegExp(phone, 'i') }
            }
            if (service && service.length) options.service = { $in: service }

            let total = await collection.countDocuments(options)
            let selected = {}
            for (let item of Transaction.PUBLIC_FIELDS) {
                selected[item] = 1
            }
            let data = await collection.find(options).project(selected).skip(skip).limit(limit).sort({ _id: -1 }).toArray()
            for (let item of data) {
                item.id = item._id.toString()
                delete item._id
            }

            return res.ok({ data, total })
        } catch (err) {
            return res.serverError()
        }
    },


    findTxnoprtCashIn: async (req, res) => {
        try {
            let { fromDate, toDate, skip, limit, status, createdBy, name, phone, service } = req.body
            skip = skip || 0;
            limit = limit || constant.NUM_LIST_ITEM;

            let configs = (Config.data.SERVICE.subConfigs.OPERATOR_CASHIN_SERVICES || {}).value
            if (!configs) return res.ok({ data: [], total: 0 })

            let services = await Service.find({ where: { code: configs.map(c => c.serviceCode) }, select: ['id'] })

            let db = Transaction.getDatastore().manager;
            let collection = db.collection(Transaction.tableName);

            let options = { service: { $in: services.map(s => s.id) } }

            if (status) {
                options.status = status
            }
            if (fromDate) {
                options.createdAt = {
                    "$gte": new Date(moment(fromDate).startOf('day').format()),
                    "$lte": toDate ? new Date(moment(toDate).endOf('day').format()) : new Date(moment(new Date()).endOf('day').format())
                }
            }

            if (createdBy) {
                options['processedBy.name'] = { '$regex': new RegExp(createdBy, 'i') }
            }

            if (name) {
                options['receiver.name'] = { '$regex': new RegExp(name, 'i') }
            }

            if (phone) {
                options['receiver.phone'] = { '$regex': new RegExp(phone, 'i') }
            }
            if (service && service.length) options.service = { $in: service }

            let total = await collection.countDocuments(options)
            let selected = {}
            for (let item of Transaction.PUBLIC_FIELDS) {
                selected[item] = 1
            }
            let data = await collection.find(options).project(selected).skip(skip).limit(limit).sort({ _id: -1 }).toArray()
            for (let item of data) {
                item.id = item._id.toString()
                delete item._id
            }

            return res.ok({ data, total })
        } catch (err) {
            return res.serverError()
        }
    },

    /**
     * check transaction if existed by event Id - funflow
     */
    inquiryTransaction: async (req, res) => {
        let { eventId, companyId } = req.body;
        if (!eventId || !companyId) {
            return res.invalidParams();
        }

        let transaction = await Transaction.getDatastore().manager.collection(Transaction.tableName).findOne({
            'refFields.EVENTiD': eventId,
            'refFields.COMPANYID': companyId
        }, { 'transRefId': 1, 'status': 1 });
        if (!transaction) {
            return res.notFound();
        }

        return res.ok({ transRefId: transaction.transRefId, status: transaction.status });
    },
    //export transaction 360
    export360CollectionList: async (req, res) => {
        try {
            let dataReq = validateData.validateFilterRequest("TXN_360", req);
            let { startDate, endDate, serviceId, start, limit, status, name, phone, channel, code, sortCreatedAt, transType, errorCode, errorMessage, originTransRefId } = dataReq
            let { user, client } = req.info
            let query = { where: {} };
            let total = 0;
            let dt = [];
            let skip = start || 0;
            let options = {
                serviceId: serviceId && serviceId.length != 0 ? serviceId : null,
                client: channel ? channel : null,
                status: status ? status : null,
                id: code ? code : null,
                transType: transType ? transType : null,
                originTransRefId: originTransRefId ? originTransRefId : null,
                errorCode: isNaN(errorCode) || !errorCode ? null : errorCode,
                errorMsg: errorMessage ? {
                    'contains': errorMessage
                } : null
            }
            if (phone) {
                options.or = [
                    { ['outputMessage.SENDERPHONE']: { 'contains': phone } },
                    { ['outputMessage.RECEIVERPHONE']: { 'contains': phone } },
                    { ['outputMessage.TRANSBODY.DEPOSITORPHONE']: { 'contains': phone } },
                    { ['outputMessage.TRANSBODY.BENEFICIARYPHONE']: { 'contains': phone } }
                ]
            }

            if (startDate && endDate) {
                options.createdAt = {
                    ">=": new Date(moment(startDate).startOf('day').format()),
                    "<=": new Date(moment(endDate).endOf('day').format())
                }
            }

            let sort = (sortCreatedAt == "1") ? 'createdAt ASC' : 'id DESC'

            Object.keys(options).forEach(item => {
                options[item] === null && delete options[item];
            })
            query.where = { ...options };
            const additionalVals = ["VALUEFIELD19", "VALUEFIELD20", "VALUEFIELD18", "VALUEFIELD10", "VALUEFIELD16", "VALUEFIELD17", "VALUEFIELD4", "VALUEFIELD12", "VALUEFIELD5", "VALUEFIELD2", "VALUEFIELD3", "VALUEFIELD8", "VALUEFIELD1", "VALUEFIELD7", "VALUEFIELD15", "VALUEFIELD9", "VALUEFIELD11", "VALUEFIELD13", "VALUEFIELD6", "VALUEFIELD14"]
            const maxRow = (Config.data.FILE_UPLOAD_SETTING.subConfigs.JOURNAL_ENTRY_MAX_ROWS_EXPORT || {}).value || constant.MAX_ROWS_EXPORT;
            const count = await TransactionTrail.count(query).meta({ enableExperimentalDeepTargets: true });
            if (!count) {
                return res.error(respCode.get(res, respCode.ERR_NO_DATA_EXPORT));
            } else if (count > maxRow) {
                return res.error(respCode.get(res, respCode.ERR_DATA_TOO_BIG));;
            }
            else {
                delete query.where;
                query.where = { ...options };
            }
            let objReportSummary = await ReportSummary.create({
                name: constant.EXPORT_NAME.TRANSACTION_360_REPORT,
                user: {
                    id: user.id,
                    phone: user.phone,
                    name: user.name,
                    client: client.code
                },
                status: constant.STATUS.PROCESSING
            });

            const headers = ["#", "Transaction RefID", "Transaction Code", "Transaction Type", "Status", "Sender Phone", "Sender Client", "Receiver Phone", "Receiver Client", "Created At", "Channel", "Amount", "Type", "GL Posting"];
            let checkMethod = exportFile.buildMethod('csv', constant.EXPORT_NAME.TRANSACTION_360_REPORT, headers, '')
            if (!checkMethod || checkMethod.err || !checkMethod.csvWriter) {
                return checkMethod;
            }
            res.ok();
            let { csvWriter, dir, filename } = checkMethod;
            const numRecord = constant.EXPORT_LIMIT;
            skip = 0;

            while (true) {
                query.select = TransactionTrail.PUBLIC_FIELDS;
                query.skip = skip;
                let data = await TransactionTrail.find(query).sort("createdAt DESC").meta({ enableExperimentalDeepTargets: true });
                let records = []
                let listPocket = '';
                let listGL = '';
                let pocketId = [];
                let gl = [];
                data.forEach((item, index) => {
                    if (item.transStepLog && item.transStep == 3 && item.transStepLog[3] && item.transStepLog[3].glPostingLog) {
                        item.transStepLog[3].glPostingLog.forEach(el => {
                            if (el && el.debit && el.debit.type == 'productLevel') {
                                pocketId.push(el.debit.pocketId)

                            }
                            if (el && el.credit && el.credit.type == 'productLevel') {
                                pocketId.push(el.credit.pocketId)

                            }
                            if (el && el.debit && el.debit.type == 'glLevel') {
                                gl.push(el.debit.target)

                            }
                            if (el && el.credit && el.credit.type == 'glLevel') {
                                gl.push(el.credit.target)
                            }
                        });

                    }
                })
                listPocket = await Pocket.find({ id: pocketId })
                listGL = await Account.find({ code: gl, currency: Config.data.LOCAL_CURRENCY.value });
                data.forEach((item, index) => {
                    let glPosting = "";
                    if (item.transStepLog && item.transStep == 3 && item.transStepLog[3] && item.transStepLog[3].glPostingLog) {
                        for (let x of item.transStepLog[3].glPostingLog) {
                            glPosting += x.desc + "\n";
                            glPosting += `Debit  ${x.amount} ${Config.data.LOCAL_CURRENCY.value} from `;
                            if (x.debit.type == "glLevel") {
                                glPosting += x.debit.target + ` (${listGL.find(u => u.code == x.debit.target).name || ""})\n`
                            }
                            else {
                                let pocket = listPocket.find(u => u.id == x.debit.pocketId) || {};
                                glPosting += pocket.phone + ` (${pocket.client})\n`;
                            }
                            glPosting += `Credit  ${x.amount} ${Config.data.LOCAL_CURRENCY.value} to `
                            if (x.credit.type == "glLevel") {
                                glPosting += x.credit.target + ` (${listGL.find(u => u.code == x.credit.target).name || ""})\n`
                            }
                            else {
                                let pocket = listPocket.find(u => u.id == x.credit.pocketId) || {};
                                glPosting += pocket.phone + ` (${pocket.client})\n`;
                            }
                        }
                    }
                    let record = [index + 1, item.id, `${item.code}`, item.serviceName, item.status, item.outputMessage.SENDERPHONE || "", item.outputMessage.SENDERCLIENT || "", item.outputMessage.RECEIVERPHONE || "",
                    item.outputMessage.RECEIVERCLIENT || "", moment(item.createdAt).format('YYYY-MM-DD HH:mm:ss'), item.client, item.outputMessage.AMOUNT || "", item.transType, glPosting];
                    records.push(record);
                })
                await csvWriter.writeRecords(records);
                if (data.length < numRecord) break;
                skip += data.length
            }
            await exportFile.moveFile('csv', user, dir, constant.EXPORT_NAME.TRANSACTION_360_REPORT, filename, objReportSummary, 'TRANSACTION_360_REPORT');
            return;

        } catch (error) {
            log.logFile('TransHistoryController', 'export360CollectionList', 'error', error.stack);
            return res.error(respCode.get(res, respCode.INTERNAL_SERVER_ERROR));
        }
    },
    getListTrans: async (req, res) => {
        let { startDate, endDate, serviceId, start, number, shopId, processedBy, transRefId } = req.body
        if (!startDate || !endDate || start == null || start == undefined || !number) {
            return res.invalidParams()
        }
        try {
            let { user, client } = req.info
            let arr = [];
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
                    {
                        "processedBy.owner.id": user.id,
                        "processedBy.owner.client": client.code
                    },
                    { 'refFields.MASTERAGENTUSERID': user.id }
                    ],
                    processedAt,
                    status: [constant.STATUS.DONE, constant.STATUS.REFUNDED, constant.STATUS.REVERSED]
                },
            }
            if (processedBy) {
                options.where.processedBy.id = processedBy
            }

            if (serviceId) {
                options.where.service = serviceId
            };
            if (shopId) {
                options.where["refFields.SHOPID"] = shopId
            }
            if (transRefId) {
                options.where.transRefId = transRefId
            }

            let total = await Transaction.count(options).meta({ enableExperimentalDeepTargets: true });
            options.select = Transaction.PUBLIC_FIELDS;

            let trans = await Transaction.find(options).meta({ enableExperimentalDeepTargets: true }).skip(Number(start)).limit(Number(number)).sort('id DESC');
            if (trans) {
                trans.forEach(item => {
                    let serviceObj = Object.keys(Service.cache).map(g => Service.cache[g]).find(s => s.id == item.service);
                    if (serviceObj.icon) item.icon = Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value + serviceObj.icon
                    if (serviceObj.historyResult && serviceObj.historyResult.length) {
                        let publicFields = _.cloneDeep(serviceObj.historyResult)
                        let obj = common.mappingDataFields(item, publicFields, configEnv.ENCRYPT_KEY);
                        obj.icon = item.icon
                        obj.transRefId = item.transRefId
                        obj.isV2 = true
                        obj.service = item.service
                        obj.currency = item.currency
                        obj.amountDetail = obj.amountDetail ? obj.amountDetail : item.amountDetail || {};
                        obj.allowMoveCategory = serviceObj?.allowMoveCategory || 0;

                        arr.push(obj)
                    } else {
                        if (!item.depositor || !item.depositor.phone) {
                            item.depositor = item.sender;
                        }
                        if (!item.beneficiary || (!item.beneficiary.phone && !item.beneficiary.nric)) {
                            item.beneficiary = item.receiver;
                        }
                        if (item.cashcode && item.cashcode.cashcode) {
                            item.cashcode.cashcode.code = crypto.decrypt(item.cashcode.cashcode.code)
                        }
                        item.allowMoveCategory = serviceObj?.allowMoveCategory || 0;

                        delete item.billerTrans;
                        delete item.bankTrans;

                        arr.push(item)
                    }
                })
            }
            return res.ok({
                data: arr,
                total: total
            })
        } catch (err) {
            sails.log(err);
            log.logFile('TransHistoryController', 'getListTrans', 'err', err.stack)
            return res.serverError();
        }

    }
};

// const calculateBookkeeping = async (params = {}, user = {}, client = {}) => {
//     let { startDate, endDate } = params;
//     if (!startDate || !endDate) return {};

//     try {
//         let processedAt = {
//             ">=": new Date(moment(startDate).startOf('day').format()),
//             "<=": new Date(moment(endDate).endOf('day').format())
//         }
//         let options = {
//             where: {
//                 or: [{
//                     "sender.id": user.id,
//                     "sender.client": client.code
//                 }, {
//                     "receiver.id": user.id,
//                     "receiver.client": client.code
//                 }],
//                 processedAt,
//                 status: constant.STATUS.DONE,


//             },
//             select: Transaction.PUBLIC_FIELDS,
//         }

//         let pocket = await Pocket.findOne({ where: { user: user.id, client: client.code, type: Pocket.TYPE.PRIMARY, isDefault: true }, select: ['id'] });
//         if (!pocket) {
//             return respCode.INTERNAL_SERVER_ERROR

//         }
//         let trans = await Transaction.find(options).meta({ enableExperimentalDeepTargets: true });
//         let arrTransRefId = trans.map(t => t.transRefId)
//         let pocketEntries = await PocketEntry.getDatastore().manager.collection(PocketEntry.tableName).aggregate(
//             [
//                 {
//                     $match: {
//                         transRefId: { $in: arrTransRefId },
//                         $or: [
//                             { credit: pocket.id },
//                             { debit: pocket.id }
//                         ]
//                     }
//                 },
//                 {
//                     $group: {
//                         _id: {
//                             transRefId: "$transRefId", debit: "$debit", date: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, credit: "$credit", currency: '$currency', transType: '$transType'
//                         },
//                         amount: { $sum: "$amount" }
//                     }
//                 }
//             ]
//         ).toArray();
//         let detail = { income: {}, expense: {} }
//         let senderTransRefIds = trans.filter(t => t.sender && t.sender.id && t.sender.id == user.id).map(t => t.transRefId)
//         let receiverTransRefIds = trans.filter(t => t.receiver && t.receiver.id && t.receiver.id == user.id).map(t => t.transRefId)
//         pocketEntries.filter(t => receiverTransRefIds.includes(t._id.transRefId) && t._id.credit && t._id.credit == pocket.id)
//             .map(t => {
//                 let txn = trans.find(i => i.transRefId == t._id.transRefId)
//                 if (!detail.income[txn.transType]) detail.income[txn.transType] = { amount: 0, transRefId: [] }
//                 detail.income[txn.transType].transRefId.push(txn.transRefId)
//             })
//         pocketEntries.filter(t => senderTransRefIds.includes(t._id.transRefId) && t._id.debit && t._id.debit == pocket.id)
//             .map(t => {
//                 let txn = trans.find(i => i.transRefId == t._id.transRefId)
//                 if (!detail.expense[txn.transType]) detail.expense[txn.transType] = { amount: 0, transRefId: [] }
//                 detail.expense[txn.transType].transRefId.push(txn.transRefId)
//             })
//         Object.keys(detail.income).map(k => detail.income[k].amount = pocketEntries.filter(p => detail.income[k].transRefId.includes(p._id.transRefId)).reduce((sum, current) => sum + current.amount, 0))
//         Object.keys(detail.expense).map(k => detail.expense[k].amount = pocketEntries.filter(p => detail.expense[k].transRefId.includes(p._id.transRefId)).reduce((sum, current) => sum + current.amount, 0))
//         let totalIncomeAmount = Object.keys(detail.income).map(k => detail.income[k].amount).reduce((sum, current) => sum + current, 0)
//         let totalExpenseAmount = Object.keys(detail.expense).map(k => detail.expense[k].amount).reduce((sum, current) => sum + current, 0)

//         return ({
//             total: {
//                 income: totalIncomeAmount,
//                 expense: totalExpenseAmount
//             },
//             detail
//         })
//     } catch (e) {
//         console.log('calculateBookkeeping failed ====' + e.stack);
//         return {}
//     }
// }