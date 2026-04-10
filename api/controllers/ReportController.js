/**
 * ReportController
 *
 * @description :: Server-side logic for managing reports
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */
const moment = require('moment');
const ExcelJS = require('exceljs');
const uuid = require('uuid');
const fs = require("fs");
const jwt = require("jsonwebtoken");

module.exports = {

    reportAllTransaction: async (req, res) => {
        let result = await getAllTxnsV2(req, res);
        if (!result || result.err !== respCode.CODESUCCESS) {
            return res.error(result);
        }

        return res.ok(result)
    },

    exportReportAllTransaction: async (req, res) => {
        let result = await getAllTxnsV2(req, res, 'export');
        if (!result || result.err !== respCode.CODESUCCESS) {
            return res.error(result);
        }

        return;
    },


    findTxnPaymentGateway: async (req, res) => {
        let objData = await listTxnPaymentGateway(req, res);

        return res.ok({ data: objData.data })
    },

    exportTxnPaymentGateway: async (req, res) => {
        let objData = await listTxnPaymentGateway(req, res, 'export'), data = [];
        let { gateway } = req.body;

        objData.data.forEach((item, index) => {
            data.push({
                no: index + 1,
                date: moment(item.createdAt).format('MM/DD/YYYY HH:mm'),
                transRefId: item.transRefId,
                transRefIdExecute: item.transRefIdExecute,
                invoiceNo: item.invoiceNo,
                status: item.status,
                phone: item.user.phone,
                client: item.user.client,
                amount: item.amount,
                errorMsg: item.errorMsg,
                mpuRefId: gateway == 'mpu' && item.status === 'done' ? item.callback.tranRef : '-'
            })
        })

        let subInfo = {
            fromDate: moment(objData.fromDate).format('MM/DD/YYYY'),
            toDate: moment(objData.toDate).format('MM/DD/YYYY')
        }
        let template = '', name = '';

        if (gateway == 'mpu') {
            template = constant.EXPORT_TEMP.REPORT_MPU
            name = constant.EXPORT_NAME.REPORT_MPU
        } else if (gateway == 'cybersource') {
            template = constant.EXPORT_TEMP.CASHIN_VISA_CYBERSOURCE
            name = constant.EXPORT_NAME.CASHIN_VISA_CYBERSOURCE
        }

        return res.ok(await exportFile.genFile({ data, subInfo }, template, name))
    },

    getInformTransPaymentGateway: async (req, res) => {
        try {
            let { invoiceNo } = req.body, transTrailExec = {};
            if (!invoiceNo) return res.invalidParams();

            let pmgw = await PaymentGateWay.findOne({ invoiceNo });
            if (!pmgw) return res.notFound();

            if (pmgw.status != 'pending' && pmgw.transRefIdExecute) {
                transTrailExec = await TransactionTrail.findOne({ where: { id: pmgw.transRefIdExecute }, select: TransactionTrail.PUBLIC_FIELDS })
            }
            pmgw.transTrailExec = transTrailExec || {}

            return res.ok({ data: pmgw })
        } catch (error) {
            log.logFile('ReportController', 'getInformTransPaymentGateway', 'ERROR ', { error: error.stack })
            return res.serverError();
        }
    },

    findGlDetailPMG: async function (req, res) {
        try {
            let result = await getLsGlDetailPMG(req, res);
            return res.ok({ data: result.dt })
        } catch (error) {
            log.logFile('ReportController', 'findGlDetailPMG', 'ERROR', { error: error.stack });
            return res.serverError();
        }
    },

    expGlDetailPMG: async function (req, res) {
        try {
            let result = await getLsGlDetailPMG(req, res, 'export');
            let { dt, gateway, fromDate, toDate } = result;

            let subInfo = {
                requestDate: moment().format('MM/DD/YYYY HH:mm'),
                fromDate: moment(fromDate).format('MM/DD/YYYY'),
                toDate: moment(toDate).format('MM/DD/YYYY')
            }

            let name = ''
            switch (gateway) {
                case 'cybersource':
                    name = 'Visa GL Detail'
                    subInfo.accName = 'Visa Float Balance'
                    subInfo.accNo = 'A100000206'
                    break;

                case 'mpu':
                    name = 'MPU GL Detail'
                    subInfo.accName = 'MPU Float Balance'
                    subInfo.accNo = 'A100000208'
                    break;
            }

            return res.ok(await exportFile.genFile({ dt, subInfo }, constant.EXPORT_TEMP.PAYMENTGATEWAY_GL_DETAIL, name));
        } catch (error) {
            log.logFile('ReportController', 'expGlDetailPMG', 'ERROR', { error: error.stack });
            return res.serverError();
        }
    },

    agentDailyTxnReport: async (req, res) => {
        return res.ok(await queryAgentDailyTxnReport(req, res))
    },

    exportAgentDailyTxnReport: (req, res) => {
        queryAgentDailyTxnReport(req, res, 'export')
    },

    merchantDailyTxnReport: async (req, res) => {
        return res.ok(await queryMerachantDailyTxnReport(req, res))
    },

    exportMerchantDailyTxnReport: (req, res) => {
        queryMerachantDailyTxnReport(req, res, 'export')
    },

    customerBalanceReport: async (req, res) => {
        return queryCustomerBalanceReport(req, res);
    },

    exportCustomerBalanceReport: async (req, res) => {
        return queryCustomerBalanceReport(req, res, 'export');
    },



    reportTransactionStatement: async (req, res) => {
        let result = await getTxnsStatement(req, res);
        if (!result || result.err !== respCode.CODESUCCESS) {
            return res.error(result);
        }

        return res.ok(result)
    },
    exportTransactionStatement: async (req, res) => {
        return await getTxnsStatement(req, res, "export");

    },

    reportOnboarding: async (req, res) => {
        let objData = await getOnboardingRecords(req, res);
        return res.json(objData);
    },
    exportOnboardingReport: async (req, res) => {
        let user = req.info ? req.info.user : {};
        req.body.excelExport = 1;
        let objData = await getOnboardingRecords(req, res);
        objData.tableTitle = "Onboarding Report";
        objData.dataField = ['no', 'merchantId', 'terminalId', 'shopId', 'name', 'name', 'walletId', 'phone', 'workingState', 'approvedAt', 'createdAt', 'tier1', 'tier2', 'tier3', 'tier4', 'settlementType'];
        objData.fileName = "OnboardingReport";
        exportExcel.generateUploadToS3(objData, user);
        return res.ok("Export success.");
    },
    getUrlDashboardSurvey: async (req, res) => {
        try {
            const METABASE_SITE_URL = configEnv?.NPS_CONFIG?.METABASE_SITE_URL || '';
            const METABASE_SECRET_KEY = configEnv?.NPS_CONFIG?.METABASE_SECRET_KEY || '';

            if(!METABASE_SITE_URL || !METABASE_SECRET_KEY){
                return res.error(respCode.get(res, respCode.MISSING_CONFIG_NPS));
            }
            var payload = {
                resource: { dashboard: 7 },
                params: {},
                exp: Math.round(Date.now() / 1000) + (10 * 60) // 10 minute expiration
            };
            let token = jwt.sign(payload, METABASE_SECRET_KEY);

            let iframeUrl = METABASE_SITE_URL + "/embed/dashboard/" + token +
                "#bordered=true&titled=true";
            return res.ok({ iframeUrl: iframeUrl });
        } catch (error) {
            res.serverError();
        }
    }
};



const listTxnPaymentGateway = async (req, res, type = 'list') => {
    try {
        let dataReq = validateData.validateFilterRequest("PAYMENT_GATEWAY_TXN", req);
        let { skip, limit, invoiceNo, transRefId, phone, status, fromDate, toDate, client, transRefIdExecute, gateway } = dataReq;
        if (!gateway) return res.invalidParams();
        let db = PaymentGateWay.getDatastore().manager;
        let collection = db.collection(PaymentGateWay.tableName);
        let query = {
            gateway: gateway
        }, data = [];

        if (invoiceNo) query.invoiceNo = { '$regex': new RegExp(invoiceNo, 'i') }
        if (transRefId) query.transRefId = { '$regex': new RegExp(transRefId, 'i') }
        if (phone) query['user.phone'] = { '$regex': new RegExp(phone, 'i') }
        if (client) query['user.client'] = client
        if (status) query.status = status
        if (transRefIdExecute) query.transRefIdExecute = transRefIdExecute

        if (fromDate) {
            toDate = toDate || new Date();
            query.createdAt = {
                '$gte': common.getDateTimeFormat(fromDate, 'start'),
                '$lte': common.getDateTimeFormat(toDate, 'end')
            }
        }

        if (type != 'list') {
            skip = 0, limit = 500;
            if (fromDate) {
                if (toDate) {
                    if (moment(toDate).startOf('day').diff(moment(fromDate).startOf('day'), 'days') > 90)
                        toDate = moment(fromDate).add(90, 'days')
                } else
                    toDate = moment(fromDate).add(90, 'days')
            } else {
                fromDate = moment().subtract(90, 'days');
                toDate = new Date()
            }

            query.createdAt = {
                '$gte': common.getDateTimeFormat(fromDate, 'start'),
                '$lte': common.getDateTimeFormat(toDate, 'end')
            }

            while (true) {
                let rs = await collection.find(query).skip(skip).limit(limit).sort({ createdAt: -1 }).toArray()
                for (let item of rs) {
                    item.id = item._id.toString()
                    delete item._id
                }
                data = [...data, ...rs]
                skip += rs.length

                if (rs.length < limit) break;
            }
        } else {
            data = await collection.find(query).skip(skip).limit(limit).sort({ createdAt: -1 }).toArray()
            for (let item of data) {
                item.id = item._id.toString()
                delete item._id
            }
        }

        return { data, fromDate, toDate }
    } catch (error) {
        log.logFile('ReportController', 'listTxnPaymentGateway', 'ERROR ', { error: error.stack })
        return res.serverError();
    }
}

