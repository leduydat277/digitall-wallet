/**
 * TownshipController
 *
 * @description :: Server-side logic for managing townships
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

let self = module.exports = {

    //Dev02 add Feb 25, 2020
    findTownship: async (req, res) => {
        try {
            let { skip, limit, code, name, district } = req.body
            skip = skip || 0;
            limit = limit || constant.NUM_LIST_ITEM;

            let db = Township.getDatastore().manager;
            let collection = db.collection(Township.tableName);

            let options = {}
            if (code) options.code = { '$regex': new RegExp(code, 'i') }
            if (name) options.$or = [
                { name: { '$regex': new RegExp(name, 'i') } },
                { name_pt: { '$regex': new RegExp(name, 'i') } },
                { name_tet: { '$regex': new RegExp(name, 'i') } },
            ]
            if (district) options.district = district

            let total = await collection.countDocuments(options)
            let data = await collection.find(options).skip(skip).limit(limit).sort({ _id: -1 }).toArray()
            for (let item of data) {
                item.id = item._id.toString()
                delete item._id
            }
            return res.ok({ data, total })
        } catch (e) {
            return res.serverError({ message: e.message })
        }
    },
    /**
      * @author Dev02 10/12/2019
      * Get listTownShip for mobile
      */
    getTownshipByProvince: async (req, res) => {
        try {
            let { province } = req.body;
            if (!province) {
                return res.invalidParams();
            }
            let townships = await Township.find({ where: { province }, select: Township.PUBLIC_FIELDS });
            return res.ok({ data: townships });
        } catch (err) {
            log.logFile('TownshipConstroller', 'getListTownship', 'err...', err);
            return res.serverError();

        }
    },

    getTownship: (req, res) => {
        let { province } = req.body;
        province = province || null;
        let query = {};
        if (province) {
            query.province = province;
        }

        Township.find(query).select(Township.PUBLIC_FIELDS).then(townships => {
            return res.ok({ data: townships })
        }, err => {
            return res.serverError({ message: err.message });
        })
    },

    createTownship: async (req, res) => {
        let { user, client } = req.info;
        let result = await Township.createTownshipGeneral(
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

    updateTownship: async (req, res) => {
        try {
            let { user, client } = req.info;
            let { id } = req.body;

            if (!id) return res.invalidParams();
            let info = await Township.findOne({ id });
            if (!info) return res.notFound();

            let validateInput = await validateData.validateInput(Township.validateFields, req.body);
            if (validateInput.status) return res.error({ message: validateInput.message });

            let validateUnique = await validateData.validateUnique(Township.validateUniqueFields, req.body, 'queryDiff');
            if (validateUnique.status) return res.error({ message: validateUnique.message });

            let valueToSet = common.mappingDataIntoObject(validateInput.fields);
            valueToSet.updatedBy = { id: user.id, name: user.name, roles: user.roles, client: client.code }

            await Township.updateOne({ id }, valueToSet);

            return res.ok();
        } catch (err) {
            log.logFile('TownshipController', 'updateTownship', 'err', err.stack);
            return res.serverError();
        }
    },

    deleteTownship: async (req, res) => {
        try {
            let { id } = req.body;
            if (!id) return res.invalidParams()

            let township = await Township.findOne({ id })
            if (!township) return res.notFound()

            await Township.destroy({ id })
            return res.ok()
        } catch (e) {
            return req.serverError();
        }
    },

    // add by Dev02 26-02-2020
    exportTownship: async (req, res) => {
        try {
            let { skip, code, name, province } = req.body
            skip = skip || 0;
            let options = { skip, where: {} }
            if (code) {
                options.where.code = Number(code)
            }
            if (name) options.$or = [
                { name: { '$regex': new RegExp(name, 'i') } },
                { name_pt: { '$regex': new RegExp(name, 'i') } },
                { name_tet: { '$regex': new RegExp(name, 'i') } },
            ]
            if (province) {
                options.where.province = province
            }

            // let lsProvince = await Province.find()
            let lsDistrict = await District.find()


            let data = await Township.find(options)
            data.forEach(item => {
                item.createdAt = item.createdAt ? new Date(item.createdAt).toLocaleString() : ''
                item.district = item.district ? lsDistrict.find(p => p.id === item.district)?.name || item.district : ""
            })
            let dt = await exportFile.genFile({ data }, constant.REPORT_TEMP.TOWNSHIP, constant.REPORT.TOWNSHIP);
            return res.ok(dt);
        } catch (e) {
            return res.serverError({ message: e.message })
        }
    },
    // end

    getTownshipByDistrict: async (req, res) => {
        try {
            let { district } = req.body;
            let options = { where: {} }

            if (!district) {
                return res.invalidParams();
            }
            const districtInfo = await District.findOne({ or: [{ code: district }, { id: district }] }).select('code');
            if (!districtInfo) return res.badRequest();
            options.where.district = districtInfo.code;

            let data = await Township.find(options).select(['id', 'code', 'name', 'postcode', 'locationCode', 'name_pt', 'name_tet', 'district', 'riskLevel']);
            return res.ok({ data: data });
        } catch (err) {
            log.logFile('TownshipController', 'getDistrictByDistrict', 'err...', err.stack);
            return res.serverError();

        }
    },
    adminGetTownshipByDistrict: (req, res) => {
        return self.getTownshipByDistrict(req, res);
    },


};

