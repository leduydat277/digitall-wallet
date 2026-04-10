/**
 * CorpProductController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */

const self = module.exports = {


    getCorpProd: async (req, res) => {
        try {
            let { start, number, organizationName, organizationId, phone, userIds } = req.body;
            let { client } = req.info;
            start = start || 0;
            number = number || 50;
            let services = await Service.find({ code: Config.data.SERVICE.subConfigs.CASH_COLLECTION.value, related: client.code }).select(['id']);
            let serviceIds = services.map(i => i.id);
            let match = { status: 'active', service: { $in: serviceIds } };
            if (userIds && userIds.length) match.user = { $in: userIds }
            let corpIds = await CorpProduct.getDatastore().manager.collection(CorpProduct.tableName).aggregate([
                { $match: match },
                { $group: { "_id": "$user" } }
            ]).toArray();
            if (!corpIds || !corpIds.length) return res.ok({ data: [] })
            corpIds = corpIds.map(i => i._id);

            let queryCorp = { where: { id: corpIds, status: 'active' } };
            if (organizationName) queryCorp.where.organizationName = { contains: organizationName }
            if (organizationId) queryCorp.where.organizationId = organizationId
            if (phone) queryCorp.where.phone = phone

            let corps = await Customer.find(queryCorp).select(['organizationName', 'organizationId', 'portrait', 'phone', 'name']);
            let corpProducts = await CorpProduct.find({ user: corpIds, service: serviceIds }).skip(start).limit(number).select(['name', 'user', 'service'])

            for (let item of corps) {
                item.products = corpProducts.filter(c => c.user == item.id);
                item.portrait = item.portrait ? Config.data.AMAZONE_S3.subConfigs.LINK_URL.value + item.portrait : ''
            }

            res.ok({ data: corps });
        } catch (error) {
            sails.log(error);
            res.serverError();
        }
    },


    getCollectionForm: async (req, res) => {
        try {
            let { corpId, productId } = req.body;
            if (!corpId || !productId) {
                return res.invalidParams();
            }

            let corporate = await Customer.find({ id: corpId, status: 'active' });
            if (!corporate) return res.error({ message: 'Sorry! This corporate is not existed or inactive.' });

            let billerForm = await BillerForm.findOne({ userId: corpId, productId }).select(['id']);
            if (!billerForm) {
                res.error({ message: 'Sorry! You can not pay for this corporate product at this time.' })
            } else {
                req.body.billerFormId = billerForm.id
                BillerForm.getParams(req, res);
            }
        } catch (error) {
            sails.log(error);
            res.serverError();
        }
    },

    getFavouriteCorporate: async (req, res) => {
        try {
            let { user, client } = req.info;

            let userInfo = await sails.models[client.code].findOne({ id: user.id }).select(['favoritesCorporate']);
            if (!userInfo) return res.notFound();

            if (!userInfo.favoritesCorporate) return res.ok({ data: [] })

            req.body.userIds = userInfo.favoritesCorporate;
            self.getCorpProd(req, res);
        } catch (error) {
            sails.log(error);
            res.serverError();
        }
    }
};