let getLsGlDetailPMG = async function (req, res, type = 'list') {
    try {
        let { gateway, fromDate, toDate, skip, limit, service, client, phone, transRefId, status } = req.body;
        gateway = gateway || 'cybersource';
        fromDate = fromDate || new Date();
        toDate = toDate || new Date();
        skip = skip || 0;
        limit = limit || constant.NUM_LIST_ITEM;
        let serviceIds = gateway == 'cybersource' ? Config.data.SERVICE.subConfigs.VISASERVICELIST.value : Config.data.SERVICE.subConfigs.MPUSERVICELIST.value;
        let data = []

        let query = {
            where: {
                serviceId: serviceIds,
                createdAt: {
                    '>=': common.getDateTimeFormat(fromDate, 'start'),
                    '<=': common.getDateTimeFormat(toDate, 'end')
                }
            },
            select: TransactionTrail.PUBLIC_FIELDS
        }
        if (client) query.where['inputMessage.CLIENT'] = { 'contains': client }
        if (phone) query.where['inputMessage.RECEIVERPHONE'] = { 'contains': phone }
        if (service && service.length) query.where.serviceId = service
        if (transRefId) query.where.id = transRefId
        if (status) query.where.status = status

        if (type == 'export') {
            skip = 0;
            limit = 500;
            while (true) {
                let rs = await TransactionTrail.find(query).skip(skip).limit(limit).sort('createdAt DESC').meta({ enableExperimentalDeepTargets: true });
                data = [...data, ...rs]
                skip += rs.length

                if (rs.length < limit) break;
            }
        } else if (type == 'list') {
            data = await TransactionTrail.find(query).skip(skip).limit(limit).sort('createdAt DESC').meta({ enableExperimentalDeepTargets: true });
        }

        let dt = [], pmgAccount = [];
        try {
            let COA = await Config.find({ code: 'COA' }).limit(1);
            COA = COA[0]
            if (COA) {
                pmgAccount = COA.subConfigs.PMG_ACCOUNT.value
            }
        } catch (error) {
            pmgAccount = []
        }
        data.forEach(item => {
            let obj = {
                phone: item.inputMessage.RECEIVERPHONE || '-',
                client: item.inputMessage.CLIENT || '-',
                refId: item.id,
                srvProvider: gateway == 'cybersource' ? 'Visa' : 'MPU',
                date: moment(item.createdAt).format('MM/DD/YYYY'),
                time: moment(item.createdAt).format('HH:mm'),
                currency: item.inputMessage.CURRENCY,
                feeIncome: item.amountCalculating && item.amountCalculating.totalDebitFee || 0,
                feeExpense: item.amountCalculating && item.amountCalculating.totalCreditFee || 0,
                status: item.status,
                debit: 0,
                credit: 0,
                serviceName: item.serviceName
            }

            if (item.transStepLog && item.transStepLog["3"] && item.transStepLog["3"].glPostingLog) {
                try {
                    let objDebit = item.transStepLog["3"].glPostingLog["0"]
                    if (objDebit && objDebit.debit && pmgAccount.indexOf(objDebit.debit.target) !== -1) obj.debit = objDebit.amount

                    let objCredit = item.transStepLog["3"].glPostingLog[item.transStepLog["3"].glPostingLog.length - 1]
                    if (objCredit && objCredit.credit && pmgAccount.indexOf(objCredit.credit.target) !== -1) obj.credit = objCredit.amount
                } catch (error) {
                    obj.debit = 0
                    obj.credit = 0
                }
            }

            dt.push(obj)
        })

        return { dt, gateway, fromDate, toDate };
    } catch (error) {
        log.logFile('ReportController', 'getLsGlDetailPMG', 'ERROR ', { error: error.stack })
        return res.serverError();
    }
}

const queryAgentDailyTxnReport = async (req, res, type = 'list') => {
    try {
        let dataReq = validateData.validateFilterRequest("AGENT_DAILY_TXN_REPORT", req);
        let { startDate, endDate, skip, limit, phone, name, status, service } = dataReq;
        let { user, client } = req.info;
        skip = skip || 0;

        let serviceIds = (Config.data.SERVICE.subConfigs.SERVICES_RELATED_AGENT || {}).value || null
        if (!serviceIds) return res.error({ message: 'Please configuration service related to the agent!' })

        let db = Transaction.getDatastore().manager;
        let collection = db.collection(Transaction.tableName);

        let query = {
            service: { $in: serviceIds }
        }
        if (startDate) {
            endDate = endDate || new Date()
            query.processedAt = {
                '$gte': common.getDateTimeFormat(startDate, 'start'),
                '$lte': common.getDateTimeFormat(endDate)
            }
        }
        if (phone) {
            query.$or = [
                { 'sender.phone': { $regex: new RegExp(phone, 'i') }, 'sender.client': "agent" },
                { 'receiver.phone': { $regex: new RegExp(phone, 'i') }, 'receiver.client': "agent" },
            ]
        }
        if (name) {
            query.$or = [
                { 'sender.name': { $regex: new RegExp(name, 'i') }, 'sender.client': "agent" },
                { 'receiver.name': { $regex: new RegExp(name, 'i') }, 'receiver.client': "agent" },
            ]
        }
        if (status) query.status = status;
        if (service && service.length) query.service = { $in: service }

        let agentCashOutService = (Config.data.SERVICE.subConfigs.AGENT_CASHOUT_SERVICE || {}).value || ["AGENTCASHOUTNRICTONRIC", "AGENTCASHOUTFORPHONE"]
        // let serviceUseRedeemField = await Service.find({ where: { code: ['AGENTCASHOUTNRICTONRIC', 'AGENTCASHOUTFORPHONE'] }, select: ['id', 'code'] });
        // let serviceIdUseRedeemField = serviceUseRedeemField.map(i => i.id);
        let serviceList = [], serviceIdUseRedeemField = []
        Object.keys(Service.cache).forEach(code => {
            serviceList.push(Service.cache[code])
            if (agentCashOutService.includes(code)) {
                serviceIdUseRedeemField.push(Service.cache[code].id)
            }
        });

        let total = 0, data = [];
        if (type === 'export') {
            const limitRowExport = (Config.data.FILE_UPLOAD_SETTING.subConfigs.AGENT_DAILY_TNX_MAX_ROWS_EXPORT || {}).value || constant.MAX_ROWS_EXPORT;
            const count = await collection.countDocuments(query)
            if (!count) {
                return res.error(respCode.get(res, respCode.ERR_NO_DATA_EXPORT))
            } else if (count > limitRowExport) {
                return res.error(respCode.get(res, respCode.ERR_DATA_TOO_BIG))
            }

            let objReportSummary = await ReportSummary.create({
                name: constant.EXPORT_NAME.AGENT_DAILY_TRANSACTION_REPORT,
                user: {
                    id: user.id,
                    phone: user.phone,
                    name: user.name,
                    client: client.code
                },
                status: constant.STATUS.PROCESSING
            });
            const headers = ["Sr.", "Date & Time", "Transaction Code", "Agent ID", "Agent Name", "Agent MSISDN", "Region Code", "Township Code", "Status", "Transaction RefID", "Transaction Type", "Amount", "Commission", "Debit Fee", "Credit Fee", "Balance"];
            let checkMethod = exportFile.buildMethod('csv', constant.EXPORT_NAME.AGENT_DAILY_TRANSACTION_REPORT, headers, '')
            if (!checkMethod || checkMethod.err) {
                return res.error(checkMethod)
            }
            res.ok();

            let { csvWriter, dir, filename } = checkMethod;
            if (!csvWriter) return respCode.BAD_REQUEST;
            const numRecord = constant.EXPORT_LIMIT;
            skip = 0;

            try {
                while (true) {
                    let select = [...Transaction.AGENT_FIELDS, ...['transRefId']];
                    let selected = {}
                    for (let item of select) {
                        selected[item] = 1
                    }
                    let txnList = await collection.find(query).project(selected).skip(skip).limit(numRecord).sort({ _id: -1 }).toArray()
                    for (let item of txnList) {
                        item.id = item._id.toString()
                        delete item._id
                    }

                    let agentIds = []
                    txnList.forEach(i => {
                        if (i.sender.client === 'agent') {
                            agentIds.push(i.sender.id)
                        } else if (i.receiver.client === 'agent') {
                            agentIds.push(i.receiver.id)
                        }
                    })
                    let agents = await Agent.find({ where: { id: agentIds }, select: ['province', 'township', 'code'] });
                    let pockets = await Pocket.find({ where: { user: agentIds, type: Pocket.TYPE.PRIMARY, client: 'agent', status: 'active' }, select: ['balance', 'user'] });

                    let records = []
                    txnList.forEach((item, index) => {
                        item.agentInfo = {}
                        if (item.sender.client === 'agent') {
                            item.agentInfo = {
                                id: item.sender.id,
                                name: item.sender.name,
                                phone: item.sender.phone,
                                ...agents.find(i => i.id === item.sender.id)
                            }
                        } else if (item.receiver.client === 'agent') {
                            item.agentInfo = {
                                id: item.receiver.id,
                                name: item.receiver.name,
                                phone: item.receiver.phone,
                                ...agents.find(i => i.id === item.receiver.id)
                            }
                        }
                        item.balance = Number((pockets.find(p => p.user === item.agentInfo.id) || {}).balance?.toString())
                        item.commission = 0;
                        if (item.fees && item.fees.feeCalculating) {
                            item.fees.feeCalculating.forEach(f => {
                                if (item.distribution[f.id]) {
                                    if (serviceIdUseRedeemField.includes(item.service)) {
                                        item.commission += (item.distribution[f.id].redeemAgent || {}).credit || 0;
                                        item.commission += (item.distribution[f.id].redeemAgent || {}).debit || 0;
                                    } else {
                                        item.commission += (item.distribution[f.id].transAgent || {}).credit || 0;
                                        item.commission += (item.distribution[f.id].transAgent || {}).debit || 0;
                                    }
                                }
                            })
                        }
                        if (serviceIdUseRedeemField.includes(item.service)) item.commission = item.commission + (item.discounts || {}).creditDiscount || 0
                        let serviceCode = (serviceList.find(s => s.id === item.service) || {}).code

                        records.push([
                            index + skip + 1, moment(item.processedAt).format('MM/DD/YYYY HH:mm'), serviceCode, item.agentInfo.code, item.agentInfo.name,
                            item.agentInfo.phone, item.agentInfo.province && (item.agentInfo.province.code + '-' + item.agentInfo.province.name),
                            item.agentInfo.township && (item.agentInfo.township.code + '-' + item.agentInfo.township.name), item.status,
                            item.transRefId, item.name, item.origAmount, item.commission, item.fees && item.fees.debitFee, item.fees && item.fees.creditFee, item.balance
                        ])
                    })

                    await csvWriter.writeRecords(records);

                    if (txnList.length < numRecord) break;
                    skip += txnList.length
                }

                await exportFile.moveFile('csv', user, dir, constant.EXPORT_NAME.AGENT_DAILY_TRANSACTION_REPORT, filename, objReportSummary, 'AGENT_DAILY_TRANSACTION_REPORT');
                return;
            } catch (error) {
                pubsub.publish('EXPORT_FILE', {
                    report: objReportSummary,
                    status: constant.STATUS.FAILED,
                    user, link: "", template: 'AGENT_DAILY_TRANSACTION_REPORT_FAILED',
                    desc: error.message
                });
                log.logFile('ReportController', ' queryAgentDailyTxnReport', 'error', error.stack);
            }
        } else {
            total = await collection.countDocuments(query)
            let select = [...Transaction.AGENT_FIELDS, ...['transRefId']]
            let selected = {}
            for (let item of select) {
                selected[item] = 1
            }
            data = await collection.find(query).project(selected).skip(skip).limit(limit).sort({ _id: -1 }).toArray()
            for (let item of data) {
                item.id = item._id.toString()
                delete item._id
            }

            if (total) {
                let agentIds = []
                data.forEach(i => {
                    if (i.sender.client === 'agent') {
                        agentIds.push(i.sender.id)
                    } else if (i.receiver.client === 'agent') {
                        agentIds.push(i.receiver.id)
                    }
                })

                let agents = await Agent.find({ where: { id: agentIds }, select: ['province', 'township', 'code'] });
                let pockets = await Pocket.find({ where: { user: agentIds, type: Pocket.TYPE.PRIMARY, client: 'agent', status: 'active' }, select: ['balance', 'user'] });
                data.forEach(item => {
                    if (item.sender.client === 'agent') {
                        item.agentInfo = {
                            id: item.sender.id,
                            name: item.sender.name,
                            phone: item.sender.phone,
                            ...agents.find(i => i.id === item.sender.id)
                        }
                    } else if (item.receiver.client === 'agent') {
                        item.agentInfo = {
                            id: item.receiver.id,
                            name: item.receiver.name,
                            phone: item.receiver.phone,
                            ...agents.find(i => i.id === item.receiver.id)
                        }
                    }
                    item.serviceCode = (serviceList.find(s => s.id === item.service) || {}).code
                    item.balance = Number((pockets.find(p => p.user === item.agentInfo.id) || {}).balance?.toString())
                    item.commission = 0;
                    if (item.fees && item.fees.feeCalculating) {
                        item.fees.feeCalculating.forEach(f => {
                            if (item.distribution[f.id]) {
                                if (serviceIdUseRedeemField.includes(item.service)) {
                                    item.commission += (item.distribution[f.id].redeemAgent || {}).credit || 0;
                                    item.commission += (item.distribution[f.id].redeemAgent || {}).debit || 0;
                                } else {
                                    item.commission += (item.distribution[f.id].transAgent || {}).credit || 0;
                                    item.commission += (item.distribution[f.id].transAgent || {}).debit || 0;
                                }
                            }
                        })
                    }
                    if (serviceIdUseRedeemField.includes(item.service)) item.commission = item.commission + (item.discounts || {}).creditDiscount || 0
                })
            }
        }

        return { total, data }
    } catch (err) {
        return res.serverError();
    }
}


