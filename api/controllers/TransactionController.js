/**
 * flow: request/verify service -> process service
 *
 * @description :: Server-side logic for managing transactions
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */
const moment = require('moment');

let ObjectId = require('mongodb').ObjectId;
const _ = require('lodash');

let self = module.exports = {

    userFindTransactions: async (req, res) => {
        let { skip, limit, amount, status, createdAt } = req.body;
        let { user, client } = req.info;

        try {
            if (status) status = typeof status === 'string' ? JSON.parse(status) : status;
        } catch (err) {
            return res.badRequest({ message: err.message });
        }

        skip = skip || 0;
        limit = limit || constant.NUM_LIST_ITEM;

        if (createdAt) {
            if (createdAt['<=']) createdAt['<='] = new Date(createdAt['<=']);
            if (createdAt['>=']) createdAt['>='] = new Date(createdAt['>=']);
        }

        let options = {
            where: {
                or: [{
                    'source.id': user.id,
                    'source.client': client.code
                }, {
                    'recipient.id': user.id,
                    'recipient.client': client.code
                }],
                origAmt: amount && (amount['>='] || amount['<=']) ? amount : null,
                status,
                createdAt: createdAt && (createdAt['>='] || createdAt['<=']) ? createdAt : null,
            }

        };

        Object.keys(options.where).forEach(key => { !options.where[key] && delete options.where[key] });
        let count = await Transaction.count(options).meta({ enableExperimentalDeepTargets: true });
        options.skip = skip;
        options.limit = limit;
        options.select = Transaction.PUBLIC_FIELDS;
        let transactions = await Transaction.find(options).sort('id DESC').meta({ enableExperimentalDeepTargets: true });
        return res.ok({ data: transactions, count })
    },

    
    agentFindTransactions: async (req, res) => {
        let { skip, limit, amount, status, createdAt, prcedBy } = req.body;
        let { user, client } = req.info;

        skip = skip || 0;
        limit = limit || constant.NUM_LIST_ITEM;
        try {
            if (status) status = typeof status === 'string' ? JSON.parse(status) : status;
        } catch (err) {
            return res.badRequest({ message: err.message });
        }

        if (createdAt) {
            if (createdAt['<=']) createdAt['<='] = new Date(createdAt['<=']);
            if (createdAt['>=']) createdAt['>='] = new Date(createdAt['>=']);
        }

        let options = {
            where: {
                origAmt: amount && (amount['>='] || amount['<=']) ? amount : null,
                status,
                createdAt: createdAt && (createdAt['>='] || createdAt['<=']) ? createdAt : null,
            }

        };

        if (!user.agent) {
            options.where['prcedBy.id'] = user.id;
        } else
            options.where['prcedBy.agent.id'] = user.id;

        Object.keys(options.where).forEach(key => { !options.where[key] && delete options.where[key] });

        // console.log('options', options);
        let count = await Transaction.count(options);
        options.skip = skip;
        options.limit = limit;
        let transactions = await Transaction.find(options);
        return res.ok({ data: transactions, count })

    },

    /**
     * develop new version with field input builder, Backward compatible with previous version
     * Dev01
     * @param req
     * @param res
     * @returns {Promise<*>}
     */

    /****
    * @author Dev01
    * @function: requestTransaction
    * @creator  : Dev01: init function
    * @editor1 :Dev01: add workflow (05/08/2020) (develop new version with field input builder, Backward compatible with previous version)
    * @editor1 : Dev02: fix bug compare workflow (06/08/2020)
    * @editor2 : Dev02: fix bug NeonMessage.routeProcess(workflow.workflow); (10/08/2020)
    * @editor2 : Dev02: add logFile (17/08/2020)



    */
    requestTransaction: async function (req, res) {
        let requestResult = await Transaction.engineRequestTransaction(req.headers, req.body, req.info.user, req.info.client);

        if (requestResult.err != 200)
            return res.error(requestResult);
        else return res.ok(requestResult)
    },

    confirmTransaction: async function (req, res) {
        let options = Object.assign({}, req.headers, { ip: req.ipSource, url: req.url });
        let result = await Transaction.engineConfirmTransaction(options, req.body, req.info.user, req.info.client);
        if (!result || result.err != 200) {
            return res.error(result)
        } else return res.ok(result)
    },


    //Dev01 add 28/10 (add variable for transInput to record PIN, OTP policy)
    /**
       * @author  Dev01
       * @function: verifyTransaction
       * @creator  : Dev01: init function
       * @editor1 : Dev02: 28/10/2019 (add variable for transInput to record PIN, OTP policy)
       * @editor2 : Dev02: 16/12/2019 (remove deviceId,url,ip)

    */
    verifyTransaction: async function (req, res) {
        //TODO: need add ip, diviceid to header
        let options = Object.assign({}, req.headers, { ip: req.ipSource, url: req.url });
        let result = await Transaction.engineVerifyTransaction(options, req.body, req.info.user, req.info.client);
        if (!result || result.err != 200) {
            return res.error(result)
        } else return res.ok(result)
    },

    simulateTransaction: async function (req, res) {
        try {
            let result = await Transaction.engineSimulateTransaction(req.headers, req.body, req.info);

            if (result.err !== 200) {
                return res.error(result);
            }

            const calcData = result.data.transactionSimulator;

            const response = {
                errorCode: result.data.errorCode,
                errorMsg: result.data.errorMsg,
                simulatingResult: {
                    discountCalculating: calcData.transStepLog['3'].discountCalculating,
                    feeCalculating: calcData.transStepLog['3'].feeCalculating,
                    taxCalculating: calcData.transStepLog['3'].taxCalculating,
                    confirmActions: calcData.transStepLog['3'].confirmActions,
                    amountCalculating: {
                        amount: calcData.outputMessage.AMOUNT,
                        receiverAmount: calcData.outputMessage.RECEIVERAMOUNT,
                        senderAmount: calcData.outputMessage.SENDERAMOUNT,
                        totalAmount: calcData.outputMessage.TOTALAMOUNT,
                    },
                    validateFields: calcData.transStepLog['3'].validateFields,
                    validateTransaction: calcData.transStepLog['3'].validateTransaction,
                    glPostingLog: calcData.transStepLog['3'].glPostingLog,
                },
                display: result.display
            };

            return res.ok(response);
        } catch (err) {
            log.logFile('TransactionController', 'simulateTransaction', err.stack);
            return res.serverError();
        }
    },

    getParamsForSimulator: async function (req, res) {
        const { SERVICEID } = req.body;

        if (!SERVICEID) {
            return res.error({ err: respCode.INVALID_PARAMS.err, message: respCode.INVALID_PARAMS.message });
        }

        try {
            const paramsForSimulator = await buildParamsForSimulator(SERVICEID);
            return res.ok({ params: paramsForSimulator });
        } catch (error) {
            log.logFile('TransactionController', 'getParamsForSimulator', error.stack);
            return res.serverError();
        }
    },

    /**
    * @author  Dev01
    * @function:  enquiryTransaction
    * @creator  : Dev01: init function
    * @editor1 : Dev02: add channel for check (27/3/2020)
    */
    enquiryTransaction: async function (req, res) {
        try {
            let { transactionId, channel, service } = req.body;
            if (!transactionId || !channel || !service)
                return res.error({ err: respCode.INVALID_PARAMS.err, message: respCode.INVALID_PARAMS.message });
            let transaction = await Transaction.findOne({ extTransId: transactionId, channel: channel, status: constant.STATUS.DONE, service });
            if (!transaction)
                return res.error(respCode.ERR_TRANS_CANNOT_REVERSED);
            return res.ok({ transRefId: transaction.transRefId });
        } catch (err) {
            log.logFile('TransactionController', 'enquiryTransaction', err.stack);
            return res.serverError();
        }
    },

    /**
    * @author  Dev01
    * @function:  reverseATMCashcode
    * @creator  : Dev01: init function
    * @editor1 : Dev02: add channel for check (27/3/2020)
    */

    reverseATMCashcode: async function (req, res) {
        try {
            let { transactionId, referenceNumber, originTransactionId, channel, service } = req.body;
            let { user, client } = req.info;

            if (!transactionId || !referenceNumber || !originTransactionId || !channel)
                return res.error({ err: respCode.INVALID_PARAMS.err, message: respCode.INVALID_PARAMS.message });

            let transaction = await Transaction.findOne({ extTransId: originTransactionId, status: Transaction.STATUS.DONE, channel: channel, service });
            if (!transaction)
                return res.error(respCode.ERR_TRANS_CANNOT_REVERSED);

            let cashcode = (transaction.redeemCashcode || {}).cashcode || {}, reversedCashcode = null;
            const cashcodeId = cashcode.id || cashcode._id.toString();

            let returnMoneyOption = true;
            try {
                returnMoneyOption = Config.CASHCODE.subConfigs.RETURN_MONEY_WHEN_ATM_REVERSAL.value;
            } catch (e) { }


            const dbSession = mongoConnector.getSession();
            try {
                await dbSession.withTransaction(async function () {
                    const collection = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection('cashcode');

                    let rs = await collection.updateOne({
                        _id: ObjectId(cashcodeId),
                        status: CashCode.STATUS.AUTHRIZED,
                    }, {
                        $set: {
                            updatedAt: new Date(),
                            status: CashCode.STATUS.PENDING,
                            state: returnMoneyOption ? CashCode.STATE.INPROGRESS : CashCode.STATE.RELEASED
                        }
                    }, { session: dbSession });

                    if (rs.result.nModified == 0)
                        throw new Error('No CashCode found'); // or in process of expired cashcode
                    reversedCashcode = await collection.findOne({ _id: ObjectId(cashcodeId) }, { session: dbSession })
                });
            } catch (e) {
                sails.log(e)
                return res.error(respCode.ERR_TRANS_CANNOT_REVERSED);
            }

            if (!reversedCashcode)
                return res.error(respCode.ERR_TRANS_CANNOT_REVERSED);

            let rs = await Transaction.reverseTransaction(transaction.transRefId,
                { id: user.id, code: user.code, phone: user.phone, name: user.name, client: client.code },
                originTransactionId, transactionId, referenceNumber);

            let cronjobEvent = {
                className: 'cashcode',
                funcName: 'cancelExpiredCashcodeImpl',
                metadata: { ccid: cashcodeId, status: CashCode.STATUS.CANCEL }
            }

            eventStream.publishEvent(eventStream.EVENT_TYPE.PARALLEL, cronjobEvent);

            return res.ok(rs);
        } catch (err) {
            log.logFile('TransactionController', 'reverseATMCashcode', err.stack);
            res.serverError();
        }
    },

    /**
     * just reverse right after origin transaction done, to be safe, should put in a separate transaction
     * @param req
     * @param res
     * @returns {Promise<void>}
     */
    reverseTransaction: async (req, res) => {
        let { originTransRefId } = req.body;
        let { user, client } = req.info;

        try {
            if (!originTransRefId)
                return res.error({ err: respCode.INVALID_PARAMS.err, message: respCode.INVALID_PARAMS.message });


            let result = await Transaction.reverseTransaction(originTransRefId,
                { id: user.id, code: user.code, phone: user.phone, name: user.name, client: client.code });

            if (result.err !== 0)
                return res.error(result);
            return res.ok({ data: result });
        } catch (e) {
            log.logFile('TransactionController', 'reverseTransaction', 'ERROR', { err: e.stack });
            return res.serverError({ message: e.message });
        }
    },

    /**
     * just reverse any transaction (normal failed, done, reversal)
     * @param req
     * @param res
     * @returns {Promise<void>}
     */
    reverseAnyTransaction: async (req, res) => {
        let { originTransRefId } = req.body;
        let { user, client } = req.info;

        try {
            if (!originTransRefId)
                return res.error({ err: respCode.INVALID_PARAMS.err, message: respCode.INVALID_PARAMS.message });

            let result = await Transaction.reverseTransaction(originTransRefId,
                { id: user.id, code: user.code, phone: user.phone, name: user.name, client: client.code });

            if (result.err !== 200)
                return res.error(result);
            return res.ok({ data: result });
        } catch (e) {
            log.logFile('TransactionController', 'reverseAnyTransaction', 'ERROR', { err: e.stack });
            return res.serverError({ message: e.message });
        }
    },


    /****
                * @author  Dev02
                * @function: earningAgent (get earning for agent)
                * @creator  : Dev02: init function
             * @creator  : Dev02: change code to use pineline (11/11/2020)
             */
    earningAgent: async (req, res) => {
        let { startDate, endDate, start, number } = req.body;
        let { user, client } = req.info;
        let result = [];
        try {
            if (!startDate || !endDate) {
                return res.invalidParams();
            }
            let agentCashOutService = (Config.data.SERVICE.subConfigs.AGENT_CASHOUT_SERVICE || {}).value || ["AGENTCASHOUTNRICTONRIC", "AGENTCASHOUTFORPHONE"];
            let serviceIdUseRedeemField = []
            agentCashOutService.forEach(code => {
                if (Service.cache[code]) {
                    serviceIdUseRedeemField.push(Service.cache[code].id)
                }
            });
            let query = [
                {
                    $match: {
                        status: constant.STATUS.DONE,
                        'createdAt': {
                            "$gte": new Date(moment(startDate).startOf('day').format()),
                            "$lte": new Date(moment(endDate).endOf('day').format())
                        },
                        $or: [
                            { "sender.client": 'agent', "sender.id": user.id },
                            { "receiver.client": 'agent', "receiver.id": user.id },
                            { "sender.onBoard.client": 'agent', "sender.onBoard.id": user.id },
                            { "receiver.onBoard.client": 'agent', "receiver.onBoard.id": user.id },
                            { 'refFields.MASTERAGENTUSERID': user.id }

                        ],


                    }
                },

                {
                    $project:
                    {
                        _id: 1,
                        transRefId: 1,
                        createdAt: 1,
                        name: 1,
                        discounts: 1,
                        fees: 1,
                        service: 1,
                        distribution: { $objectToArray: "$distribution" },
                        sender: 1,
                        receiver: 1,
                        redeemedCashcode: 1,
                       
                        debitDiscount:
                        {
                            $cond: { if: { $eq: ["$sender.id", user.id] }, then: '$discounts.debitDiscount', else: 0 }
                        },
                        creditDiscount:
                        {
                            $cond: { if: { $eq: ["$receiver.id", user.id] }, then: '$discounts.creditDiscount', else: 0 }
                        },
                        'refFields.MASTERAGENTUSERID': 1,
                        'refFields.SERVICEID': 1

                    },
                },
                { $unwind: "$distribution" },

                {
                    $project:
                    {
                        _id: 1,
                        transRefId: 1,
                        createdAt: 1,
                        name: 1,
                        // agent: 1,
                        fees: 1,
                        service: 1,
                        sender: 1,
                        receiver: 1,
                        discount: 1,
                        redeemedCashcode: 1,
                        debitDiscount: 1,
                        creditDiscount: 1,
                        transAgent:
                        {
                            $cond: {
                                if: {
                                    $or: [
                                        { $and: [{ $eq: ["$sender.client", 'agent'] }, { $eq: ["$sender.id", user.id] }] },
                                        { $and: [{ $eq: ["$receiver.client", 'agent'] }, { $eq: ["$receiver.id", user.id] }] },
                                    ]
                                }, then: '$distribution.v.transAgent', else: { credit: 0, debit: 0 }
                            }
                        },

                        onBoardAgent:
                        {
                            $cond: {
                                if: {
                                    $or: [
                                        { $and: [{ $eq: ["$receiver.onBoard.client", 'agent'] }, { $eq: ["$receiver.onBoard.id", user.id] }] },
                                        { $and: [{ $eq: ["$sender.onBoard.client", 'agent'] }, { $eq: ["$sender.onBoard.id", user.id] }] },
                                        {
                                            $and:
                                                [{ $eq: ["$refFields.MASTERAGENTUSERID", user.id] }, { $not: [{ $in: ["$refFields.SERVICEID", serviceIdUseRedeemField] }] }]
                                        },
                                    ]
                                }, then: '$distribution.v.onBoardAgent', else: { credit: 0, debit: 0 }
                            }
                        },
                        redeemAgent:
                        {
                            $cond: { if: { $and: [{ $eq: ["$receiver.client", 'agent'] }, { $eq: ["$receiver.id", user.id] }] }, then: '$distribution.v.redeemAgent', else: { credit: 0, debit: 0 } }
                        },
                        onBoardRedeemAgent: {
                            $cond: {
                                if: {
                                    $and: [{ $eq: ["$refFields.MASTERAGENTUSERID", user.id] }, { $in: ["$refFields.SERVICEID", serviceIdUseRedeemField] }]
                                },
                                then: '$distribution.v.onBoardRedeemAgent', else: { credit: 0, debit: 0 }
                            }
                        }
                    }
                },
                {
                    $group: {
                        // _id: { id: "$_id", transRefId: "$transRefId", name: "$name", discount: "$discount", sender: "$sender", receiver: "$receiver", createdAt: "$createdAt", discount: "$discount" },
                        _id: { id: "$_id", transRefId: "$transRefId", name: "$name", discount: "$discount", sender: "$sender", receiver: "$receiver", createdAt: "$createdAt", debitDiscount: "$debitDiscount", creditDiscount: "$creditDiscount" },

                        debitTransAgent: { $sum: "$transAgent.debit" },
                        creditTransAgent: { $sum: "$transAgent.credit" },
                        creditRedeemAgent: { $sum: "$redeemAgent.credit" },
                        debitRedeemAgent: { $sum: "$redeemAgent.debit" },
                        creditOnBoardAgent: { $sum: "$onBoardAgent.credit" },
                        debitOnBoardAgent: { $sum: "$onBoardAgent.debit" },
                        debitOnBoardRedeemAgent: { $sum: "$onBoardRedeemAgent.debit" },
                        creditOnBoardRedeemAgent: { $sum: "$onBoardRedeemAgent.credit" },

                    }
                },
                {
                    $project:
                    {
                        _id: 0,
                        id: '$_id.id',
                        transRefId: '$_id.transRefId',
                        createdAt: '$_id.createdAt',
                        redeemedCashcode: '$_id.redeemedCashcode',
                        service: 1,
                        name: '$_id.name',
                        sumDistribution: { $sum: ['$_id.debitDiscount', '$_id.creditDiscount', '$debitTransAgent', '$creditTransAgent', '$creditRedeemAgent', '$debitRedeemAgent', '$creditOnBoardAgent', '$debitOnBoardAgent', '$debitOnBoardRedeemAgent', '$creditOnBoardRedeemAgent'] }

                        // sumDistribution: { $sum: ['$_id.discount', '$debitTransAgent', '$creditTransAgent', '$debitTransAgent2', '$creditTransAgent2', '$creditRedeemAgent', '$debitRedeemAgent', '$creditOnBoardAgent', '$debitOnBoardAgent'] }
                    }
                },
                { $sort: { "id": -1 } },
                { $match: { sumDistribution: { $gt: 0 } } },
                { $skip: Number(start) },
                { $limit: Number(number) }

            ];

            try {
                let db = Transaction.getDatastore().manager;
                let collection = db.collection(Transaction.tableName);
                collection.aggregate(query).toArray(function (err, results) {
                    if (err) return res.serverError();
                    return res.ok({ data: results })
                })
            } catch (err) {
                log.logFile('TransactionController', 'earningAgent', err.stack);
                return res.serverError()
            }

        } catch (err) {
            log.logFile('TransactionController', 'earningAgent', err.stack);
            return res.serverError()

        }
    },



    /**
            * @author  Dev02
            * @function: totalEarningAgentV3
            * @creator  : init function
            * @editor1 : Dev02 : change code to pine-line(11/11/2020)
        */


    totalEarningAgentV3: async (req, res) => {
        let { startDate, endDate } = req.body;
        let { user } = req.info;
        try {
            if (!startDate || !endDate) {
                return res.invalidParams();
            }
            let agentCashOutService = (Config.data.SERVICE.subConfigs.AGENT_CASHOUT_SERVICE || {}).value || ["AGENTCASHOUTNRICTONRIC", "AGENTCASHOUTFORPHONE"];
            let serviceIdUseRedeemField = []
            agentCashOutService.forEach(code => {
                if (Service.cache[code]) {
                    serviceIdUseRedeemField.push(Service.cache[code].id)
                }
            });
            let query = [
                {
                    $match: {
                        status: constant.STATUS.DONE,
                        'createdAt': {
                            "$gte": new Date(moment(startDate).startOf('day').format()),
                            "$lte": new Date(moment(endDate).endOf('day').format())
                        },
                        $or: [
                            { "sender.client": 'agent', "sender.id": user.id },
                            { "receiver.client": 'agent', "receiver.id": user.id },
                            { "sender.onBoard.client": 'agent', "sender.onBoard.id": user.id },
                            { "receiver.onBoard.client": 'agent', "receiver.onBoard.id": user.id },
                            { 'refFields.MASTERAGENTUSERID': user.id }
                        ]
                    }
                },
                {
                    $project:
                    {
                        transRefId: 1,
                        createdAt: 1,
                        name: 1,
                        discounts: 1,
                        fees: 1,
                        service: 1,
                        distribution: { $objectToArray: "$distribution" },
                        sender: 1,
                        receiver: 1,
                        redeemedCashcode: 1,
                        discount:
                        {
                            $cond: { if: { $eq: ["$sender.client", 'agent'] }, then: '$discounts.debitDiscount', else: "$discounts.creditDiscount" }
                        },
                        agent:
                        {
                            $cond: { if: { $eq: ["$sender.client", 'agent'] }, then: '$sender', else: "$receiver" }
                        },
                        'refFields.MASTERAGENTUSERID': 1,
                        'refFields.SERVICEID': 1
                    },
                },
                { $unwind: "$distribution" },

                {
                    $project:
                    {
                        _id: 1,
                        transRefId: 1,
                        createdAt: 1,
                        name: 1,
                        // agent: 1,
                        fees: 1,
                        service: 1,
                        sender: 1,
                        receiver: 1,
                        discount: 1,
                        redeemedCashcode: 1,
                        transAgent:
                        {
                            $cond: {
                                if: {
                                    $or: [
                                        { $and: [{ $eq: ["$sender.client", 'agent'] }, { $eq: ["$sender.id", user.id] }] },
                                        { $and: [{ $eq: ["$receiver.client", 'agent'] }, { $eq: ["$receiver.id", user.id] }] },
                                    ]
                                }, then: '$distribution.v.transAgent', else: { credit: 0, debit: 0 }
                            }
                        },

                        onBoardAgent:
                        {
                            $cond: {
                                if: {
                                    $or: [
                                        { $and: [{ $eq: ["$receiver.onBoard.client", 'agent'] }, { $eq: ["$receiver.onBoard.id", user.id] }] },
                                        { $and: [{ $eq: ["$sender.onBoard.client", 'agent'] }, { $eq: ["$sender.onBoard.id", user.id] }] },
                                        {
                                            $and:
                                                [{ $eq: ["$refFields.MASTERAGENTUSERID", user.id] }, { $not: [{ $in: ["$refFields.SERVICEID", serviceIdUseRedeemField] }] }]
                                        },
                                    ]
                                }, then: '$distribution.v.onBoardAgent', else: { credit: 0, debit: 0 }
                            }
                        },
                        redeemAgent:
                        {
                            $cond: { if: { $and: [{ $eq: ["$receiver.client", 'agent'] }, { $eq: ["$receiver.id", user.id] }] }, then: '$distribution.v.redeemAgent', else: { credit: 0, debit: 0 } }
                        },
                        onBoardRedeemAgent: {
                            $cond: {
                                if: {
                                    $and: [{ $eq: ["$refFields.MASTERAGENTUSERID", user.id] }, { $in: ["$refFields.SERVICEID", serviceIdUseRedeemField] }]
                                },
                                then: '$distribution.v.onBoardRedeemAgent', else: { credit: 0, debit: 0 }
                            }
                        }
                    }
                },
                {
                    $group: {
                        _id: { transRefId: "$transRefId", name: "$name", discount: "$discount", sender: "$sender", receiver: "$receiver", createdAt: "$createdAt", agent: "$agent" },
                        debitTransAgent: { $sum: "$transAgent.debit" },
                        creditTransAgent: { $sum: "$transAgent.credit" },
                        creditRedeemAgent: { $sum: "$redeemAgent.credit" },
                        debitRedeemAgent: { $sum: "$redeemAgent.debit" },

                        creditOnBoardAgent: { $sum: "$onBoardAgent.credit" },
                        debitOnBoardAgent: { $sum: "$onBoardAgent.debit" },
                        debitOnBoardRedeemAgent: { $sum: "$onBoardRedeemAgent.debit" },
                        creditOnBoardRedeemAgent: { $sum: "$onBoardRedeemAgent.credit" },
                    }
                },
                {
                    $project:
                    {
                        _id: 0,
                        transRefId: '$_id.transRefId',
                        agent: '$_id.agent',
                        createdAt: '$_id.createdAt',
                        service: 1,
                        name: '$_id.name',
                        sumDistribution: { $sum: ['$_id.discount', '$debitTransAgent', '$creditTransAgent', '$creditRedeemAgent', '$debitRedeemAgent', '$creditOnBoardAgent', '$debitOnBoardAgent', '$debitOnBoardRedeemAgent', '$creditOnBoardRedeemAgent'] }
                    }
                },
                { $match: { sumDistribution: { $gt: 0 } } },
                {
                    $group:
                    {
                        _id: "$agent.id",
                        amount: { $sum: "$sumDistribution" },
                        numTrans: { $sum: 1 },
                    }
                },
            ];

            try {
                let db = Transaction.getDatastore().manager;
                let collection = db.collection(Transaction.tableName);
                collection.aggregate(query).toArray(function (err, results) {
                    if (err) return res.serverError();
                    let data = {
                        amount: 0,
                        numTrans: 0
                    };
                    if (results.length > 0) {
                        results.forEach(item => {
                            data.amount += item.amount;
                            data.numTrans += item.numTrans
                        })
                    }
                    return res.ok({ data: data })
                })
            } catch (err) {
                log.logFile('TransactionController', 'earningAgent', err.stack);
                return res.serverError()
            }

        } catch (err) {
            log.logFile('TransactionController', 'earningAgent', err.stack);
            return res.serverError()

        }
    },



    /**
        * @author  Dev02
        * @function: Detail Transaction for Mobile
        * @creator  : init function
        * @editor1 : Dev03: 
    */

    detailTransaction: async function (req, res) {
        let { transRefId, code } = req.body;
        let { client, user } = req.info;
        if (!transRefId && !code) {
            return res.invalidParams()
        }
        try {
            let where = { transRefId }
            if (code) where = { code }
            let item = await Transaction.findOne({
                where: {
                    ...where,
                    or: [{
                        "sender.id": user.id,
                        "sender.client": client.code
                    }, {
                        "receiver.id": user.id,
                        "receiver.client": client.code
                    }]
                },
                select: Transaction.PUBLIC_FIELDS

            }).meta({ enableExperimentalDeepTargets: true });

            if (item) {
                item.transaction = '';
                if (!item.depositor || !item.depositor.phone) {
                    item.depositor = item.sender;
                }

                if (!item.beneficiary || (!item.beneficiary.phone && !item.beneficiary.nric)) {
                    item.beneficiary = item.receiver;
                }
                if (item.billerTrans && item.billerTrans.detail) {
                    item.billerTrans.detail = crypto.decrypt(item.billerTrans.detail) ? JSON.parse(crypto.decrypt(item.billerTrans.detail)) : item.billerTrans.detail;
                }
                if (item.bankTrans && item.bankTrans.data) {
                    item.bankTrans.data = crypto.decrypt(item.bankTrans.data) ? JSON.parse(crypto.decrypt(item.bankTrans.data)) : item.bankTrans.data;
                }

                if (item.bankTrans && item.bankTrans.data) {
                    item.bankTrans = {
                        err: item.bankTrans.err,
                        message: item.bankTrans.message,
                        debitAccount: item.bankTrans.data.FACCTNO,
                        creditAccount: item.bankTrans.data.TACCTNO
                    }
                }
                if (item.cashcode && item.cashcode.cashcode) {
                    item.cashcode.cashcode.code = crypto.decrypt(item.cashcode.cashcode.code)
                }
                item.biller = item.billerTrans && item.billerTrans.detail ? item.billerTrans.detail : '';
                if (client && client.code == 'agent') {
                    let pocket = await Pocket.findOne({ where: { user: user.id, client: client.code, type: Pocket.TYPE.PRIMARY, isDefault: true, status: Pocket.STATUS.ACTIVE }, select: ['id'] });
                    if (!pocket) {
                        res.serverError();
                    }
                    let transTrail = await TransactionTrail.findOne({ id: item.transRefId });
                    item.earning = 0;
                    if (transTrail && transTrail.transStepLog && transTrail.transStepLog[3].glPostingLog) {
                        transTrail.debitAmount = 0;
                        transTrail.creditAmount = 0;
                        transTrail.transStepLog[3].glPostingLog.forEach(el => {
                            transTrail.debitAmount += (el.debit && el.debit.type == 'productLevel' && el.debit.pocketId == pocket.id) ? el.amount : 0;
                            transTrail.creditAmount += (el.credit && el.credit.type == 'productLevel' && el.credit.pocketId == pocket.id) ? el.amount : 0;
                        });
                        // transTrail.sumDistribution = Math.abs(Math.abs(transTrail.creditAmount - transTrail.debitAmount) - transTrail.outputMessage.AMOUNT);
                        if (transTrail.outputMessage) {
                            transTrail.diff = (transTrail.creditAmount - transTrail.debitAmount);
                            if (transTrail.diff < 0) {
                                item.earning += (transTrail.diff + transTrail.outputMessage.TOTALAMOUNT);
                            }
                            else if (transTrail.diff > 0) {
                                item.earning += (transTrail.diff - transTrail.outputMessage.AMOUNT);
                            }
                        }
                    }
                    if (transTrail.status == constant.STATUS.DONE) {
                        let transaction = await Transaction.findOne({ where: { transRefId: transTrail.id }, select: ['id', 'code'] });
                        item.transaction = transaction;

                    }

                }


                return res.ok({
                    data: item
                })

            }
            else {
                return res.error(respCode.get(res, respCode.NOT_FOUND));
            }
        } catch (err) {
            res.serverError();

        }

    },

    /**
       * @author  Dev02
       * @function: Detail Transaction V2 for Mobile
       * @creator  : init function (6/2/2020)
       * @editor  : add formula , earning (21/3/2020)
       * @editor  : find owner  (01/12/2020)


   */

    detailTransactionV2: async function (req, res) {
        let { transRefId } = req.body;
        let { client, user } = req.info;
        if (!transRefId) {
            return res.invalidParams()
        }
        try {
            let owner = user.owner && user.owner.id ? user.owner : user;
            let item = await Transaction.findOne({
                where: {
                    transRefId: transRefId,
                    or: [{
                        "sender.id": owner.id,
                        "sender.client": client.code
                    }, {
                        "receiver.id": owner.id,
                        "receiver.client": client.code
                    }, {
                        "refFields.MASTERAGENTUSERID": owner.id
                    }
                    ]
                },
                // select: Transaction.PUBLIC_FIELDS

            }).meta({ enableExperimentalDeepTargets: true });

            if (item) {

                if (item.billerTrans && item.billerTrans.detail) {
                    item.billerTrans.detail = crypto.decrypt(item.billerTrans.detail) ? JSON.parse(crypto.decrypt(item.billerTrans.detail)) : item.billerTrans.detail;
                }

                item.totalDistribution = {
                    onBoardAgent: { debit: 0, credit: 0 },
                    transAgent: {
                        debit: 0,
                        credit: 0
                    },
                    redeemAgent: {
                        debit: 0,
                        credit: 0
                    },
                    merchant: {
                        debit: 0,
                        credit: 0
                    },
                    system: {
                        debit: 0,
                        credit: 0
                    },
                    aggregator: {
                        debit: 0,
                        credit: 0
                    },
                    distributor: {
                        debit: 0,
                        credit: 0
                    },
                    customer: {
                        debit: 0,
                        credit: 0
                    },
                    beneficiary: {
                        debit: 0,
                        credit: 0
                    },
                    onBoardRedeemAgent: {
                        debit: 0,
                        credit: 0
                    }
                };
                if (item.distribution) {
                    Object.keys(item.distribution).forEach(key => {
                        item.totalDistribution.onBoardAgent.debit += item.distribution[key].onBoardAgent && item.distribution[key].onBoardAgent.debit ? item.distribution[key].onBoardAgent.debit : 0;
                        item.totalDistribution.onBoardAgent.credit += item.distribution[key].onBoardAgent && item.distribution[key].onBoardAgent.credit ? item.distribution[key].onBoardAgent.credit : 0;
                        item.totalDistribution.transAgent.debit += item.distribution[key].transAgent && item.distribution[key].transAgent.debit ? item.distribution[key].transAgent.debit : 0;
                        item.totalDistribution.transAgent.credit += item.distribution[key].transAgent && item.distribution[key].transAgent.credit ? item.distribution[key].transAgent.credit : 0;
                        item.totalDistribution.redeemAgent.debit += item.distribution[key].redeemAgent && item.distribution[key].redeemAgent.debit ? item.distribution[key].redeemAgent.debit : 0;
                        item.totalDistribution.redeemAgent.credit += item.distribution[key].redeemAgent && item.distribution[key].redeemAgent.credit ? item.distribution[key].redeemAgent.credit : 0;
                        item.totalDistribution.merchant.debit += item.distribution[key].merchant && item.distribution[key].merchant.debit ? item.distribution[key].merchant.debit : 0;
                        item.totalDistribution.merchant.credit += item.distribution[key].merchant && item.distribution[key].merchant.credit ? item.distribution[key].merchant.credit : 0;
                        item.totalDistribution.system.debit += item.distribution[key].system && item.distribution[key].system.debit ? item.distribution[key].system.debit : 0;
                        item.totalDistribution.system.credit += item.distribution[key].system && item.distribution[key].system.credit ? item.distribution[key].system.credit : 0;
                        item.totalDistribution.aggregator.debit += item.distribution[key].aggregator && item.distribution[key].aggregator.debit ? item.distribution[key].aggregator.debit : 0;
                        item.totalDistribution.aggregator.credit += item.distribution[key].aggregator && item.distribution[key].aggregator.credit ? item.distribution[key].aggregator.credit : 0;
                        item.totalDistribution.distributor.debit += item.distribution[key].distributor && item.distribution[key].distributor.debit ? item.distribution[key].distributor.debit : 0;
                        item.totalDistribution.distributor.credit += item.distribution[key].distributor && item.distribution[key].distributor.credit ? item.distribution[key].distributor.credit : 0;
                        item.totalDistribution.customer.debit += item.distribution[key].customer && item.distribution[key].customer.debit ? item.distribution[key].customer.debit : 0;
                        item.totalDistribution.customer.credit += item.distribution[key].customer && item.distribution[key].customer.credit ? item.distribution[key].customer.credit : 0;
                        item.totalDistribution.beneficiary.debit += item.distribution[key].beneficiary && item.distribution[key].beneficiary.debit ? item.distribution[key].beneficiary.debit : 0;
                        item.totalDistribution.beneficiary.credit += item.distribution[key].beneficiary && item.distribution[key].beneficiary.credit ? item.distribution[key].beneficiary.credit : 0;
                        item.totalDistribution.onBoardRedeemAgent.debit += item.distribution[key].onBoardRedeemAgent && item.distribution[key].onBoardRedeemAgent.debit ? item.distribution[key].onBoardRedeemAgent.debit : 0;
                        item.totalDistribution.onBoardRedeemAgent.credit += item.distribution[key].onBoardRedeemAgent && item.distribution[key].onBoardRedeemAgent.credit ? item.distribution[key].onBoardRedeemAgent.credit : 0;
                    });
                }

                if (client && client.code == 'agent') {
                    item.earning = 0;
                    item.earning += item.sender && item.sender.onboard && item.sender.onboard.phone == user.phone ? item.totalDistribution.onBoardAgent.debit : 0;
                    item.earning += item.receiver && item.receiver.onboard && item.receiver.onboard.phone == user.phone ? item.totalDistribution.onBoardAgent.credit : 0;
                    item.earning += !item.redeemedCashcode && item.sender && item.sender.phone == user.phone ? item.totalDistribution.transAgent.debit + item.totalDistribution.transAgent.credit : 0;
                    item.earning += item.redeemedCashcode && item.receiver && item.receiver.phone == user.phone ? item.totalDistribution.redeemAgent.debit + item.totalDistribution.redeemAgent.credit : 0;
           
                }
                let services = await Object.keys(Service.cache).map(g => Service.cache[g]).find(s => s.id == item.service);
                services = JSON.parse(JSON.stringify(services));
                let publicFields = [];
                if (services.paymentResult && services.paymentResult['en'] && services.paymentResult['en'].length > 0) {
                    publicFields = (services.paymentResult && services.paymentResult['en'] && services.paymentResult[req.headers['accept-language']]) ? services.paymentResult[req.headers['accept-language']] : services.paymentResult['en'];
                    publicFields = publicFields.filter(function (it, index, arr) {
                        if (!it.actor || (it.actor && it.actor == 'sender' && item.sender && (item.sender.id == user.id || item.sender.id == owner.id) || (it.actor && it.actor == 'receiver' && item.receiver && (item.receiver.id == user.id || item.receiver.id == owner.id))) || (it.actor && it.actor == 'masterAgent' && item.refFields.MASTERAGENTUSERID == user.id) || (item.actor && item.actor == 'masterAgent' && item.sender.id == user.id)) {
                            return it
                        }
                    })

                }
                let data = common.mappingDataFromObject(item, publicFields, 'currency');

                log.logFile(req.info.client?.code, 'detailTransactionV2', 'SUCCESS', {
                    "reqId": req.id,
                    "type": req.info.client?.code,
                    "category": "operation",
                    "action": 'View detail of transaction',
                    "date": new Date().toISOString(),
                    "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                    "feature": "audit",
                    "message": `${req.info.client?.code}: View detail of transaction`,
                    "input": {
                        "headers": common.getHeadersLog(req),
                        "body": { ...req.body }
                    },
                    "output": {
                        'statusCode': 200,
                        'data': { ...data }
                    }
                });



                return res.ok({
                    data
                })

            }
            else {
                return res.error(respCode.get(res, respCode.NOT_FOUND));
            }
        } catch (err) {
            log.logFile('TransactionController', 'detailTransactionV2', err.stack);
            return res.serverError();
        }

    },


    renewCashcode: async function (req, res) {
        let { transRefId } = req.body;
        let officer = req.info.user;
        try {
            if (!transRefId) {
                return res.invalidParams()
            }
            let transaction = await Transaction.findOne({ where: { transRefId: transRefId, status: constant.STATUS.DONE }, select: ['id', 'transRefId', 'service', 'origAmount', 'currency', 'beneficiary', 'depositor'] });
            if (!transaction) {
                return res.error(respCode.get(res, respCode.ERR_TRANS_CANNOT_REVERSED));
            }
            let service = await Service.findOne({ where: { id: transaction.service } });
            if (service.action !== Service.ACTIONS.GENCASHCODE) {
                return res.error(respCode.get(res, respCode.ERR_RENEW_SERVICE_NOT_RIGHT));
            }
            let cashcode = await CashCode.renewCashcode(res, transaction.transRefId, service.actionParams);

            if (cashcode.status == 0) {
                cashcode.renewBy = { id: officer.id, name: officer.name, roles: officer.roles };
                let updateTrans = await Transaction.update({ where: { transRefId: transRefId } }, { cashcode: cashcode, codeStatus: CashCode.STATUS.PENDING });
                let updateTransTrail = await TransactionTrail.update({ where: { id: transRefId } }, { CASHCODE: cashcode });
                let dataBodyDepositor = {
                    cashcode: crypto.decrypt(cashcode.cashcode.code),
                    origAmount: transaction.origAmount,
                    currency: transaction.currency,
                    expired: moment(cashcode.cashcode.expiredAt).format('HH:mm DD-MM-YYYY'),
                    beneficiary: transaction.beneficiary
                };
                let dataBodyBenificiary = {
                    transId: crypto.decrypt(cashcode.cashcode.transId),
                    origAmount: transaction.origAmount,
                    currency: transaction.currency,
                    expired: moment(cashcode.cashcode.expiredAt).format('HH:mm DD-MM-YYYY'),
                    depositor: transaction.depositor
                };
                let notifDepositor = await Notification.findOne({
                    where: {
                        code: Config.data.NOTIFICATION.subConfigs.RENEW_CASHCODE_DEPOSITOR.value
                    }
                });
                let notifBenificiary = await Notification.findOne({
                    where: {
                        code: Config.data.NOTIFICATION.subConfigs.RENEW_CASHCODE_BENIFICIARY.value
                    }
                });


                if (notifDepositor) {
                    Notification.pushTemplateToSingleUser({ templateId: notifDepositor.id, user: transaction.depositor, data: dataBodyDepositor })
                }
                if (notifBenificiary) {
                    Notification.pushTemplateToSingleUser({ templateId: notifBenificiary.id, user: transaction.beneficiary, data: dataBodyBenificiary })
                }

                return res.ok(respCode.get(res, respCode.RENEW_CASH_CODE));
            } else {
                return res.serverError({ message: cashcode.message });
            }
        } catch (err) {
            return res.serverError({ message: err.message });
        }

    },

    findRevenueByTime: async (req, res) => {
        let { startDate, endDate, shopId } = req.body;
        let { user, client } = req.info;
    
        try {

            if (!startDate || !endDate) {
                return res.invalidParams();
            }
            let total = {
                "amount": 0,
                "numTrs": 0
            };
            let listService = Config.data.SERVICE && Config.data.SERVICE.subConfigs.REVENUE_PAY_MERCHANT ? Config.data.SERVICE.subConfigs.REVENUE_PAY_MERCHANT.value : [];
            let query = [

                {
                    '$match': {
                        $or: [{
                            "sender.id": user.id,
                            "sender.client": client.code,
                        },
                        {
                            "receiver.id": user.owner && user.owner.id ? user.owner.id : user.id,
                            "receiver.client": client.code
                        },

                        {
                            "processedBy.id": user.id,
                            "processedBy.client": client.code
                        },
                        {
                            "processedBy.owner.id": user.id,
                            "processedBy.owner.client": client.code
                        }],
                        service: {
                            $in: listService
                        },
                        status: 'done',
                        'createdAt': {
                            "$gte": new Date(moment(startDate).startOf('day').format()),
                            "$lte": new Date(moment(endDate).endOf('day').format())
                        }
                    }
                },
                {
                    '$project': {
                        'date': {
                            '$dateToString': {
                                'format': '%Y-%m-%d',
                                'date': '$createdAt',
                                timezone: Config.data.TIME && Config.data.TIME.subConfigs.TIME_ZONE ? Config.data.TIME.subConfigs.TIME_ZONE.value : '+0630'
                            }
                        },
                        amount: 1,
                        origAmount: 1,
                        status: 1
                    }
                },
                {
                    '$group': {
                        '_id': {
                            'createdAt': '$date',
                            'status': '$status',
                        },
                        'amount': {
                            '$sum': '$origAmount'
                        },

                        'numTrs': {
                            '$sum': 1
                        }
                    },

                },
                {
                    '$project': {
                        _id: 0,
                        "createdAt": "$_id.createdAt",
                        amount: 1,
                        numTrs: 1,

                    }
                },
            ];

            if (shopId) {
                query[0]["$match"]["refFields.SHOPID"] = shopId
            }

            try {
                let db = Transaction.getDatastore().manager;
                let collection = db.collection(Transaction.tableName);
                collection.aggregate(query).toArray(function (err, results) {
                    if (err) return res.serverError();
                    results.forEach(item => {
                        total.amount += item.amount,
                            total.numTrs += item.numTrs
                    });
                    return res.ok({ total, data: results })
                })
            } catch (err) {
                return res.serverError()
            }

        } catch (err) {
            res.serverError()

        }
    },


    /**** For API
         * @author  Dev02
         * @function: getListRevenue
         * @creator  :Dev02: init function
         * @editor1 : Dev02: Edit origAmount (24/06/2020)

      */
    getListRevenue: async (req, res) => {
        try {
            let { startDate, endDate, serviceId, start, number, type, shopId } = req.body;
            if (!startDate || !endDate) {
                return res.invalidParams()
            }
            let skip = start || 0;
            let limit = number || constant.NUM_LIST_ITEM;
            let { user, client } = req.info;
            let list = [];

            let listService = Config.data.SERVICE && Config.data.SERVICE.subConfigs.REVENUE_PAY_MERCHANT ? Config.data.SERVICE.subConfigs.REVENUE_PAY_MERCHANT.value : [];

            let processedAt = {
                ">=": new Date(moment(startDate).startOf('day').format()),
                "<=": new Date(moment(endDate).endOf('day').format())
            };
            let options = {
                where: {
                    or: [{
                        "sender.id": user.id,
                        "sender.client": client.code,
                    },
                    {
                        "receiver.id": user.owner && user.owner.id ? user.owner.id : user.id,
                        "receiver.client": client.code
                    }

                    ],
                    processedAt,
                    status: constant.STATUS.DONE,
                    service: listService,
                }
            };
            if (shopId) {
                options.where["refFields.SHOPID"] = shopId

            }
            let total = await Transaction.count(options).meta({ enableExperimentalDeepTargets: true });
            options.select = Transaction.PUBLIC_FIELDS;
            options.skip = skip;
            options.limit = limit;

            let trans = await Transaction.find(options).sort('id DESC').meta({ enableExperimentalDeepTargets: true });
            if (trans) {
                trans.forEach(item => {

                    list.push({
                        id: item.id,
                        transRefId: item.transRefId,
                        code: item.code,
                        amount: item.amount,
                        origAmount: item.origAmount,
                        sender: item.sender,
                        depositor: item.sender,
                        createdAt: item.createdAt,
                        beneficiary: item.receiver
                    })
                })

            }
            return res.ok({
                total: total,
                data: list,
            })
        } catch (err) {
            log.logFile('TransHistoryController', 'getListRevenue', err.stack);
            return res.serverError();
        }
    },
    /**** For API
       * @author  Dev02
       * @function: getListRevenueShop
       * @creator  :Dev02: init function(27/06/2020)


    */
    getListRevenueShop: (req, res) => {
        let { startDate, endDate, serviceId, start, number, type, shopId } = req.body;
        if (!startDate || !endDate || !shopId) {
            return res.invalidParams()
        }
        return self.getListRevenue(req, res);
    },

    /**** For API
      * @author  Dev02
      * @function: findRevenueShopByTime
      * @creator  :Dev02: init function(27/06/2020)


   */
    findRevenueShopByTime: (req, res) => {
        let { startDate, endDate, shopId } = req.body;
        if (!startDate || !endDate || !shopId) {
            return res.invalidParams()
        }
        return self.findRevenueByTime(req, res);
    },

    /**** For merchant app
           * @author  Dev02
           * @function: transHistoryMerchant
           * @creator  :Dev02: init function(10/06/2019)
           * @edit1: Dev02( change search by condition 10/12/2020)

        */

    transHistoryMerchant: async (req, res) => {
        let { startDate, endDate, serviceId, start, number, shopId, processedBy, code } = req.body;
        if (!startDate || !endDate || start == null || start == undefined || !number) {
            return res.invalidParams()
        }
        try {
            let { user, client } = req.info;
            if (shopId && !auth.validateAccessShop(user, shopId)) {
                return res.error(respCode.get(res, respCode.ERR_ACCESS_SHOP));
            }
            let arr = [];
            let processedAt = {
                ">=": startDate ? moment(startDate).startOf('date').toDate() : null,
                "<=": endDate ? moment(endDate).endOf('date').toDate() : null

            };
            let owner = user.owner && user.owner.id ? user.owner : user;

            let options = {
                where: {
                    or: [{
                        "sender.id": owner.id,
                        "sender.client": client.code,
                    },
                    {
                        "receiver.id": owner.id,
                        "receiver.client": client.code,
                    },
                    ],
                    processedAt,
                    status: [constant.STATUS.DONE, constant.STATUS.REFUNDED, constant.STATUS.REVERSED],
                    transType: [constant.STATUS.NORMAL, constant.STATUS.REFUND],

                },
            };
            if (processedBy) {
                options.where["processedBy.id"] = processedBy
            }

            if (serviceId) {
                options.where.service = serviceId
            }
            if (shopId) {
                options.where["refFields.SHOPID"] = shopId
            }
            if (code) {
                options.where.code = code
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

                        arr.push(obj)
                    } else {
                        delete item.billerTrans;
                        delete item.bankTrans;

                        arr.push(item)
                    }
                })

            }
            let clientRequest = (req.info.clientRequest || req.info.client);
            log.logFile(clientRequest?.code, 'transHistoryMerchant', 'SUCCESS', {
                "reqId": req.id,
                "type": clientRequest?.code,
                "category": "operation",
                "action": 'View transaction history (merchant)',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: (req.info.userRequest || req.info.user), client: clientRequest, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": `${clientRequest?.code}: View transaction history merchant`,
                "input": {
                    "headers": common.getHeadersLog(req),
                    "body": { ...req.body }
                },
                "output": {
                    'statusCode': 200,
                    'data': {
                        data: arr,
                        total: total
                    }
                }
            });



            return res.ok({
                data: arr,
                total: total
            })
        } catch (err) {
            sails.log(err);
            log.logFile('TransHistoryController', 'transHistoryMerchant', 'err', err.stack);
            return res.serverError();
        }

    },

    /**** For merchant app
          * @author  Dev02
          * @function: transHistoryShop
          * @creator  :Dev02: init function(27/06/2019)
         * @edit1: Dev02( change search by condition 10/12/2020)


       */

    transHistoryShop: async (req, res) => {
        let { startDate, endDate, serviceId, start, number, shopId, processedBy } = req.body;
        if (!startDate || !endDate || start == null || start == undefined || !number) {
            return res.invalidParams()
        }
        return self.transHistoryMerchant(req, res);

    },

    detailTransactionMerchant: async function (req, res) {
        let { transRefId } = req.body;
        let { client, user } = req.info;
        if (!transRefId) {
            return res.invalidParams()
        }
        try {
            let owner = user.owner && user.owner.id ? user.owner : user;
            let item = await Transaction.findOne({
                where: {
                    transRefId: transRefId,
                    or: [{
                        "sender.id": owner.id,
                        "sender.client": client.code,
                    },
                    {
                        "receiver.id": owner.id,
                        "receiver.client": client.code,
                    },
                    ]
                }

            }).meta({ enableExperimentalDeepTargets: true });
            if (item) {
                if (item.refFields && item.refFields.SHOPID && !auth.validateAccessShop(user, item.refFields.SHOPID)) {
                    return res.error(respCode.get(res, respCode.ERR_ACCESS_SHOP));
                }
                item.totalDistribution = {
                    onBoardAgent: { debit: 0, credit: 0 },
                    transAgent: {
                        debit: 0,
                        credit: 0
                    },
                    redeemAgent: {
                        debit: 0,
                        credit: 0
                    },
                    merchant: {
                        debit: 0,
                        credit: 0
                    },
                    system: {
                        debit: 0,
                        credit: 0
                    },
                    aggregator: {
                        debit: 0,
                        credit: 0
                    },
                    distributor: {
                        debit: 0,
                        credit: 0
                    },
                    customer: {
                        debit: 0,
                        credit: 0
                    },
                    beneficiary: {
                        debit: 0,
                        credit: 0
                    }
                };
                if (item.distribution) {
                    Object.keys(item.distribution).forEach(key => {
                        item.totalDistribution.onBoardAgent.debit += item.distribution[key].onBoardAgent && item.distribution[key].onBoardAgent.debit ? item.distribution[key].onBoardAgent.debit : 0;
                        item.totalDistribution.onBoardAgent.credit += item.distribution[key].onBoardAgent && item.distribution[key].onBoardAgent.credit ? item.distribution[key].onBoardAgent.credit : 0;
                        item.totalDistribution.transAgent.debit += item.distribution[key].transAgent && item.distribution[key].transAgent.debit ? item.distribution[key].transAgent.debit : 0;
                        item.totalDistribution.transAgent.credit += item.distribution[key].transAgent && item.distribution[key].transAgent.credit ? item.distribution[key].transAgent.credit : 0;
                        item.totalDistribution.redeemAgent.debit += item.distribution[key].redeemAgent && item.distribution[key].redeemAgent.debit ? item.distribution[key].redeemAgent.debit : 0;
                        item.totalDistribution.redeemAgent.credit += item.distribution[key].redeemAgent && item.distribution[key].redeemAgent.credit ? item.distribution[key].redeemAgent.credit : 0;
                        item.totalDistribution.merchant.debit += item.distribution[key].merchant && item.distribution[key].merchant.debit ? item.distribution[key].merchant.debit : 0;
                        item.totalDistribution.merchant.credit += item.distribution[key].merchant && item.distribution[key].merchant.credit ? item.distribution[key].merchant.credit : 0;
                        item.totalDistribution.system.debit += item.distribution[key].system && item.distribution[key].system.debit ? item.distribution[key].system.debit : 0;
                        item.totalDistribution.system.credit += item.distribution[key].system && item.distribution[key].system.credit ? item.distribution[key].system.credit : 0;
                        item.totalDistribution.aggregator.debit += item.distribution[key].aggregator && item.distribution[key].aggregator.debit ? item.distribution[key].aggregator.debit : 0;
                        item.totalDistribution.aggregator.credit += item.distribution[key].aggregator && item.distribution[key].aggregator.credit ? item.distribution[key].aggregator.credit : 0;
                        item.totalDistribution.distributor.debit += item.distribution[key].distributor && item.distribution[key].distributor.debit ? item.distribution[key].distributor.debit : 0;
                        item.totalDistribution.distributor.credit += item.distribution[key].distributor && item.distribution[key].distributor.credit ? item.distribution[key].distributor.credit : 0;
                        item.totalDistribution.customer.debit += item.distribution[key].customer && item.distribution[key].customer.debit ? item.distribution[key].customer.debit : 0;
                        item.totalDistribution.customer.credit += item.distribution[key].customer && item.distribution[key].customer.credit ? item.distribution[key].customer.credit : 0;
                        item.totalDistribution.beneficiary.debit += item.distribution[key].beneficiary && item.distribution[key].beneficiary.debit ? item.distribution[key].beneficiary.debit : 0;
                        item.totalDistribution.beneficiary.credit += item.distribution[key].beneficiary && item.distribution[key].beneficiary.credit ? item.distribution[key].beneficiary.credit : 0;
                    });
                }

                let services = await Object.keys(Service.cache).map(g => Service.cache[g]).find(s => s.id == item.service);
                services = JSON.parse(JSON.stringify(services));
                let publicFields = [];
                if (services.paymentResult && services.paymentResult['en'] && services.paymentResult['en'].length > 0) {
                    publicFields = services.paymentResult[req.headers['accept-language']] ? services.paymentResult[req.headers['accept-language']] : services.paymentResult['en'];
                    publicFields = publicFields.filter(function (it, index, arr) {
                        if (!it.actor || (it.actor && it.actor == 'sender' && item.sender && (item.sender.id == user.id || item.sender.id == owner.id) || (it.actor && it.actor == 'receiver' && item.receiver && (item.receiver.id == user.id || item.receiver.id == owner.id)))) {
                            return it
                        }
                    })
                }

                let data = common.mappingDataFromObject(item, publicFields, 'currency');

                log.logFile(req.info.client?.code, 'detailTransactionMerchant', 'SUCCESS', {
                    "reqId": req.id,
                    "type": req.info.client?.code,
                    "category": "operation",
                    "action": 'View transaction history detail (merchant)',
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
                    data, icon: services.icon ? Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value + services.icon : ''
                })
            }
            else {
                return res.error(respCode.get(res, respCode.NOT_FOUND));
            }
        } catch (err) {
            log.logFile('TransactionController', 'detailTransactionV2', err.stack);
            res.serverError();

        }

    },
    detailTransactionShop: function (req, res) {
        return self.detailTransactionMerchant(req, res)
    },

    /**
     * @author Dev02
     * @createdAt 03/07/2020
     */
    listTransBillerToAggregator: async (req, res) => {
        try {
            let { limit, skip, transRefId, aggregator, biller, status, createdBy, startDate, endDate } = req.body;
            skip = skip || 0;
            limit = limit || constant.NUM_LIST_ITEM;
            let db = Transaction.getDatastore().manager;
            let collection = db.collection(Transaction.tableName);

            let query = {
                "service": Config.data.SERVICE.subConfigs.BILLER_TO_AGGREGATOR.value
            };
            if (transRefId) {
                query.transRefId = transRefId
            }
            if (aggregator) {
                query.$or = [
                    { 'receiver.name': { '$regex': new RegExp(aggregator, 'i') } },
                    { 'receiver.phone': { '$regex': new RegExp(aggregator, 'i') } }
                ]
            }
            if (biller) {
                query.$or = [
                    { 'sender.name': { '$regex': new RegExp(biller, 'i') } },
                    { 'sender.phone': { '$regex': new RegExp(biller, 'i') } }
                ]
            }
            if (status) query.status = status;
            if (createdBy) {
                query['processedBy.name'] = { '$regex': new RegExp(createdBy, 'i') }
            }
            if (startDate) {
                query.processedAt = {
                    '$gte': new Date(moment(startDate).startOf('day')),
                    '$lte': endDate ? new Date(moment(endDate).endOf('day')) : new Date(moment(new Date()).endOf('day'))
                }
            }

            let total = await collection.countDocuments(query)
            let data = await collection.find(query).skip(skip).limit(limit).sort({ _id: -1 }).toArray()
            for (let item of data) {
                item.id = item._id.toString()
                delete item._id
            }

            return { total, data };
        } catch (err) {
            log.logFile('TransactionController', 'listTransBillerToAggregator', err.stack);
            res.serverError();
        }
    },

    findTransBillerToAggregator: async (req, res) => {
        let result = await self.listTransBillerToAggregator(req, res);
        return res.ok(result)
    },

    exportTransBillerToAggregator: async (req, res) => {
        try {
            req.body.limit = -1;
            let result = await self.listTransBillerToAggregator(req, res);
            let arr = [];

            result.data.map((item, index) => {
                arr.push({
                    'no': index + 1,
                    'transRefId': item.transRefId,
                    'aggregator': item.receiver.name,
                    'biller': item.sender.name,
                    'amount': item.amount,
                    'status': item.status,
                    'createdBy': item.processedBy.name,
                    'createdAt': moment(item.processedAt).format('YYYY/MM/DD HH:mm:ss'),
                })
            });

            let dt = await exportFile.genFile({ dt: arr }, constant.EXPORT_TEMP.TRANSFER_BILLER_TO_AGGREGATOR, constant.EXPORT_NAME.TRANSFER_BILLER_TO_AGGREGATOR);
            return res.ok(dt)
        } catch (err) {
            log.logFile('TransactionController', 'exportTransBillerToAggregator', err.stack);
            res.serverError();
        }
    },


    /**
     * @author Dev02
     * @createdAt 06/07/2020
     */
    listTransAggregatorToBank: async (req, res) => {
        try {
            let { limit, skip, transRefId, aggregator, status, createdBy, startDate, endDate } = req.body;
            skip = skip || 0;
            limit = limit || constant.NUM_LIST_ITEM;

            let db = Transaction.getDatastore().manager;
            let collection = db.collection(Transaction.tableName);
            let query = {
                "service": Config.data.SERVICE.subConfigs.AGGREGATOR_TO_BANK.value
            };
            if (transRefId) {
                query.transRefId = transRefId
            }
            if (aggregator) {
                query.$or = [
                    { 'sender.name': { '$regex': new RegExp(aggregator, 'i') } },
                    { 'sender.phone': { '$regex': new RegExp(aggregator, 'i') } }
                ]
            }
            if (status) query.status = status;
            if (createdBy) {
                query['processedBy.name'] = { '$regex': new RegExp(createdBy, 'i') }
            }
            if (startDate) {
                query.processedAt = {
                    '$gte': new Date(moment(startDate).startOf('day')),
                    '$lte': endDate ? new Date(moment(endDate).endOf('day')) : new Date(moment(new Date()).endOf('day'))
                }
            }


            let total = await collection.countDocuments(query)
            let data = await collection.find(query).skip(skip).limit(limit).sort({ _id: -1 }).toArray()
            for (let item of data) {
                item.id = item._id.toString()
                delete item._id
            }

            return { total, data };
        } catch (err) {
            log.logFile('TransactionController', 'listTransAggregatorToBank', err.stack);
            res.serverError();
        }
    },

    findTransAggregatorToBank: async (req, res) => {
        let result = await self.listTransAggregatorToBank(req, res);
        return res.ok(result)
    },

    exportTransAggregatorToBank: async (req, res) => {
        try {
            req.body.limit = -1;
            let result = await self.listTransAggregatorToBank(req, res);
            let arr = [];

            result.data.map((item, index) => {
                arr.push({
                    'no': index + 1,
                    'transRefId': item.transRefId,
                    'aggregator': item.sender.name,
                    'amount': item.amount,
                    'status': item.status,
                    'createdBy': item.processedBy.name,
                    'createdAt': moment(item.processedAt).format('YYYY/MM/DD HH:mm:ss'),
                })
            });

            let dt = await exportFile.genFile({ dt: arr }, constant.EXPORT_TEMP.AGGREGATOR_TO_BANK, constant.EXPORT_NAME.AGGREGATOR_TO_BANK);
            return res.ok(dt)
        } catch (err) {
            log.logFile('TransactionController', 'exportTransAggregatorToBank', err.stack);
            res.serverError();
        }
    },

    operatorFindAdjustmentTxn: async (req, res) => {
        let result = await getListAdjustmentTxns(req.body);
        if (result.err !== 200) {
            return res.error(result);
        }

        return res.ok(result);
    },

    checkTransaction: async (req, res) => {
        let requestResult = await Transaction.engineRequestTransaction(req.headers, req.body, req.info.user, req.info.client);

        if (requestResult.err != 200)
            return res.error(requestResult);
        if (requestResult.data && requestResult.data.transRefId)
            await TransactionTrail.destroy({ id: requestResult.data.transRefId });
        return res.ok(requestResult)
    },

    calculateAmountByVoucher: async (req, res) => {
        try {
            let { user, client } = req.info;
            let workflow = await Service.buildTransactionFields(req.body.serviceId || req.body.SERVICEID, req.body, user);
            if (workflow.err == -1)
                return res.invalidParams();

            let { SERVICEID, VOUCHER, SHOPID, RECEIVERUSERID, AMOUNT, SENDERUSERID, CURRENCY } = workflow;

            if (VOUCHER && SHOPID && RECEIVERUSERID && SENDERUSERID) {
                let result = await Loyalty.doRequest('POST', { voucherId: VOUCHER, partnerCustomerId: SENDERUSERID, partnerTransactionAmount: AMOUNT, partnerMerchantId: RECEIVERUSERID, partnerShopId: SHOPID, partnerServiceId: SERVICEID }, Config.data.LOYALTY_CONFIG.subConfigs.URL_VERIFY_VOUCHER.value)
                if (result.err != respCode.CODESUCCESS) {
                    return res.error(result);
                }
            }
            let userStatistic = await sails.models[`${client.code}statistic`].getStatistic(user.id, SERVICEID);
            userStatistic = userStatistic ? userStatistic.transParams : { totalDateAmount: 0, totalDateTransaction: 0, totalWeekAmount: 0, totalWeekTransaction: 0, totalMonthAmount: 0, totalMonthTransaction: 0, totalQuarterAmount: 0, totalQuarterTransaction: 0, totalYearAmount: 0, totalYearTransaction: 0 }
            let rs = await ServiceConfig.findOne({ service: SERVICEID, offer: user.offer });
            if (!rs) return res.serverError();

            let data = Object.assign({ amount: AMOUNT, currency: CURRENCY }, workflow, userStatistic);
            let fee = await Fee.calculateWithAmount(rs.fees, rs.distributions, data);
            let discount = await Discount.calculateWithAmount(rs.discounts, data);
            if (fee && fee.status == 0) {
                data.DEBITFEE = fee.totalDebitFee;
                data.CREDITFEE = fee.totalCreditFee;
            }
            if (discount && discount.status == 0) {
                data.DEBITDISCOUNT = discount.totalDebitDiscount;
                data.CREDITDISCOUNT = discount.totalCreditDiscount;
            }

            return res.ok({
                data: {
                    fee: data.DEBITFEE,
                    discount: data.DEBITDISCOUNT
                }
            })
        } catch (error) {
            log.logFile('TransactionController', 'calculateAmountByVoucher', 'error', error.stack);
            return res.serverError();
        }
    },

    requestService: async function (req, res) {
        let requestResult = await Transaction.engineRequestTransaction(req.headers, { ...req.body, url: req.url, ip: req.ipSource, country: req.headers['cloudfront-viewer-country'] || '' }, { offer: req.info.client?.offer, client: req.info.client.code }, req.info.client);

        if (requestResult.err != 200)
            return res.error(requestResult);
        else return res.ok(requestResult)
    },
    adminRequestTransaction: async function (req, res) {
        let requestResult = await Transaction.engineRequestTransaction(req.headers, { ...req.body, url: req.url, ip: req.ipSource, country: req.headers['cloudfront-viewer-country'] || '' }, req.info.user, req.info.client);
        if (requestResult.err != 200)
            return res.error(requestResult);
        else return res.ok(requestResult)
    },
    customerGetHistoryMerchant: async function (req, res) {
        try {
            let { user } = req.info;
            if (!user.code) return res.error(respCode.get(res, respCode.INVALID_MERCHANT_WITH_ACCOUNT));
            let merchantInfo = await Merchant.findOne({ code: user.code });
            if (!merchantInfo) return res.error(respCode.get(res, respCode.INVALID_MERCHANT_WITH_ACCOUNT));
            req.info.user = merchantInfo;
            req.info.userRequest = user;
            req.info.clientRequest = req.info.client;
            req.info.client.code = constant.CLIENT.MERCHANT;
            return await self.transHistoryMerchant(req, res);

        } catch (error) {
            return res.serverError();
        }
    },
    customerGetDetailTransMerchant: async function (req, res) {
        try {
            let { user } = req.info;
            if (!user.code) return res.error(respCode.get(res, respCode.INVALID_MERCHANT_WITH_ACCOUNT));
            let merchantInfo = await Merchant.findOne({ code: user.code });
            if (!merchantInfo) return res.error(respCode.get(res, respCode.INVALID_MERCHANT_WITH_ACCOUNT));
            req.info.user = merchantInfo;
            req.info.client.code = constant.CLIENT.MERCHANT;
            return await self.detailTransactionMerchant(req, res);

        } catch (error) {
            return res.serverError();
        }
    }

};

