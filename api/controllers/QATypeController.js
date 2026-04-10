/**
 * QATypeController
 *
 * @description :: Server-side logic for managing Qatypes
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

module.exports = {

	getQAType: async (req, res) => {
		try {
			let { skip, limit, search } = req.body;
			skip = skip || 0;
            limit = limit || constant.NUM_LIST_ITEM;
			search = search || "";
			let options = {
				where: {
					or: [
						{ 'name': { 'contains': search } },
					]
				}
			};
			Object.keys(options.where).forEach(key => { options.where[key] === null && delete options.where[key] });
			let count = await QAType.count(options)
			options.skip = skip
			options.limit = limit
			let objResult = await QAType.find(options)
			res.ok({ data: objResult, count });
		} catch (err) {
			log.logFile('QATypeController', 'getQAType', err.message)
			return res.serverError({ message: err.message })
		}
	},

};

