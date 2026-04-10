
module.exports = async (req, res, next) => {
    try {
        let ip = req.ipSource;
        let { deviceId, DEVICEID } = req.body;
        deviceId = (deviceId || DEVICEID || req.info.user.deviceId);
        let phone = req.info.user.phone;
        let citizenId = req.info.user.citizenId;
        let query = { or: [], 'blockLevel.type': { '!=': [Blacklist.LEVEL.UPGRADE_KYM, Blacklist.LEVEL.REGISTRATION] } };
        if (ip) {
            query.or.push({ 'blockBy.ip': ip })
        }

        if (deviceId) {
            query.or.push({ 'blockBy.deviceId': deviceId })
        }

        if (phone) {
            query.or.push({ 'blockBy.phone': phone })
        }
        if (citizenId) {
            query.or.push({ 'blockBy.citizenId': citizenId })
        }

        let blacklists = await Blacklist.find(query).meta({ enableExperimentalDeepTargets: true });
        //check block
        for (let bl of blacklists) {
            //push alert/warning
            let templateId = bl.blockLevel.notification;
            let target = bl.blockLevel.target;
            Notification.pushTemplateToGroupUser({ templateId: templateId, groups: target, data: { ...bl, ...req.body, ...req.info.user, deviceId, ip, action: req.options.action } }).then(rs => {
                log.logFile('validateReceiverBlacklist', 'checkBlacklist', 'noti SUCCESS', rs);
            }, err => {
                log.logFile('validateReceiverBlacklist', 'checkBlacklist', 'noti FAILED', { err: err.stack || err.message });
            });
            if (bl.blockLevel.level !== Blacklist.LEVEL.WARNING) {
                return res.forbidden({ message: 'Forbidden' });
            }
        }
     

        return next();
    } catch (err) {
        log.logFile('Policy', 'blacklist', err);
        sails.log(err)
        return res.serverError();
    }

};
