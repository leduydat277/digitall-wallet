/**
 * TransactionTrail.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

'use strict';

const moment = require("moment");
module.exports = {
    STATUS: {
        PENDING: 'pending',
        CANCELLED: 'cancelled',
        DONE: 'done',
        FAILED: 'failed',
        EXPIRED: 'expired',//extend status, maybe not in use
        REFUSED: 'refused',//extend status, maybe not in use
    },
    TRANS_TYPE: {
        NORMAL: 'normal',
        REVERSAL: 'reversal',
        REFUND: 'refund',
        BILLER: 'biller',
        GL: 'gl'

    },
    PUBLIC_FIELDS: ['id', 'code', 'userId', 'client', 'offerId', 'serviceVersion', 'serviceId', 'serviceName', 'inputMessage', 'outputMessage', 'transStepLog', 'transStep', 'status', 'statusChangedAt', 'createdAt', 'transType'],

    attributes: {
        code: { type: 'string', required: true },
        /**
         * desc: id of user making transaction
         */
        userId: { type: 'string', required: true }, //user id
        /**
         * desc: client of user making transaction
         */
        client: { type: 'string', required: true },
        /**
         * desc: offer of user making transaction
         */
        offerId: { type: 'string', required: true }, //offer id - offer of user make transaction
        /**
         * desc: service id of service user access to
         */
        serviceId: { type: 'string', required: true }, //service id - service user access to
        serviceName: { type: 'string', required: true },
        serviceVersion: { type: 'number', columnType: 'integer', defaultsTo: 0 },
        //neonMessage: {type: 'json', required: true},

        //params for log transaction definition
        /**
         * desc: store input params of a transaction
         * format: {
         *     USERID: USERID,
         *     CLIENT: CLIENT,
         *     OFFERID: OFFERID,
         *     SERVICEID: SERVICEID,
         *     SENDERID: SENDERID, //pocketId
         *     RECEIVERID: RECEIVERID, //pocketId
         *     AMOUNT: AMOUNT,
         *     CURRENCY: currency,
         *     TRANSBODY: transBody
         * }
         *
         * transBody: include fields of a transaction, set by admin on Model TransactionField, each transaction have different set of fields
         */
        inputMessage: { type: 'json', defaultsTo: {} }, // neon message, built from requestTransaction
        /**
         * @description store fields of transaction after mapping value to validate transaction and execute transaction definition
         * @format {
         *     USERID,
         *     CLIENT,
         *     OFFERID,
         *     SERVICEID,
         *     SENDERID, //pocketId
         *     RECEIVERID, //pocketId
         *     AMOUNT, TOTALAMOUNT,
         *     CURRENCY,
         *     TRANSBODY,
         *     TRANSREFID,
         *     FEEDEBIT, FEECREDIT,
         *     FEECALCULATING, DISTRIBUTIONCALCULATING
         * }
         */
        outputMessage: { type: 'json', defaultsTo: {} }, // message after mapping to pass to executing transaction definition
        /**
         * {
         *     1: {
         *         buildMessage: {...transInput, status: failed/passed, errorMsg: ""},
         *         validateFields: [{...fieldConfig, fieldValue, status, errorMsg}] - fieldConfig is passed from TransField model
         *         validateServiceAction: [{action, actionParams, biller, status, errorCode, errorMsg}, {enquiry, billerId, status, errorCode, errorMsg}]
         *         validateBillerFields: []
         *         validateTransaction: [{...fieldConfig, fieldValue, status, errorMsg}] - fieldConfig is passed from TransField model
         *         feeCalculating: [{id: feeId, name: feeName, origAmount, status, errorMsg}]
         *         distributionCalculating: {feeId: {id: distributionId, name: distributionName, fee: feeValue, origAmount, status, errorMsg}}
         *     },
         *     2:{
         *          buildMessage: {...transInput, status: failed/passed, errorMsg: ""},
         *          sendOTP: {otp, userId, client, phone, status, errorMsg}
         *     },
         *     3:{
         *         buildMessage: {...transInput, status: failed/passed, errorMsg: ""},
         *         verifyTPINOTP: {TPIN, OTP, status, errorMsg}
         *         validate: [{...fieldConfig, fieldValue, status, errorMsg}] - fieldConfig is passed from TransField model
         *         feeCalculating: [{id: feeId, name: feeName, origAmount, status, errorMsg}]
         *         distributionCalculating: {feeId: {id: distributionId, name: distributionName, fee: feeValue, origAmount, status, errorMsg}}
         *         requestToBiller: {billerCode, request, status, errorMsg}
         *         glPostingLog: [{amount, desc, debit: {type, rule, target}, credit: {type, rule, target}, status, errorMsg}]
         *     }
         * }
         */
        transStepLog: { type: 'json', defaultsTo: { '1': {}, '2': {}, '3': {} } },
        //validationLog: {type: 'array'}, // log validation steps -> move to transStepLog
        //glPostingStepsLog: {type: 'array'}, // log steps of executing transaction definition - [{amount, desc, debit: {type, rule, target}, credit: {type, rule, target}}] -> move to transStepLog

        transStep: { type: 'number', defaultsTo: 1, columnType: 'integer' },
        /**
         * desc: store value of amounts, fee values, distributions values
         * let priceCalculating = {
        startAmount: amount,
        currency,
        feeCalculating: [code, name, desc, glTarget, currency, tiers, status, updatedAt, amount: transTrail.inputMessage.AMOUNT, feeValue: tierCalculated, status: 0, errorMsg: 'Success'],
        distributionCalculating: {feeId: {distributionId, name, onBoardAgent: percent, transAgent: percent, system: percent, aggregator: percent, distributor: percent}},
        endAmount: amount,
        totalFee: 0,
        totalDiscount: 0
      };
         */
        //amountCalculating: { type: 'json' }, // store calculating of fee, discount, distribution

        status: { type: 'string', isIn: ['init', 'pending', 'done', 'failed', 'cancelled', 'reversed', 'redeemed', 'processing', 'attempt'], defaultsTo: 'init', allowNull: true },
        // statusChangedAt: { type: 'ref', columnType: 'datetime' },
        statusChangedAt: { type: 'ref', columnType: 'datetime' },
        /**
         * @description store error code of a step, if a step get error, stop transaction and return to client errorCode or this step
         */
        errorCode: { type: 'number', defaultsTo: 0, columnType: 'integer' },
        errorMsg: { type: 'string', defaultsTo: '', allowNull: true },

        processedBy: { type: 'json' }, // {id, name, phone, client, parent} - {id, name, phone, client, parent} - if transaction is processed at agent/merchant by sub user, parent is merchant/agent who manage the sub user
        processedAt: { type: 'ref', columnType: 'datetime' },

        reversedBy: { type: 'json' },
        // reversedAt: { type: 'ref', columnType: 'datetime' },
        reversedAt: { type: 'ref', columnType: 'datetime' },

        extTransId: { type: 'string', allowNull: true },
        extRefNumber: { type: 'string', allowNull: true },
        extOriginTransId: { type: 'string', allowNull: true },
        /**
         * field from machine outside connecting to
         */
        extMachId: { type: 'string', allowNull: true },
        transType: { type: 'string', isIn: ['non-trans', 'normal', 'reversal', 'refund', 'biller', 'gl', 'adjustment', 'cashback'], defaultsTo: 'normal', allowNull: true },
        originTransRefId: { type: 'string', allowNull: true },
    },

    /**
     * @param {*} transInput
     */
    init: async function (transInput) {
        let inputMessage = transInput.dataObject.parameters;

        let serviceId = transInput.SERVICEID;
        let transFields = await TransField.find({ service: serviceId });

        let outputMessage = {}, transBody = {};
        if (!transFields || transFields.length == 0) {
            transBody = Object.assign(transBody, transInput);
        } else {
            transFields.forEach(field => {
                transBody[field.fieldName] = transInput[field.fieldName];
                outputMessage[field.fieldName] = transInput[field.fieldName];
                if (transInput[field.fieldName] && field.needSecured == true) {
                    transBody[field.fieldName] = crypto.encrypt(transInput[field.fieldName]);
                    outputMessage[field.fieldName] = crypto.encrypt(transInput[field.fieldName])
                }
            });
        }

        transInput.FEES = transInput.FEES || {};
        transInput.DISCOUNTS = transInput.DISCOUNTS || {};
        transInput.DISTRIBUTIONCALCULATING = transInput.DISTRIBUTIONCALCULATING || {};
        let fields = Object.keys(transInput);
        fields.forEach(f => {
            if (outputMessage[f] || f == 'dataObject' || f == 'err') return;
            if (f == 'FEES') {
                outputMessage.DEBITFEE = transInput.FEES.debitFee || 0;
                outputMessage.CREDITFEE = transInput.FEES.creditFee || 0;
                outputMessage.FEECALCULATING = transInput.FEES.feeCalculating || [];
            } else if (f == 'DISCOUNTS') {
                outputMessage.DEBITDISCOUNT = transInput.DISCOUNTS.debitDiscount || 0;
                outputMessage.CREDITDISCOUNT = transInput.DISCOUNTS.creditDiscount || 0;
                outputMessage.DISCOUNTCALCULATING = transInput.DISCOUNTS.discountCalculating || [];
            } else if (f == 'DISTRIBUTIONCALCULATING') {
                outputMessage.DISTRIBUTIONCALCULATING = transInput.DISTRIBUTIONCALCULATING || {};
            } else
                outputMessage[f] = outputMessage[f] || transInput[f];
        })

        outputMessage['TOTALAMOUNT'] = transInput.AMOUNT;
        outputMessage.TRANSBODY = transBody;

        let service = transInput.dataObject.service;
        outputMessage.AMOUNTCONFIG = service.amountFormula;
        outputMessage.SERVICEACTIONPRIORITY = service.actionPriority || 'before'; // for old version of service

        let transTrailObject = {
            code: common.createDigitsCode('transactiontrail', 12),
            userId: transInput.USERID,
            client: transInput.CLIENT,
            offerId: transInput.OFFERID,
            serviceId: transInput.SERVICEID,
            serviceName: service.name,
            serviceDesc: service.desc,
            serviceVersion: service.version,
            inputMessage: inputMessage,
            outputMessage,

            //external params
            extTransId: transInput.TRANSACTIONID,
            extRefNumber: transInput.REFERENCENUMBER,
            extOriginTransId: null,
            extMachId: transInput.MACHID,
            transType: service && service.isRefund ? Transaction.TRANS_TYPE.REFUND : (service.transType || 'normal'),
            originTransRefId: transBody.ORIGINTRANSREFID
        };

        try {
            let transTrail = await TransactionTrail.create(transTrailObject);
            transTrail.outputMessage.TRANSBODY.TRANSREFID = transTrail.id;
            transTrail.outputMessage.TRANSREFID = transTrail.id;
            return transTrail;//return transaction trail record
        } catch (e) {
            sails.log(e);
            log.logFile('TransactionTrail', 'init', e.stack);
            return null;
        }

    },
    /****
         * @author  Dev02
         * @function: initFormatData
         * @creator  :Dev02: init function(03/07/2020)
      */

    initFormatData: async function (transInput) {
        let serviceId = transInput.SERVICEID;
        let transFields = await TransField.find({ service: serviceId });

        let transBody = {};
        if (!transFields || transFields.length == 0) {
            transBody = Object.assign(transBody, transInput);
        } else {
            transFields.forEach(field => {
                transBody[field.fieldName] = transInput[field.fieldName];
                if (transInput[field.fieldName] && field.needSecured == true)
                    transBody[field.fieldName] = crypto.encrypt(transInput[field.fieldName])
            });

            transBody['SENDERUSERID'] = transInput['SENDERUSERID'];
            transBody['RECEIVERUSERID'] = transInput['RECEIVERUSERID'];
        }

        let inputMessage = transInput.dataObject.parameters;

        let outputMessage = {
            USERID: transInput.USERID,
            CLIENT: transInput.CLIENT,
            OFFERID: transInput.OFFERID,
            SERVICEID: transInput.SERVICEID,
            SENDERID: transInput.SENDERID,
            SENDERPHONE: transInput.SENDERPHONE,
            SENDERCLIENT: transInput.SENDERCLIENT,
            RECEIVERID: transInput.RECEIVERID, //pocketId
            RECEIVERPHONE: transInput.RECEIVERPHONE,
            RECEIVERCLIENT: transInput.RECEIVERCLIENT,
            AMOUNT: Number(transInput.AMOUNT),
            TOTALAMOUNT: Number(transInput.AMOUNT),
            CURRENCY: transInput.CURRENCY,
            DEVICEID: transInput.DEVICEID,
            TRANSBODY: transBody,
            TRANSREFID: '',

            DEBITFEE: (transInput.FEES || {}).debitFee || 0, CREDITFEE: (transInput.FEES || {}).creditFee || 0,
            DEBITDISCOUNT: (transInput.DISCOUNTS || {}).debitDiscount || 0, CREDITDISCOUNT: (transInput.DISCOUNTS || {}).creditDiscount || 0,
            FEECALCULATING: (transInput.FEES || {}).feeCalculating || [], DISTRIBUTIONCALCULATING: (transInput).DISTRIBUTIONCALCULATING || {},
            DISCOUNTCALCULATING: (transInput.DISCOUNTS || {}).discountCalculating || [],

            ONBOARDAGENTID: transInput.ONBOARDAGENTID,
            USERSTATISTIC: transInput.dataObject.userStatistic ? transInput.dataObject.userStatistic.transParams : { totalDateAmount: 0, totalDateTransaction: 0, totalWeekAmount: 0, totalWeekTransaction: 0, totalMonthAmount: 0, totalMonthTransaction: 0, totalQuarterAmount: 0, totalQuarterTransaction: 0, totalYearAmount: 0, totalYearTransaction: 0 }
        };

        let transTrail = {
            userId: transInput.USERID,
            client: transInput.CLIENT,
            offerId: transInput.OFFERID,
            serviceId: transInput.SERVICEID,
            inputMessage: inputMessage,
            outputMessage,

            //external params
            extTransId: transInput.TRANSACTIONID,
            extRefNumber: transInput.REFERENCENUMBER,
            extOriginTransId: null,
            extMachId: transInput.MACHID,
        };

        return transTrail;

    },

    /** run 1 time/h */
    jobCleanExpiredTransaction: async (meta) => {
        let { expiry, unit, numGet } = meta;
        log.logFile('TransactionTrail', 'jobCleanExpiredTransaction', 'Start cleaning...', meta);
        if (isNaN(expiry) && ['seconds', 'second', 'minutes', 'minute', 'hours', 'hour', 'days', 'day', 'dates', 'date'].indexOf(unit) == -1) {
            throw new Error('Bad request');
        }

        let dbSession = mongoConnector.getSession();
        try {
            dbSession.withTransaction(async () => {
                let coll = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection('transactiontrail');
                let trans = await coll.find({ status: 'pending', createdAt: { $lte: moment().subtract(expiry, unit).toDate() } }, { session: dbSession }).limit(numGet).toArray();
                let transRefIds = trans.map(el => el._id);
                await coll.updateMany({ _id: { $in: transRefIds }, status: 'pending', createdAt: { $lte: moment().subtract(expiry, unit).toDate() } }, { $set: { status: 'attempt', statusChangedAt: new Date(), updatedAt: new Date() } }, { session: dbSession });
            })
        } catch (e) {
            log.logFile('TransactionTrail', 'Clean expired transaction', 'ERROR', { error: e.stack });
        }

        log.logFile('TransactionTrail', 'jobCleanExpiredTransaction', 'Success', meta);
    }
};

