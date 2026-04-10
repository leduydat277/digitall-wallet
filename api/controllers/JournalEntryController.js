/**
 * JournalEntryController
 *
 * @description :: Server-side logic for managing journalentries
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */
const moment = require('moment')
module.exports = {
    /**
     * date: {'>=': fromDate, '<=': toDate}
     * transaction: {code: transCode, name: transName, amount: transAmount}
     * glAccount: [glCode*]
     *
     */
    findJournalEntries: async (req, res) => {
        try {
            let result = await getListJournalEntry(req, res);
            return res.ok({ data: result.entries, count: result.count });
        } catch (err) {
            return res.serverError();
        }
    },


    exportJournalEntry: (req, res) => getListJournalEntry(req, res, 'export')
}

const getListJournalEntry = async (req, res, type = 'list') => {
    try {
        let { skip, limit, from, to, transRefId, glCode, status, service } = req.body, count = 0, entries = [];
        let { user, client } = req.info;

        let db = JournalEntryNew.getDatastore().manager;
        let collection = db.collection(JournalEntryNew.tableName);
        let query = {};

        if (from) {
            to = to || new Date()
            query.createdAt = {
                "$gte": common.getDateTimeFormat(from, 'start'),
                "$lte": common.getDateTimeFormat(to)
            }
        }
        if (transRefId) {
            query['transRefId'] = { '$regex': new RegExp(transRefId, 'i') }
        }

        if (glCode && glCode.length) {
            query.$or = [
                { debit: { $in: glCode } },
                { credit: { $in: glCode } }
            ]
        }
        if (status) {
            query.status = status
        }

        if (service && service.length > 0) {
            query['service'] = { $in: service }
        }

        if (type === 'export') {
            let exportFields = (Config.data.FILE_UPLOAD_SETTING.subConfigs.JOURNAL_ENTRY || {}).value.exportFields || "";
            let maxRow = (Config.data.FILE_UPLOAD_SETTING.subConfigs.JOURNAL_ENTRY_MAX_ROWS_EXPORT || {}).value || constant.MAX_ROWS_EXPORT;

            if (!exportFields) {
                return res.error(respCode.get(res, respCode.BAD_SYSTEM_CONFIG_INFO))
            }
            let selectFields = ['stepOrder', 'transRefId', 'createdAt', 'serviceName', 'debit', 'credit', 'amount', 'currency', 'status', 'desc']
            let checkFields = exportFile.buildFields('csv', exportFields, selectFields);
            if (!checkFields || checkFields.err) {
                return res.error(checkFields)

            }
            let { listSelectFields, headers } = checkFields;
            let selected = {}
            for (let item of listSelectFields) {
                selectFields[item] = 1
            }
            let total = await collection.countDocuments(query)

            if (!total) {
                return res.error(respCode.get(res, respCode.ERR_NO_DATA_EXPORT))
            } else if (total > maxRow) {
                return res.error(respCode.get(res, respCode.ERR_DATA_TOO_BIG))
            }

            let objReportSummary = await ReportSummary.create({
                name: constant.EXPORT_NAME.JOURNAL_ENTRY,
                user: {
                    id: user.id,
                    phone: user.phone,
                    name: user.name,
                    client: client.code
                },
                status: constant.STATUS.PROCESSING
            });
            let checkMethod = exportFile.buildMethod('csv', constant.EXPORT_NAME.JOURNAL_ENTRY, headers, '')
            if (!checkMethod || checkMethod.err) {
                return res.error(checkMethod)
            }
            res.ok();
            let { csvWriter, dir, filename } = checkMethod;

            const numRecord = constant.EXPORT_LIMIT;
            skip = 0;
            try {
                while (true) {
                    let result = await collection.find(query).project(selected).skip(skip).limit(numRecord).sort({ _id: -1 }).toArray()
                    for (let item of result) {
                        item.id = item._id.toString()
                        delete item._id
                    }
                    let records = []
                    result.forEach(obj => {
                        let row = []
                        obj.createdAt = moment(obj.createdAt).format('YYYY-MM-DD HH:mm');

                        if (csvWriter) {
                            selectFields.forEach(field => {
                                let columValue = common.mappingField(obj, field);
                                row.push(columValue);

                            })
                            records.push(row);
                        }
                    })

                    if (csvWriter) {
                        await csvWriter.writeRecords(records);
                    }

                    if (result.length < numRecord) break;
                    skip += result.length;
                }
                await exportFile.moveFile('csv', user, dir, constant.EXPORT_NAME.JOURNAL_ENTRY, filename, objReportSummary, 'JOURNAL_ENTRY');
                return;
            } catch (error) {
                pubsub.publish('EXPORT_FILE', {
                    report: objReportSummary,
                    status: constant.STATUS.FAILED,
                    user, link: "", template: `JOURNAL_ENTRY_FAILED`,
                    desc: error.message
                });
                log.logFile('JournalEntryController', ' getListJournalEntry', 'error', error.stack);
            }
        } else {
            count = await collection.countDocuments(query)
            skip = skip || 0;
            limit = limit || constant.NUM_LIST_ITEM;
            entries = await collection.find(query).skip(skip).limit(limit).sort({ _id: -1 }).toArray()
            for (let item of entries) {
                item.id = item._id.toString()
                delete item._id
            }
        }

        return { count, entries };
    } catch (error) {
        return res.serverError();
    }
}