const getAllTxnsV2 = async (req, res, type = 'list') => {
    try {
        let { startDate, endDate, serviceId, start, number, merchant, agent, biller, customer, transRefId, currency, status, senderPhone, receiverPhone, depositorPhone, beneficiaryPhone, transType, transCode } = req.body;
        start = start || 0;
        number = number || constant.NUM_LIST_ITEM;

        let query = { where: { currency: currency || Config.data.LOCAL_CURRENCY.value } }
        if (Config.data.SERVICE?.subConfigs?.SERVICE_NOT_IN_TRANS_DETAIL_REPORT?.value) {
            query.where.service = {
                "!=": Config.data.SERVICE?.subConfigs?.SERVICE_NOT_IN_TRANS_DETAIL_REPORT?.value
            }
        }
        if (serviceId && serviceId.length) {
            serviceId = serviceId.filter(ele => !Config.data.SERVICE?.subConfigs?.SERVICE_NOT_IN_TRANS_DETAIL_REPORT?.value?.includes(ele))
            query.where.service = serviceId
        }
        if (status && status.length) query.where.status = status
        if (transType && transType.length) query.where.transType = transType
        if (transRefId) query.where.transRefId =  transRefId 
        if (transCode) query.where.code = transCode
        if (merchant) {
            query.where.or = [
                { 'sender.phone': merchant ? merchant : null, 'sender.client': merchant ? "merchant" : null },
                { 'receiver.phone': merchant ? merchant : null, 'receiver.client': merchant ? "merchant" : null }
            ]
        }
        if (agent) {
            query.where.or = [
                { 'sender.phone': agent ? agent : null, 'sender.client': agent ? "agent" : null },
                { 'receiver.phone': agent ? agent : null, 'receiver.client': agent ? "agent" : null }
            ]
        }
        if (customer) {
            query.where.or = [
                { 'sender.phone': customer ? customer : null, 'sender.client': customer ? "customer" : null },
                { 'receiver.phone': customer ? customer : null, 'receiver.client': customer ? "customer" : null }
            ]
        }
        if (biller) {
            query.where.or = [
                { 'sender.phone': biller ? biller : null, 'sender.client': biller ? "biller" : null },
                { 'receiver.phone': biller ? biller : null, 'receiver.client': biller ? "biller" : null }
            ]
        }
        if (senderPhone) query.where['sender.phone'] = { contains: senderPhone }
        if (receiverPhone) query.where['receiver.phone'] = { contains: receiverPhone }
        if (depositorPhone) query.where['depositor.phone'] = { contains: depositorPhone }
        if (beneficiaryPhone) query.where['beneficiary.phone'] = { contains: beneficiaryPhone }
        if (startDate) {
            endDate = endDate || new Date();
            query.where.processedAt = {
                '>=': common.getDateTimeFormat(startDate, 'start'),
                '<=': common.getDateTimeFormat(endDate)
            }
        }
        if (type === 'export') {
            let { user, client } = req.info;
            const limitRowExport = (Config.data.FILE_UPLOAD_SETTING.subConfigs.ALL_TRANSACTION_MAX_ROWS_EXPORT || {}).value || constant.MAX_ROWS_EXPORT;
            const count = await Transaction.count(query).meta({ enableExperimentalDeepTargets: true });
            if (!count) {
                return res.error(respCode.get(res, respCode.ERR_NO_DATA_EXPORT))
            } else if (count > limitRowExport) {
                return res.error(respCode.get(res, respCode.ERR_DATA_TOO_BIG))
            }

            let objReportSummary = await ReportSummary.create({
                name: constant.EXPORT_NAME.ALL_TRANSACTION,
                user: {
                    id: user.id,
                    phone: user.phone,
                    name: user.name,
                    client: client.code
                },
                status: constant.STATUS.PROCESSING
            });
            const headers = ["#", "Transaction RefID", "Transaction Code", "Transaction Type", "Offer", "Service type", "Date of request", "Date of finish", "Status", "Secret Code Status", "Proceed by",
                "Sender", "Sender name", "Receiver", "Receiver name", "Organization", "Receiver ID", "Amount", "Currency", "Credit discount", "Debit discount", "Debit fee", "Credit fee", "Distribution To System",
                "Distribution to Onboard Agent", "Distribution to Onboard Redeem Agent", "Distribution to Transaction Agent", "Distribution to Redeem  Agent", "Merchant Phone (Sender)", "Merchant Name (Sender)",
                "Merchant Phone (Receiver)", "Merchant Name (Receiver)", "Agent Phone (Sender)", "Agent Name (Sender)", "Agent Phone (Receiver)", "Agent Name (Receiver)", "Biller", "Biller Name",
                "Bank account", "Beneficiary name", "Beneficiary phone", "Beneficiary nric", "Depositor name", "Depositor phone", "Depositor nric"];
            let checkMethod = exportFile.buildMethod('csv', constant.EXPORT_NAME.ALL_TRANSACTION, headers, '')
            if (!checkMethod || checkMethod.err) {
                return checkMethod;
            }
            res.ok();

            let offers = await OfferFactory.find({ select: ['id', 'name'] });
            let { csvWriter, dir, filename } = checkMethod;
            if (!csvWriter) return respCode.BAD_REQUEST;
            const numRecord = constant.EXPORT_LIMIT;
            let skip = 0;

            try {
                while (true) {
                    let records = []
                    delete query.select
                    let trans = await Transaction.find(query).meta({ enableExperimentalDeepTargets: true }).skip(skip).limit(numRecord).sort('id DESC');

                    trans.forEach((item, index) => {
                        item.no = index + skip + 1
                        item.merchantSenderPhone = item.sender.client == 'merchant' ? item.sender.phone : ''
                        item.merchantSenderName = item.sender.client == 'merchant' ? item.sender.name : ''
                        item.merchantReceiverPhone = item.receiver.client == 'merchant' ? item.receiver.phone : ''
                        item.merchantReceiverName = item.receiver.client == 'merchant' ? item.receiver.name : ''
                        item.agentSenderPhone = item.sender.client == 'agent' ? item.sender.phone : ''
                        item.agentSenderName = item.sender.client == 'agent' ? item.sender.name : ''
                        item.agentReceiverPhone = item.receiver.client == 'agent' ? item.receiver.phone : ''
                        item.agentReceiverName = item.receiver.client == 'agent' ? item.receiver.name : ''
                        item.offerName = (offers.find(o => o.id == item.offer) || {}).name
                        if (item.refFields.CASHCODETYPE) {
                            item.beneficiaryNricFrontImage = item.refFields.NRICFRONTIMAGE ? item.refFields.NRICFRONTIMAGE : ''
                            item.beneficiaryNricBackImage = item.refFields.NRICBACKIMAGE ? item.refFields.NRICBACKIMAGE : ''
                            item.beneficiaryPortrait = item.refFields.PORTRAIT ? item.refFields.PORTRAIT : ''
                        }
                        else {
                            item.depositorNricFrontImage = item.refFields.NRICFRONTIMAGE ? item.refFields.NRICFRONTIMAGE : ''
                            item.depositorNricBackImage = item.refFields.NRICBACKIMAGE ? item.refFields.NRICBACKIMAGE : ''
                            item.depositorPortrait = item.refFields.PORTRAIT ? item.refFields.PORTRAIT : ''
                        }

                        item.onBoardAgent = 0
                        item.onBoardRedeemAgent = 0
                        item.transAgent = 0
                        item.redeemAgent = 0
                        item.system = 0
                        if (item.fees && item.fees.feeCalculating) {
                            item.fees.feeCalculating.forEach(it => {
                                if (item.distribution[it.id]) {
                                    item.onBoardAgent += item.distribution[it.id].onBoardAgent && item.distribution[it.id].onBoardAgent.credit ? item.distribution[it.id].onBoardAgent.credit : 0
                                    item.onBoardAgent += item.distribution[it.id].onBoardAgent && item.distribution[it.id].onBoardAgent.debit ? item.distribution[it.id].onBoardAgent.debit : 0
                                    item.onBoardRedeemAgent += item.distribution[it.id].onBoardRedeemAgent && item.distribution[it.id].onBoardRedeemAgent.credit ? item.distribution[it.id].onBoardRedeemAgent.credit : 0
                                    item.onBoardRedeemAgent += item.distribution[it.id].onBoardRedeemAgent && item.distribution[it.id].onBoardRedeemAgent.debit ? item.distribution[it.id].onBoardRedeemAgent.debit : 0
                                    item.transAgent += item.distribution[it.id].transAgent && item.distribution[it.id].transAgent.credit ? item.distribution[it.id].transAgent.credit : 0
                                    item.transAgent += item.distribution[it.id].transAgent && item.distribution[it.id].transAgent.debit ? item.distribution[it.id].transAgent.debit : 0
                                    item.redeemAgent += item.distribution[it.id].redeemAgent && item.distribution[it.id].redeemAgent.credit ? item.distribution[it.id].redeemAgent.credit : 0
                                    item.redeemAgent += item.distribution[it.id].redeemAgent && item.distribution[it.id].redeemAgent.debit ? item.distribution[it.id].redeemAgent.debit : 0
                                    item.system += item.distribution[it.id].system && item.distribution[it.id].system.credit ? item.distribution[it.id].system.credit : 0
                                    item.system += item.distribution[it.id].system && item.distribution[it.id].system.debit ? item.distribution[it.id].system.debit : 0
                                }
                            })
                        }
                        let createdAt = moment(item.createdAt).format('DD/MM/YYYY HH:mm:ss');
                        let processedAt = moment(item.processedAt).format('DD/MM/YYYY HH:mm:ss');

                        records.push([
                            item.no, item.transRefId, String(item.code), item.transType, item.offerName, item.name, createdAt, processedAt, item.status, item.codeStatus, `${item.processedBy.name}-${item.processedBy.phone}`,
                            item.sender.phone, item.sender.name, item.receiver.phone, item.receiver.name, item.refFields.MFINAME, `${item.refFields.PREFIX || ""}${item.refFields.LOANACOUNTNUMBER || ""}`, item.origAmount, item.currency, item.discounts.creditDiscount, item.discounts.debitDiscount, item.fees.debitFee, item.fees.creditFee,
                            item.system, item.onBoardAgent, item.onBoardRedeemAgent, item.transAgent, item.redeemAgent, item.merchantSenderPhone, item.merchantSenderName, item.merchantReceiverPhone,
                            item.merchantReceiverName, item.agentSenderPhone, item.agentSenderName, item.agentReceiverPhone, item.agentReceiverName, item.biller, item.billerName,
                            item.bankAccountNo, item.beneficiary.name, item.beneficiary.phone, item.beneficiary.nric || item.refFields.NRICNUMBER, item.depositor.name, item.depositor.phone, item.depositor.nric || item.refFields.DEPOSITORNRICFULL
                        ])
                    })


                    await csvWriter.writeRecords(records);

                    if (trans.length < numRecord) break;
                    skip += trans.length
                }

                await exportFile.moveFile('csv', user, dir, constant.EXPORT_NAME.ALL_TRANSACTION, filename, objReportSummary, 'ALL_TRANSACTION_REPORT');
                return respCode.OK;
            } catch (error) {
                pubsub.publish('EXPORT_FILE', {
                    report: objReportSummary,
                    status: constant.STATUS.FAILED,
                    user, link: "", template: 'ALL_TRANSACTION_REPORT_FAILED',
                    desc: error.message
                });
                log.logFile('ReportController', ' getAllTxnsV2', 'error', error.stack);
            }

        } else {
            let total = await Transaction.count(query).meta({ enableExperimentalDeepTargets: true });
            if (!total) {
                return { err: respCode.CODESUCCESS, total: 0, data: [] }
            }
            query.skip = start
            query.limit = number
            let offers = await OfferFactory.find({ select: ['id', 'name'] });
            let trans = await Transaction.find(query).sort('id DESC').meta({ enableExperimentalDeepTargets: true });
            trans.forEach((item, index) => {
                item.no = index + start + 1
                item.merchantSenderPhone = item.sender.client == 'merchant' ? item.sender.phone : ''
                item.merchantSenderName = item.sender.client == 'merchant' ? item.sender.name : ''
                item.merchantReceiverPhone = item.receiver.client == 'merchant' ? item.receiver.phone : ''
                item.merchantReceiverName = item.receiver.client == 'merchant' ? item.receiver.name : ''
                item.agentSenderPhone = item.sender.client == 'agent' ? item.sender.phone : ''
                item.agentSenderName = item.sender.client == 'agent' ? item.sender.name : ''
                item.agentReceiverPhone = item.receiver.client == 'agent' ? item.receiver.phone : ''
                item.agentReceiverName = item.receiver.client == 'agent' ? item.receiver.name : ''
                item.offerName = (offers.find(o => o.id == item.offer) || {}).name

                item.onBoardAgent = 0
                item.onBoardRedeemAgent = 0
                item.transAgent = 0
                item.redeemAgent = 0
                item.system = 0
                if (item.fees && item.fees.feeCalculating) {
                    item.fees.feeCalculating.forEach(it => {
                        if (item.distribution[it.id]) {
                            item.onBoardAgent += item.distribution[it.id].onBoardAgent && item.distribution[it.id].onBoardAgent.credit ? item.distribution[it.id].onBoardAgent.credit : 0
                            item.onBoardAgent += item.distribution[it.id].onBoardAgent && item.distribution[it.id].onBoardAgent.debit ? item.distribution[it.id].onBoardAgent.debit : 0
                            item.onBoardRedeemAgent += item.distribution[it.id].onBoardRedeemAgent && item.distribution[it.id].onBoardRedeemAgent.credit ? item.distribution[it.id].onBoardRedeemAgent.credit : 0
                            item.onBoardRedeemAgent += item.distribution[it.id].onBoardRedeemAgent && item.distribution[it.id].onBoardRedeemAgent.debit ? item.distribution[it.id].onBoardRedeemAgent.debit : 0
                            item.transAgent += item.distribution[it.id].transAgent && item.distribution[it.id].transAgent.credit ? item.distribution[it.id].transAgent.credit : 0
                            item.transAgent += item.distribution[it.id].transAgent && item.distribution[it.id].transAgent.debit ? item.distribution[it.id].transAgent.debit : 0
                            item.redeemAgent += item.distribution[it.id].redeemAgent && item.distribution[it.id].redeemAgent.credit ? item.distribution[it.id].redeemAgent.credit : 0
                            item.redeemAgent += item.distribution[it.id].redeemAgent && item.distribution[it.id].redeemAgent.debit ? item.distribution[it.id].redeemAgent.debit : 0
                            item.system += item.distribution[it.id].system && item.distribution[it.id].system.credit ? item.distribution[it.id].system.credit : 0
                            item.system += item.distribution[it.id].system && item.distribution[it.id].system.debit ? item.distribution[it.id].system.debit : 0
                        }
                    })
                }
            })

            return { err: respCode.CODESUCCESS, total, data: trans }
        }
    } catch (error) {
        log.logFile('ReportController', 'getAllTxnsV2', 'error', error.stack);
        return respCode.INTERNAL_SERVER_ERROR;
    }
}

