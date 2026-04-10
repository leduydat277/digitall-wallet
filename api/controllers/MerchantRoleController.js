/**
 * MerchantRoleController
 *
 * @description :: Server-side logic for managing agentpermissions
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

let self = module.exports = {
    createMerchantRole: async (req, res) => {
        try {
            let { code, name, desc, ctg } = req.body;
            let { user, client } = req.info;

            code = common.removeSpecialCharacters(code);

            if (!code || !name)
                return res.badRequest();

            let checkDuplicate = await ClientRole.find({ 'or': [{ code: code }, { name: name }] });
            if (checkDuplicate.length > 0) {
                return res.json(respCode.ERR_EXISTED_DATA);
            }

            await ClientRole.create({
                code, name,
                desc: desc || '',
                permissions: [],
                webPermissions: [],
                ctg: ctg || 'cli',
                user: "defaultNull",
                isDefault: true,
                client: "merchant",
                createdBy: {
                    id: user.id, name: user.name, roles: user.roles, client: client.code
                }
            })
            res.ok()
        } catch (err) {
            res.serverError({ message: err.message });

        }
    },

    updateMerchantRole: async (req, res) => {
        try {
            let { rid, code, name, desc, ctg } = req.body;
            let { user, client } = req.info;

            if (!rid)
                return res.badRequest();


            let checkDuplicate = await ClientRole.find({
                id: { '!=': rid },
                'or': [{ code: code }, { name: name }]
            });
            if (checkDuplicate.length > 0) {
                return res.json(respCode.ERR_EXISTED_DATA);
            }

            let valueToSet = {
                code, name, desc, ctg: ctg || 'cli',
                updatedBy: {
                    id: user.id, name: user.name, roles: user.roles, client: client.code
                }
            };
            Object.keys(valueToSet).forEach(key => { valueToSet[key] === null && delete valueToSet[key] });

            let rs = await ClientRole.update({ id: rid }, valueToSet);
            res.ok();
        } catch (err) {
            res.serverError();

        }
    },

    deleteMerchantRole: async (req, res) => {
        try {
            let { rid } = req.body;
            let { user, client } = req.info;

            if (!rid)
                return res.badRequest();

            await ClientRole.delete({ id: rid }, {
                deletedBy: { id: user.id, name: user.name, roles: user.roles, client: client.code },
                deletedAt: new Date()
            });
            res.ok()
        } catch (err) {
            res.serverError();

        }
    }

}