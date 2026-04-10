const moment = require('moment');
//Dev01 edit 08/12/2019
module.exports = async function (req, res, next) {
    let { appVersion, os } = req.body;
    let { client } = req.info;
    if (!appVersion || !os) return res.invalidParams();
    req.info.currentVersion = {
        currentVersion: 0,
        isRequired: false
    }
    next();



};
