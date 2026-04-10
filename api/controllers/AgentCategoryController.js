/**
 * AgentCategoryController
 *
 * @description :: Server-side logic for managing agentcategories
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

module.exports = {
    createAgentCategory: async (req, res) => {
        try {
            let { code, name, name_pt, name_tet, desc } = req.body;
            let { user, client } = req.info;

            if (!code || !name) return res.badRequest();

            let check = await AgentCategory.find({ code }).limit(1);
            if (check.length) return res.error(respCode.get(res, respCode.ERR_CODE_EXIST))

            check = await AgentCategory.find({ name }).limit(1);
            if (check.length) return res.error(respCode.get(res, respCode.ERR_NAME_EXIST))

            await AgentCategory.create({
                code: code,
                name: name,
                name_pt: name_pt,
                name_tet: name_tet,
                desc: desc || '',
                createdBy: {
                    id: user.id, name: user.name, roles: user.roles, client: client.code
                },
            })
            pubsub.publish('CATEGORY_CREATED');
            return res.ok()
        } catch (err) {
            log.logFile('AgentCategoryController', 'createCategory', err.message)
            return res.serverError()
        }
    },

    updateAgentCategory: async (req, res) => {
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

            let info = await AgentCategory.findOne({ id });
            if (!info) return res.notFound()

            let check = await AgentCategory.find({ id: { '!=': id }, code }).limit(1);
            if (check.length) return res.error(respCode.get(res, respCode.ERR_CODE_EXIST))
            check = await AgentCategory.find({ id: { '!=': id }, name }).limit(1);
            if (check.length) return res.error(respCode.get(res, respCode.ERR_NAME_EXIST))
            //
            await AgentCategory.update({ id: id }, valueToSet)
            pubsub.publish('CATEGORY_UPDATED')
            return res.ok()
        } catch (err) {
            log.logFile('AgentCategoryController', 'updateAgentCategory', err.message)
            return res.serverError()
        }
    },

    findCategories: async (req, res) => {
        let { search } = req.body
        try {
            let db = AgentCategory.getDatastore().manager;
            let collection = db.collection(AgentCategory.tableName);

            let query = {}

            if (search) {
                query.$or = [
                    { code: { '$regex': new RegExp(search, 'i') } },
                    { name: { '$regex': new RegExp(search, 'i') } },
                    { name_pt: { '$regex': new RegExp(search, 'i') } },
                    { name_tet: { '$regex': new RegExp(search, 'i') } }
                ]
            }

            let data = await collection.find(query).toArray()
            for (let item of data) {
                item.id = item._id.toString()
                delete item._id
            }

            return res.ok({ data })
        } catch (error) {
            return res.serverError({ message: err.message });
        }
    },

    deleteCategory: async (req, res) => {
        let { cid } = req.body;

        if (!cid) return res.invalidParams();

        let info = await AgentCategory.findOne({ id: cid });
        if (!info) return res.notFound();

        await AgentCategory.destroy({ id: cid })

        return res.ok()
    },

    getCategoryByClient: async (req, res) => {
        try {
            let { status } = req.body;
            let opts = {}
            if (status) {
                opts.status = status;
            }
            let data = await AgentCategory.find(opts).select(['id', 'code', 'name']);
            return res.ok({ data: data });
        } catch (err) {
            log.logFile('AgentCategoryController', 'getCategoryByClient', 'err...', err);
            return res.serverError();
        }
    },

    activeAgentCategory: async (req, res) => {
        try {
            let { cid } = req.body;
            let { user, client } = req.info;

            if (!cid) return res.invalidParams();

            let info = await AgentCategory.findOne({ id: cid });
            if (!info) return res.notFound();

            await AgentCategory.updateOne({ id: cid }, { status: 1, updatedBy: { id: user.id, name: user.name, roles: user.roles, client: client.code } })

            return res.ok()
        } catch (err) {
            return res.serverError()
        }
    },

    lockAgentCategory: async (req, res) => {
        try {
            let { cid } = req.body;
            let { user, client } = req.info;

            if (!cid) return res.invalidParams();

            let info = await AgentCategory.findOne({ id: cid });
            if (!info) return res.notFound();

            await AgentCategory.updateOne({ id: cid }, { status: 0, updatedBy: { id: user.id, name: user.name, roles: user.roles, client: client.code } })

            return res.ok()
        } catch (err) {
            return res.serverError()
        }
    }
};

