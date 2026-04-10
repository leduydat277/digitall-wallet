/**
 * ConsentController
 *
 * @description :: Server-side logic for managing commissions
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */


let self = module.exports = {


    getListConsent: async function (req, res) {
        try {
            let { name, status, fromDate, toDate, version, start, number, type } = req.body;
            start = start || 0;
            number = number || constant.NUM_LIST_ITEM;
            let db = Consent.getDatastore().manager;
            let collection = db.collection(Consent.tableName);
            let options = {};
            if (name) options.name = { '$regex': new RegExp(name, 'i') }
            if (status) options.status = status;
            if (type) options.type = type;
            if (fromDate && toDate) {
                toDate = new Date(toDate);
                toDate.setDate(toDate.getDate() + 1)
                options.createdAt = { '$gte': new Date(fromDate), '$lte': toDate }
            }
            else if (fromDate && !toDate) {
                toDate = new Date();
                toDate.setDate(toDate.getDate() + 1)
                options.createdAt = { '$gte': new Date(fromDate), '$lte': toDate }
            }
            else if (!fromDate && toDate){
                toDate = new Date(toDate);
                toDate.setDate(toDate.getDate() + 1)
                options.createdAt = { '$lte': toDate }
            }
            if (version) options.version = version
            options.isDeleted = false;
            let total = await collection.countDocuments(options)
            // if (!total) return res.error(respCode.NOT_FOUND);
            let consents = await collection.find(options).skip(start).limit(number).sort({ _id: -1 }).toArray()
            for (let item of consents) {
                item.id = item._id.toString()
                delete item._id
            }
            return res.ok({ data: consents, count: total });
        } catch (error) {
            console.log(error);
            return res.error(respCode.INTERNAL_SERVER_ERROR);
        }
    },
    getListTypeCurency: async function (req, res) {
        try {
            let listInfoType = await Consent.find().select(["type", 'version']);
            listType = [...new Set(listInfoType.map(item => item.type))];
            let listTypeAnfVersion = {};
            listInfoType.map(u => {
                if (!listTypeAnfVersion[u.type] || !listTypeAnfVersion[u.type] < u.version)
                    listTypeAnfVersion[u.type] = u.version;
            })
            return res.ok({ data: listTypeAnfVersion });
        } catch (error) {
            console.log(error);
            return res.error(respCode.INTERNAL_SERVER_ERROR);
        }
    },

}