const queryMerachantDailyTxnReport = async (req, res, type = 'list') => {
    try {
        let dataReq = validateData.validateFilterRequest("MERCHANT_DAILY_TXN_REPORT", req);
        let { startDate, endDate, skip, limit, phone, name, status, service } = dataReq;
        let { user, client } = req.info;
        skip = skip || 0;

        let serviceIds = (Config.data.SERVICE.subConfigs.SERVICES_RELATED_MERCHANT || {}).value || null
        if (!serviceIds) return res.error({ message: 'Please configuration service related to the merchant!' })

        let db = Transaction.getDatastore().manager;
        let collection = db.collection(Transaction.tableName);
        let query = {
            service: { $in: serviceIds },
        }
        if (startDate) {
            endDate = endDate || new Date()
            query.processedAt = {
                '$gte': common.getDateTimeFormat(startDate, 'start'),
                '$lte': common.getDateTimeFormat(endDate, 'end')
            }
        }
        if (phone) {
            query.$or = [
                { 'sender.phone': { $regex: new RegExp(phone, 'i') }, 'sender.client': "merchant" },
                { 'receiver.phone': { $regex: new RegExp(phone, 'i') }, 'receiver.client': "merchant" },
            ]
        }
        if (name) {
            query.$or = [
                { 'sender.name': { $regex: new RegExp(name, 'i') }, 'sender.client': "merchant" },
                { 'receiver.name': { $regex: new RegExp(name, 'i') }, 'receiver.client': "merchant" },
            ]
        }
        if (status) query.status = status;
        if (service && service.length) query.service = { $in: service }

        let serviceList = []

        let total = 0, data = [];
        if (type === 'export') {
            const limitRowExport = (Config.data.FILE_UPLOAD_SETTING.subConfigs.MERCHANT_DAILY_TNX_MAX_ROWS_EXPORT || {}).value || constant.MAX_ROWS_EXPORT;
            const count = await collection.countDocuments(query)
            if (!count) {
                return res.error(respCode.get(res, respCode.ERR_NO_DATA_EXPORT))
            } else if (count > limitRowExport) {
                return res.error(respCode.get(res, respCode.ERR_DATA_TOO_BIG))
            }

            let objReportSummary = await ReportSummary.create({
                name: constant.EXPORT_NAME.MERCHANT_DAILY_TRANSACTION_REPORT,
                user: {
                    id: user.id,
                    phone: user.phone,
                    name: user.name,
                    client: client.code
                },
                status: constant.STATUS.PROCESSING
            });
            const headers = ["Sr.", "Date & Time", "Transaction Code", "Merchant ID", "Merchant Name", "Merchant MSISDN", "Shop Name", "Region Code", "Township Code", "Status", "Transaction RefID", "Transaction Type", "Amount", "Debit Fee", "Credit Fee", "Balance"];
            let checkMethod = exportFile.buildMethod('csv', constant.EXPORT_NAME.MERCHANT_DAILY_TRANSACTION_REPORT, headers, '')
            if (!checkMethod || checkMethod.err) {
                return res.error(checkMethod)
            }
            res.ok();

            let { csvWriter, dir, filename } = checkMethod;
            if (!csvWriter) return respCode.BAD_REQUEST;
            const numRecord = constant.EXPORT_LIMIT;
            skip = 0;

            try {
                while (true) {
                    let selected = {};
                    for (let item of Transaction.PUBLIC_FIELDS) {
                        selected[item] = 1
                    }
                    let txnList = await collection.find(query).project(selected).skip(skip).limit(numRecord).sort({ _id: -1 }).toArray();
                    for (let item of txnList) {
                        item.id = item._id.toString()
                        delete item._id
                    }

                    let merchantIds = []
                    txnList.forEach(i => {
                        if (i.sender.client === 'merchant') {
                            merchantIds.push(i.sender.id)
                        } else if (i.receiver.client === 'merchant') {
                            merchantIds.push(i.receiver.id)
                        }
                    })
                    let merchants = await Merchant.find({ where: { id: merchantIds }, select: ['province', 'township', 'code'] });
                    let pockets = await Pocket.find({ where: { user: merchantIds, type: Pocket.TYPE.PRIMARY, client: 'merchant', status: 'active' }, select: ['balance', 'user'] });

                    let records = []
                    txnList.forEach((item, index) => {
                        item.merchantInfo = {}
                        if (item.sender.client === 'merchant') {
                            item.merchantInfo = {
                                id: item.sender.id,
                                name: item.sender.name,
                                phone: item.sender.phone,
                                ...merchants.find(i => i.id === item.sender.id)
                            }
                        } else if (item.receiver.client === 'merchant') {
                            item.merchantInfo = {
                                id: item.receiver.id,
                                name: item.receiver.name,
                                phone: item.receiver.phone,
                                ...merchants.find(i => i.id === item.receiver.id)
                            }
                        }
                        item.balance = Number((pockets.find(p => p.user === item.merchantInfo.id) || {}).balance?.toString())
                        let serviceCode = (serviceList.find(s => s.id === item.service) || {}).code

                        records.push([
                            index + skip + 1, moment(item.processedAt).format('MM/DD/YYYY HH:mm'), serviceCode, item.merchantInfo.code, item.merchantInfo.name,
                            item.merchantInfo.phone, (item.shop || {}).name, item.merchantInfo.province && (item.merchantInfo.province.code + '-' + item.merchantInfo.province.name),
                            item.merchantInfo.township && (item.merchantInfo.township.code + '-' + item.merchantInfo.township.name), item.status,
                            item.transRefId, item.name, item.origAmount, item.fees && item.fees.debitFee, item.fees && item.fees.creditFee, item.balance
                        ])
                    })

                    await csvWriter.writeRecords(records);

                    if (txnList.length < numRecord) break;
                    skip += txnList.length
                }

                await exportFile.moveFile('csv', user, dir, constant.EXPORT_NAME.MERCHANT_DAILY_TRANSACTION_REPORT, filename, objReportSummary, 'MERCHANT_DAILY_TRANSACTION_REPORT');
                return;
            } catch (error) {
                pubsub.publish('EXPORT_FILE', {
                    report: objReportSummary,
                    status: constant.STATUS.FAILED,
                    user, link: "", template: 'MERCHANT_DAILY_TRANSACTION_REPORT_FAILED',
                    desc: error.message
                });
                log.logFile('ReportController', ' queryMerachantDailyTxnReport', 'error', error.stack);
            }
        } else {
            total = await collection.countDocuments(query)
            let selected = {};
            for (let item of Transaction.PUBLIC_FIELDS) {
                selected[item] = 1
            }
            data = await collection.find(query).project(selected).skip(skip).limit(limit).sort({ _id: -1 }).toArray()
            for (let item of data) {
                item.id = item._id.toString()
                delete item._id
            }

            if (total) {
                let merchantIds = []
                data.forEach(i => {
                    if (i.sender.client === 'merchant') {
                        merchantIds.push(i.sender.id)
                    } else if (i.receiver.client === 'merchant') {
                        merchantIds.push(i.receiver.id)
                    }
                })

                let merchants = await Merchant.find({ where: { id: merchantIds }, select: ['province', 'township', 'code'] });
                let pockets = await Pocket.find({ where: { user: merchantIds, type: Pocket.TYPE.PRIMARY, client: 'merchant', status: 'active' }, select: ['balance', 'user'] });
                data.forEach(item => {
                    if (item.sender.client === 'merchant') {
                        item.merchantInfo = {
                            id: item.sender.id,
                            name: item.sender.name,
                            phone: item.sender.phone,
                            ...merchants.find(i => i.id === item.sender.id)
                        }
                    } else if (item.receiver.client === 'merchant') {
                        item.merchantInfo = {
                            id: item.receiver.id,
                            name: item.receiver.name,
                            phone: item.receiver.phone,
                            ...merchants.find(i => i.id === item.receiver.id)
                        }
                    }
                    item.serviceCode = (serviceList.find(s => s.id === item.service) || {}).code
                    item.balance = Number((pockets.find(p => p.user === item.merchantInfo.id) || {}).balance?.toString())
                })
            }
        }

        return { total, data }
    } catch (err) {
        return res.serverError();
    }
}

