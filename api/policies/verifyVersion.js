const moment = require('moment');
//Dev01 edit 08/12/2019
module.exports = async function (req, res, next) {
    let { appVersion, os } = req.body;
    let { client } = req.info;
    if (!appVersion || !os) return res.invalidParams();
    
    let version = Config.data['CURRENT_VERSION'];
    if (!version) {
        next();
    }

    let currentVersion = version.subConfigs[`${client.code.toUpperCase()}_${os.toUpperCase()}`];
    let required = version.subConfigs[`${client.code.toUpperCase()}_${os.toUpperCase()}_REQUIRED`];
    if (!currentVersion)
        return res.invalidParams();
    req.info.currentVersion = {
        currentVersion: currentVersion.value,
        isRequired: required ? required.value : 'false'
    }

    next();



};
