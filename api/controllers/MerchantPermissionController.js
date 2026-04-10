/**
 * MerchantPermissionController
 *
 * @description :: Server-side logic for managing agentpermissions
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

let self = module.exports = {
    findMerchantRoles: async (req, res) => {
        try {
            let roles = await ClientRole.find({ isDefault: true });
            res.ok({ data: roles });
        } catch (e) {
            return res.serverError();
        }
    },

    findPermissions: async (req, res) => {
        try {
            let { channel, search, start, number, languageDefault } = req.body;
            start = start || 0;
            number = number || constant.NUM_LIST_ITEM;
            languageDefault = languageDefault || 'en'
            let db = ClientPermission.getDatastore().manager;
            let collection = db.collection(ClientPermission.tableName);

            let query = {}
            if (search) {
                query.$or = [
                    {
                        [`name.${languageDefault}`]: { '$regex': new RegExp(search, 'i') },
                    }, {
                        action: { '$regex': new RegExp(search, 'i') },
                    },
                    {
                        ctrl: { '$regex': new RegExp(search, 'i') },
                    }
                ]
            }

            if (channel) {
                query.channel = channel;
            }

            let count = await collection.countDocuments(query)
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

    createPermission: async (req, res) => {
        try {
            let { name, ctrl, action, desc, channel, languageDefault } = req.body;
            let { user, client } = req.info;

            if (!name || !ctrl || !action || !channel || !languageDefault || !name[languageDefault]) return res.invalidParams();

            let checkDuplicate = await ClientPermission.find({
                'or': [
                    { [`name.${languageDefault}`]: name[languageDefault] },
                    { action: action, ctrl: ctrl }
                ]
            }).meta({ enableExperimentalDeepTargets: true }).limit(1)

            if (checkDuplicate && checkDuplicate.length > 0) return res.serverError(respCode.get(res, respCode.ERR_EXISTED_DATA))

            await ClientPermission.create({
                name, ctrl, action, desc, channel,
                createdBy: {
                    id: user.id, name: user.name, roles: user.roles, client: client.code
                }
            })

            return res.ok()
        } catch (err) {
            return res.serverError()
        }
    },

    updatePermission: async (req, res) => {
        try {
            let { pid, name, ctrl, action, desc, channel, languageDefault } = req.body
            let { user, client } = req.info;
            if (!name || !ctrl || !action || !channel || !languageDefault || !name[languageDefault]) return res.invalidParams();
            if (!pid) return res.badRequest();

            let valueToSet = {
                name, ctrl, action, desc, channel,
                updatedBy: {
                    id: user.id, name: user.name, roles: user.roles, client: client.code
                }
            }

            Object.keys(valueToSet).forEach(key => { valueToSet[key] === null && delete valueToSet[key] })

            let checkDuplicate = await ClientPermission.find({
                id: { '!=': pid }, 'or': [
                    { [`name.${languageDefault}`]: name[languageDefault] },
                    { action: action, ctrl: ctrl }
                ]
            }).limit(1).meta({ enableExperimentalDeepTargets: true })
            if (checkDuplicate && checkDuplicate.length > 0) return res.serverError(respCode.get(res, respCode.ERR_EXISTED_DATA))

            await ClientPermission.update({ id: pid }, valueToSet)

            return res.ok()
        } catch (err) {
            return res.serverError()
        }
    },

    deletePermission: async (req, res) => {
        let { pid } = req.body;
        let { user, client } = req.info;
        if (!pid) return res.badRequest();
    
        
        await ClientPermission.update({ id: pid }).set({
            deletedBy: { id: user.id, name: user.name, roles: user.roles, client: client.code },
            deletedAt: new Date()
        });
        await ClientPermission.destroy({ id: pid });
        return res.ok();
    },

    checkValidatePerms: async (value, channel) => {
        try {
            let permissionsByChannel = await ClientPermission.find({ channel: channel }).select(["id", "channel"]);
            let channelPerms = permissionsByChannel.map(obj => obj.id);
            // let notMatchData =  _.difference(value, channelPerms);
            let notMatchData = value.filter(d => !channelPerms.includes(d));
            console.log("notMatchData............" + channel + ":::", notMatchData);
            if (notMatchData.length > 0) {
                return "false";
            }
            return "true";
        } catch (error) {
            return res.serverError();
        }
    },

    updateMerchantRolePermission: async (req, res) => {
        let { pid, permissions, webPermissions } = req.body;
        let user = req.info.user;
        try {
            if (permissions && permissions.length > 0 && await self.checkValidatePerms(permissions, "mobile") === "false") {
                return res.badRequest({ "message": "Please check include invalid Mobile Permissions" });
            }

            if (webPermissions && webPermissions.length > 0 && await self.checkValidatePerms(webPermissions, "web") === "false") {
                return res.badRequest({ "message": "Please check include invalid Web Permissions" });
            }

            let valueToSet = {
                permissions,
                webPermissions,
                updatedBy: {
                    id: user.id,
                    name: user.name
                }
            };
            await ClientRole.update({ id: pid }, valueToSet);
            return res.ok({ err: 200, message: "Success." });
        } catch (e) {
            return res.serverError();
        }

    },

    getAllWebMerchantPermission: async (req, res) => {
        try {
            let data = await ClientPermission.find({ channel: 'web' }).select(['id', 'name']);

            return res.ok({ data });
        } catch (error) {
            return res.serverError();
        }
    }
}