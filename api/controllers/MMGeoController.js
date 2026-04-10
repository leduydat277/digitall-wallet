/**
 * MMGeoController
 *
 * @description :: Server-side logic for managing townships
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

module.exports = {

    getStateRegion: async (req, res) => {
        try {
            let db = MMGeo.getDatastore().manager;
            let collection = db.collection(MMGeo.tableName);

            let result = await collection.aggregate([
                {
                    $group: { _id: '$stateRegion' }
                },
                {
                    $project: {
                        _id: 0,
                        stateRegion: '$_id',
                    }
                }
            ]).toArray();

            return result;
        } catch (err) {
            return res.json(err.message);
        }

    },

    getDistrictByState: async (req, res) => {
        try {
            let stateRegion = req.body.stateRegion;
            let db = MMGeo.getDatastore().manager;
            let collection = db.collection(MMGeo.tableName);

            let result = await collection.aggregate([
                { $match: { 'stateRegion': stateRegion } },
                {
                    $group: { _id: '$district' }
                },
                {
                    $project: {
                        _id: 0,
                        district: '$_id',
                    }
                },

            ]).toArray();

            return result;
        } catch (err) {
            return res.json(err.message);
        }

    },

    getTownshipByDistrict: async (req, res) => {
        try {
            let district = req.body.district;
            let db = MMGeo.getDatastore().manager;
            let collection = db.collection(MMGeo.tableName);

            let result = await collection.aggregate([
                { $match: { 'district': district } },
                {
                    $group: { _id: '$township' },
                },
                {
                    $project: {
                        _id: 0,
                        township: '$_id',
                    }
                }
            ]).toArray();

            return result;
        } catch (err) {
            return res.json(err.message);
        }

    },

    getVillageByTownship: async (req, res) => {
        try {
            let township = req.body.township;
            let db = MMGeo.getDatastore().manager;
            let collection = db.collection(MMGeo.tableName);

            let result = await collection.aggregate([
                { $match: { 'township': township } },
                {
                    $group: { _id: { townVillage_en: '$townVillage_en', townVillage_mm: '$townVillage_mm' } },
                },
                {
                    $project: {
                        _id: 0,
                        townVillage_en: '$_id.townVillage_en',
                        townVillage_mm: '$_id.townVillage_mm'
                    }
                }
            ]).toArray();

            return result;
        } catch (err) {
            return res.json(err.message);
        }

    }
}