const queryCustomerBalanceReport = async (req, res, type = 'list') => {
    let dataReq = validateData.validateFilterRequest("CUSTOMER_BALANCE_REPORT", req);
    const { user, client } = req.info;
    let { skip, limit, phone, startDate, endDate, offer } = dataReq;
    skip = skip || 0
    limit = limit || constant.NUM_LIST_ITEM
    const selectFields = ['code', 'phone', 'name', 'offer', 'email', 'state', 'status', 'updatedAt']
    let query = { where: { status: { '!=': constant.STATUS.INIT }, type: 'retail' } }
    if (phone && phone.length) query.where.phone = phone
    if (startDate) {
        endDate = endDate || new Date()
        query.where.updatedAt = {
            '>=': common.getDateTimeFormat(startDate, 'start'),
            '<=': common.getDateTimeFormat(endDate, 'end')
        }
    }
    if (offer && offer.length) query.where.offer = offer

    try {
        if (type == 'export') {
            const limitRowExport = (Config.data.FILE_UPLOAD_SETTING.subConfigs.CUSTOMER_BALANCE_REPORT_MAX_ROW || {}).value || constant.MAX_ROWS_EXPORT;
            const count = await Customer.count(query);
            if (!count) {
                return res.error(respCode.get(res, respCode.ERR_NO_DATA_EXPORT))
            } else if (count > limitRowExport) {
                return res.error(respCode.get(res, respCode.ERR_DATA_TOO_BIG))
            }

            let objReportSummary = await ReportSummary.create({
                name: constant.EXPORT_NAME.CUSTOMER_BALANCE_REPORT,
                user: {
                    id: user.id,
                    phone: user.phone,
                    name: user.name,
                    client: client.code
                },
                status: constant.STATUS.PROCESSING
            });
            const headers = ["Sr.", "Code", "Phone", "Name", "Offer", "Email", "Balance", "State", "Status", "Channel", "Updated At"];
            let checkMethod = exportFile.buildMethod('csv', constant.EXPORT_NAME.CUSTOMER_BALANCE_REPORT, headers, '')
            if (!checkMethod || checkMethod.err) {
                return res.error(checkMethod)
            }
            const { csvWriter, dir, filename } = checkMethod;
            if (!csvWriter) return res.badRequest();
            res.ok();


            const numRecord = constant.EXPORT_LIMIT;
            skip = 0;
            try {
                while (true) {
                    query.select = selectFields
                    let customers = await Customer.find(query).skip(skip).limit(numRecord);

                    let userIds = [], offerIds = [];
                    let i = 0, len = customers.length;
                    while (i < len) {
                        userIds.push(customers[i].id)
                        offerIds.push(customers[i].offer)
                        i++;
                    }
                    let pockets = await Pocket.find({ user: userIds }).select(['user', 'balance']);
                    let offers = await OfferFactory.find({ id: offerIds }).select(['name']);

                    let records = []
                    customers.forEach((item, index) => {
                        let balance = (pockets.find(p => p.user === item.id) || {}).balance
                        let offer = (offers.find(o => o.id === item.offer) || {}).name

                        records.push([
                            index + skip + 1, item.code, item.phone, item.name, offer, item.email, common.convertWordToMoney(balance),
                            item.state, item.status, 'Digital Wallet Subscriber', moment(item.updatedAt).format('YYYY-MM-DD HH:mm')
                        ])
                    })

                    await csvWriter.writeRecords(records);

                    skip += customers.length
                    if (customers.length < numRecord) break;
                }
                await exportFile.moveFile('csv', user, dir, constant.EXPORT_NAME.CUSTOMER_BALANCE_REPORT, filename, objReportSummary, 'CUSTOMER_BALANCE_REPORT');
            } catch (e) {
                pubsub.publish('EXPORT_FILE', {
                    report: objReportSummary,
                    status: constant.STATUS.FAILED,
                    user, template: 'CUSTOMER_BALANCE_REPORT_FAILED',
                    desc: e.message
                });
                log.logFile('ReportController', ' queryMerachantDailyTxnReport', 'error', e.stack);
            }
            return;
        } else {
            let total = await Customer.count(query);
            query.skip = skip
            query.limit = limit
            query.select = selectFields
            let customers = await Customer.find(query).sort('id DESC');

            let userIds = [], offerIds = [];
            let i = 0, len = customers.length;
            while (i < len) {
                userIds.push(customers[i].id)
                offerIds.push(customers[i].offer)
                i++;
            }

            let pockets = await Pocket.find({ user: userIds }).select(['user', 'balance']);
            let offers = await OfferFactory.find({ id: offerIds }).select(['name']);

            customers.forEach(item => {
                item.balance = (pockets.find(p => p.user === item.id) || {}).balance
                item.offer = (offers.find(o => o.id === item.offer) || {}).name
            })

            res.ok({ total, data: customers })
        }
    } catch (e) {
        log.logFile('ReportController', 'queryCustomerBalanceReport', 'error', e.stack);
        res.serverError();
    }
}




