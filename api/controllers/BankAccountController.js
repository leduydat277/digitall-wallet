/**
 * BankAccountController
 *
 * @description :: Server-side logic for managing Bankaccounts
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

let self = module.exports = {
    requestRefund: (req, res) => {
        let { accountNo, name, amount } = req.body;
        let { user, client } = req.info;

        if (!accountNo || !name)
            return res.badRequest();

        bank.refund(accountNo, name, amount).then(rs => {

        })
    },
    removeBankAccount: async (req, res) => {
        try {
            let { accountId, user, client } = req.body;
            if (!accountId || !user || !client || !req.info.user || !req.info.client)
                return res.invalidParams();
            let opts = {
                id: accountId,
                user: user,
                client: client,
                status: { '!=': [BankAccount.STATUS.DELETED] },
            }
            let bankAccount = await BankAccount.findOne(opts);
            if (!bankAccount) return res.invalidParams();
            let lsBank = await BankAccount.find({
                user: user,
                client: client,
                status: { '!=': [BankAccount.STATUS.DELETED] },
                id: { '!=': [accountId] }
            });
            if (Config.data[`${client.toUpperCase()}_CONFIG`].subConfigs.HAVE_LINK_BANK_ACCOUNT.value && lsBank.length && bankAccount.state === BankAccount.STATE.ACTIVE) {
                return res.error(respCode.get(res, respCode.BANK_ACCOUNT_IS_ACTIVE));
            }
            if (Config.data[`${client.toUpperCase()}_CONFIG`].subConfigs.HAVE_LINK_BANK_ACCOUNT.value && !lsBank.length) {
                return res.error(respCode.get(res, respCode.ERR_NOT_DELETE_ONLY));
            }

            if (bankAccount.status == BankAccount.STATUS.DELETED) {
                return res.error(respCode.get(res, respCode.ERR_BANKACCOUNT_DELETED));
            }
            await BankAccount.updateOne({ id: bankAccount.id }).set({
                status: BankAccount.STATUS.DELETED,
                // statusChangedAt: new Date().toISOString(),
                statusChangedAt: new Date(),
                statusChangedBy: {
                    id: req.info.user.id, name: req.info.user.name, client: req.info.client.code
                }
            })
            await sails.models[client].update({
                id: user, accountNumber: bankAccount.accountNo
            },
                { accountNumber: "", accountName: "", refBank: "" });
            if (bankAccount.status == BankAccount.STATUS.LINKED) pubsub.publish('BANK_ACCOUNT_DELETED', { bankAccount: bankAccount, user })

            return res.ok();

        } catch (err) {
            log.logFile('BankAccountController', 'removeBankaccount', err.stack);
            return res.serverError();

        }
    },




    deleteBankAccount: async (req, res) => {
        let { accountId } = req.body;
        let { user, client } = req.info;
        if (!accountId)
            return res.badRequest();
        let opts = {
            id: accountId,
            user: user.id,
            client: client.code,
            status: { '!=': BankAccount.STATUS.DELETED },

        }
        let bankAccount = await BankAccount.findOne(opts)
        if (!bankAccount) return res.invalidParams();
        let lsBank = await BankAccount.find({
            where: {
                user: user.id,
                client: client.code,
                status: { '!=': [BankAccount.STATUS.DELETED, BankAccount.STATUS.PENDING] },
                id: { '!=': accountId }
            }

        })
        let min = Config.data.BANK_CONFIGURATION && Config.data.BANK_CONFIGURATION.subConfigs.MIN_BANK_ACCOUNT ? Config.data.BANK_CONFIGURATION.subConfigs.MIN_BANK_ACCOUNT.value : 0;

        if (lsBank && lsBank.length >= min) {
            if (bankAccount.status == BankAccount.STATUS.DELETED) {
                return res.error(respCode.get(res, respCode.ERR_BANKACCOUNT_DELETED));
            }

            await BankAccount.updateOne({ id: bankAccount.id }, {
                status: BankAccount.STATUS.DELETED,
                statusChangedAt: new Date(),
                statusChangedBy: {
                    id: user.id, name: user.name, client: client.code
                }
            })
            if (bankAccount.status == BankAccount.STATUS.LINKED) pubsub.publish('BANK_ACCOUNT_DELETED', { bankAccount: bankAccount, user })

            res.ok();
        }
        else {
            return res.error(respCode.get(res, respCode.ERR_NOT_DELETE_ONLY));

        }


    },


    findBankAccount: async (req, res) => {
        let { skip, limit, name, accountNo, createdAt } = req.body;
        let { user, client } = req.info;

        limit = limit || constant.NUM_LIST_ITEM;
        skip = skip || 0;

        if (skip != undefined && skip != null && Number(skip) === NaN) {
            return res.invalidParams();

        }

        if (limit != undefined && limit != null && Number(limit) === NaN) {
            return res.invalidParams();

        }

        try {

            if (user.isSubMerchant) {
                let check = await self.checkGetBank({ client: client.code, user })
                if (!check) {
                    return res.error(respCode.get(res, respCode.ERR_GET_BANK_ACCOUNT));
                }
                user.id = check && user.owner ? user.owner.id : user.id;
            }
            let options = {
                where: {
                    client: client.code,
                    status: { '!=': BankAccount.STATUS.DELETED },
                    user: user.id,
                }
            }
            if (name) {
                options.where.name = { contains: name }
            }
            if (accountNo) {
                options.where.accountNo = { contains: accountNo }
            }
            if (client && client.code == 'merchant' || client.code == 'agent') {
                options.where.state = BankAccount.STATE.ACTIVE
            }


            let count = await BankAccount.count(options)
            options.skip = skip
            options.limit = limit

            let list = await BankAccount.find(options)

            if (Bank.cache) {
                list.forEach(ls => {
                    if (Bank.cache[ls.refBank] && Bank.cache[ls.refBank].logo) {
                        ls.logo = Config.data.AMAZONE_S3.subConfigs.LINK_URL.value + Bank.cache[ls.refBank].logo;
                        ls.bankName = Bank.cache[ls.refBank].name;
                    }

                })

            }
            for (let item of list) {
                if (item.status == 'linked') {
                    let rs = await restApi.request(
                        Config.data.BANK_CONFIGURATION.value + Config.data.BANK_CONFIGURATION.subConfigs.RVLOAN_ACCOUNT_INQUIRY.value,
                        null,
                        {
                            accountRefId: crypto.decrypt(item.accountNo)
                        }
                    )

                    item.loanInfo = rs.err == 0 ? rs.data : {}
                }
            }
            return res.ok({ data: list, count: count });
        } catch (err) {
            res.serverError({ message: err.message })
        }

    },


    checkGetBank: async (input) => {
        let { user, client } = input;
        let arr = [];
        let check = true;
        let services = Config.data && Config.data.SERVICE && Config.data.subConfigs && Config.data.subConfigs[`MOVE_MONEY_${client.toUpperCase()}`] 
        ? Config.data.subConfigs[`MOVE_MONEY_${client.toUpperCase()}`].value 
        : constant[[`MOVE_MONEY_${client.toUpperCase()}`]]
        let permissions = await ClientPermission.find({ action: services });
        if (permissions && permissions.length > 0) {
            arr = permissions.map(x => x.id);

        }
        let otps = {
            where: {
                client: client,
                or: [
                    { user: user.id },
                    { isDefault: true }

                ]
            }
        }
        if (user.isSubMerchant) {
            otps.where.code = user.roles
        }
        let listRole = await ClientRole.find(otps).select(['code', 'permissions']);
        for (let i = 0; i < arr.length; i++) {
            let check = listRole.includes(item); {
                if (!check) {
                    break
                }
            }

        }
        return check;
    }


};

