/**
 * ActivityController
 *
 * @description :: Server-side logic for managing activities
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */
const moment = require('moment')

module.exports = {
	 
	findActivity: async (req, res) => {
		let { skip, limit, startDate, endDate, user, type, action } = req.body;
		user = user && user != '' ? user : null;
		skip = skip || 0;
		limit = limit || constant.NUM_LIST_ITEM;
		let createdAt = null;
		if (startDate || endDate) {
			let checkFilterDate = validateData.validateFilterRequest("RPA_TXN_REPORT", req)
			startDate = checkFilterDate.startDate
			endDate = checkFilterDate.endDate
		}
		if (startDate && endDate) {
			createdAt = {
				"$gte": common.getDateTimeFormat(startDate, 'start'),
				"$lte": common.getDateTimeFormat(endDate, 'end')
			};
		}

		try {
			let db = Activity.getDatastore().manager;
			let collection = db.collection(Activity.tableName);

			let options = {};

			if (user) {
				options = { "createdBy.name": { '$regex': new RegExp(user, 'i') } };
			}
			if (createdAt) options.createdAt = createdAt;

			if (type) {
				options.type = { '$regex': new RegExp(type, 'i') }
			}
			if (action) {
				options.action = { '$regex': new RegExp(action, 'i') };
			}

			let count = await collection.countDocuments(options)

			let selectFields = ['id', 'device', 'client', 'action', 'type', 'ip', 'createdAt', "createdBy"];
			let selected = {}
			for (let item of selectFields) {
				selected[item] = 1
			}
			let activities = await collection.find(options).project(selected).skip(skip).limit(limit).sort({ _id: -1 }).toArray()
			for (let item of activities) {
                item.id = item._id.toString()
                delete item._id
            }


			let objResult = [];

			if (activities) {
				activities.map(obj => {
					let temp = {};
					temp.id = obj.id;
					temp.device = obj.device;
					temp.createdBy = {
						id: obj.createdBy.id,
						name: obj.createdBy.name,
						phone: obj.createdBy.phone
					};
					temp.client = obj.client;
					temp.action = obj.action;
					temp.type = obj.type;
					temp.ip = obj.ip;
					temp.createdAt = obj.createdAt;
					objResult.push(temp);
				})
			}
			return res.ok({ data: objResult, count: count })
		} catch (error) {
			return res.serverError({ message: err.message });
		}
	},

	detailActivity: async (req, res) => {
		let { id } = req.body;
		if (!id) {
			return res.badRequest();
		}

		let objResult = await Activity.findOne({ id: id });

		return res.ok({ data: objResult });
	},

	exportActivity: async (req, res) => {
		let { startDate, endDate, user, type, action } = req.body;
		let userInfo = req.info && req.info.user ? req.info.user : {};
		if (!startDate || !endDate) {
			return res.error({
				err: 400,
				message: "Please choose dates. You can download records for only 31 days."
			});
		}

		let sd = moment(startDate).format();
		let ed = moment(endDate).format();
		let duration = moment(endDate).diff(moment(startDate), 'days');

		if (duration > 31) {
			return res.error({
				err: 400,
				message: "You can download records for only 31 days."
			});
		}

		user = user && user != '' ? user : null;
		let createdAt = null;
		if (startDate && endDate) {
			createdAt = {
				">=": common.getDateTimeFormat(startDate, 'start'),
				"<=": common.getDateTimeFormat(endDate, 'end')
			};
		}

		let options = { where: {} };

		if (user) {
			options.where = { "createdBy.name": { 'contains': user } };
		}
		options.where.createdAt = createdAt;

		if (type) {
			options.where.type = { 'contains': type }
		}
		if (action) {
			options.where.action = { 'contains': action };
		}

		Object.keys(options.where).forEach(key => { options.where[key] === null && delete options.where[key] });
		let count = await Activity.count(options).meta({ enableExperimentalDeepTargets: true });
		let activities = await Activity.find(options).meta({ enableExperimentalDeepTargets: true });
		let objData = {};
		objData.data = activities;
		objData.tableTitle = "Activity List";
		objData.title = ["Date", "User", "IP", "Type", "Action", "Content"],
			objData.dataField = ["createdAt", "createdBy.name", "ip", 'type', 'action', 'meta'];
		objData.fileName = "ActivityList";
		exportExcel.generateUploadToS3(objData, userInfo);
		return res.ok({ data: "Export success." });
	}

};

