/**
 * DiscountController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */

module.exports = {
    createDiscount: async (req, res) => {
        try {
            let { name, tiers, glTarget, currency, desc } = req.body;
            let officer = req.info.user;

            if (!name || !glTarget || !currency || tiers.length == 0)
                return res.invalidParams();
            try {

                for (let i = 0; i < tiers.length; i++) {

                    if (!tiers[i].type || !tiers[i].condition || !tiers[i].debit || !tiers[i].credit) {
                        return res.invalidParams();

                    }
                    else if (tiers[i].type && tiers[i].type == Discount.TYPE.STANDARD) {
                        if (((tiers[i].debit.percentage == null || tiers[i].debit.percentage == undefined || isNaN(tiers[i].debit.percentage)) && tiers[i].credit.percentage) || tiers[i].debit.fixed == null || isNaN(tiers[i].debit.fixed) || isNaN(tiers[i].credit.fixed) || tiers[i].credit.fixed == null || tiers[i].debit.fixed == undefined || tiers[i].credit.fixed == undefined || (tiers[i].credit.max && isNaN(tiers[i].credit.max)) || (tiers[i].debit.max && isNaN(tiers[i].debit.max))) {
                            return res.invalidParams();

                        }
                        tiers[i].credit.value = Config.data.TIERES_FOMULAR.value;
                        tiers[i].debit.value = Config.data.TIERES_FOMULAR.value;

                    }

                    else if (tiers[i].type && tiers[i].type == Discount.TYPE.ADVANCE) {
                        if (tiers[i].debit.max && isNaN(tiers[i].debit.max) || (tiers[i].credit.max && isNaN(tiers[i].credit.max))) {
                            return res.invalidParams();

                        }
                    }

                    else if (tiers[i].type && tiers[i].type == Discount.TYPE.EXTERNAL) {
                        tiers[i] = {
                            type: tiers[i].type,
                            condition: tiers[i].condition,
                            debit: {
                                url: tiers[i].debit.url ? tiers[i].debit.url : "",
                                params: tiers[i].debit.params ? tiers[i].debit.params : "",
                            },
                            credit: {
                                url: tiers[i].credit.url ? tiers[i].credit.url : "",
                                params: tiers[i].credit.params ? tiers[i].credit.params : "",
                            }

                        }
                    }
                    else return res.invalidParams();
                }

            } catch (err) {
                log.logFile('DiscountController', 'createDiscount', err.stack);
                return res.invalidParams();
            }

            let code = await common.createCode('discount', Config.data.LEN_CODE && Config.data.LEN_CODE.subConfigs.DISCOUNT ? Config.data.LEN_CODE.subConfigs.DISCOUNT.value : constant.LEN_CODE);

            await Discount.create({
                code, name, currency, glTarget, tiers, desc,
                createdBy: {
                    id: officer.id, name: officer.name, roles: officer.roles
                },
                updatedBy: {
                    id: officer.id, name: officer.name, roles: officer.roles
                },
            });
            return res.ok();
        } catch (err) {
            log.logFile('DiscountController', 'createDiscount', err.stack);
            return res.serverError();

        }

    },


    updateDiscount: async (req, res) => {
        let { id, code, name, tiers, glTarget, currency, desc } = req.body;
        let officer = req.info.user;

        if (!id || !code || !name || !glTarget || !currency || tiers.length == 0)
            return res.invalidParams();
        try {
            for (let i = 0; i < tiers.length; i++) {
                if (!tiers[i].type || !tiers[i].condition || !tiers[i].debit || !tiers[i].credit) {
                    return res.invalidParams();

                }
                else if (tiers[i].type && tiers[i].type == Discount.TYPE.STANDARD) {
                    if (((tiers[i].debit.percentage == null || tiers[i].debit.percentage == undefined || isNaN(tiers[i].debit.percentage)) && tiers[i].credit.percentage) || tiers[i].debit.fixed == null || isNaN(tiers[i].debit.fixed) || isNaN(tiers[i].credit.fixed) || tiers[i].credit.fixed == null || tiers[i].debit.fixed == undefined || tiers[i].credit.fixed == undefined || (tiers[i].credit.max && isNaN(tiers[i].credit.max)) || (tiers[i].debit.max && isNaN(tiers[i].debit.max))) {
                        return res.invalidParams();

                    }
                    tiers[i].credit.value = Config.data.TIERES_FOMULAR.value;
                    tiers[i].debit.value = Config.data.TIERES_FOMULAR.value;

                }

                else if (tiers[i].type && tiers[i].type == Discount.TYPE.ADVANCE) {
                    if (tiers[i].debit.max && isNaN(tiers[i].debit.max) || (tiers[i].credit.max && isNaN(tiers[i].credit.max))) {
                        return res.invalidParams();

                    }
                }
                else if (tiers[i].type && tiers[i].type == Discount.TYPE.EXTERNAL) {
                    tiers[i] = {
                        type: tiers[i].type,
                        condition: tiers[i].condition,
                        debit: {
                            url: tiers[i].debit.url ? tiers[i].debit.url : "",
                            params: tiers[i].debit.params ? tiers[i].debit.params : "",
                        },
                        credit: {
                            url: tiers[i].credit.url ? tiers[i].credit.url : "",
                            params: tiers[i].credit.params ? tiers[i].credit.params : "",
                        }

                    }
                }
                else
                    return res.invalidParams();

            }

        } catch (err) {
            log.logFile('DiscountController', 'updateDiscount', err.stack);
            return res.serverError()
        }


        try {
            let valueToSet = {
                name, tiers, glTarget, currency, desc,
                updatedBy: {
                    id: officer.id, name: officer.name, roles: officer.roles
                }
            }
            Object.keys(valueToSet).forEach(key => { valueToSet[key] === null && delete valueToSet[key] });
            let rs = await Discount.update({ id: id, code }, valueToSet);
            return res.ok({ data: rs });

        } catch (err) {
            log.logFile('DiscountController', 'updateDiscount', err.stack);
            return res.serverError();

        }
    },


    findDiscount: async (req, res) => {
        try {
            let { search, start, number } = req.body;
            let skip = start || 0;
            let limit = number || constant.NUM_LIST_ITEM;
            let db = Discount.getDatastore().manager;
            let collection = db.collection(Discount.tableName);

            let options = {};
            if (search) {
                options.$or = [{
                    name: { '$regex': new RegExp(search, 'i') }
                }, {
                    code: { '$regex': new RegExp(search, 'i') }
                }]
            }
            let total = await collection.countDocuments(options);
            let discounts = await collection.find(options).skip(skip).limit(limit).sort({ _id: -1 }).toArray();
            for (let item of discounts) {
                item.id = item._id.toString()
                delete item._id
            }
            return res.ok({ data: discounts, total: total });
        } catch (err) {
            log.logFile('DiscountController', 'findDiscounts', err.stack);
            return res.serverError();
        }
    },
    activateDiscount: async (req, res) => {
        try {
            let { fid, code, note } = req.body;
            let officer = req.info.user;

            if (!fid || !code)
                return res.badRequest();

            let valueToSet = {
                status: constant.STATUS_INT.ACTIVE,
                statusChangedAt: new Date(),
                actedBy: {
                    id: officer.id, name: officer.name, roles: officer.roles
                }
            }
            if (note)
                valueToSet.note = note;
            await Discount.update({ id: fid, code }, valueToSet);
            return res.ok();

        } catch (err) {
            log.logFile('DiscountController', 'activateDiscount', err.stack);
            return res.serverError();

        }
    },

    lockDiscount: async (req, res) => {
        try {
            let { fid, code, note } = req.body;
            let officer = req.info.user;

            if (!fid || !code)
                return res.badRequest();

            let valueToSet = {
                status: constant.STATUS_INT.INACTIVE,
                statusChangedAt: new Date(),
                lockedBy: {
                    id: officer.id, name: officer.name, roles: officer.roles
                }
            }
            if (note)
                valueToSet.note = note;
            await Discount.update({ id: fid, code }, valueToSet);
            return res.ok();

        } catch (err) {
            log.logFile('DiscountController', 'lockDiscount', err.stack);
            return res.serverError();

        }
    },

    deleteDiscount: async (req, res) => {
        try {
            let { fid } = req.body;
            let { user, client } = req.info;

            if (!fid)
                return res.badRequest();

            let discount = await Discount.findOne({ id: fid })
            if (!discount) return res.notFound();

            if (discount.status === constant.STATUS_INT.ACTIVE) return res.error({ message: 'Cannot delete this discount!' })

            await Discount.delete({ id: fid }, {
                deletedBy: { id: user.id, name: user.name, roles: user.roles, client: client.code },
                deletedAt: new Date()
            });
            return res.ok();
        } catch (err) {
            log.logFile('DiscountController', 'lockDiscount', err.stack);
            return res.serverError();

        }
    }
};
