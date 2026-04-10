/**
 * BranchController
 *
 * @description :: Server-side logic for managing Branches
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */
const geolib = require('geolib');
let Excel = require('exceljs')
let moment = require('moment');
const fs = require("fs");

const XlsxTemplate = require('xlsx-template');
const path = require("path");
const respCode = require('../services/respCode');
const { validateRegex } = require('../services/validateData');
const validateData = require('../services/validateData');

module.exports = {
	// Dev01 add 
	 
	getListBranch: async (req, res) => {
		let { search, skip, limit, lat, long, type, province, district, status } = req.body;
		// type==1 search by province , district

		skip = skip || 0;
		limit = limit || constant.NUM_LIST_ITEM;
		search = search || "";
		let options = {
			skip, limit,
			where: {
				or: [
					{ name: { 'contains': search } },
					{ address: { 'contains': search } },
				],
			}

		};

		if (status) options.where.status = status;
		// search by province and distric 
		if (type == 1) {
			options.where.province = province ? province : null;
			options.where.district = district ? district : null;

		}
		Object.keys(options.where).forEach(key => { options.where[key] === null && delete options.where[key] });


		let list = [];
		let objResult = await Branch.find(options)
		objResult.map((item, index) => {
			let locate = { latitude: Number(item.lat).toFixed(6), longitude: Number(item.long).toFixed(6) };
			let userLocate = { latitude: Number(lat).toFixed(6), longitude: Number(long).toFixed(6) };
			let distance = geolib.getDistance(userLocate, locate) * 0.001;
			item.distance = distance.toFixed(2);// KM
			item.unit = 'km';
			list.push(item);

		})



		res.ok({ data: list });

	},


	findBranch: async (req, res) => {
		try {
			let { limit, skip, branch, phone, address, status, id } = req.body;

			skip = skip || 0;
			limit = limit || constant.NUM_LIST_ITEM;

			let db = Branch.getDatastore().manager;
			let collection = db.collection(Branch.tableName);

			let options = {}

			if (branch) {
				options.$and = options.$and || []
				options.$and.push({
					$or: [
						{ no: { $regex: new RegExp(branch, 'i') } },
						{ name: { $regex: new RegExp(branch, 'i') } },
						{ name_pt: { $regex: new RegExp(branch, 'i') } },
						{ name_tet: { $regex: new RegExp(branch, 'i') } },
					]
				})
			}

			if (phone) {
				options.$and = options.$and || []
				options.$and.push({
					$or: [
						{ phone: { $regex: new RegExp(phone, 'i') } },
						{ faxNo: { $regex: new RegExp(phone, 'i') } },
					]
				})
			}

			if (address) {
				options.$and = options.$and || []
				options.$and.push({
					$or: [
						{ address: { $regex: new RegExp(address, 'i') } },
						{ ['township.name']: { '$regex': new RegExp(address, 'i') } },
						{ ['township.name_en']: { '$regex': new RegExp(address, 'i') } },
						{ ['province.name']: { '$regex': new RegExp(address, 'i') } },
						{ ['province.name_en']: { '$regex': new RegExp(address, 'i') } },
						{ ['country.name']: { '$regex': new RegExp(address, 'i') } },
						{ ['district.name']: { '$regex': new RegExp(address, 'i') } },
						{ ['district.name_en']: { '$regex': new RegExp(address, 'i') } },
					]
				})
			}

			if (status) {
				options.status = status
			}

			if (id)
				options.id = id
			let total = await collection.countDocuments(options)
			let result = await collection.find(options).skip(skip).limit(limit).sort({ _id: -1 }).toArray()
			for (let item of result) {
				item.id = item._id.toString()
				delete item._id
			}

			result.forEach(item => {
				if (item.images) item.images = Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value + item.images
			})

			res.ok({ data: result, total })
		} catch (err) {
			log.logFile('BranchController', 'findBranch', err.message)
			return res.serverError({ message: err.message })
		}
	},

	// Edit by Dev02 12/11/2019 
	createBranch: async function (req, res) {
		try {
			let { name, name_pt, name_tet, no, address, phone, faxNo, images, lat, long, province, township, district, country, openHoursType, openHours } = req.body;
			let { user, client } = req.info;
			let fields = [...Branch.validateFields]
			if (!isNaN(lat)) fields.push({ fieldMapping: 'lat', field: "lat", isRequired: true, type: 'lat', message: respCode.WRONG_FORMAT_LAT.message })
			if (!isNaN(long)) fields.push({ fieldMapping: 'long', field: "long", isRequired: true, type: 'long', message: respCode.WRONG_FORMAT_LONG.message })
			let validateInput = await validateData.validateInput(fields, req.body);
			if (validateInput.status) return res.error({ err: 1, message: validateInput.message });

			let check = await Branch.find({
				no: no.trim(),
				name: name.trim(),
				address: address.trim()
			})
			if (check.length) {
				return res.error(respCode.get(res, respCode.ERR_EXISTED_BRANCH));
			}

			let validateUnique = await validateData.validateUnique(Branch.validateUniqueFields, req.body);
			if (validateUnique.status) return res.error({ err: 1, message: validateUnique.message });
			let query = {
				no: no.trim(),
				name: name.trim(),
				name_pt: name_pt.trim(),
				name_tet: name_tet.trim(),
				address,
				phone: phone ? phone : '',
				faxNo: faxNo ? faxNo : '',
				images: images ? images.data : '',
				lat: Number(lat),
				long: Number(long),
				openHoursType, openHours,
				createdBy: {
					id: user.id, name: user.name, roles: user.roles, client: client.code
				}
			}
			if (country) {
				let countryInfo = await Country.findOne({ where: { code: country.code }, select: ['id', 'code', 'name'] });
				if (!countryInfo) return res.invalidParams();
				query.country = countryInfo
			}
			if (province) {
				let provinceInfo = await Province.findOne({ where: { code: province.code }, select: ['id', 'code', 'name'] });
				if (!provinceInfo) return res.invalidParams();
				query.province = provinceInfo
			}
			if (district) {
				let districtInfo = await District.findOne({ where: { code: district.code }, select: ['id', 'code', 'name'] });
				if (!districtInfo) return res.invalidParams();
				query.district = districtInfo
			}
			if (township) {
				let townshipInfo = await Township.findOne({ where: { code: township.code }, select: ['id', 'code', 'name'] });
				if (!townshipInfo) return res.invalidParams();
				query.township = townshipInfo
			}

			let result = await Branch.create(query);
			result.objectType = constant.CLIENT.BRANCH;
			result.shopImages = result.images
			pubsub.publish('BRANCH_CREATED', { user: result });
			return res.ok();
		} catch (err) {
			log.logFile('BranchController', 'createBranch', 'err---', err.message)
			return res.serverError()
		}
	},


	updateBranch: async function (req, res) {
		try {
			let { bId, name, name_pt,name_tet, no, address, phone, faxNo, images, lat, long, province, township, district, openHoursType, openHours, country } = req.body;
			let { user, client } = req.info;
			if (!bId) return res.invalidParams();
			let info = await Branch.findOne({ where: { id: bId } })
			if (!info) return res.notFound();
			let fields = [...Branch.validateFields]
			if (!isNaN(lat)) fields.push({ fieldMapping: 'lat', field: "lat", isRequired: true, type: 'lat', message: respCode.WRONG_FORMAT_LAT.message })
			if (!isNaN(long)) fields.push({ fieldMapping: 'long', field: "long", isRequired: true, type: 'long', message: respCode.WRONG_FORMAT_LONG.message })
			let validateInput = await validateData.validateInput(fields, req.body);
			if (validateInput.status) return res.error({ err: 1, message: validateInput.message });

			let check = await Branch.find({
				id: { '!=': bId },
				no: no.trim(),
				name: name.trim(),
				address: address.trim()
			})
			if (check.length) {
				return res.error(respCode.get(res, respCode.ERR_EXISTED_BRANCH));
			}

			let validateUnique = await validateData.validateUnique(Branch.validateUniqueFields, { ...req.body, id: bId }, 'queryDiff');
			if (validateUnique.status) return res.error({ err: 1, message: validateUnique.message });
			let query = {
				no: no.trim(),
				name: name.trim(),
				name_pt: name_pt.trim(),
				name_tet: name_tet.trim(),
				address,
				phone: phone ? phone : '',
				faxNo: faxNo ? faxNo : '',
				images: images ? images.data : '',
				lat: Number(lat),
				long: Number(long),
				openHoursType, openHours,
				updatedBy: {
					id: user.id, name: user.name, roles: user.roles, client: client.code
				}
			}
			if (country) {
				let countryInfo = await Country.findOne({ where: { code: country }, select: ['id', 'code', 'name'] });
				if (!countryInfo) return res.invalidParams();
				query.country = countryInfo
			}
			if (province) {
				let provinceInfo = await Province.findOne({ where: { code: province }, select: ['id', 'code', 'name'] });
				if (!provinceInfo) return res.invalidParams();
				query.province = provinceInfo
			}
			if (district) {
				let districtInfo = await District.findOne({ where: { code: district }, select: ['id', 'code', 'name'] });
				if (!districtInfo) return res.invalidParams();
				query.district = districtInfo
			}
			if (township) {
				let townshipInfo = await Township.findOne({ where: { code: township }, select: ['id', 'code', 'name'] });
				if (!townshipInfo) return res.invalidParams();
				query.township = townshipInfo
			}

			let result = await Branch.updateOne({ id: bId }, query);
			result.objectType = constant.CLIENT.BRANCH;
			result.shopImages = result.images
			pubsub.publish('BRANCH_UPDATED', { user: result });
			return res.ok()
		} catch (err) {
			log.logFile('BranchController', 'updateBranch', 'err', err.message)
			return res.serverError()
		}
	},
	/**** For Admin
		 * @author  Dev05
		 * @function: deleteBranch
		 * @creator  :Dev05: init function
		 * @editor1 : Dev02: add public sub(02/04/2020)
	
	  */

	deleteBranch: async function (req, res) {
		try {
			let { bId } = req.body;
			if (!bId) res.badRequest()
			let branch = await Branch.findOne({ id: bId })
			if (!branch) return res.notFound()
			let result = await Branch.destroy({ id: bId })
			pubsub.publish('BRANCH_DELETED', { user: branch });
			return res.ok();
		} catch (err) {
			log.logFile('BranchController', 'deleteBranch', err.message)
			return res.serverError({ message: err.message })
		}
	},
	/**** For Admin
		 * @author  Dev05
		 * @function: lockBranch
		 * @creator  :Dev05: init function
		 * @editor1 : Dev02: add public sub(02/04/2020)
	
	  */

	lockBranch: async function (req, res) {
		try {
			let { bId } = req.body;
			let { user, client } = req.info;
			if (!bId) res.badRequest()
			let query = {
				status: constant.STATUS.LOCKED,
				updatedBy: {
					id: user.id, name: user.name, roles: user.roles, client: client.code
				}
			}
			let branch = await Branch.findOne({ id: bId })
			if (!branch) return res.notFound()
			let result = await Branch.update({ id: bId }, query)
			// pubsub.publish('BRANCH_LOCKED', { result });
			result[0].objectType = constant.CLIENT.BRANCH;
			pubsub.publish('BRANCH_UPDATED', { user: result[0] });
			return res.ok({ data: result });
		} catch (err) {
			log.logFile('BranchController', 'lockBranch', err.message)
			return res.serverError({ message: err.message })
		}
	},
	/**** For Admin
	 * @author  Dev05
	 * @function: activeBranch
	 * @creator  :Dev05: init function
	 * @editor1 : Dev02: add public sub(02/04/2020)
	
	*/


	activeBranch: async function (req, res) {
		try {
			let { bId } = req.body;
			let { user, client } = req.info;
			if (!bId) res.badRequest()
			let query = {
				status: constant.STATUS.ACTIVE,
				updatedBy: {
					id: user.id, name: user.name, roles: user.roles, client: client.code
				}
			}
			let branch = await Branch.findOne({ id: bId })
			if (!branch) return res.notFound()
			let result = await Branch.update({ id: bId }, query)
			// pubsub.publish('BRANCH_ACTIVATED', { result });
			pubsub.publish('BRANCH_UPDATED', { user: result[0] });

			return res.ok({ data: result });
		} catch (err) {
			log.logFile('BranchController', 'activeBranch', err.message)
			return res.serverError({ message: err.message })
		}
	},

	// upload list branch add by Dev03
	uploadBranch: async function (req, res) {
		let filename = moment(new Date).format('YYYY-MM-DD_hh-mm-ss').toString() + req.files.file.name
		let externalFile = getExtension(filename);
		if (externalFile.toLowerCase() !== ".xlsx" && externalFile.toLowerCase() !== ".xlsm" && externalFile.toLowerCase() !== ".xls") {
			return res.json(respCode.ERR_EXISTED_ACCOUNT);
			
		}
		let dir = `./upload`;
		await req.files.file.mv(path.join(dir, filename))
		let workbook = new Excel.Workbook();
		await workbook.xlsx.readFile(dir + '/' + filename)
		let worksheet = workbook.getWorksheet(1)
		if (worksheet && worksheet.rowCount && worksheet.actualRowCount) {
			let data = worksheet._rows
			for (let i = 1; i < data.length; i++) {
				let query = {
					province: String((data[i]._cells[2]) ? data[i]._cells[2]._value.model.value : ''),
					terminalID: String((data[i]._cells[1]) ? data[i]._cells[1]._value.model.value : ''),
					name: String((data[i]._cells[5]) ? data[i]._cells[5]._value.model.value : ''),
					address: String((data[i]._cells[12]) ? data[i]._cells[12]._value.model.value : ''),
					lat: Number((data[i]._cells[13]) ? data[i]._cells[13]._value.model.value : 0.00),
					long: Number((data[i]._cells[14]) ? data[i]._cells[14]._value.model.value : 0.00),
					divisions: String((data[i]._cells[3]) ? data[i]._cells[3]._value.model.value : ''),
					zones: String((data[i]._cells[4]) ? data[i]._cells[4]._value.model.value : ''),
					locationCategories: String((data[i]._cells[6]) ? data[i]._cells[6]._value.model.value : ''),
					sites: String((data[i]._cells[7]) ? data[i]._cells[7]._value.model.value : ''),
					ATMModels: String((data[i]._cells[8]) ? data[i]._cells[8]._value.model.value : ''),
					replenishedBy: String((data[i]._cells[9]) ? data[i]._cells[9]._value.model.value : ''),
					cashFillAmount: String((data[i]._cells[10]) ? data[i]._cells[10]._value.model.value : ''),
					systemDate: moment((data[i]._cells[11]) ? data[i]._cells[11]._value.model.value : '').toDate()
				}

				await Branch.create(query)

			}
		}
	},

	listBranch: async (req, res) => {
		try {
			let data = await Branch.find().select(['id', 'no', 'name'])
			return res.ok({ data: data });
		} catch (err) {
			log.logFile('BranchController', ' listBranch', err.stack);
			return res.serverError({ message: err.stack });
		}
	},
};

function getExtension(filename) {
	let i = filename.lastIndexOf('.');
	return (i < 0) ? '' : filename.substr(i);
}

