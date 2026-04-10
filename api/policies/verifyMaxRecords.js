module.exports = function (req, res, next) {
    let start = req.body.start;
    let number = req.body.number;
    let client = req.info.client;
    if (start == null || isNaN(start) || isNaN(number)) {
        return res.error(respCode.get(res, respCode.INVALID_START_OR_NUMER));
    }
    let max = Config.data.API && Config.data.API.subConfigs[`MAX_RECORDS_${client.code.toUpperCase()}`] && Config.data.API.subConfigs[`MAX_RECORDS_${client.code.toUpperCase()}`].value ? Config.data.API.subConfigs[`MAX_RECORDS_${client.code.toUpperCase()}`].value : constant.API[`MAX_RECORDS_${client.code.toUpperCase()}`];
    if (number > max) {
        return res.error(respCode.get(res, respCode.INVALID_START_OR_NUMER));
    }
    if (start == null || isNaN(start) || isNaN(number)) {
        return res.error(respCode.get(res, respCode.INVALID_START_OR_NUMER));
    }
    else {
        next();
    }
}