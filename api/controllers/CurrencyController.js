/**
 * CurrencyController
 *
 * @description :: Server-side logic for managing currencies
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

module.exports = {
    createCurrency: async (req, res) => {
        try {
            let { code, name, glCode, exRate } = req.body;
            let officer = req.info.user;
    
            if (!code || !name || !exRate || !glCode) {
                return res.badRequest();
            }
    
            let oldCurrency = await Currency.findOne({ code });
            if (oldCurrency) {
                return res.error(respCode.get(res, respCode.ERR_EXISTED_DATA));
            }
    
            let currency = await Currency.create({
                code, name, glCode, exRate,
                createdBy: { id: officer.id, name: officer.name, roles: officer.roles }
            });
    

            pubsub.publish('CURRENCY_CREATED', { currency, createdBy: officer });
            res.ok({ data: currency });
    
        } catch (err) {
            console.error(err);
            res.serverError({ message: err.message });
        }
    },

    updateCurrency: async (req, res) => {
        let { cid, code, name, glCode, exRate } = req.body;
        let officer = req.info.user;

        if (!cid)
            return res.badRequest();

        let valueToSet = {
            name, glCode, exRate
        };
        await Currency.update({ id: cid, code }, valueToSet).then(rs => {
            pubsub.publish('CURRENCY_UPDATED', { currency: rs.length ? rs[0] : null, updatedBy: officer });
            res.ok();
        }, err => {
            res.serverError({ message: err.message });
        })
    },
    listCurrency: (req, res) => {
        Currency.find().then(rs => {
            res.ok({ data: rs })
        }, err => {
            res.serverError({ message: err.message });
        })
    },

    addCurrencyDefault: async (req, res) => {
        let { curId } = req.body;
    
        if (!curId) {
            return res.badRequest();
        }
    
        let valueToSet = { isDefault: true };
    
        try {
            let rs = await Currency.find({ isDefault: true });
    
            await Promise.all(
                rs.map(async (element) => {
                    if (element.id === curId) {
                        return res.ok();
                    }
                    await Currency.updateOne({ id: element.id }).set({ isDefault: false });
                })
            );
    
            let data = await Currency.updateOne({ id: curId }).set(valueToSet);
    
            pubsub.publish('CURRENCY_UPDATED', { currency: data });
    
            return res.ok();
        } catch (err) {
            return res.serverError({ message: err.message });
        }
    },


    listDefault: (req, res) => {
        Currency.findOne({ isDefault: true }).then(rs => {
            res.ok({ data: rs })
        }, err => {
            res.serverError({ message: err.message });
        })
    },

     
    findCurrencies: async (req, res) => {
        let { skip, limit, search } = req.body;
        skip = skip || 0;
        limit = limit || constant.NUM_LIST_ITEM;
        try {
            let db = Currency.getDatastore().manager;
            let collection = db.collection(Currency.tableName);
    
            let options = {};
            if (search) {
                options.$or = [
                    { code: { '$regex': new RegExp(search, 'i') } },
                    { name: { '$regex': new RegExp(search, 'i') } },
                    { glCode: { '$regex': new RegExp(search, 'i') } },
                ]
            }
    
            let count = await collection.countDocuments(options)
            let data = await collection.find(options).skip(skip).limit(limit).sort({ status: -1 }).toArray()
            for (let item of data) {
                item.id = item._id.toString()
                delete item._id
            }
    
            return res.ok({ data: data, count: count });
        } catch (error) {
            return res.serverError({ message: err.message });
        }
    },

    activeCurrency: async (req, res) => {
        try {
            let { cid, code, note } = req.body;
            let officer = req.info.user
            if (!cid || !code)
                return req.badRequest()

            let currency = await Currency.findOne({ id: cid })
            if (!currency) return res.notFound()

            let valueToSet = {
                status: constant.STATUS_INT.ACTIVE,
                statusChangedAt: new Date(),
                activatedBy: {
                    id: officer.id, name: officer.name, roles: officer.roles
                }, note
            }

            await Currency.update({ id: cid }, valueToSet)
            return res.ok()
        } catch (e) {
            return res.serverError()
        }
    },

    lockCurrency: async (req, res) => {
        try {
            let { cid, code, note } = req.body;
            let officer = req.info.user
            if (!cid || !code)
                return req.badRequest()

            let currency = await Currency.findOne({ id: cid })
            if (!currency) return res.notFound()

            if (currency.isDefault) return res.error({ message: 'Cannot lock this currency because of default!' })

            let valueToSet = {
                status: constant.STATUS_INT.INACTIVE,
                statusChangedAt: new Date(),
                lockedBy: {
                    id: officer.id, name: officer.name, roles: officer.roles
                }, note
            }

            await Currency.update({ id: cid }, valueToSet)
            return res.ok()
        } catch (e) {
            return res.serverError()
        }
    },

    deleteCurrency: async (req, res) => {
        try {
            let { cid } = req.body;
            let { user, client } = req.info;
            if (!cid)
                return res.badRequest();

            let currency = await Currency.findOne({ id: cid })
            if (!currency) return res.notFound()

            if (currency.isDefault) return res.error({ message: 'Cannot delete this currency because of default!' })
            let rs =  await Currency.delete({ id: cid }, {
                deletedBy: { id: user.id, name: user.name, roles: user.roles, client: client.code },
                deletedAt: new Date()
            })
            pubsub.publish('CURRENCY_DELETED', { currency: rs.length ? rs[0] : null, deletedBy: user });

            return res.ok()
        } catch (error) {
            return res.serverError()
        }
    },

    getListCurrencyActive: (req, res) => {
        Currency.find({
            where: {
                status: constant.STATUS_INT.ACTIVE,
            },
            select: ['id', 'code', 'name']
        }).then(rs => {
            return res.ok({
                data: rs
            })

        })
    },
    listCurrencyActive: (req, res) => {
        Currency.find({ status: 1 }).then(rs => {
            res.ok({ data: rs })
        }, err => {
            res.serverError({ message: err.message })
        })
    },


    importCurrency: (req, res) => {
        Currency.importCurrency().then(rs => {
            return res.json(rs)
        })
    },

    

};

