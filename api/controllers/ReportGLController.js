/**
 * ReportGLController
 *
 * @description :: Server-side logic for managing Reportgls
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */
const moment = require('moment');

let self = module.exports = {
    
    reportGl: async function (req, res) {
        try {
            let data = await self.findReportGl_1(req, res);
            return res.json(data);
        } catch (err) {
            log.logFile('ReportGLController', ' reportGl', err.stack);
            return res.serverError();

        }

    },




    exportReportGl: async (req, res) => {
        try {
            let data = await self.findReportGl_1(req, res);
            let list = data && data.err == 200 ? data.data : [];
            let dt = await exportFile.genFile({ dt: list }, constant.REPORT_TEMP.GL, constant.REPORT_NAME.GL);
            return res.ok(dt);
        } catch (err) {
            log.logFile('exportReportGl', ' reportGl', err.stack);
            return res.serverError();

        }

    },


    profitLossDetail: async function (req, res) {
        try {

            let data = await self.findProfitLoss(req);
            return res.ok(data);
        } catch (err) {
            log.logFile('ReportGLController', 'profitLossDetail', err.stack)
            return res.serverError();

        }

    },
    exportProfitLossDetail: async function (req, res) {
        try {
;
            let data = await self.findProfitLoss(req);

            if (data && data.data) {
                let dt = await exportFile.genFile({ data: data.data }, constant.REPORT_TEMP.PROFIT_LOSS_DETAIL, constant.REPORT_NAME.PROFIT_LOSS_DETAIL);
                return res.ok(dt);
            }
            else {
                return res.error();
            }

        } catch (err) {
            log.logFile('ReportGLController', 'exportProfitLossDetail', err.stack)
            return res.serverError();

        }

    },

    findReportGl: async (req, res) => {
        try {
            let { startDate, endDate, account, currency } = req.body;

            if (!startDate && !endDate) {
                startDate = moment().format('YYYY-MM-DD');
                endDate = moment().format('YYYY-MM-DD');
            }
            let options = {
                where: {
                    code: account ? account : null,
                    currency: currency ? currency : null,
                },
                select: ['code', 'name', 'currency', 'balance', 'type']
            };

            Object.keys(options.where).forEach(key => {
                (options.where[key] == null || options.where[key] == "") && delete options.where[key]
            });
            let query = [{
                $project: {
                    'glSteps': 1,
                    'createdAt': 1,
                    'refGLs': 1,
                    'status': 1
                }
            }, {
                $unwind: {
                    path: '$glSteps',
                    preserveNullAndEmptyArrays: true
                }
            },
            {
                $match: {
                    'createdAt': {
                        '$gte': new Date(moment(startDate).startOf('day').format()),
                        '$lt': new Date(moment(endDate).endOf('day').format())
                    },
                }
            },
            {
                $facet: {
                    'debit': [
                        {
                            '$group': {
                                '_id': { 'target': '$glSteps.debit.target' },
                                'amount': {
                                    '$sum': '$glSteps.amount'
                                }
                            }
                        }
                    ],
                    'credit': [
                        {
                            '$group': {
                                '_id': { 'target': '$glSteps.credit.target' },
                                'amount': {
                                    '$sum': '$glSteps.amount'
                                }
                            }
                        }
                    ]
                }
            },
            ];

            if (account && account.length > 0) {
                query[2].$match.refGLs = { $in: account };

            }

            let accounts = await Account.find(options).sort('code asc');
            let collection = await JournalEntry.getDatastore().manager.collection(JournalEntry.tableName);
            let lsBegin = await collection.aggregate(query).toArray();
            query[2].$match.createdAt = {
                '$gt': new Date(moment(endDate).endOf('day').format()),
                '$lte': new Date(moment().endOf('day').format()),
            };

            let lsEnd = await collection.aggregate(query).toArray();
            Promise.all(accounts.map((item, index) => {
                item.index = index + 1;
                item.credit = 0;
                item.debit = 0;
                item.openBalance = 0;
                item.date = startDate == endDate ? startDate : `${startDate} to ${endDate}`;
                if (lsBegin.length > 0) {
                    Promise.all(lsBegin[0].credit.map((be) => {
                        if (be._id && item.code == be._id.target) {
                            item.credit += be.amount || 0
                        }

                    }));
                    Promise.all(lsBegin[0].debit.map((be) => {
                        if (be._id && item.code == be._id.target) {
                            item.debit += be.amount || 0
                        }

                    }))
                }
                if (lsEnd.length > 0) {
                    Promise.all(lsEnd[0].credit.map((be) => {
                        if (be._id && item.code == be._id.target) {
                            item.balance -= be.amount || 0;
                        }

                    }));
                    Promise.all(lsEnd[0].debit.map((be) => {
                        if (be._id && item.code == be._id.target) {
                            item.balance += be.amount || 0;
                        }

                    }))
                }
                item.openBalance = (item.type == constant.TYPE_COA.ASSETS || item.type == constant.TYPE_COA.EXPENSE) ? item.balance - (item.debit - item.credit) : item.balance - (item.credit - item.debit);
            }));

            return ({ err: 200, data: accounts });


        } catch (err) {
            log.logFile('ReportGLController', ' reportGl', err.stack);
            return respCode.INTERNAL_SERVER_ERROR;

        }
    },

    /**
     * new journal entry format
     * index account (currency), index journalentrynew (createdAt)
     * Dev01 12/11/2020
     */
    findReportGl_1: async (req, res) => {
        try {
            let dataReq = validateData.validateFilterRequest("GL_REPORT",req);
            let { startDate, endDate, status, start, number, account, currency, limit } = dataReq;

            startDate = startDate || moment().format('YYYY-MM-DD')
            endDate = endDate || moment().format('YYYY-MM-DD')

            let startTime = moment(startDate).startOf('date');
            let endTime = moment(endDate).endOf('date');

            let query = {
                where: {
                    currency: currency || Config.data.LOCAL_CURRENCY.value,
                    code: account || null
                },
                select: ['code', 'name', 'type', 'desc', 'currency', 'currencyGLCode', 'parent', 'level']
            }
            Object.keys(query.where).forEach(k => !query.where[k] && delete query.where[k])

            let accounts = await Account.find(query);


            let openingBalance = {};
            let summaryBeforeStartDate = await RPSummary.getDatastore().manager.collection(RPSummary.tableName).find({ type: RPReport.REPORT_TYPE.GL, reportDate: moment(startDate).subtract(1, "days").startOf('date').toDate() }).toArray();
            if (!summaryBeforeStartDate || !summaryBeforeStartDate.length) {
                openingBalance = await summaryGLBalance(null, startTime);
                accounts.forEach(el => {
                    openingBalance[el.code] = openingBalance[el.code] || { balance: 0, debit: 0, credit: 0 }
                })
            } else {
                summaryBeforeStartDate.forEach(el => {
                    openingBalance[el.extraId] = el.closing;
                })
            }

            let currentBalance = await summaryGLBalance(startTime, endTime);

            accounts.forEach(el => {
                currentBalance[el.code] = currentBalance[el.code] || { balance: 0, debit: 0, credit: 0 };
                el.openBalance = (openingBalance[el.code] || { balance: 0, debit: 0, credit: 0 }).balance;
                el.debit = currentBalance[el.code].debit;
                el.credit = currentBalance[el.code].credit;
                el.closeBalance = el.openBalance + currentBalance[el.code].balance;

                el.openBalance = el.openBalance * (el.type == 'assets' || el.type == 'expense' ? -1 : 1);
                el.closeBalance = el.closeBalance * (el.type == 'assets' || el.type == 'expense' ? -1 : 1);
                el.date = startDate == endDate ? startDate : `${startDate} to ${endDate}`;
                el.netMovement = currentBalance[el.code].credit - currentBalance[el.code].debit;
                el.summary = currentBalance[el.code].credit + currentBalance[el.code].debit;

            })

            return ({ err: 200, data: accounts });
        } catch (e) {
            log.logFile('ReportGLController', ' reportGl', e.stack);
            return res.serverError();
        }
    },

    findProfitLoss: async (req) => {
        try {
            let dataReq = validateData.validateFilterRequest("PROFIT_REPORT",req);
            let { account, currency, preriod, year, serviceId } = dataReq;
            let month = 2;
            if (preriod == 2) {
                month = 5
            }
            if (preriod == 3) {
                month = 8
            }
            if (preriod == 4) {
                month = 11
            }
            let data = [];
            let arr = [];
            let startDate = new Date(moment(new Date(year, month - 2, 1)).startOf('day').format());
            let endDate = new Date(moment(common.lastDate(year, month)).endOf('day').format());
            let opt = {
                where: { id: serviceId ? serviceId : null },
                select: ['id', 'name', 'code']
            };
            Object.keys(opt.where).forEach(key => {
                (opt.where[key] == null || opt.where[key] == "") && delete opt.where[key]
            });
            if (account && !Array.isArray(account)) {
                return res.invalidParams();
            }
            account = account && account.length > 0 ? account : Config.data.COA.subConfigs.PROFIT_LOSS.value;
            if (!Array.isArray(account)) {
                return res.invalidParams();
            }
            let options = {
                where: {
                    code: account,
                    currency: currency ? currency : null,
                },
                select: ['id', 'code', 'name', 'currency', 'balance']
            };

            Object.keys(options.where).forEach(key => {
                (options.where[key] == null || options.where[key] == "") && delete options.where[key]
            });
            let query = [{
                $project: {
                    'service': 1,
                    'amount': 1,
                    'debit': 1,
                    'credit': 1,
                    'createdAt': 1,
                    'currency': 1
                }
            },
            {
                $match: {
                    'createdAt': {
                        '$gte': startDate,
                        '$lte': endDate
                    },
                    $or: [{ 'debit': { $in: account } }, { 'credit': { $in: account } }]

                }
            },
            {
                $facet: {
                    'debit': [
                        {
                            '$group': {
                                '_id': { 'target': '$debit', 'service': '$service' },

                                'amount': {
                                    '$sum': '$amount'
                                }
                            }
                        }
                    ],
                    'credit': [
                        {
                            '$group': {
                                '_id': { 'target': '$credit', 'service': '$service' },

                                'amount': {
                                    '$sum': '$amount'
                                }
                            }
                        }
                    ]
                }
            },
            ];
            if (serviceId && Array.isArray(serviceId) && serviceId.length > 0) {
                query[1]['$match']['service'] = { $in: serviceId };
            }
            if (currency) {
                query[1]['$match']['currency'] = currency;
            }

            let services = await Service.find(opt);
            let accounts = await Account.find(options).sort('code asc');
            let lsBegin = await JournalEntryNew.getDatastore().manager.collection(JournalEntryNew.tableName).aggregate(query).toArray();
            accounts.forEach(account => {
                services.forEach(ser => {
                    data.push({
                        accountId: account.id,
                        account: account.code,
                        accountName: account.name,
                        serviceId: ser.id,
                        balance: 0,
                        currency: currency,
                        serviceName: ser.name,
                        year: year,
                        preriod: preriod
                    })
                })
            })


            if (lsBegin.length > 0) {
                let index = 0;
                data.map((item) => {
                    lsBegin[0].credit.map((be) => {
                        if (be._id && item.account == be._id.target && item.serviceId == be._id.service) {
                            item.balance += be.amount || 0
                        }

                    });
                    lsBegin[0].debit.map((be) => {
                        if (be._id && item.account == be._id.target && item.serviceId == be._id.service) {
                            item.balance -= be.amount || 0
                        }

                    })
                    if (item.balance) {
                        index++;
                        item.index = index;
                        arr.push(item);
                    }
                })

            }


            return ({ err: 200, data: arr });


        } catch (err) {
            log.logFile('ReportGLController', ' reportGl', err.stack);
            return respCode.INTERNAL_SERVER_ERROR;

        }
    }

};

let summaryGLBalance = async function (startTime, endTime) {
    let result = {}; //{glCode: {balance: 0, debit: 0, credit: 0}}

    let query = { createdAt: {} };
    if (startTime) query.createdAt['$gte'] = startTime.toDate();
    if (endTime) query.createdAt['$lt'] = endTime.toDate();

    let balanceSummary = await JournalEntryNew.getDatastore().manager.collection(JournalEntryNew.tableName).aggregate(
        [
            { $match: query },
            {
                $group: {
                    _id: {
                        debit: "$debit", date: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, credit: "$credit", currency: '$currency'
                    },
                    amount: { $sum: "$amount" },
                    count: { $sum: 1 }
                }
            }
        ]
    ).toArray();

    balanceSummary.forEach(group => {
        result[group._id.debit] = result[group._id.debit] || { balance: 0, debit: 0, credit: 0 }
        result[group._id.debit].balance -= group.amount;
        result[group._id.debit].debit += group.amount;

        result[group._id.credit] = result[group._id.credit] || { balance: 0, debit: 0, credit: 0 }
        result[group._id.credit].balance += group.amount;
        result[group._id.credit].credit += group.amount;
    });

    return result;

};