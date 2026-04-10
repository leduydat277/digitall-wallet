/**
 * BankController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */

module.exports = {
    // edit by Dev03 29/10/2019 only get data active
    listBanks: (req, res) => { //list Bank for bankDefault
        Bank.find({
            where: { status: 'active' }
        }).then(ls => {
            if (ls) {
                ls.forEach(el => {
                    if (el.logo) {
                        el.logo = el.logo ? Config.data.AMAZONE_S3.subConfigs.LINK_URL.value + el.logo : '';

                    }
                });
            }
            return res.ok({ data: ls })
        }, err => {
            res.serverError({ message: message.error })
        })
    },
    decryptBankAccount: (req, res) => {
        let { accountNumber } = req.body;
        return res.ok({ data: crypto.decrypt(accountNumber) });
    },
    listDefault: (req, res) => { //list Bank for bankDefault
        Bank.findOne({ isDefault: true }).then(rs => {
            return res.ok({ data: rs })
        }, err => {
            res.serverError({ message: message.error })
        })
    },
    addBankDefault: (req, res) => {
        let { bankId } = req.body
        if (!bankId) {
            return res.badRequest()
        }
        Bank.find({ isDefault: true }).then(rs => {
            rs.forEach(_e => {
                Bank.update({ id: _e.id }, { isDefault: false }).then(data => {

                }, err => {
                    res.serverError()
                })
            })

        }, err => {
            res.serverError()
        })
        Bank.update({ id: bankId }, { isDefault: true }).then(result => {
            return res.ok({
                data: result
            })
        }, err => {
            res.serverError()
        })

    },

     
    listBank: async (req, res) => {
        let { input } = req.body;
        try {
            if (!input || input.start == null || !input.number) {
                return res.invalidParams();
            }
            let db = Bank.getDatastore().manager;
            let collection = db.collection(Bank.tableName);

            let options = {}
            if (input.search) {
                options.bankName = {
                    '$regex': new RegExp(input.search, 'i')
                }
            }
            let total = await collection.countDocuments(options)
            let banks = await collection.find(options).skip(input.start).limit(input.number).sort({ _id: -1 }).toArray()
            for (let item of banks) {
                item.id = item._id.toString()
                delete item._id
            }

            if (banks) {
                banks.forEach(el => {
                    el.trustAccountNumber = crypto.decrypt(el.trustAccountNumber)
                    el.operationAccountNumber = crypto.decrypt(el.operationAccountNumber)
                    el.logo = el.logo ? Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value + el.logo : "";

                })

            }
            return res.ok({
                data: banks,
                total: total
            })
        } catch (error) {
            return res.serverError({ message: err.message });
        }
    },

    
    listAllBank: async (req, res) => {
        let { skip, limit, search } = req.body;
        let { user, client } = req.info;

        limit = limit || constant.NUM_LIST_ITEM;
        skip = skip || 0;

        if (skip != undefined && skip != null && Number(skip) === NaN)
            return res.badRequest({ message: 'Number format' });

        if (limit != undefined && limit != null && Number(limit) === NaN)
            return res.badRequest({ message: 'Number format' });
        let options = {
            where: {}
        }
        if (search) {
            options.where.bankName = { contains: search }
        }



        let total = await Bank.count(options)
        options.skip = skip
        options.limit = limit
        options.select = Bank.PUBLIC_FIELDS
        let ls = await Bank.find(options).sort('bankName ASC')
        if (ls) {
            ls.forEach(el => {
                if (el.logo) {
                    el.logo = el.logo ? Config.data.AMAZONE_S3.subConfigs.LINK_URL.value + el.logo : "";

                }
            });
        }
        return res.ok({
            data: ls,
            count: total
        })



    },

   
    createBank: async (req, res) => {
        try {
            let { input } = req.body
            if (!input || !input.bankName || !input.type || !input.phone) {
                return res.badRequest();
            }

            if (input.bankName.length > 200 || input.phone.length > 200) {
                return res.serverError({ message: 'The bank name is too long!' })
            }

            input.trustAccountNumber = crypto.encrypt(input.trustAccountNumber)
            input.operationAccountNumber = crypto.encrypt(input.operationAccountNumber)
            input.status = 'active'
            input.code = common.createDigitsCode('bank', 12)
            // input.banktype = input.type
            if (input.logo) {
                input.logo = input.logo.data
            }
            let bank = await Bank.find({
                where: {
                    or: [{
                        bankName: input.bankName
                    }, {
                        phone: input.phone
                    }]
                }
            }).limit(1)
            if (bank && bank.length != 0) return res.error(respCode.get(res, respCode.ERR_EXISTED_DATA));
            let created = await Bank.create(input)
            pubsub.publish('BANK_CREATE_ADMIN', { data: created });
            return res.ok({ data: bank })
        } catch (err) {
            log.logFile('BankController', 'createBank', err.message)
            return res.serverError({ message: err.message })
        }

    },

   
    updateStatusBank: async (req, res) => {
        try {
            let { bank, status } = req.body
            if (!bank || !status) {
                return res.badRequest();
            }

            let bankRs = await Bank.find({ id: bank.id }).limit(1)
            if (bankRs && bankRs.length == 0) return res.error(respCode.get(res, respCode.NOT_FOUND));

            if(bankRs[0].isDefault) return res.error({message:'Cannot lock this bank because of default!'})

            let updated = await Bank.update({ id: bank.id }, { status: status })
            pubsub.publish('BANK_UPDATED', { updated });
            return res.ok()
        } catch (err) {
            return res.serverError({ message: err.message })
        }
    },

   
    updateBank: async (req, res) => {
        try {
            let { input } = req.body
            if (!input.bankName) {
                return res.badRequest()
            }
            if (!input.code) {
                input.code = common.createDigitsCode('bank', 12)
            }

            if (input.bankName.length > 200 || input.phone.length > 200) {
                return res.serverError({ message: 'The bank name is too long!' })
            }

            input.trustAccountNumber = crypto.encrypt(input.trustAccountNumber)
            input.operationAccountNumber = crypto.encrypt(input.operationAccountNumber)
            if (input.logo) {
                input.logo = input.logo.data
            }
            let bank = await Bank.find({ id: input.id }).limit(1)
            if (bank && bank.length == 0) return res.error(respCode.get(res, respCode.NOT_FOUND));

            let check = await Bank.find({
                where: {
                    id: { '!=': input.id },
                    or: [{
                        bankName: input.bankName
                    }, {
                        phone: input.phone
                    }]
                }
            }).limit(1)
            if (check && check.length != 0) return res.error(respCode.get(res, respCode.ERR_EXISTED_DATA));
            if (!input.code) {
                input.code = common.createDigitsCode('bank', 12)
            }
            let updated = await Bank.update({ id: input.id }, input)
            pubsub.publish('BANK_UPDATED', { updated });
            return res.ok()
        } catch (err) {
            return res.serverError({ message: err.message })
        }

    }

};