const getTxnsStatement = async (req, res, type = 'list') => {
    try {
        let dataReq = validateData.validateFilterRequest("TXN_STATEMENT", req);
        let { serviceId, transRefId, currency, status, phone, startDate, biller } = dataReq
        let { endDate, client } = dataReq;
        endDate = endDate || new Date();
        let { start, limit } = dataReq;
        start = start || 0;
        let userSearched

        let queryClient = {
            or: [
                { phone: phone },
                { code: phone }
            ],
            status: "active"
        }
        userSearched = await sails.models[client].find({
            where: queryClient, select: ['id', 'name', 'offer', 'phone', 'code']
        })
        if (!userSearched.length || userSearched.length > 1) {
            const clientResponseMap = {
                customer: respCode.CUSTOMER_DOSE_NOT_EXIST,
                agent: respCode.AGENT_DOSE_NOT_EXIST,
                merchant: respCode.MERCHANT_DOSE_NOT_EXIST,
                default: respCode.CORPORATE_DOSE_NOT_EXIST
            };

            return {
                ...clientResponseMap[client] || clientResponseMap.default,
                total: 0,
                data: []
            };

        }
        userSearched = userSearched[0]
        phone = userSearched.phone
        let query = {}
        query.where = {
            transType: { '!=': "non-trans" },
            currency: currency || Config.data.LOCAL_CURRENCY.value,
            or: [
                {
                    ['sender.phone']: { contains: phone },
                    ['sender.client']: client,
                    ['sender.id']: userSearched.id
                },
                {
                    ['receiver.phone']: { contains: phone },
                    ['receiver.client']: client,
                    ['receiver.id']: userSearched.id
                },
            ],
        }
        if (biller) {
            query.where.or = [
                {
                    ['sender.phone']: { contains: phone },
                    ['sender.client']: client,
                    ['sender.id']: userSearched.id,
                    ['receiver.name']: { contains: biller },
                    ['receiver.client']: "biller",
                },
                {
                    ['receiver.phone']: { contains: phone },
                    ['receiver.client']: client,
                    ['receiver.id']: userSearched.id,
                    ['sender.name']: { contains: biller },
                    ['sender.client']: "biller",
                },
            ]

        }
        if (serviceId && serviceId.length) query.where.service = serviceId
        if (status && status.length) query.where.status = status
        if (transRefId) query.where.or = [{ transRefId }, { code: transRefId }]
        if (startDate) {

            query.where.createdAt = {
                '>=': common.getDateTimeFormat(startDate, 'start'),
                '<=': common.getDateTimeFormat(endDate, 'end')
            }
        }



        if (type === 'export') {
            let { user } = req.info;
            const limitRowExport = (Config.data.FILE_UPLOAD_SETTING.subConfigs.ALL_TRANSACTION_MAX_ROWS_EXPORT || {}).value || constant.MAX_ROWS_EXPORT;
            const countPipeline = { ...query }
            const count = await Transaction.count(countPipeline).meta({ enableExperimentalDeepTargets: true });
            if (!count) {
                return res.error(respCode.get(res, respCode.ERR_NO_DATA_EXPORT))
            } else if (count > limitRowExport) {
                return res.error(respCode.get(res, respCode.ERR_DATA_TOO_BIG))
            }
            let date = moment(new Date()).format('DDMMYYYY')
            let myUUID = uuid.v4();
            let objReportSummary = await ReportSummary.create({
                name: constant.EXPORT_NAME.DAILY_BALANCE_REPORT + "_" + date + "_" + myUUID,
                user: {
                    id: user.id,
                    phone: user.phone,
                    name: user.name,
                    client: req.info.client.code
                },
                status: constant.STATUS.PROCESSING
            });
            const headers = ["#", "Wallet ID", "Customer Name", "Phone Number", "Transaction Date", "Transaction no.", "Payment Type", "From Account", "From Account Name", "To Account", "To Account Name", "Bank code", "Bank name", "Fund in", "Fund out", "Balance"];
            let checkMethod = exportFile.buildMethod('csv', constant.EXPORT_NAME.DAILY_BALANCE_REPORT, headers, '')
            if (!checkMethod || checkMethod.err) {
                return checkMethod;
            }
            res.ok();

            let { csvWriter, dir, filename } = checkMethod;
            if (!csvWriter) return respCode.BAD_REQUEST;
            const numRecord = constant.EXPORT_LIMIT;
            let skip = 0;

            try {
                while (true) {
                    let records = []
                    delete query.select
                    query.skip = skip
                    query.limit = numRecord
                    records = await queryTxnsStatement(query, true,
                        { phone, client, currency: currency || Config.data.LOCAL_CURRENCY.value, endDate, skip: 0, userSearched })

                    await csvWriter.writeRecords(records);

                    if (records.length < numRecord) break;
                    skip += records.length
                }

                await exportFile.moveFile('csv', user, dir, constant.EXPORT_NAME.TRANSACTION_STATEMENT_REPORT, filename, objReportSummary, 'ALL_TRANSACTION_REPORT');
                return respCode.OK;
            } catch (error) {
                pubsub.publish('EXPORT_FILE', {
                    report: objReportSummary,
                    status: constant.STATUS.FAILED,
                    user, link: "", template: 'ALL_TRANSACTION_REPORT_FAILED',
                    desc: error.message
                });
                log.logFile('ReportController', ' getAllTxnsV2', 'error', error.stack);
            }

        } else {
            let total = await Transaction.count(query).meta({ enableExperimentalDeepTargets: true });
            if (!total) {
                return { err: respCode.CODESUCCESS, total: 0, data: [] }
            }
            query.skip = start
            query.limit = limit

            return await queryTxnsStatement(query, false, { phone, client, currency: currency || Config.data.LOCAL_CURRENCY.value, endDate, skip: start, userSearched, total })

        }
        // }
    } catch (error) {
        log.logFile('ReportController', 'getAllTxnsV2', 'error', error.stack);
        console.log(error)
        return respCode.INTERNAL_SERVER_ERROR;
    }
}

