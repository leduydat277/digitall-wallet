/**
 * AccountConfigController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */

module.exports = {

    /**
     * @author Dev02
     * @created 17/04/2021
     */
    getConfig: async (req, res) => {
        try {
            let data = await AccountConfig.find().limit(1);
            data = data[0] || {}

            return res.ok({ data });
        } catch (error) {
            return res.serverError();
        }
    },

};

