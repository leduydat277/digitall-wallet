
module.exports = async function (req, res, next) {
    let { appVersion, os } = req.body;
    if (!appVersion || !os) return res.invalidParams();

    let version = Config.data['CURRENT_VERSION'];
    if (!version) {
        next();
    }

    let currentVersion = version.subConfigs[`CORPORATE_${os.toUpperCase()}`];
    let required = version.subConfigs[`CORPORATE_${os.toUpperCase()}_REQUIRED`];
    if (!currentVersion)
        return res.invalidParams();

    req.info.currentVersion = {
        currentVersion: currentVersion.value,
        isRequired: required ? required.value : 'false'
    }

    next();



};
