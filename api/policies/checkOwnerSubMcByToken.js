const moment = require('moment');

module.exports = async function (req, res, next) {
  try {
    let auth = req.headers.authorization || `Bearer ${req.query.token}`;
    let { id, shopId, submerchantId } = req.body;
    //check Token with User
    id = id || req.info.user.id;
    let objMerchants = await Merchant.findOne({ id }).select(['id', 'name', 'code', 'isSubMerchant', 'owner']);

    // login user can be both owner and submerchant
    // handle for another submerchant [eg. login with submerchant1 but do function for submerchant2-3-4]
    if (objMerchants && objMerchants.isSubMerchant) {
      submerchantId = submerchantId || id;

      //check Token with Merchant's SubMerchant
      if (submerchantId) {
        let submerchants = await Merchant.find({ "owner.id": req.info.user.ownerId }).select(["id", "name"]).meta({ enableExperimentalDeepTargets: true });
        let filterRes = submerchants.filter(x => x.id === submerchantId);
        if (filterRes.length < 1) {
          return res.bearerAuthFail();
        }
      }
    } else {
      if (!auth || !auth.startsWith('Bearer '))
        return res.bearerAuthFail();
      let tokenInput = auth.split(' ')[1];
      let token = await Token.findOne({ token: tokenInput, client: 'merchant', user: id });
      if (!token)
        return res.bearerAuthFail();
    }

    //check Token with Merchant's SubMerchant
    if (submerchantId) {
      let submerchants = await Merchant.find({ "owner.id": req.info.user.ownerId }).select(["id", "name"]).meta({ enableExperimentalDeepTargets: true });
      //for device can be both owner and SubMerchant
      submerchants.push({ id: req.info.user.ownerId, name: req.info.user.name });
      let filterRes = submerchants.filter(x => x.id === submerchantId);
      if (filterRes.length < 1) {
        return res.bearerAuthFail();
      }
    }

    //check Token with User's Shops
    if (shopId) {
      let shops = await Shop.find({ "owner.id": req.info.user.ownerId }).select(["id", "name"]).meta({ enableExperimentalDeepTargets: true });
      let filterRes = shops.filter(x => x.id === shopId);
      if (filterRes.length < 1) {
        return res.bearerAuthFail();
      }
    }

    next();

  } catch (err) {

    log.logFile('policies', 'checkOwnerSubMcByToken', err.stack)
    return res.serverError();

  }
};
