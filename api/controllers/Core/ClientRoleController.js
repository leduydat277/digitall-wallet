/**
 * ClientRoleController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */

module.exports = {

    /**** For Admin
     * @author  Dev02
    * @function: getListShopAdmin for permission
     * @creator  : Dev02: init function (08/06/2020)
     */
    getRoleForUser: async (req, res) => {
        let { ownerId, ownerClient } = req.body
        try {
            if (!ownerId || !ownerClient) {
                return res.invalidParams();
            }
            let options = {
                where: {
                    client: ownerClient,
                    or: [
                        { isDefault: true },
                        { user: ownerId }
                    ]
                },
                select: ['id', 'code', 'name', 'client']
            }
            Object.keys(options.where).forEach(key => { options.where[key] === null && delete options.where[key] });

            let list = await ClientRole.find(options).meta({ enableExperimentalDeepTargets: true }).sort('id DESC');

            return res.ok({ data: list });

        } catch (err) {
            log.logFile('ClientRoleController', 'getRoleForUser', err.stack);
            return res.serverError();
        }

    },

};

