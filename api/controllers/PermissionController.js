/**
 * PermissionController
 *
 * @description :: Server-side logic for managing permissions
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

let self = module.exports = {
    createPermission: async (req, res) => {
        try {
            let { name, ctrl, action, desc, ctg } = req.body;
            let { user, client } = req.info;

            if (!name || !ctrl || !action)
                return res.invalidParams();
            ctg = ctg || 'cli';
            ctrl = ctrl != ctrl.toLowerCase() ? ctrl.toLowerCase() : ctrl;
            action = action != action.toLowerCase() ? action.toLowerCase() : action;
            let checkDuplicate = await Permission.find({
                'or': [{ name: name }, { action: action, ctrl: ctrl }]
            });
            if (checkDuplicate.length > 0) {
                return res.json(respCode.ERR_EXISTED_DATA);
            }

            let rs = await Permission.create({
                name,
                ctrl,
                action,
                desc: desc ? desc : '', ctg,
                createdBy: {
                    id: user.id, name: user.name, roles: user.roles, client: client.code
                }
            });
            return res.ok();

        } catch (err) {
            log.logFile('PermissionController', 'createPermission', err.stack);
            return res.serverError();

        }
    },

    findAllPermissions: async (req, res) => {
        let permissions = []
        try {
            permissions = await Permission.find().meta({ enableExperimentalDeepTargets: true });
            return res.ok({ data: permissions });
        } catch (e) {
            return res.serverError()
        }




    },

    // for Btn Permissions
    getPermissionIdList: async (res, params) => {
        try {
            let search = params.search;
            let actions = [];
            if (search.includes(",")) {
                actions = search.split(',');
            } else {
                actions.push(search);
            }

            let filterPermissions = await Permission.find({ action: actions, ctrl: params.ctrl }).select(['id', 'action']);
            return res.ok({ filterPermissions });
        } catch (err) {
            log.logFile('PermissionController', 'getPermissionIdList', err.stack);
            return res.serverError();

        }
    },

    getRolePermissionIdList: async (req, res) => {
        try {
            let { roles } = req.body;
            if (!roles) {
                return res.invalidParams();
            }
            let rolePermissions = await UserRole.find({ code: roles }).select('permissions');
            let rolePermissionList = [];
            rolePermissions.map(obj => {
                rolePermissionList = rolePermissionList.concat(obj.permissions);
            })
            rolePermissionList = rolePermissionList.filter((item, index) => { return rolePermissionList.indexOf(item) === index });
            return res.ok({ data: rolePermissionList });
        } catch (err) {
            log.logFile('PermissionController', 'getRolePermissionIdList', err.stack);
            return res.serverError();

        }

    },


    findPermissions: async (req, res) => {
        try {
            let { skip, limit, search, roles, ctrl } = req.body;

            // for Btn Permissions
            if (search && ctrl && roles) {
                let params = { search, roles, ctrl };
                return await self.getPermissionIdList(res, params);
            }
            skip = skip || 0;
            limit = limit || constant.NUM_LIST_ITEM;
            let db = Permission.getDatastore().manager;
            let collection = db.collection(Permission.tableName);
            let query = {}

            if (search) {
                query.$or = [
                    { name: { $regex: new RegExp(search, 'i')} },
                    { ctrl: { $regex: new RegExp(search, 'i')} },
                    { action: { $regex: new RegExp(search, 'i')} },
                    { desc: { $regex: new RegExp(search, 'i')} },
                    { ctg: { $regex: new RegExp(search, 'i')} },
                ]
            }

            let total = await collection.countDocuments(query)
            let permissions = await collection.find(query).skip(skip).limit(limit).sort({ _id: -1 }).toArray()
            for(let item of permissions) {
                item.id = item._id.toString()
                delete item._id
            }
            return res.ok({ total, data: permissions })
        } catch (e) {
            log.logFile('PermissionController', 'findPermissions', e.stack);
            return res.serverError()
        }
    },

    updatePermission: async (req, res) => {
        try {
            let { pid, name, ctrl, action, desc, ctg } = req.body
            let { user, client } = req.info;

            if (!pid || !name || !ctrl || !action) {
                return res.invalidParams();
            }
            ctrl = ctrl != ctrl.toLowerCase() ? ctrl.toLowerCase() : ctrl;
            action = action != action.toLowerCase() ? action.toLowerCase() : action;
            let valueToSet = {
                name,
                ctrl,
                action,
                desc, ctg,
                updatedBy: {
                    id: user.id, name: user.name, roles: user.roles, client: client.code
                }
            }
            let checkDuplicate = await Permission.find({
                id: { '!=': pid },
                'or': [{ name: name }, { action: action, ctrl: ctrl }]
            });
            if (checkDuplicate.length > 0) {
                return res.json(respCode.ERR_EXISTED_DATA);
            }

            Object.keys(valueToSet).forEach(key => { valueToSet[key] === null && delete valueToSet[key] })

            let rs = await Permission.update({ id: pid }, valueToSet);
            return res.ok();

        } catch (err) {
            log.logFile('PermissionController', 'updatePermission', err.stack);
            return res.serverError();

        }
    },

    deletePermission: async (req, res) => {
        try {
            let { pid } = req.body;
            let { user, client } = req.info;
            if (!pid)
                return res.badRequest();

            await Permission.delete({ id: pid }, {
                deletedBy: { id: user.id, name: user.name, roles: user.roles, client: client.code },
                deletedAt: new Date()
            })
            return res.ok();

        } catch (err) {
            log.logFile('PermissionController', 'deletePermission', err.stack);
            return res.serverError();

        }
    },

    
    clientFindPermissions: async (req, res) => {
        try {
            let permissions = await Permission.find({
                where: {
                    ctg: 'cli', client: 'officer'
                }, select: Permission.PUBLIC_FIELDS
            })
            res.ok({ data: permissions });
        } catch (err) {
            log.logFile('PermissionController', 'clientFindPermissions', err.stack);
            return res.serverError();

        }

    },
};

