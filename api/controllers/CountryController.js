/**
 * CountryController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */

let fs = require('fs')
const parse = require('parse-large-json')

module.exports = {
    importCountry: (req, res) => {
        fs.readFile('templates/fileImport/country.json', 'utf8', function (err, data) {
            if (err) {
                return res.json({
                    err: 3,
                    msg: req.__('Error read file json')
                })
            } else {
                let newArray = JSON.parse(data);
                Country.create(newArray).then(rs => {
                    return res.json({
                        err: 0,
                        msg: req.__('import successfully')
                    })
                }, err => {
                    return res.json({
                        err: 3306,
                        msg: req.__('Error create country')
                    })
                })
            }
        });
    },
    listCountry: async (req, res) => {
        try {
            let data = await Country.find();
            return res.ok({ data: data });
        } catch (err) {
            log.logFile('CountryController', ' listCountry', err.stack);
            return res.serverError({ message: err.stack });
        }
    },

    listCountryBySelect: async (req, res) => {
        try {
            let data = await Country.find().select(['id', 'code', 'name'])
            return res.ok({ data: data });
        } catch (err) {
            log.logFile('CountryController', ' listCountryBySelect', err.stack);
            return res.serverError({ message: err.stack });
        }
    },

    findCountry: async (req, res) => {
        try {
            let { name, code, skip, limit } = req.body;
            skip = skip || 0;
            limit = limit || constant.NUM_LIST_ITEM;
            let db = Country.getDatastore().manager;
            let collection = db.collection(Country.tableName);

            let query = {}

            if(name) query.name = {'$regex': new RegExp(name, 'i')}
            if(code) query.code = {'$regex': new RegExp(code, 'i')}
            let count = await collection.countDocuments(query);
            let data = await collection.find(query).skip(skip).limit(limit).sort({ createdAt: -1 }).toArray();
            for (let item of data) {
                item.id = item._id.toString()
                delete item._id
            }

            return res.ok({ count, data })
        } catch (err) {
            return res.serverError();
        }
    },

    createCountry: async (req, res) => {
        let { user, client } = req.info;
        let result = await Country.createCountryGeneral(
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

    updateCountry: async (req, res) => {
        try {
            let { user, client } = req.info;
            let { id } = req.body;

            if (!id) return res.invalidParams();
            let info = await Country.findOne({ id });
            if (!info) return res.notFound();

            let validateInput = await validateData.validateInput(Country.validateFields, req.body);
            if (validateInput.status) return res.error({ message: validateInput.message });

            let validateUnique = await validateData.validateUnique(Country.validateUniqueFields, req.body, 'queryDiff');
            if (validateUnique.status) return res.error({ message: validateUnique.message });

            let valueToSet = common.mappingDataIntoObject(validateInput.fields);
            valueToSet.updatedBy = { id: user.id, name: user.name, roles: user.roles, client: client.code }

            await Country.updateOne({ id }, valueToSet);

            return res.ok();
        } catch (err) {
            log.logFile('CountryController', 'updateCountry', 'err', err.stack);
            return res.serverError();
        }
    },

    deleteCountry: async (req, res) => {
        try {
            let { id } = req.body;
            if (!id) return res.invalidParams()

            let township = await Country.findOne({ id })
            if (!township) return res.notFound()

            await Country.destroy({ id })
            return res.ok()
        } catch (e) {
            return req.serverError();
        }
    },
    /**
     * @desc for mobile app
     * @param req
     * @param res
     * @returns {Promise<void>}
     */
    clientGetCountry: async (req, res) => {
        try {
            let data = await Country.find({}).select(['id', 'code', 'name']);
            return res.ok({ data });
        } catch (err) {
            return res.serverError();
        }
    }
};

