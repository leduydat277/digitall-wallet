/**
 * DistrictController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */

let self = module.exports = {

    findDistrict: async (req, res) => {
        try {
            let { skip, limit, code, name, province } = req.body
            skip = skip || 0;
            limit = limit || constant.NUM_LIST_ITEM;
            let db = District.getDatastore().manager;
            let collection = db.collection(District.tableName);

            let options = {}
            if (code) options.code = { '$regex': new RegExp(code, 'i') }
            if (name) options.$or = [
                { name: { '$regex': new RegExp(name, 'i') } },
                { name_pt: { '$regex': new RegExp(name, 'i') } },
                { name_tet: { '$regex': new RegExp(name, 'i') } },
            ]
            if (province) options.province = province

            let total = await collection.countDocuments(options)
            let data = await collection.find(options).skip(skip).limit(limit).sort({ _id: -1 }).toArray()
            for (let item of data) {
                item.id = item._id.toString()
                delete item._id
            }
            return res.ok({ data, total })
        } catch (e) {
            log.logFile('DistrictController', 'getDistrictByProvince', 'err...', err.stack);
            return res.serverError();
        }
    },
    getDistrictByProvince: async (req, res) => {
        try {
            let { province } = req.body;
            let options = { where: {} }

            if (!province) {
                return res.invalidParams();
            }
            const provinceInfo = await Province.findOne({ or: [{ code: province }, { id: province }] }).select(['code']);
            if (!provinceInfo) return res.badRequest();
            options.where.province = provinceInfo.code;

            let data = await District.find(options).select(['id', 'code', 'name', 'name_pt', 'name_tet', 'province']);
            return res.ok({ data: data });
        } catch (err) {
            log.logFile('DistrictController', 'getDistrictByProvince', 'err...', err.stack);
            return res.serverError();

        }
    },
    adminGetDistrictByProvince: (req, res) => {
        return self.getDistrictByProvince(req, res);
    },

    createDistrict: async (req, res) => {
        let { user, client } = req.info;
        let result = await District.createDistrictGeneral(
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

    updateDistrict: async (req, res) => {
        try {
            let { user, client } = req.info;
            let { id } = req.body;

            if (!id) return res.invalidParams();
            let info = await District.findOne({ id });
            if (!info) return res.notFound();

            let validateInput = await validateData.validateInput(District.validateFields, req.body);
            if (validateInput.status) return res.error({ message: validateInput.message });

            let validateUnique = await validateData.validateUnique(District.validateUniqueFields, req.body, 'queryDiff');
            if (validateUnique.status) return res.error({ message: validateUnique.message });

            let valueToSet = common.mappingDataIntoObject(validateInput.fields);
            valueToSet.updatedBy = { id: user.id, name: user.name, roles: user.roles, client: client.code }

            await District.updateOne({ id }, valueToSet);

            return res.ok();
        } catch (err) {
            log.logFile('DistrictController', 'updateDistrict', 'err', err.stack);
            return res.serverError();
        }
    },

    deleteDistrict: async (req, res) => {
        try {
            let { id } = req.body;
            if (!id) return res.notFound();

            let info = await District.findOne({ id });
            if (!info) return res.notFound();

            await District.destroy({ id });

            return res.ok();
        } catch (err) {
            return res.serverError();
        }
    },

    getAllDistrict: async (req, res) => {
        let data = await District.find();
        return res.ok({ data })
    }
};

