/**
 * ProvinceController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */
const fs = require('fs');
let self = module.exports = {
	findProvince: async (req, res) => {
		try {
			let { name, code, type, country, skip, limit } = req.body;
			skip = skip || 0;
			limit = limit || constant.NUM_LIST_ITEM;

			let db = Province.getDatastore().manager;
			let collection = db.collection(Province.tableName);

			let query = {}
			if (name) query.$or = [
				{ name: { '$regex': new RegExp(name, 'i') } },
				{ name_pt: { '$regex': new RegExp(name, 'i') } },
				{ name_tet: { '$regex': new RegExp(name, 'i') } }
			]
			if (code) query.code = { '$regex': new RegExp(code, 'i') }
			if (type) query.type = { '$regex': new RegExp(type, 'i') }
			if (country) query.country = { '$regex': new RegExp(country, 'i') }

			let count = await collection.countDocuments(query);
			let data = await collection.find(query).skip(skip).limit(limit).sort({ _id: -1 }).toArray()
			for (let item of data) {
				item.id = item._id.toString()
				delete item._id
			}

			return res.ok({ count, data })
		} catch (err) {
			return res.serverError();
		}
	},

	createProvince: async (req, res) => {
		let { user, client } = req.info;
		let result = await Province.createProvinceGeneral(
			req.body, {
			id: user.id,
			name: user.name,
			phone: user.phone,
			client: client.code,
			roles: user.roles
		})
		if (result && result.err) {
			return res.error(result)
		}
		return res.ok(result)
	},

	updateProvince: async (req, res) => {
		try {
			let { user, client } = req.info;
			let { id } = req.body;

			if (!id) return res.invalidParams();
			let info = await Province.findOne({ id });
			if (!info) return res.notFound();

			let validateInput = await validateData.validateInput(Province.validateFields, req.body);
			if (validateInput.status) return res.error({ message: validateInput.message });

			let validateUnique = await validateData.validateUnique(Province.validateUniqueFields, req.body, 'queryDiff');
			if (validateUnique.status) return res.error({ message: validateUnique.message });

			let valueToSet = common.mappingDataIntoObject(validateInput.fields);
			valueToSet.updatedBy = { id: user.id, name: user.name, roles: user.roles, client: client.code }

			await Province.updateOne({ id }, valueToSet);

			return res.ok();
		} catch (err) {
			log.logFile('ProvinceController', 'updateProvince', 'err', err.stack);
			return res.serverError();
		}
	},


	deleteProvince: async (req, res) => {
		try {
			let { id } = req.body;
			if (!id) return res.notFound();

			let info = await Province.findOne({ id });
			if (!info) return res.notFound();

			await Province.destroy({ id });

			return res.ok();
		} catch (err) {
			return res.serverError();
		}
	},

	updateAndCreateProvince: async (req, res) => {
		try {
			let rawdata = fs.readFileSync('assets/Provinces.json');
			let ProvinceJson = JSON.parse(rawdata);

			await Province.update({ name: "Lathan" }, { name: "Latha" });
			await Province.update({ name: "Ahlon" }, { name: "Ahlone" });
			let promise = ProvinceJson.map(async (obj) => {
				let objProvience = await Province.findOne({ name: obj.stateName });

				let checkExist = await Province.findOne({ name: obj.ProvinceName });
				let data = {
					code: obj.ProvinceCode,
					name: obj.ProvinceName,
					province: objProvience.id,
					province: objProvience.code
				}
				if (!checkExist) {
					await Province.create(data);
				} else {
					await Province.update({ name: obj.ProvinceName }, data);
				}
			})
			await Promise.all(promise);
		} catch (err) {
			console.log(err)
		}

	},


	/**
		 * @author Dev01 edit 10/12/2019
		 * @function: Get listProvince 
	 */
	listProvince: async (req, res) => {
		try {
			let provinces = await Province.find();
			return res.ok({
				data: provinces
			})

		} catch (err) {
			return res.serverError({ message: err.message });

		}

	},

	/**
		 * @author Dev01 edit 10/12/2019
		 * @function: Get listProvince  for mobile
	 */
	getProvince: async (req, res) => {
		try {
			let provinces = await Province.find({ select: Province.PUBLIC_FIELDS });
			return res.ok({
				data: provinces
			})

		} catch (err) {
			return res.serverError({ message: err.message });

		}

	},
	adminGetProvince: async (req, res) => {
		return self.getProvince(req, res);
	},

	exportProvince: async (req, res) => {
		try {
			req.body.limit = -1;
			req.body.exportStaus = 1;
			let objData = await self.findProvince(req, res);
			let dt = await exportFile.genFile({ data: objData.data }, constant.EXPORT_TEMP.PROVINCE, constant.EXPORT_NAME.PROVINCE);
			return res.ok(dt);
		} catch (err) {
			return res.serverError({ message: err.message });
		}
	},

	getProvinceByCountry: async (req, res) => {
		try {
			let { country } = req.body;
			let opts = {};
			if (!country) {
				return res.invalidParams();
			}
			const countryInfo = await Country.findOne({ or: [{ code: country }, { id: country }] }).select(['code']);
			if (!countryInfo) return res.badRequest();
			opts.country = countryInfo.code;

			let data = await Province.find(opts).select(['id', 'code', 'name', 'name_pt', 'name_tet']);
			return res.ok({ data: data });
		} catch (err) {
			log.logFile('ProvinceController', 'getProvinceByCountry', 'err...', err.stack);
			return res.serverError();

		}
	},
	adminGetProvinceByCountry: async (req, res) => {
		return self.getProvinceByCountry(req, res);
	}


}

