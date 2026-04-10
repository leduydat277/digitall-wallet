/**
 * RPReportController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */
const moment = require('moment');
const ObjectId = require('mongodb').ObjectId;

const XlsxTemplate = require('xlsx-template');
let uuid = require('uuid');
const _ = require('lodash');
const fs = require("fs");
let path = require('path');

module.exports = {
    /**
     * @author Dev01
     * @edited1 Dev02  (add '$set' when record update)
     */
    adminGetReport: async function (req, res) {
        let { reportName, startDate, endDate, reportType } = req.body;
        let officer = req.info.user;
        try {
            //validate field
            if (!reportName || !reportType || !startDate || !endDate)
                return res.badRequest();
            if (Object.values(RPReport.REPORT_TYPE).indexOf(reportType) == -1)
                return res.invalidParams();

            let dStartDate = moment(startDate);
            let dEndDate = moment(endDate);
            let limitRange = 3; //month
            try {
                limitRange = Config.REPORT.subConfigs.LIMIT_DATE.value;
            } catch (e) {
            }

            if (!dStartDate.isValid() || !dEndDate.isValid() || dEndDate.diff(dStartDate, 'months') >= limitRange || moment(startDate).diff(moment(), "seconds") >= 0) {
                return res.invalidParams();
            }

            //create pending report
            let reportObj = {
                name: reportName, // name of report
                type: reportType, // type of report, currency
                status: 'inProgress',
                startDate: new Date(startDate),
                endDate: new Date(endDate),
                template: RPReport.REPORT_TEMPLATE[reportType],
                createdBy: { id: officer.id, name: officer.name, phone: officer.phone, roles: officer.roles, client: 'officer' },
                owner: 'cbm',
                createdAt: new Date()
            };

            let rs = await RPReport.getDatastore().manager.collection('rpreport').insertOne(reportObj);
            let recordId = rs.insertedId;
            //response to user to free connection
            res.ok({ data: reportObj });

            //check report template
            let template = checkReportTemplate(RPReport.REPORT_TEMPLATE[reportType]);
            if (!template) {
                return await RPReport.getDatastore().manager.collection('rpreport').updateOne({ _id: recordId }, {
                    $set: {
                        status: 'failed',
                        errorMsg: 'Template not found'
                    }
                });
            }

            //call report function to make report data
            let reportData = RPReport[reportType] ? (await RPReport[reportType](startDate, endDate)) : null;

            //if reportType not support
            if (!reportData) {
                return await RPReport.getDatastore().manager.collection('rpreport').updateOne({ _id: recordId }, {
                    $set: {
                        status: 'failed',
                        errorMsg: 'Can not make report'
                    }
                });
            }

            let isRetryable = reportData.isRetryable || reportType != RPReport.REPORT_TYPE.TXT_DAILY;

            //update report to UPLOADING status
            await RPReport.getDatastore().manager.collection('rpreport').updateOne({ _id: recordId }, {
                $set: {
                    status: 'uploading',
                    metadata: isRetryable ? JSON.stringify(reportData) : null
                }
            });

            //fill report data to template and upload
            let upload = await fillReportDataAndUpload(reportData.report, RPReport.REPORT_TEMPLATE[reportType]);
            console.log('UPLOAD: ', upload);
            //update report to DONE and attach report url
            if (upload) { //upload success
                await RPReport.getDatastore().manager.collection('rpreport').updateOne({ _id: recordId }, {
                    $set: {
                        status: 'done',
                        reportUrl: upload.Location,
                        errorMsg: 'Complete'
                    }
                });
            } else if (!isRetryable) {
                await RPReport.getDatastore().manager.collection('rpreport').updateOne({ _id: recordId }, {
                    $set: {
                        status: 'failed',
                        errorMsg: 'Can not upload report file'
                    }
                });
            } else {
                await RPReport.getDatastore().manager.collection('rpreport').updateOne({ _id: recordId }, {
                    $set: {
                        status: 'idle',
                        errorMsg: 'Can not upload report file'
                    }
                });
            }

            let ntfCode = '', data = {};
            try {
                if (upload) {
                    ntfCode = Config.data.NOTIFICATION.subConfigs.GEN_CBM_REPORT_DONE.value;
                    data = { name: reportObj.createdBy.name, link: upload.Location, dateTime: new Date(), reportName: reportObj.name }
                } else {
                    ntfCode = Config.data.NOTIFICATION.subConfigs.GEN_CBM_REPORT_FAILED.value;
                    data = { name: reportObj.createdBy.name, dateTime: new Date(), reportName: reportObj.name }
                }
            } catch (error) { }

            if (ntfCode) {
                let ntfTemplate = await Notification.findOne({ code: ntfCode });
                if (ntfTemplate)
                    Notification.pushTemplateToSingleUser({
                        templateId: ntfTemplate.id,
                        user: reportObj.createdBy, data
                    }).then(rs => { }).catch(err => { })
            }
        } catch (e) {
            console.log('ERROR: ', e)
        }
    },

    /**
     * @author Dev01
     * @edited1 Dev02  (add '$set' when record update)
     */
    retryGetReport: async (req, res) => {
        let { reportId } = req.body;
        let officer = req.info.user;

        if (!reportId)
            return res.badRequest();

        try {
            let reportObj = RPReport.findOne({ id: reportId });
            if (!reportObj || reportObj.status != 'idle')
                return res.error({ message: 'Report can not be executed' });

            //response to user to free connection
            res.ok();

            let reportData = JSON.parse(reportObj.metadata);

            let isRetryable = reportType != RPReport.REPORT_TYPE.TXT_DAILY;

            //update report to UPLOADING status
            await RPReport.getDatastore().manager.collection('rpreport').updateOne({ _id: ObjectId(reportId) }, { $set: { status: 'uploading' } });

            //fill report data to template and upload
            let upload = await fillReportDataAndUpload(reportData, RPReport.REPORT_TEMPLATE[reportObj.type], true);

            //update report to DONE and attach report url
            if (upload) { //upload success
                await RPReport.getDatastore().manager.collection('rpreport').updateOne({ _id: ObjectId(reportId) }, { $set: { status: 'done', reportUrl: upload.Location, errorMsg: 'Complete' } });
            } else if (!isRetryable) {
                await RPReport.getDatastore().manager.collection('rpreport').updateOne({ _id: ObjectId(reportId) }, { $set: { status: 'failed', errorMsg: 'Can not upload report file' } });
            } else {
                await RPReport.getDatastore().manager.collection('rpreport').updateOne({ _id: ObjectId(reportId) }, { $set: { status: 'idle', errorMsg: 'Can not upload report file' } });
            }

            let ntfCode = '', data = {};
            try {
                if (upload) {
                    ntfCode = Config.data.NOTIFICATION.subConfigs.GEN_CBM_REPORT_DONE.value;
                    data = { name: reportObj.createdBy.name, link: upload.Location, dateTime: new Date(), reportName: reportObj.name }
                } else {
                    ntfCode = Config.data.NOTIFICATION.subConfigs.GEN_CBM_REPORT_FAILED.value;
                    data = { name: reportObj.createdBy.name, dateTime: new Date(), reportName: reportObj.name }
                }
            } catch (error) { }
            if (ntfCode) {
                let ntfTemplate = await Notification.findOne({ code: ntfCode });
                if (ntfTemplate)
                    Notification.pushTemplateToSingleUser({
                        templateId: ntfTemplate.id,
                        user: reportObj.createdBy, data
                    }).then(rs => { }).catch(err => { })
            }
        } catch (e) {
            console.log('retryGetReport: ', err);
            return res.invalidParams();
        }

    },

    /**
     * @author Dev02
     * @createdAt 02/02/2021
     * @function findCBMReport (get list cbm report)
     */
    findCBMReport: async (req, res) => {
        try {
            let dataReq = validateData.validateFilterRequest("CBM_REPORT", req);
            let { skip, limit, status, fromDate, toDate, type } = dataReq;
            let query = { where: {} };

            if (status) query.where.status = status;
            if (type) query.where.type = type;
            if (fromDate) {
                toDate = toDate || new Date();
                query.where.createdAt = {
                    '>=': common.getDateTimeFormat(fromDate, 'start'),
                    '<=': common.getDateTimeFormat(toDate)
                }
            }

            // let total = await RPReport.count(query);
            query.skip = skip || 0;
            query.limit = limit || 10;
            let data = await RPReport.find(query).sort('createdAt DESC');

            return res.ok({ data });
        } catch (error) {
            return res.serverError();
        }
    }
};

let checkReportTemplate = async (templateName) => {
    return true;
};

let fillReportDataAndUpload = async (reportData, templateName, retryCount = 0) => {
    console.log('retry:', retryCount);

    if (retryCount > 3) {
        return null;
    }
    try {
        let storageService = Config.data.AMAZONE_S3.subConfigs.STORAGE_SERVICE.value;
        const templatePath = path.join(__dirname, '../../templates/cbm/', templateName + '.xlsx');
        let templateData = await fs.readFileSync(templatePath);
        let template = new XlsxTemplate(templateData);

        template.substitute(1, reportData);

        let bigdata = template.generate();

        let date = moment(new Date()).format('DDMMYYYY');
        let myUUID = uuid.v4();
        let filename = templateName + "_" + date + "_" + myUUID + ".xlsx";

        const buffer = Buffer.from(bigdata, 'binary');

        let rs = await common.uploadFile('', Config.data.AMAZONE_S3.subConfigs.BUCKET_DOWNLOAD.value, filename, buffer, 'application/vnd.ms-excel', 'public-read' );
        return rs.all;
        
    } catch (err) {
        console.log('Error:', err);
        return fillReportDataAndUpload(reportData, templateName, retryCount + 1);
    }
};