const queryTxnsStatement = async (query, isExport = false, params) => {
    try {
        const { phone, client, currency, endDate, skip, userSearched, total } = params
        let offers = await OfferFactory.find({ select: ['id', 'name'] });


        let agentCashOutService = (Config.data.SERVICE.subConfigs.AGENT_CASHOUT_SERVICE || {}).value || ["AGENTCASHOUTNRICTONRIC", "AGENTCASHOUTFORPHONE"]
        let serviceList = [], serviceIdUseRedeemField = []
        Object.keys(Service.cache).forEach(code => {
            serviceList.push(Service.cache[code])
            if (agentCashOutService.includes(code)) {
                serviceIdUseRedeemField.push(Service.cache[code].id)
            }
        });



        let transactions = await Transaction.find(query).sort('id DESC').meta({ enableExperimentalDeepTargets: true });

        let pocketIds = [],
            dateWithPocket = {}, dateInTrans = [], pocket = {};

        pocket = await Pocket.find({ where: { user: userSearched.id, phone, status: "active" }, select: ['id'] })
        pocketIds = pocket.map(el => el.id)
        transactions.forEach(i => {
            !dateInTrans.find(pc => pc == moment(i.createdAt).format('YYYY-MM-DD')) && dateInTrans.push(moment(i.createdAt).format('YYYY-MM-DD'))
            let userClient = ''

            if (i.sender && i.sender.phone === phone && i.sender.client === client)
                userClient = "sender"
            else if (i.receiver && i.receiver.phone === phone && i.receiver.client === client)
                userClient = "receiver"

            if (i[userClient].pocket) {
                if (!dateWithPocket[moment(i.createdAt).format('YYYY-MM-DD')]) {
                    dateWithPocket[moment(i.createdAt).format('YYYY-MM-DD')] = {
                        arisingBalance: 0,
                        [i[userClient].pocket]: {
                            [i.transRefId]: { entries: [] }
                        }
                    }
                }
                else {
                    dateWithPocket[moment(i.createdAt).format('YYYY-MM-DD')][i[userClient].pocket] = {
                        ...dateWithPocket[moment(i.createdAt).format('YYYY-MM-DD')][i[userClient].pocket],
                        [i.transRefId]: { entries: [] }
                    }

                }
            }
        })

        dateInTrans = dateInTrans.sort(function (a, b) {
            return moment(b).format('YYYY-MM-DD') - moment(a).format('YYYY-MM-DD')
        });
        let startDate = common.getDateTimeFormat(moment(dateInTrans[dateInTrans.length - 1]).subtract(1, 'days'), 'start');
        let queryEndDate = common.getDateTimeFormat(moment(endDate).endOf("date").toDate(), 'end');
        let queryPocketEntrySummary = {
            where: {
                pocket: pocketIds,
                date: {
                    '>=': moment(startDate).format('YYYY-MM-DD'),
                    '<': moment(common.getDateTimeFormat(moment(dateInTrans[0]), 'end')).format("YYYY-MM-DD")
                }
            }
        }

        if (endDate) {
            queryPocketEntrySummary.where.date = {
                '>=': moment(startDate).format('YYYY-MM-DD'),
                '<': moment(queryEndDate).format('YYYY-MM-DD')
            }
        }

        let pocketEntrySummary = await PocketEntrySummary.find(queryPocketEntrySummary).sort('id ASC').meta({ enableExperimentalDeepTargets: true });
        if (!pocketEntrySummary || !pocketEntrySummary.length) {
            pocketEntrySummary = await PocketEntrySummary.createPocketEntrySummary(pocketIds, client)
        }
        if (!pocketEntrySummary) {
            pocketEntrySummary = []
        }
        let opts = {
            allowDiskUse: true,
            readConcern: { level: 'available' },
            readPreference: 'secondary',
            maxTimeMS: 120 * 1000,
            cursor: { batchSize: 0 }
        }
        let pipeline = [
            {
                '$match': {
                    '$or': [
                        {
                            'debit': {
                                $in: pocketIds
                            }
                        }, {
                            'credit': {
                                $in: pocketIds
                            }
                        }
                    ],
                    'createdAt': {
                        "$gte": common.getDateTimeFormat(dateInTrans[dateInTrans.length - 1], 'start'),
                        "$lt": common.getDateTimeFormat(dateInTrans[0], 'end')
                    },
                }
            },
            { '$sort': { 'createdAt': 1 } }
        ]

        let pocketEntries = await PocketEntry.getDatastore().manager.collection(PocketEntry.tableName).aggregate(pipeline, opts).toArray();
        console.log("end pocketEntries aggregate: ", pocketEntries.length)
        // console.log(dateWithPocket)
        let records = []
        transactions.forEach((item, index) => {

            item.no = index + skip + 1
            item.phone = phone
            item.client = client
            item.offerName = (offers.find(o => o.id == userSearched.offer) || {}).name
            item.currency = currency
            item.walletId = userSearched.code
            if (item.sender && item.sender.phone === phone && item.sender.client === client) {
                item.username = item.sender.name
            } else if (item.receiver && item.receiver.phone === phone && item.receiver.client === client) {
                item.username = item.receiver.name
            } else
                item.username = "N/A"

            let curPocketId = pocketIds[0]
            let date = moment(item.createdAt).format('YYYY-MM-DD')

            let pocketEntriesInDay = pocketEntries.filter(pocEn => (
                moment(date).diff(moment(pocEn.createdAt).format('YYYY-MM-DD'), "days") === 0
                && (pocEn.debit == curPocketId || pocEn.credit == curPocketId))
            ) || []


            if (pocketEntriesInDay.length) {
                let closeBalance = 0;
                let equal = "";

                for (let index = 0; index < pocketEntriesInDay.length; index++) {
                    const pc = pocketEntriesInDay[index];
                    if (pc.credit || pc.debit) {
                        // pc.credit ? (closeBalance += pc.amount) : (closeBalance -= pc.amount)
                        if (pc.credit && pc.credit == curPocketId) {
                            closeBalance += pc.amount
                            equal += " + " + pc.amount
                        }
                        else if (pc.debit && pc.debit == curPocketId) {
                            closeBalance -= pc.amount
                            equal += " - " + pc.amount
                        } else {
                            console.log("queryAgentDailyTxn transError: credit and debit not match, entry.id: ", pc);
                        }
                    } else {
                        console.log("queryAgentDailyTxn transError: credit and debit null, entry.id: ", pc);
                    }

                    pocketEntriesInDay[index].arisingBalance = closeBalance
                    pocketEntriesInDay[index].equal = equal
                }

                pocketEntriesInDay = pocketEntriesInDay.filter(el => el.transRefId === item.transRefId) || [{}]
                // console.log(pocketEntriesInDay)

                let curEntry = pocketEntries.filter(pocEn => (pocEn.transRefId == item.transRefId)) || []
                let curArising = 0
                for (let index = 0; index < curEntry.length; index++) {
                    const pc = curEntry[index];
                    if (pc.credit || pc.debit) {
                        if (pc.credit && (pc.credit == curPocketId)) {
                            curArising += pc.amount
                        }
                        else if (pc.debit && (pc.debit == curPocketId)) {
                            curArising -= pc.amount
                        } else {
                            console.log("queryAgentDailyTxn transError: credit and debit not match, entry.id: ", pc);
                        }
                    } else {
                        console.log("queryAgentDailyTxn transError: credit and debit null, entry.id: ", pc);
                    }

                }
                let yesterdaySum = pocketEntrySummary.find(pc => (pc.pocket === curPocketId)
                    && (moment(pc.date).format("YYYY-MM-DD") == moment(date).subtract(1, 'days').format("YYYY-MM-DD"))) || {}

                let obj = pocketEntriesInDay[pocketEntriesInDay.length - 1] || {}

                if (obj.arisingBalance == 0) {
                    item.arisingBalance = obj.arisingBalance
                    item.afterAmount = yesterdaySum.closeBalance + obj.arisingBalance
                    item.beforeAmount = item.afterAmount - curArising
                } else {
                    item.arisingBalance = common.isNumeric((obj.arisingBalance || "NaN").toString()) ? obj.arisingBalance : "NaN"
                    item.afterAmount = obj.arisingBalance ? (yesterdaySum.closeBalance + obj.arisingBalance) : "NaN"
                    item.beforeAmount = item.afterAmount ? (item.afterAmount - curArising) : "NaN"
                }

                // commission
                item.commission = 0;
                if (item.fees && item.fees.feeCalculating) {
                    item.fees.feeCalculating.forEach(f => {
                        if (item.distribution[f.id]) {
                            if (serviceIdUseRedeemField.includes(item.service)) {
                                item.commission += (item.distribution[f.id].redeemAgent || {}).credit || 0;
                                item.commission += (item.distribution[f.id].redeemAgent || {}).debit || 0;
                            } else {
                                item.commission += (item.distribution[f.id].transAgent || {}).credit || 0;
                                item.commission += (item.distribution[f.id].transAgent || {}).debit || 0;
                            }
                        }
                    })
                }
                if (serviceIdUseRedeemField.includes(item.service)) item.commission = item.commission + (item.discounts || {}).creditDiscount || 0


            }

            if (isExport) {
                if (item.arisingBalance == "NaN") {
                    item.beforeAmount = ""
                    item.afterAmount = ""

                } else {
                    if (item.beforeAmount != 0)
                        item.beforeAmount = common.isNumeric((item.beforeAmount || "").toString()) ? Math.round(item.beforeAmount * 100) / 100 : ""
                    if (item.afterAmount != 0)
                        item.afterAmount = common.isNumeric((item.afterAmount || "").toString()) ? Math.round(item.afterAmount * 100) / 100 : ""
                }

                let toAcc = item.receiver.walletId || item.refFields.BANKACCNO || item.refFields.CUSTOMERMOBILE || item.refFields.CUSTOMERID || item.refFields.REFERENCENUMBER
                records.push([
                    index + skip + 1, item.sender.walletId ? "'" + item.sender.walletId : "", item.username, item.phone ? "'" + item.phone : "", item.processedAt ? moment(item.processedAt).format('DD-MM-YYYY hh:mm:ss') : "",
                    item.code ? "'" + item.code : "", item.refFields.PAYMENTTYPE,
                    item.sender.walletId ? "'" + item.sender.walletId : "", item.sender.name,
                    toAcc ? "'" + toAcc : "", item.receiver.name || item.refFields.BANKACCNAME, item.refFields.BANKCODE ? "'" + item.refFields.BANKCODE : "", item.refFields.BANKNAME, item.afterAmount > item.beforeAmount ? (item.afterAmount - item.beforeAmount).toFixed(2) : '-', item.beforeAmount > item.afterAmount ? (item.beforeAmount - item.afterAmount).toFixed(2) : '-', item.afterAmount
                ])
            }
            // console.log(item.origAmount, item.amount, item.beforeAmount, item.afterAmount, item.currency)
        })
        if (isExport) return records
        return { err: respCode.CODESUCCESS, total, data: transactions }
    } catch (error) {
        log.logFile('ReportController', 'getAllTxnsV2', 'error', error.stack);
        console.log(error)
        return respCode.INTERNAL_SERVER_ERROR;
    }
}

