/**
 * ReportSummaryController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */

module.exports = {
    
    reportSummary: async (req, res) => {
        let dataReq = validateData.validateFilterRequest("REPORT_SUMMARY", req);
        let { skip, limit, name, regFrom, regTo, status, startDate, endDate } = dataReq
        let { user } = req.info
        try {
            let db = ReportSummary.getDatastore().manager;
            let collection = db.collection(ReportSummary.tableName);
            let registerAt = null;
            regFrom = regFrom || startDate;
            regTo = regTo || endDate;
            if (regFrom) {
                registerAt = {
                    "$gte": common.getDateTimeFormat(regFrom, 'start')
                };
            }
            if (regTo) {
                registerAt = {
                    "$lte": common.getDateTimeFormat(regTo, 'end')
                };
            }
            if (regFrom && regTo) {
                registerAt = {
                    "$gte": common.getDateTimeFormat(regFrom, 'start'),
                    "$lte": common.getDateTimeFormat(regTo, 'end')
                };
            }
            if (!user) return res.serverError({ message: err.message })
            let options = {
                'user.id': user.id
            }
            if (name) options.name = { $regex: new RegExp(name, 'i') }
            if (status) options.status = status
            if (registerAt) options.createdAt = registerAt

            let total = await collection.countDocuments(options)
            skip = skip ? skip : 0
            let result = await collection.find(options).skip(skip).limit(limit).sort({ _id: -1 }).toArray()
            for (let item of result) {
                item.id = item._id.toString()
                delete item._id
            }
            if (result) {
                result.forEach(_e => {
                    if (_e.link) {
                        _e.link = Config.data.AMAZONE_S3.subConfigs.LINK_URL.value + _e.link
                    }
                });
            }
            res.ok({
                total: total,
                data: result
            })
        } catch (error) {
            return res.serverError({ message: err.message });
        }
    }
}