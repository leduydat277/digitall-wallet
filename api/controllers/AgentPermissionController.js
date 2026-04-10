/**
 * AgentPermissionController
 *
 * @description :: Server-side logic for managing agentpermissions
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

module.exports = {
    createPermission: async (req, res) => {
        try {
            let { name, ctrl, actions, desc, type } = req.body;
            let { user, client } = req.info;

            if (!name || !ctrl || !actions || !desc || !type) return res.badRequest();

            let checkDuplicate = await AgentPermission.find({ 'or': [{ name: name }, { actions: actions, ctrl: ctrl }] }).limit(1)
            if (checkDuplicate && checkDuplicate.length > 0) return res.serverError(respCode.get(res, respCode.ERR_EXISTED_DATA))

            await AgentPermission.create({
                name, ctrl, actions, desc, type,
                createdBy: {
                    id: user.id, name: user.name, roles: user.roles, client: client.code
                }
            })

            return res.ok()
        } catch (err) {
            return res.serverError({ message: err.message })
        }
    },

    findPermissions: async (req, res) => {
        try {
            let { type, search, start, number } = req.body;
            start = start || 0;
            number = number || constant.NUM_LIST_ITEM;
            let db = AgentPermission.getDatastore().manager;
            let collection = db.collection(AgentPermission.tableName);
            let query = {}
            if (search) {
                query.$or = [{
                    name: { '$regex': new RegExp(search, 'i') },
                }, {
                    actions: { '$regex': new RegExp(search, 'i') },
                },
                {
                    ctrl: { '$regex': new RegExp(search, 'i') },
                }
                ]
            }

            if (type) {
                query.type = type;
            }

            let count = await collection.countDocuments(query);
            let permissions = await collection.find(query).skip(start).limit(number).sort({ _id: -1 }).toArray()
            for (let item of permissions) {
                item.id = item._id.toString()
                delete item._id
            }
            res.ok({ data: permissions, count: count });
        } catch (err) {
            return res.serverError();
        }


    },

    updatePermission: async (req, res) => {
        try {
            let { pid, name, ctrl, actions, desc, type } = req.body
            let { user, client } = req.info;
            if (!name || !ctrl || !actions || !desc || !type) return res.badRequest();
            if (!pid) return res.badRequest();

            let valueToSet = {
                name, ctrl, actions, desc, type,
                updatedBy: {
                    id: user.id, name: user.name, roles: user.roles, client: client.code
                }
            }

            Object.keys(valueToSet).forEach(key => { valueToSet[key] === null && delete valueToSet[key] })

            let checkDuplicate = await AgentPermission.find({ id: { '!=': pid }, 'or': [{ name: name }, { actions: actions, ctrl: ctrl }] }).limit(1)
            if (checkDuplicate && checkDuplicate.length > 0) return res.serverError(respCode.get(res, respCode.ERR_EXISTED_DATA))

            await AgentPermission.update({ id: pid }, valueToSet)

            return res.ok()
        } catch (err) {
            return res.serverError({ message: err.message })
        }
    },

    deletePermission: async (req, res) => {
        try {
            let { pid } = req.body;
            let { user, client } = req.info;
            if (!pid) return res.badRequest();
    
        
            await AgentPermission.update({ id: pid }).set({
                deletedBy: { id: user.id, name: user.name, roles: user.roles, client: client.code },
                deletedAt: new Date()
            });
    
    
            await AgentPermission.destroy({ id: pid });
    
            return res.ok();
        } catch (err) {
            return res.serverError({ message: err.message });
        }
    },

    agentFindPermissions: async (req, res) => {
        try {
            let { user } = req.info;
            let permissions = await AgentPermission.find({ type: [user.type, 'agent_merchant'] });
    
            return res.ok({ data: permissions });
        } catch (err) {
            return res.serverError({ message: err.message });
        }
    }
};

