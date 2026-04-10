/**
 * CashCodeController
 *
 * @description :: Server-side logic for managing Cashcodes
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */
const moment = require('moment');

module.exports = {
    
    checkCodeNricToNric: async (req, res) => {
        let { code, transRefId } = req.body;
        if (!code || !transRefId) {
            return res.invalidParams();

        }
        else {
            try {
                let cashcode = '';
                if (sails.config.environment === constant.ENV.DEV || sails.config.environment === constant.ENV.SIT || sails.config.environment === constant.ENV.MOCHA || sails.config.environment === constant.ENV.LOCAL) {
                    cashcode = await CashCode.find({
                        where: {
                            code: crypto.encrypt(code),
                            transId: crypto.encrypt(transRefId),
                            status: CashCode.STATUS.PENDING
                        },
                        skip: 0,
                        limit: 1

                    }).sort('createdAt DESC');
                    cashcode = cashcode[0]
                } else {
                    cashcode = await CashCode.find({
                        where: {
                            code: crypto.encrypt(code),
                            transId: crypto.encrypt(transRefId),
                            status: CashCode.STATUS.PENDING
                        },
                        skip: 0,
                        limit: 1
                    });
                    cashcode = cashcode[0]
                }
                if (cashcode) {
                    if (moment().diff(moment(cashcode.expiredAt), 'seconds') >= 0) {
                        return res.error(respCode.get(res, respCode.ERR_EXPIRED_CODE));

                    }
                    else {
                        let trans = await TransactionTrail.findOne({ where: { id: cashcode.transRefId } });
                        if (trans) {
                            res.ok({ data: trans.outputMessage.TRANSBODY })
                        }
                        else {
                            return res.error(respCode.get(res, respCode.ERR_NOEXISTED_CODE));

                        }
                    }

                }
                else {
                    return res.error(respCode.get(res, respCode.ERR_NOEXISTED_CODE));

                }
            } catch (err) {
                return res.serverError({ message: err.message });
            }


        }

    },

    
    checkCashCode: async (req, res) => {
        let { code } = req.body;
        if (!code) {
            return res.invalidParams();

        }
        else {
            try {
                let list = await CashCode.find({ where: { code: crypto.encrypt(code), status: CashCode.STATUS.PENDING } }).sort('id DESC');
                let cashcode = "";
                if (list.length > 0) {
                    for (let i = 0; i < list.length; i++) {
                        if (list[i].type !== CashCode.TYPE.NRIC_TO_NRIC && list[i].expiredAt && moment().diff(moment(list[i].expiredAt), 'seconds') < 0) {
                            cashcode = list[i];
                            break;
                        }
                    }
                    if (!cashcode) {
                        return res.error(respCode.get(res, respCode.ERR_EXPIRED_CODE));
                    }
                    else {
                        let data = {
                            type: cashcode.type
                        };
                        if (cashcode.type == CashCode.TYPE.TRANSFER_MOBILE) {
                            res.ok(data)
                        }
                        else if (cashcode.type == CashCode.TYPE.TRANSFER_NRIC) {
                            if (cashcode.beneficiary) {
                                data.phone = cashcode.beneficiary.phone;

                            }
                            res.ok(data)

                        }
                        else {
                            return res.error(respCode.get(res, respCode.ERR_NOEXISTED_CODE));
                        }
                    }

                }
                else {
                    return res.error(respCode.get(res, respCode.ERR_NOEXISTED_CODE));
                }
            } catch (err) {
                return res.serverError({ message: err.message });
            }
        }

    },

    
    requestCashCodeMobile: async (req, res) => {
        let { code, phone, amount } = req.body;
        let { client } = req.info;
        if (!code || !amount || !phone) {
            return res.invalidParams();

        }
        else {
            try {
                let list = await CashCode.find({
                    where: {
                        code: crypto.encrypt(code),
                        // amount: Number(amount),
                        // 'beneficiary.phone': phone,
                        type: CashCode.TYPE.TRANSFER_MOBILE,
                        status: constant.STATUS.PENDING
                    }
                }).sort('id DESC').meta({ enableExperimentalDeepTargets: true });
                if (list && list.length === 0) {
                    return res.error(respCode.get(res, respCode.ERR_NOEXISTED_CODE));
                }
                let cashcode = "";
                for (let i = 0; i < list.length; i++) {
                    if (list[0].beneficiary && list[0].beneficiary.phone == phone && list[0].amount == amount) {
                        cashcode = list[0];
                        break;
                    }
                }

                if (cashcode && moment().diff(moment(cashcode.expiredAt), 'seconds') >= 0) {
                    return res.error(respCode.get(res, respCode.ERR_EXPIRED_CODE));
                } else if (!cashcode) {
                    return res.error(respCode.get(res, respCode.ERR_NOEXISTED_CODE));
                } else {
                    let trans = await Transaction.findOne({ where: { transRefId: cashcode.transRefId }, select: ['origAmount', 'amount', 'sender', 'receiver', 'beneficiary', 'depositor', 'currency', 'message'] });
                    return res.ok({ data: trans });

                }

            } catch (err) {
                log.logFile('CashCodeController', 'requestCashCodeMobile', err.stack);
                return res.serverError();
            }

        }

    },


 
    /**
     * Dev01
     * add sender phone, check only for transfer to nric
     * @param req
     * @param res
     * @returns {Promise<*>}
     *  /****
     * @author  Dev01
     * @function: requestCashCodeNRIC_V3
     * @creator  : Dev01: init function
     * @editor1: Dev02 (fix cashcode is not defined )

     */

    requestCashCodeNRIC_V3: async (req, res) => {
        let { code, senderPhone, nric, amount, file } = req.body;
        // if (req.files && req.files.file) {
        //     file = req.files.file;
        // }
        if (!code || !amount || !file || !nric) {
            return res.invalidParams();
        }
        if (!common.validateNameImage(file))
            return res.error(respCode.get(res, respCode.ERR_FORMAT_IMAGE));
        else {
            try {
                let cashcodes = await CashCode.find({
                    where: {
                        code: crypto.encrypt(code),
                        type: CashCode.TYPE.TRANSFER_NRIC,
                        status: CashCode.STATUS.PENDING
                    }
                });

                cashcodes = cashcodes.filter(cc => cc.beneficiary.nric == nric);
                cashcodes = cashcodes.filter(cc => cc.amount == amount);
                if (senderPhone)
                    cashcodes = cashcodes.filter(cc => cc.sender.phone == senderPhone);
                if (cashcodes.length == 0)
                    return res.error(respCode.get(res, respCode.ERR_NOEXISTED_CODE));

                cashcodes = cashcodes.filter(cc => moment().diff(moment(cc.expiredAt), 'seconds') <= 0);
                if (cashcodes.length == 0)
                    return res.error(respCode.get(res, respCode.ERR_EXPIRED_CODE));

                let cashcode = cashcodes[0];
                // let image = await common.uploadImage(file)
                let link = await common.copyImage(file);
                if (!link) {
                    return res.error(respCode.get(res, respCode.ERR_IMAGE));
                }
                cashcode.beneficiary.image = link;

                await CashCode.updateOne({ where: { id: cashcode.id } }, cashcode);

                // let trans = await Transaction.findOne({
                //     where: {transRefId: cashcode.transRefId},
                //     select: ["origAmount", "amount", "message", "sender", "receiver", "beneficiary", "depositor", "currency"]
                // })
                return res.ok({ link: link });
            } catch (err) {
                log.logFile('CashCodeController', 'requestCashCodeNRIC_V3', err.stack);
                return res.serverError()
            }


        }

    },

    
    cancelCashCode: async function (req, res) {
        let { transRefId } = req.body;
        let { user, client } = req.info;
        if (!transRefId) {
            return res.invalidParams()
        }
        let revert = await CashCode.cancelCashcode(transRefId, user);
        if (revert.err == 200) {
            if (Config.data.NOTIFICATION && Config.data.NOTIFICATION.subConfigs && Config.data.NOTIFICATION.subConfigs.CANCEL_CASHCODE) {
                let notif = await Notification.findOne({
                    where: {
                        code: Config.data.NOTIFICATION.subConfigs.CANCEL_CASHCODE.value
                    }
                });
                if (notif) {
                    Notification.pushTemplateToSingleUser({ templateId: notif.id, user: cashcodeCreated.sender, data: {} })
                }
            }
            return res.error(respCode.get(res, respCode.CANCEL_CASHCODE_SUCCESS));
        }

    },

    /**
     * @description for redeeming cashcode at Agent/ATM, need to retrieve cashcode detail first to get sender, amount, beneficiary first before going to transaction...
     * @param req
     * @param res
     *
     *  Edit by Dev03 17/10/2019 
     */

 
    getCashcodeDetail: async function (req, res) {
        try {
            let { cashcode, phone, amount, type } = req.body;

            if (!cashcode || !amount || !phone || !type) {
                return res.invalidParams();
            }

            let cashcodeData = await CashCode.find({
                where: {
                    code: crypto.encrypt(cashcode),
                    //'beneficiary.phone': phone,
                    type,
                    //    status: { '!=': CashCode.STATUS.AUTHRIZED }
                    // amount: amount,
                    //sort: 'createdAt DESC'
                },
                skip: 0,
                limit: 1
            }).sort('id DESC').meta({ enableExperimentalDeepTargets: true });
            if (cashcodeData.length == 0) {
                return res.error(respCode.get(res, respCode.ERR_TRANSACTION_CASHCODE_INVALID));
            } else {
                cashcodeData = cashcodeData[0];
                if (Config.data.CONFIG_CASHCODE && cashcodeData.tryCount && Config.data.CONFIG_CASHCODE.subConfigs.TRY_COUNT_MAX && Config.data.CONFIG_CASHCODE.subConfigs.TRY_COUNT_MAX.value <= cashcodeData.tryCount) {
                    return res.error(respCode.get(res, respCode.ERR_TRANSACTION_CASHCODE_INVALID));
                }
                if (cashcodeData.status === CashCode.STATUS.EXPIRED || moment().diff(moment(cashcodeData.expiredAt), 'seconds') >= 0) {
                    return res.error(respCode.get(res, respCode.ERR_TRANSACTION_CASHCODE_EXPIRED));
                }
                if (cashcodeData.status == CashCode.STATUS.AUTHRIZED) {
                    return res.error(respCode.get(res, respCode.ERR_TRANSACTION_CASHCODE_REDEEMED));
                }
                if (cashcodeData.status == CashCode.STATUS.CANCEL) {
                    return res.error(respCode.get(res, respCode.ERR_TRANSACTION_CASHCODE_INVALID));
                }
                if (cashcodeData && cashcodeData.beneficiary.phone != phone) {
                    pubsub.publish('CASHCODE_FAILED', req.body);
                    return res.error(respCode.get(res, respCode.ERR_TRANSACTION_BENEFICIARY_PHONE));

                }
                if (cashcodeData.amount != amount) {
                    pubsub.publish('CASHCODE_FAILED', req.body);
                    return res.error(respCode.get(res, respCode.ERR_TRANSACTION_CASHCODE_AMOUNT));
                }

                return res.ok({ data: common.filterPublicFields('cashcode', cashcodeData) });
            }
        } catch (err) {
            log.logFile('CashCodeController', 'getCashcodeDetail', err.stack);
            return res.serverError()
        }



    },


    /**
     * release a cashcode is being locked
     *      update cashcode with id, state is inProgress and reach it's expiry to state released
     * @param req
     * @param res
     * @returns {Promise<*>}
     */
    releaseLockedCashcode: async (req, res) => {
        let { ccId } = req.body;
        if (!ccId)
            return res.error(respCode.INVALID_PARAMS);

        //update a cashcode with cashcode id, be expired and in progress (that means cashcode is locking, not be processed)
        let cashcode = await CashCode.updateOne({ id: ccId, state: 'inProgress', expiredAt: { '<': new Date() } }, { state: 'released' });
        if (!cashcode) {
            return res.error(respCode.NOT_FOUND);
        }

        return res.ok({ data: cashcode });
    },

    /**
     * find expired cashcodes but not be reversed
     *      find pending cashcodes but reach their expiry
     *      find gl posting generated in reversing these cashcodes
     *      filter cashcodes have not been reversed (have no journal entry)
     * @param req
     * @param res
     * @returns {Promise<*>}
     */
    findCashcodesNotBeReversed: async (req, res) => {
        try {
            let dataReq = validateData.validateFilterRequest("CASH_CODES_NOT_BE_REVERSED",req);
            let { startDate, endDate, status, state, transRefId, isRenew, type, skip, limit } = dataReq;
            skip = skip || 0
            limit = limit || constant.NUM_LIST_ITEM

            //find pending cashcodes but reach their expiry
            let query = { status: 'pending', expiredAt: { '<': new Date() } };
            if (startDate) {
                endDate = endDate || new Date()
                query.createdAt = {
                    '>=': common.getDateTimeFormat(startDate, 'start'),
                    '<=': common.getDateTimeFormat(endDate, 'end')
                }
            }
            if (status) {
                query.status = status
            }
            if (state) {
                query.state = state
            }
            if (transRefId) {
                query.transRefId = transRefId
            }
            if (isRenew) {
                query.isRenew = isRenew
            }
            if (type) query.type = type

            let total = await CashCode.count(query)
            let cashcodes = await CashCode.find(query).skip(skip).limit(limit);

            if (!cashcodes.length)
                return res.ok({ data: [], total: 0 });

            //find gl posting generated in reversing these cashcodes
            let transRefIds = [];
            cashcodes.forEach(cashcode => {
                transRefIds.push(cashcode.transRefId);
            });

            let reversalJournalEntries = await JournalEntry.find({ 'transaction.id': transRefIds, status: 'reversed' }).meta({ enableExperimentalDeepTargets: true });

            //if no reversing gl posting found, return array of cashcodes above
            if (!reversalJournalEntries || !reversalJournalEntries.length)
                return res.ok({ data: cashcodes, total });

            //if have reversing gl posting, filter cashcodes have not been reversed
            let reversedTransRedIds = [];
            reversalJournalEntries.forEach(je => {
                reversedTransRedIds.push(je.transaction.id);
            });
            //filter
            cashcodes = cashcodes.filter(cashcode => { return reversedTransRedIds.indexOf(cashcode.transRefId) == -1 });
            return res.ok({ data: cashcodes, total });
        } catch (error) {
            return res.serverError()
        }
    },

    /**
     * steps:
     *      find reversed cashcodes (status is expired)
     *      find reversal journal entries of these reversed cashcode
     *      filter cashcodes have more than 1 reversal journal entries
     *      return result
     * @param req
     * @param res
     * @returns {Promise<void>}
     */
    findMultiTimesReversedCashcodes: async (req, res) => {
        try {
            let dataReq = validateData.validateFilterRequest("CASH_CODES_REVERSED_MULTI",req);
            let { status, start, number, state, transRefId, type, isRenew, startDate, endDate } = dataReq;

            //find reversed cashcodes
            let query = { status: 'expired' };
            if (startDate) {
                endDate = endDate || new Date()
                query.createdAt = {
                    '>=': common.getDateTimeFormat(startDate, 'start'),
                    '<=': common.getDateTimeFormat(endDate, 'end')
                }
            }


            if (state) {
                query.state = state
            }
            if (transRefId) {
                query.transRefId = transRefId
            }
            if (isRenew) {
                query.isRenew = isRenew
            }

            let reversedCashcodes = await CashCode.find(query);

            //if not found, then return
            if (!reversedCashcodes || !reversedCashcodes)
                return res.ok({ data: reversedCashcodes });

            //find reversal journal entries of these reversed cashcode
            let transRefIds = [];
            reversedCashcodes.forEach(cashcode => { transRefIds.push(cashcode.transRefId) });

            let journalEntries = await JournalEntry.find({ 'transaction.id': transRefIds, status: 'reversed' }).meta({ enableExperimentalDeepTargets: true });

            //filter duplicated reversal
            let duplicatedCashcodes = [], duplicatedCashcodeJournalEntries = {}; //{cashcodeId: [journalentry]}
            let index = 0, length = reversedCashcodes.length;
            let currentTransRefId = reversedCashcodes[0].transRefId;
            while (index < length) {
                let journalEntriesMatchWithTransRefIds = journalEntries.filter(je => je.transaction.id === currentTransRefId);
                if (journalEntriesMatchWithTransRefIds.length > 1) {
                    //found duplicated
                    duplicatedCashcodes.push(reversedCashcodes[index]);
                    duplicatedCashcodeJournalEntries[reversedCashcodes[index].id] = journalEntriesMatchWithTransRefIds;
                }

                //increase index
                index += 1;
                currentTransRefId = reversedCashcodes && reversedCashcodes.length > 0 && reversedCashcodes[index] ? reversedCashcodes[index].transRefId : "";
            }

            return res.ok({ data: { duplicatedReversedCashcodes: duplicatedCashcodes, duplicatedReversedCashcodeJournalEntries: duplicatedCashcodeJournalEntries } })
        } catch (err) {
            log.logFile('CashCodeController', 'findMultiTimesReversedCashcodes', err.stack);
            return res.serverError()

        }
    },

    /**
     * @author Dev03
     * @description get report cashcode for transaction
     */
    getCashcodeReport: async (req, res) => {
        try {
            let dataReq = validateData.validateFilterRequest("CASH_CODE_REPORT",req);
            let { status, start, number, state, transRefId, type, isRenew, startDate, endDate } = dataReq;
            let options = {
                where: {
                },
            };
            if (status) {
                options.where.status = status
            }
            if (transRefId) {
                options.where.transRefId = transRefId
            }
            if (state) {
                options.where.state = state
            }
            if (type) {
                options.where.type = type
            }
            if (isRenew) {
                options.where.isRenew = isRenew
            }
            if (startDate) {
                endDate = endDate || new Date()
                options.where.createdAt = {
                    '>=': common.getDateTimeFormat(startDate, 'start'),
                    '<=': common.getDateTimeFormat(endDate, 'end')
                }
            }
            let total = await CashCode.count(options);
            options.skip = start;
            options.limit = number;
            options.select = ['code', 'type', 'sender', 'beneficiary', 'amount', 'transRefId', 'type', 'isRenew', 'oldStatus', 'state', 'reversedAt', 'status', 'createdAt', 'expiredAt'];
            let listCashCode = await CashCode.find(options).sort('createdAt DESC');

            return res.ok({
                err: 200,
                data: listCashCode,
                total: total
            })
        } catch (err) {
            log.logFile('CashCodeController', 'getCashcodeReport', err.stack);
            return res.serverError()
        }




    },

    /**
     * version 1.0.0
     * Operator change status for cashcode, prevent cashing-out if the transaction of the cashcode has some problem needed to check
     */
    operatorLockCashCode: async (req, res) => {
        let { transRefId, note } = req.body;

        if (!transRefId || !note && typeof note != 'string') {
            return res.invalidParams();
        }

        if (typeof transRefId != 'string' || typeof note != 'string') {
            return res.badRequest();
        }

        let rs = await CashCode.lockCashCode({ transRefId, note });
        if (rs.err == 200) {
            try {
                let cashCode = await CashCode.getDatastore().manager.collection(CashCode.tableName).findOne({ transRefId }, { depositor: 1, sender: 1, beneficiary: 1, type: 1 });
                let transaction = await Transaction.getDatastore().manager.collection(Transaction.tableName).findOne({ transRefId }, { code: 1 });
                //cashCode.code = crypto.decrypt(cashCode.code);

                let code = Config.data.NOTIFICATION.subConfigs[`LOCK_CASH_CODE`].value
                let notification = await Notification.findOne({ code });
                let data = transaction;
                //data.transCode = transaction.code
                Notification.pushTemplateToSingleUser({ templateId: notification.id, user: cashCode.type == CashCode.TYPE.NRIC_TO_NRIC ? cashCode.depositor : cashCode.sender, data }).then(rs => { }, err => { sails.log(err) });
                Notification.pushTemplateToSingleUser({ templateId: notification.id, user: cashCode.beneficiary, data }).then(rs => { }, err => { sails.log(err) });
            } catch (e) {
                sails.log(e);
            }

            return res.ok(rs);
        }

        return res.error(rs);
    },

    /**
     * version 1.0.0
     * Operator change status for cashcode release status of the cashcode
     */
    operatorUnlockCashCode: async (req, res) => {
        let { transRefId, note } = req.body;

        if (!transRefId || !note && typeof note != 'string') {
            return res.invalidParams();
        }

        if (typeof transRefId != 'string' || typeof note != 'string') {
            return res.badRequest();
        }

        let rs = await CashCode.unlockCashCode({ transRefId, note });
        if (rs.err == 200) {
            try {
                let cashCode = await CashCode.getDatastore().manager.collection(CashCode.tableName).findOne({ transRefId }, { depositor: 1, sender: 1, beneficiary: 1, type: 1 });
                let transaction = await Transaction.getDatastore().manager.collection(Transaction.tableName).findOne({ transRefId }, { code: 1 });
                //cashCode.code = crypto.decrypt(cashCode.code);
                let data = transaction;
                //data.transCode = transaction.code

                let code = Config.data.NOTIFICATION.subConfigs[`UNLOCK_CASH_CODE_SENDER`].value
                let notification = await Notification.findOne({ code });
                Notification.pushTemplateToSingleUser({ templateId: notification.id, user: cashCode.type == CashCode.TYPE.NRIC_TO_NRIC ? cashCode.depositor : cashCode.sender, data }).then(rs => { }, err => { sails.log(err) });

                let code1 = Config.data.NOTIFICATION.subConfigs[`UNLOCK_CASH_CODE_BENEFICIARY`].value
                let notification1 = await Notification.findOne({ code: code1 });
                Notification.pushTemplateToSingleUser({ templateId: notification1.id, user: cashCode.beneficiary, data }).then(rs => { }, err => { sails.log(err) });
            } catch (e) {
                sails.log(e);
            }
            return res.ok(rs);
        }

        return res.error(rs);
    }

};

