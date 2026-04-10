/**
 * DataSourceController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */

module.exports = {

    listSource: async (req, res) => {
        try {
            let data = await DataSource.find().select(['collection', 'method', 'select']);
            return res.ok({ data: data });
        } catch (err) {
            log.logFile('DataSourceController', 'listSource', err.stack)
            return res.serverError();
        }
    },




};