const getOnboardingRecords = async (req, res) => {
    try {
        let { startDate, endDate, skip, limit, excelExport, merchantId, phone, name, walletId, status } = req.body
        let obj = {};
        let result = [];
        let title = ["No", "Merchant ID", "Terminal ID", "Shop ID", "Merchant Full Name (TH)", "Full name (TH)", "Wallet ID", "Phone number", "Status", "Approve date", "Create Date", "Tier 1", "Tier 2", "Tier 3", "Tier 4", "Settlement type"];
        let total = 0;
        skip = skip || 0;

        let approvedAt = null;
        if (startDate || endDate) {
            let checkDate = validateData.validateFilterRequest("ONBOARDING_REPORT", req);
            startDate = checkDate.startDate
            endDate = checkDate.endDate
            approvedAt = {
                "$gte": common.getDateTimeFormat(startDate, 'start'),
                "$lte": common.getDateTimeFormat(endDate || new Date(), 'end')
            };
        }
        // let db = Merchant.getDatastore().manager;
        let collection = mongoConnector.getCollection(UserDocument.tableName);

        let options = { status: { $ne: UserDocument.STATUS.CANCELLED } }
        if (merchantId) options.merchantId = { $regex: new RegExp(merchantId, 'i') }
        if (phone) options.phone = { $regex: new RegExp(phone, 'i') }
        if (name) options.name = { $regex: new RegExp(name, 'i') }
        if (walletId) options.$or = [
            { walletId: { $regex: new RegExp(walletId, 'i') } },
            { walletId: Number(walletId) }
        ]
        if (status) {
            if (['suspend', 'closed', 'approved'].indexOf(status) == -1) {
                const [statusParsed, stateParsed, reason] = status.split(':')
                options.status = statusParsed
                options.state = stateParsed
                if (reason) {
                    if (reason[0] != '!') {
                        options['reason.code'] = reason
                    } else {
                        options['reason.code'] = { $ne: reason.slice(1,) }
                    }
                }
            } else
                options.status = status;
        }
        if (approvedAt) {
            options.approvedAt = approvedAt;
        }

        total = await collection.countDocuments(options)
        let selectFields = ["_id", "merchantId", "type", "code", "name", "phone", "status", "approvedAt", "createdAt", "fee", "accountType", "firstName", "lastName", "walletId", "workingState"];
        let selected = {}
        for (let item of selectFields) {
            selected[item] = 1
        }
        if (!excelExport) {
            result = await collection.find(options).project(selected).skip(skip).limit(limit).sort({ _id: -1 }).toArray()
        } else {
            const numRecord = constant.EXPORT_LIMIT;
            let skip = 0;
            result = await collection.find(options).project(selected).skip(skip).limit(numRecord).sort({ _id: -1 }).toArray()
        }

        if (result) {
            let code = result.filter(i => i.status === 'approved').map(i => i.walletId)
            let merchantId = Array.from(result, item => item.merchantId)
            let shopInfo = await Shop.find({ [`owner.merchantId`]: merchantId }).meta({ enableExperimentalDeepTargets: true })

            let serviceId = result.reduce((arr, item) => arr.concat(Object.keys(item.fee || {})), [])
            let service = await Service.find({ id: serviceId })
            let feeId = Array.from(result, item => Object.values(item.fee || {})).flat(2).filter(item => item)

            let fee = await Fee.find({ id: feeId })
            result.map((item, index) => {
                let shopData = shopInfo.find(shop => shop.owner.merchantId === item.merchantId)
                item.terminalId = shopData && shopData.terminals ? Array.from(shopData.terminals, item => item.tid) : []
                item.shopId = shopData ? shopData.code : ""
                item.merchantName = item.type !== 'normal' ? item.name : ""
                item.fullName = (item.type === 'individual' || item.type === 'individual_comercial') && item.firstName && item.lastName ? item.firstName + " " + item.lastName : ""
                if (item.accountType && item.accountType.type) {
                    item.settlementType = item.accountType.type === 'external' ? "online" : (item.accountType.type === 'internal' ? "batch" : "")
                }
        

                // tiers
                let tiers = new Map()
                for (let [key, value] of Object.entries(item.fee || {})) {
                    let serviceInfo = service.find(item => item.id === key)
                    if (serviceInfo) {
                        let feeList = []
                        feeList.push(value)
                        feeList.forEach(feeId => {
                            let feeData = fee.find(item => item.id === feeId)
                            if (feeData) {
                                feeData.tiers.forEach((item, index) => {
                                    let data = tiers.get(index) ? tiers.get(index) : []
                                    tiers.set(index, [...data, {
                                        service: serviceInfo.name,
                                        condition: item.condition,
                                        credit: item.credit.percentage === 0 ? item.credit.fixed : (item.credit.fixed === 0 ? item.credit.percentage + "*amount" : item.credit.fixed + '+' + item.credit.percentage + "*amount"),
                                        debit: item.debit.percentage === 0 ? item.debit.fixed : (item.debit.fixed === 0 ? item.debit.percentage + "*amount" : item.debit.fixed + '+' + item.debit.percentage + "*amount"),
                                    }])
                                })
                            }
                        })
                    }
                }
                item.tiers = Array.from(tiers.values())
                if (excelExport) {
                    item.no = index + skip + 1
                    item.terminalId = item.terminalId ? item.terminalId.toString() : ''
                    item.approvedAt = item.approvedAt ? moment(item.approvedAt).format('DD-MM-YYYY hh:mm') : ""
                    item.createdAt = item.createdAt ? moment(item.createdAt).format('DD-MM-YYYY hh:mm') : ""
                    item.tier1 = item.tiers[0] ? item.tiers[0].reduce((str, item) => { return str + item.service + ": \n -Condition: " + item.condition + "\n -Credit: " + item.credit + '\n -Debit: ' + item.debit + '\n' }, '') : ''
                    item.tier2 = item.tiers[1] ? item.tiers[1].reduce((str, item) => { return str + item.service + ": \n -Condition: " + item.condition + "\n -Credit: " + item.credit + '\n -Debit: ' + item.debit + '\n' }, '') : ''
                    item.tier3 = item.tiers[2] ? item.tiers[2].reduce((str, item) => { return str + item.service + ": \n -Condition: " + item.condition + "\n -Credit: " + item.credit + '\n -Debit: ' + item.debit + '\n' }, '') : ''
                    item.tier4 = item.tiers[3] ? item.tiers[3].reduce((str, item) => { return str + item.service + ": \n -Condition: " + item.condition + "\n -Credit: " + item.credit + '\n -Debit: ' + item.debit + '\n' }, '') : ''
                }
                return item
            })

            obj = { err: 200, data: result, title, total };
            return obj;
        }
    } catch (e) {
        return res.serverError({ message: e.message })
    }
}