const getListAdjustmentTxns = async (params, type = 'list') => {
    try {
        let { code, transRefId, originTransRefId, sender, receiver, status, processedBy, startDate, endDate, skip, limit } = params;
        let serviceId = (Config.data.SERVICE.subConfigs.ADJUSTMENT_TRANSACTION || {}).value
        if (!serviceId) return respCode.BAD_REQUEST;
        skip = skip || 0
        limit = limit || constant.NUM_LIST_ITEM
        let db = Transaction.getDatastore().manager;
        let collection = db.collection(Transaction.tableName);
        let query = {
            service: serviceId
        }
        if (code) query.code = code
        if (transRefId) query.transRefId = transRefId
        if (originTransRefId) query.originTransRefId = originTransRefId
        if (sender) {
            query.$or = [
                { 'sender.phone': { '$regex': new RegExp(sender, 'i') } },
                { 'sender.name': { '$regex': new RegExp(sender, 'i') } }
            ]
        }
        if (receiver) {
            query.$or = [
                { 'receiver.phone': { '$regex': new RegExp(receiver, 'i') } },
                { 'receiver.name': { '$regex': new RegExp(receiver, 'i') } }
            ]
        }
        if (status && status.length) query.status = { $in: status }
        if (startDate) {
            endDate = endDate || new Date()
            query.processedAt = {
                '$gte': common.getDateTimeFormat(startDate, 'start'),
                '$lte': common.getDateTimeFormat(endDate, 'end')
            }
        }
        if (processedBy) query['processedBy.name'] = { '$regex': new RegExp(processedBy, 'i') }


        let data = await collection.find(query).skip(skip).limit(limit).sort({ _id: -1 }).toArray()
        for (let item of data) {
            item.id = item._id.toString()
            delete item._id
        }

        return { err: 200, data }
    } catch (error) {
        return respCode.INTERNAL_SERVER_ERROR;
    }
}

