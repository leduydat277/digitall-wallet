/**
 * QAController
 *
 * @description :: Server-side logic for managing QAS
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

module.exports = {

	
	getQnA: async (req, res) => {
		try {
			let { search, skip, limit, type } = req.body;
			skip = skip || 0;
			limit = limit || constant.NUM_LIST_ITEM;
			search = search || "";
			let options = {
				where: {
					or: [{
						question: { 'contains': search }
					},
					{
						answer: { 'contains': search }
					},
					],
					type: type && type.length > 0 ? type : null
				}

			};
			Object.keys(options.where).forEach(key => { options.where[key] === null && delete options.where[key] });

			let qaResult = [];
			let count = await QA.count(options)
			options.skip = skip
			options.limit = limit
			// select: QA.PUBLIC_FIELDS
			let objResult = await QA.find(options)
			let objQaType = await QAType.find()
			objResult.map(item => {
				item.type = objQaType.find(qaType => item.type == qaType.id)
			})
			return res.ok({ data: objResult, count })
			// objResult.map(objQA => {
			// 	QAType.findOne({ id: objQA.type }).then(objType => {
			// 		objQA.type = objType.id;
			// 		qaResult.push(objQA);
			// 		if (qaResult.length == objResult.length) {
			// 			return res.ok({ data: qaResult, count });
			// 		}
			// 	})
			// })
		} catch (err) {
			log.logFile('QAController', 'getQnA', err.message)
			return res.serverError({ message: err.message })
		}

	},


	storeQA: async (req, res) => {
		try {
			let { question, answer, type } = req.body;
			if (!question || !answer || !type) {
				return res.badRequest();
			}

			let checkValid = await QAType.findOne({ id: type })
			if (!checkValid) return res.badRequest({ message: 'Type invalid!' })

			let checkDuplicate = await QA.find({ question: question, type: type }).limit(1)
			if (checkDuplicate && checkDuplicate.length != 0) return res.error(respCode.get(res, respCode.ERR_EXISTED_DATA));

			let result = await QA.create({ question, answer, type })
			return res.ok({ data: result })
		} catch (err) {
			log.logFile('QAController', 'storeQA', err.message)
			return res.serverError({ message: err.message })
		}
	},


	updateQA: async (req, res) => {
		try {
			let { id, question, answer, type } = req.body;
			if (!id || !question || !answer || !type) {
				return res.badRequest();
			}

			let checkValid = await QAType.findOne({ id: type })
			if (!checkValid) return res.badRequest({ message: 'Type invalid!' })

			let valueToSet = {
				question: question,
				answer: answer,
				type: type
			};
			let checkDuplicate = await QA.find({ id: { "!=": id }, question: question, type: type }).limit(1)
			if (checkDuplicate && checkDuplicate != 0) return res.error(respCode.get(res, respCode.ERR_EXISTED_DATA));

			let updated = await QA.updateOne({ id: id }, valueToSet)
			updated.qaType = checkValid.name

			return res.ok({ data: updated })
		} catch (err) {
			log.logFile('QAController', 'updateQA', err.message)
			return res.serverError({ message: err.message })
		}
	},

	deleteQA: (req, res) => {
		let { id } = req.body;
		if (!id)
			return res.badRequest();

		QA.delete({ id: id }, {}).then(rs => {
			if (rs.length == 0) {
				return res.badRequest();
			}
			res.ok();
		}, err => {
			res.serverError({ message: err.message });
		})
	}
};

