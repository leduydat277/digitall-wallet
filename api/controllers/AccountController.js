/**
 * AccountController
 *
 * @description :: Server-side logic for managing accounts
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

module.exports = {

    createCOAAccount: async (req, res) => {
        let { code, name, type, desc, level, parent } = req.body;
        let { user, client } = req.info;

        try {
            if (!code || !name || !type)
                return res.badRequest();

            let account = await Account.findOne({ code: code, currency: Config.data.LOCAL_CURRENCY.value || "USD" })
            if (account) return res.error(respCode.get(res, respCode.ERR_EXISTED_DATA));

            let accountCreated = await Account.create({
                code, name, type, level, parent, desc: desc || '',
                currency: Config.data.LOCAL_CURRENCY.value || "USD",
                createdBy: {
                    id: user.id, name: user.name, roles: user.roles
                }
            })
            pubsub.publish('ACCOUNT_CREATED', { account: accountCreated, createdBy: user });
            return res.ok({ data: accountCreated });


        } catch (err) {
            return res.serverError({ message: err.message });

        }

    },

    findCOAAccounts: async (req, res) => {
        try {
            let { search, currency, skip, limit } = req.body;
    
            skip = skip || 0;
            limit = limit || constant.NUM_LIST_ITEM;
            let db = Account.getDatastore().manager;
            let collection = db.collection(Account.tableName);

            let objCriteria = {
                currency: Config.data.LOCAL_CURRENCY.value || "USD",
            }
            if (search) {
                objCriteria.$or = [
                    { name: { $regex: new RegExp(search, 'i') } },
                    { code: { $regex: new RegExp(search, 'i') } },
                    { type: { $regex: new RegExp(search, 'i') } },
                    { level: { $regex: new RegExp(search, 'i') } },
                ];
            }

            if (currency) {
                objCriteria.currency = currency
            }
            objCriteria.parent = "";

            let total = await collection.countDocuments(objCriteria);

            if (total < 1) {
                delete objCriteria.parent;
                total = await collection.countDocuments(objCriteria);

            }

            let accounts = await collection.find(objCriteria).sort({ code: 1 }).toArray();
            for (let item of accounts) {
                item.id = item._id.toString()
                delete item._id
            }
            let rs = [];
            if (total > 0) {
                let promises = accounts.map(async (objAccount) => {
                    let criteria = { parent: objAccount.code, currency: Config.data.LOCAL_CURRENCY.value || "USD" };
                    // objAccount.balance =  await Account.sum('balance', criteria);
                    objAccount.childAccounts = await Account.find(criteria).sort('code ASC');
                    if (objAccount.childAccounts.length > 0) {
                        objAccount.balance = await objAccount.childAccounts.reduce((balance, obj) => { return balance + obj.balance; }, 0);
                    } else {
                        objAccount.balance = objAccount.balance;
                    }
                    return objAccount;
                })

                rs = await Promise.all(promises);
            }
            return res.ok({ data: rs, total: total })
        } catch (err) {
            return res.serverError({ message: err.message });
        }



    },

    updateCOAAccount: async (req, res) => {
        let { id, code, name, type, level, desc, parent } = req.body;
        let { user } = req.info;

        if (!id || !code)
            return res.badRequest();

        let valueToSet = {
            code, name, type, desc, level, parent,
            currency: Config.data.LOCAL_CURRENCY.value || "USD",
            updatedBy: {
                id: user.id, name: user.name, roles: user.roles
            }
        }

        Object.keys(valueToSet).forEach(key => { valueToSet[key] === null && delete valueToSet[key] });
        let account = await Account.findOne({ id: { '!=': id }, code: code, currency: Config.data.LOCAL_CURRENCY.value || "USD" })
        if (account) return res.error(respCode.get(res, respCode.ERR_EXISTED_DATA));

        Account.update({ id: id }, valueToSet).then(rs => {
            pubsub.publish('ACCOUNT_UPDATED', { account: rs.length ? rs[0] : null, updatedBy: user });
            res.ok();
        }, err => {
            res.serverError({ message: err.message });
        })
    },

    deleteCOAAccount: (req, res) => {
        let { aid } = req.body;
        let { user } = req.info;

        if (!aid)
            return res.badRequest();

        Account.delete({ id: aid }, {
            deletedBy: {
                id: user.id, name: user.name, roles: user.roles
            },
            deletedAt: new Date(),
        }).then(rs => {
            pubsub.publish('ACCOUNT_DELETED', { account: rs.length ? rs[0] : null, deletedBy: user });
            res.ok();
        }, err => {
            res.serverError({ message: err.message });
        })
    },

    /**
     * find all currency account
     */
    findAccounts: async (req, res) => {
        try {
            let options = {
                where: {
                    parent: { '!=': null },
                    parent: { '!=': '' },
                    currency: Config.data.LOCAL_CURRENCY.value || "USD"
                }
            }
            let account = await Account.find(options);
            return res.ok({
                data: account
            })
        } catch (err) {
            res.serverError({ message: err.message });

        }

    }
};

