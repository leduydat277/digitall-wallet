/**
 * AcquirerController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */

module.exports = {
    
    listAcquirer: async (req, res) => {
        try {
            let { start, number, search, status } = req.body;
            start = start || 0;
            number = number || constant.NUM_LIST_ITEM;
            let db = Acquirer.getDatastore().manager;
            let collection = db.collection(Acquirer.tableName);

            let options = {};
            if (search) {
                options.$or = [
                    { code: { '$regex': new RegExp(search, 'i') } },
                    { name: { '$regex': new RegExp(search, 'i') } },
                    { type: { '$regex': new RegExp(search, 'i') } },
                    { address: { '$regex': new RegExp(search, 'i') } },
                    { ['province.name']: { '$regex': new RegExp(search, 'i') } },
                ]
            }

            if (status) {
                options.status = status;
            }

            let total = await collection.countDocuments(options)
            let acquirers = await collection.find(options).skip(start).limit(number).sort({ _id: -1 }).toArray()
            for (let item of acquirers) {
                item.id = item._id.toString()
                delete item._id
            }
            acquirers.map(item => {
                if (item.logo) {
                    item.logo = item.logo ? Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value + item.logo : "";
                }
            })
            return res.ok({
                data: acquirers,
                total: total
            })
        } catch (err) {
            log.logFile('AcquirerController', 'listAcquirer', err.stack)
            return res.serverError({ message: err.message })
        }

    },


    
    createAcquirer: async (req, res) => {
        try {
            let { name, logo, province, type, address } = req.body
            if (!name || !type) {
                return res.badRequest()
            }

            let acquirer = await Acquirer.findOne({ name: name.trim() })
            if (acquirer) return res.serverError({ message: 'Duplicate Name!' })

            let value = {
                name, logo: logo ? logo.data : '', province: province ? province : {}, type, address: address ? address : ''
            }
            value.code = common.createCode('acquirer', 10);
            await Acquirer.create(value)
            return res.ok()
        } catch (err) {
            log.logFile('MerchantController', ' createSubMerchant', err.message);
            return res.serverError({ message: err.message });
        }
    },
   
    updateAcquirer: async (req, res) => {
        try {
            let { id, name, type, logo, province, address } = req.body
            if (!id || !name || !type) {
                return res.badRequest()
            }

            let old = await Acquirer.findOne({ id })

            if (old.name.trim() != name.trim()) {
                let acquirer = await Acquirer.findOne({ name: name.trim() })
                if (acquirer) return res.serverError({ message: 'Duplicate Name!' })
            }

            if (logo.includes('http')) {
                logo = logo.split('com/', [2])[1]
            }

            let valueToSet = { name, type, province: province || {}, logo: logo || '', address: address || '' }

            await Acquirer.update({ id }, valueToSet)
            return res.ok()
        } catch (err) {
            log.logFile('AcquirerController', 'updateAcquirer', err.message)
            return res.serverError({ message: err.message })
        }
    },

    lockAcquirer: async (req, res) => {
        try {
            let { id } = req.body;
            if (!id)
                return res.badRequest();

            let valueToSet = {
                status: 0
            }

            let checkRecord = await Acquirer.find({ id: id }).limit(1);
            if (checkRecord && checkRecord.length == 0) return res.serverError(respCode.get(res, respCode.NOT_FOUND))

            await Acquirer.update({ id: id }, valueToSet)
            return res.ok()
        } catch (err) {
            return res.serverError({ message: err.message })
        }
    },

    activeAcquirer: async (req, res) => {
        try {
            let { id } = req.body;

            if (!id)
                return res.badRequest();

            let valueToSet = {
                status: 1
            }

            let checkRecord = await Acquirer.find({ id: id }).limit(1);
            if (checkRecord && checkRecord.length == 0) return res.serverError(respCode.get(res, respCode.NOT_FOUND))

            await Acquirer.update({ id: id }, valueToSet)
            return res.ok()
        } catch (err) {
            return res.serverError({ message: err.message })
        }
    },

    deleteAcquirer: async (req, res) => {
        try {
            let { id } = req.body;

            if (!id)
                return res.badRequest();

            let checkRecord = await Acquirer.find({ id: id }).limit(1);
            if (checkRecord && checkRecord.length == 0) return res.serverError(respCode.get(res, respCode.NOT_FOUND))

            await Acquirer.destroy({ id: id })
            return res.ok()
        } catch (err) {
            return res.serverError({ message: err.message })
        }
    }



};

