/**
 * MerchantCategoryController
 *
 * @description :: Server-side logic for managing Merchantcategories
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

module.exports = {
    findMerchantCategory: async (req, res) => {
        let { skip, limit, search, status } = req.body;
        skip = skip || 0;
        limit = limit || constant.NUM_LIST_ITEM;

        try {
            let db = MerchantCategory.getDatastore().manager;
            let collection = db.collection(MerchantCategory.tableName);

            let options = {};

            if (search) {
                options.$or = [
                    { code: { '$regex': new RegExp(search, 'i') } },
                    { name: { '$regex': new RegExp(search, 'i') } },
                    { name_pt: { '$regex': new RegExp(search, 'i') } },
                    { name_tet: { '$regex': new RegExp(search, 'i') } },
                    { ['createdBy.name']: { '$regex': new RegExp(search, 'i') } },
                    { ['updatedBy.name']: { '$regex': new RegExp(search, 'i') } },
                ]
            }
            if (status)
                options.status = status;

            let count = await collection.countDocuments(options)
            let objMerchantCategory = await collection.find(options).skip(skip).limit(limit).sort({ _id: -1 }).toArray()
            for (let item of objMerchantCategory) {
                item.id = item._id.toString()
                delete item._id
            }
            return res.ok({ data: objMerchantCategory, count: count });
        } catch (error) {
            return res.serverError({ message: err.message });
        }

    },

    createMerchantCategory: async (req, res) => {
        try {
            let { code, name, name_pt, name_tet, desc } = req.body;
            if (!code || !name) {
                return res.badRequest();
            }
            let { user, client } = req.info;

            let check = await MerchantCategory.find({ code }).limit(1);
            if (check.length) return res.error(respCode.get(res, respCode.ERR_CODE_EXIST))

            check = await MerchantCategory.find({ name }).limit(1);
            if (check.length) return res.error(respCode.get(res, respCode.ERR_NAME_EXIST))

            await MerchantCategory.create({
                code: code,
                name: name,
                name_pt: name_pt,
                name_tet: name_tet,
                desc: desc || '',
                createdBy: {
                    id: user.id, name: user.name, roles: user.roles, client: client.code
                },
            })
            pubsub.publish('MERCHANTCATEGORY_CREATED');
            return res.ok()
        } catch (err) {
            log.logFile('MerchantCategoryController', 'createMerchantCategory', err.message)
            return res.serverError({ message: err.message })
        }
    },

    lockMerchantCategory: async (req, res) => {
        try {
            let { sid } = req.body;
            let officer = req.info.user;

            if (!sid)
                return res.badRequest();

            let lockedBy = { id: officer.id, name: officer.name, roles: officer.roles };
            let valueToSet = {
                status: 0,
                lockedBy: lockedBy,
                statusChangedAt: new Date(),
            }

            Object.keys(valueToSet).forEach(key => { (valueToSet[key] === null) && delete valueToSet[key] });

            let old = await MerchantCategory.find({ id: sid }).limit(1)
            if (old && old.length == 0) return res.serverError(respCode.get(res, respCode.NOT_FOUND))
            let updated = await MerchantCategory.update({ id: sid }, valueToSet)
            pubsub.publish('MERCHANTCATEGORY_LOCKED', { service: updated[0] })
            return res.ok({ data: updated[0] });
        } catch (err) {
            log.logFile('MerchantCategoryController', 'lockMerchantCategory', err.message)
            return res.serverError({ message: err.message })
        }
    },


    activeMerchantCategory: async (req, res) => {
        try {
            let { sid } = req.body;
            let officer = req.info.user;

            if (!sid)
                return res.badRequest();

            let activatedBy = { id: officer.id, name: officer.name, roles: officer.roles };
            let valueToSet = {
                status: 1,
                activatedBy: activatedBy,
                statusChangedAt: new Date(),
            }

            Object.keys(valueToSet).forEach(key => { (valueToSet[key] === null) && delete valueToSet[key] });

            let old = await MerchantCategory.find({ id: sid }).limit(1)
            if (old && old.length == 0) return res.serverError(respCode.get(res, respCode.NOT_FOUND))
            let updated = await MerchantCategory.update({ id: sid }, valueToSet)
            pubsub.publish('MERCHANTCATEGORY_ACTIVATED', { service: updated[0] })
            return res.ok({ data: updated[0] })
        } catch (err) {
            log.logFile('MerchantCategoryController', 'activeMerchantCategory', err.message)
            return res.serverError({ message: err.message })
        }
    },

    updateMerchantCategory: async (req, res) => {
        try {
            let { id, code, name, name_pt, name_tet, desc } = req.body;
            let { user, client } = req.info;


            if (!id && !code && !name) return res.invalidParams();

            let valueToSet = {
                code: code,
                name: name,
                name_pt: name_pt,
                name_tet: name_tet,
                desc: desc || '',
                updatedBy: { id: user.id, name: user.name, roles: user.roles, client: client.code }
            }

            Object.keys(valueToSet).forEach(key => { valueToSet[key] === null && delete valueToSet[key] });

            let info = await MerchantCategory.findOne({ id });
            if (!info) return res.notFound()

            let check = await MerchantCategory.find({ id: { '!=': id }, code }).limit(1);
            if (check.length) return res.error(respCode.get(res, respCode.ERR_CODE_EXIST))
            check = await MerchantCategory.find({ id: { '!=': id }, name }).limit(1);
            if (check.length) return res.error(respCode.get(res, respCode.ERR_NAME_EXIST))
            let updated = await MerchantCategory.update({ id: id }, valueToSet)
            pubsub.publish('MERCHANTCATEGORY_UPDATED', { service: updated[0] })
            return res.ok()
        } catch (err) {
            log.logFile('MerchantCategoryController', 'updateMerchantCategory', err.message)
            return res.serverError({ message: err.message })
        }
    },

    deleteMerchantCategory: async (req, res) => {
        let { id } = req.body;
        if (!id) return res.invalidParams()
        try {
            let info = await MerchantCategory.findOne({ id });
            if (!info) return res.notFound();

            await MerchantCategory.destroy({ id })

            return res.ok()
        } catch (err) {
            return res.serverError();
        }
    },

    getCategoryByClient: async (req, res) => {
        try {
            let { status } = req.body;
            let opts = {
            }
            if (status) {
                opts.status = status;
            }
            let data = await MerchantCategory.find(opts).select(['id', 'code', 'name']);
            return res.ok({ data: data });
        } catch (err) {
            log.logFile('MerchantCategoryController', 'getCategoryByClient', 'err...', err);
            return res.serverError();

        }


    },


};

