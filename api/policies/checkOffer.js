
/**
      * @author Dev02
      * @function: permissionTransaction
      * @creator  : Dev01: init function
      * @editor1 : Dev02: add ip for permission (10/2/2020)

  */
module.exports = async (req, res, next) => {
    if (!req || !req.info || !req.info.client || !req.info.user || (!req.info.user.owner && !req.info.user.offer)) {
        return res.error(respCode.get(res, respCode.ERR_ACCESS_SERVICE));
    }
    if (req.info.user.owner && req.info.user.owner.id) {
        let objectOwner = await sails.models[req.info.client.code].findOne({ id: req.info.user.owner.id }).select(['id', 'name', 'phone', 'code', 'offer']);
        if (!objectOwner) {
            return res.error(respCode.get(res, respCode.ERR_ACCESS_SERVICE));
        }
        req.info.user.owner = objectOwner;
        req.info.user.offer = objectOwner.offer;
    }
    next();
};
