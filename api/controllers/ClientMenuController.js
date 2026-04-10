/**
 * ClientMenuController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */

module.exports = {

    createClientMenu: async (req, res) => {
        try {
            let { name, icon, clientTarget, permissions, parent, route, priority, languageDefault } = req.body;
            let { user, client } = req.info;
            languageDefault = languageDefault || 'en';

            if (!name || !name[languageDefault] || !clientTarget || ['merchant', 'agent'].indexOf(clientTarget) === -1) return res.invalidParams();

            let check = await ClientMenu.find({ [`name.${languageDefault}`]: name[languageDefault] }).meta({ enableExperimentalDeepTargets: true }).limit(1);
            if (check.length) return res.serverError(respCode.get(res, respCode.ERR_EXISTED_DATA));

            await ClientMenu.create({
                name, icon, clientTarget, permissions, parent, route,
                priority, createdBy: { id: user.id, name: user.name, roles: user.roles, client: client.code }
            })

            return res.ok();
        } catch (error) {
            return res.serverError();
        }
    },


    updateClientMenu: async (req, res) => {
        try {
            let { id, name, icon, clientTarget, permissions, parent, route, priority, languageDefault } = req.body;
            let { user, client } = req.info;
            languageDefault = languageDefault || 'en';

            if (!id || !name || !name[languageDefault] || !clientTarget || ['merchant', 'agent'].indexOf(clientTarget) === -1) return res.invalidParams();

            let info = await ClientMenu.findOne({ id });
            if (!info) return res.notFound();

            let check = await ClientMenu.find({ id: { '!=': id }, [`name.${languageDefault}`]: name[languageDefault] }).meta({ enableExperimentalDeepTargets: true }).limit(1);
            if (check.length) return res.serverError(respCode.get(res, respCode.ERR_EXISTED_DATA));

            await ClientMenu.updateOne({ id }).set({
                name, icon, clientTarget, permissions, parent, route,
                priority, updatedBy: { id: user.id, name: user.name, roles: user.roles, client: client.code }
            })

            return res.ok();
        } catch (error) {
            return res.serverError();
        }
    },

    findClientMenu: async (req, res) => {
        try {
            let { skip, limit, parent, name, createdBy, updatedBy, languageDefault } = req.body;
            skip = skip || 0;
            limit = limit || 10;
            languageDefault = languageDefault || 'en';
            let db = ClientMenu.getDatastore().manager;
            let collection = db.collection(ClientMenu.tableName);

            let query = { clientTarget: 'merchant' }

            if (parent) query.parent = parent
            if (name) query[`name.${languageDefault}`] = { '$regex': new RegExp(name, 'i') }
            if (createdBy) query['createdBy.name'] = { '$regex': new RegExp(createdBy, 'i') }
            if (updatedBy) query['updatedBy.name'] = { '$regex': new RegExp(updatedBy, 'i') }

            let total = await collection.countDocuments(query)
            let data = await collection.find(query).skip(skip).limit(limit).sort({ _id: -1 }).toArray()
            for (let item of data) {
                item.id = item._id.toString()
                delete item._id
            }

            return res.ok({ total, data });
        } catch (error) {
            return res.serverError();
        }
    },

    adminGetAllClientMenu: async (req, res) => {
        try {
            let { clientTarget, select } = req.body, query = { where: {} };

            if (clientTarget) query.where.clientTarget = clientTarget;
            if (!select) select = ['id', 'name']

            let data = await ClientMenu.find(query).select(select);

            return res.ok({ data });
        } catch (error) {
            return res.serverError();
        }
    },

    deleteClientMenu: async (req, res) => {
        try {
            let { id } = req.body;
            if (!id) return res.invalidParams();

            let info = await ClientMenu.findOne({ id });
            if (!info) return res.notFound();

            await ClientMenu.destroy({ id });

            return res.ok();
        } catch (error) {
            return res.serverError();
        }
    },

    activeClientMenu: async (req, res) => {
        try {
            let { id } = req.body;
            if (!id) return res.invalidParams();
            let { user, client } = req.info;

            let info = await ClientMenu.findOne({ id });
            if (!info) return res.notFound();

            await ClientMenu.updateOne({ id }).set({ status: 'active', updatedBy: { id: user.id, name: user.name, roles: user.roles, client: client.code } });

            return res.ok();
        } catch (error) {
            return res.serverError();
        }
    },

    inactiveClientMenu: async (req, res) => {
        try {
            let { id } = req.body;
            if (!id) return res.invalidParams();
            let { user, client } = req.info;

            let info = await ClientMenu.findOne({ id });
            if (!info) return res.notFound();

            await ClientMenu.updateOne({ id }).set({ status: 'inactive', updatedBy: { id: user.id, name: user.name, roles: user.roles, client: client.code } });

            return res.ok();
        } catch (error) {
            return res.serverError();
        }
    }
};

