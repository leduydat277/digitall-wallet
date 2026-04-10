const moment = require('moment')

module.exports = function (req, res, next) {
    let { startDate, endDate } = req.body;
    let client = req.info.client;
    if (!startDate || !endDate) {
        return res.error(respCode.get(res, respCode.INVALID_START_DATE_OR_END_DATE));
    }
    let max = Config.data.API && Config.data.API.subConfigs[`MAX_DAYS_${client.code.toUpperCase()}`] && Config.data.API.subConfigs[`MAX_DAYS_${client.code.toUpperCase()}`].value ? Config.data.API.subConfigs[`MAX_DAYS_${client.code.toUpperCase()}`].value : constant.API[`MAX_DAYS_${client.code.toUpperCase()}`];
    if (moment(new Date(endDate)).diff((new Date(startDate)), 'days') > max) {
        return res.error(respCode.get(res, respCode.INVALID_START_DATE_OR_END_DATE));
    }
    else {
        next();
    }
}