const buildParamsForSimulator = async (SERVICEID) => {
    const paramsForSimulator = [{
        transactionField: 'MessageType',
        paramsField: 'MessageType',
        isRequired: true,
    }];

    const DEFAULT_PARAMS = ['SERVICEID', 'OFFERID'];
    
    const service = await Service.findOne({
        where: { id: SERVICEID },
        select: ['fieldBuilder'],
    });

    await addFieldBuilderParams(paramsForSimulator, service?.fieldBuilder || [], DEFAULT_PARAMS);
    await addTransactionFieldParams(paramsForSimulator, SERVICEID, DEFAULT_PARAMS);
    addDefaultParams(paramsForSimulator);

    return paramsForSimulator;
}

const addFieldBuilderParams = async (paramsForSimulator, fieldBuilder, DEFAULT_PARAMS) => {
    for (const field of fieldBuilder) {
        if (field.rule !== 'mapping' || field.source !== 'parameters') {
            continue;
        }

        if (DEFAULT_PARAMS.includes(field.name)) {
            continue;
        }

        paramsForSimulator.push({
            transactionField: field.name,
            paramsField: field.variable,
            isRequired: false,
        });
    }
}

const addTransactionFieldParams = async (paramsForSimulator, SERVICEID, DEFAULT_PARAMS) => {
    const transactionFields = await TransField.find({ 
        where: { service: SERVICEID, status: 1 }, 
        select: TransField.PUBLIC_FIELDS 
    }) || [];

    for (const field of transactionFields) {
        if (DEFAULT_PARAMS.includes(field.fieldName)) {
            continue;
        }

        const existingParam = paramsForSimulator.find(param => param.transactionField === field.fieldName);
        if (existingParam) {
            existingParam.isRequired = field.isRequired;
        } else {
            paramsForSimulator.push({
                transactionField: field.fieldName,
                paramsField: field.fieldName,
                isRequired: field.isRequired,
            });
        }
    }
}

const addDefaultParams = (paramsForSimulator) => {
    const amountField = paramsForSimulator.find(param => param.paramsField === 'AMOUNT');
    if (!amountField) {
        paramsForSimulator.push({
            transactionField: 'AMOUNT',
            paramsField: 'AMOUNT',
            isRequired: true,
        });
    }

    const requiredSenderFields = hasRequiredSenderFields(paramsForSimulator);
    if (!requiredSenderFields) {
        paramsForSimulator.push(
            {
                transactionField: 'TRANSACTORPHONE',
                paramsField: 'TRANSACTORPHONE',
                isRequired: false,
            },
            {
                transactionField: 'TRANSACTORCLIENT',
                paramsField: 'TRANSACTORCLIENT',
                isRequired: false,
            }
        );
    }
}

const hasRequiredSenderFields = (paramsForSimulator) => {
    const requiredSenderPhoneField = paramsForSimulator.find(param => 
        param.paramsField === 'SENDERPHONE' && param.isRequired);
    const requiredSenderClientField = paramsForSimulator.find(param => 
        param.paramsField === 'SENDERCLIENT' && param.isRequired);
    return requiredSenderPhoneField && requiredSenderClientField;
}