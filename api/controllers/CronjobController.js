/**
 * CronjobController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */
const moment = require('moment')

module.exports = {


    executeGLReport: async (req, res) => {
        let result = await ReportGL.createGLReport();
        result == result == true ? true : false
        res.json(result)
    },

    checkCronJob: async (req, res) => {
        let result = await Task.checkCronJob();
        return res.ok();

    },


    reverseExpiredCashCode: async (req, res) => {
        let { ccid } = req.body;
        let responseImmediately = true;
        try {
            responseImmediately = Config.data['CRONJOB'].subConfigs['RESPONSE_IMMEDIATELY'].value;
        } catch (e) {

        }
        try {
            if (!ccid) return res.json(false);

            if (responseImmediately)
                res.json(true);

            let result = await CashCode.reverseExpiredCashCode(ccid);

            log.logFile('officer', 'reverseExpiredCashCode', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'reverseExpiredCashCode',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer reverseExpiredCashCode",
                "input": {
                    "headers": {
                        'clientip': req.headers.clientip,
                        'ipSource': req.ipSource,
                        'accept-language': req.headers['accept-language'],
                        'content-length': req.headers['content-length'],
                        'country': req.headers['cloudfront-viewer-country'] || undefined,
                        'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                    },
                    "body": { ...req.body, }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });

            if (!responseImmediately)
                return res.json(result);
        } catch (e) {
            sails.log(e);
            if (!responseImmediately)
                return res.json(false);
        }
    },

  

    checkMissedExpiredCashCode: async (req, res) => {
        try {
            let limitMinus = Config.data['CRONJOB'] && Config.data['CRONJOB'].subConfigs['CONDITION_MINUTES_CASHCODE'] ? Config.data['CRONJOB'].subConfigs['CONDITION_MINUTES_CASHCODE'].value : 1;
            let limitRecord = Config.data['CRONJOB'] && Config.data['CRONJOB'].subConfigs['MAX_LIMIT_RECORD_FILE'] ? Config.data['CRONJOB'].subConfigs['MAX_LIMIT_RECORD_FILE'].value : 100;
            let missedCashcodes = await CashCode.find({ expiredAt: { '<=': moment().subtract(limitMinus, 'minutes').toDate() }, status: 'pending' }).limit(limitRecord);
            let numberDelay = Config.data['CRONJOB'] && Config.data['CRONJOB'].subConfigs['NUMBER_CASH_CODE_FOR_DELAY'] ? Config.data['CRONJOB'].subConfigs['NUMBER_CASH_CODE_FOR_DELAY'].value : 50;
            let timeDelay = Config.data['CRONJOB'] && Config.data['CRONJOB'].subConfigs['TIME_FOR_DELAY_LOOP_CASH_CODE'] ? Config.data['CRONJOB'].subConfigs['TIME_FOR_DELAY_LOOP_CASH_CODE'].value : 1000;
            if (missedCashcodes) {
                for (let [index, item] of missedCashcodes.entries()) {
                    if (index != 0 && index % numberDelay == 0) {
                        await wait(timeDelay);
                    }
                    Task.callReversalApi(item).then(rs => {
                    })
                }
            }
            return res.ok({
                total: missedCashcodes.length
            });
        } catch (e) {
            log.logFile('CronjobController', 'checkMissedExpiredCashCode', e.stack);
            return res.json(false);
        }
    },

    removeTokenExpired: async (req, res) => {
        let { } = req.body;
        // await Test.create({value: 'jobid_' + jobId, obj: {body: req.body, query: req.query}});
        let result = await Token.removeTokenExpired();
        return res.json(result);

    },
    refreshConfigs: async (req, res) => {
        let result = await Config.refreshConfigs();
        return res.ok();

    },
    correctFailedChecksums: async (req, res) => {
        let result = await Pocket.correctFailedChecksums();
        return res.json(result);

    },
    resetAgentEndOfDay: async (req, res) => {
        let result = await AgentStatistic.resetStatistics();
        return res.json(result);

    },
    resetMerchantEndOfDay: async (req, res) => {
        let result = await MerchantStatistic.resetStatistics();
        return res.json(result);

    },
    resetCustomerEndOfDay: async (req, res) => {
        let result = await CustomerStatistic.resetStatistics();
        return res.json(result);

    },
    updateBankAccountExpired: async (req, res) => {
        let result = await BankAccount.updateBankAccountExpired();
        return res.json(result);

    },

    

    startImportFile: async (req, res) => {
        try {
            console.log('timeImport', new Date().toLocaleString());

            let { taskid } = req.body;
            if (!taskid) {
                return res.invalidParams();
            }
            log.logFile('Taskqueue', 'startImportFile' + 'TIME' + moment().format('YYYY-MM-DD hh:mm:ss:SSS') + 'JOB' + taskid);
            let task = await TaskQueue.updateOne({ id: taskid, status: TaskQueue.STATUS.PENDING }).set({ status: TaskQueue.STATUS.INPROGRESS });

            if (task) {
                let model = sails.models[task.models.toLowerCase()];
                if (model && model[task.funcName] && typeof (model[task.funcName]) == 'function') {
                    model[task.funcName](task).then(rs => {
                    });
                    return res.json(true);
                }
                else {
                    return res.error(respCode.get(res, respCode.CAN_NOT_START_UPLOAD));
                }
            } else {
                return res.error(respCode.get(res, respCode.CAN_NOT_START_UPLOAD));
            }
        } catch (err) {
            log.logFile('CronjobController', 'startImportFile ', req.body.taskid)
            return res.serverError();
        }
    },

    checkMissedImportFile: async (req, res) => {
        try {
            let limitMinus = Config.data['CRONJOB'] && Config.data['CRONJOB'].subConfigs['CONDITION_MINUTES_FILE'] ? Config.data['CRONJOB'].subConfigs['CONDITION_MINUTES_FILE'].value : 1;
            let limitRecord = Config.data['CRONJOB'] && Config.data['CRONJOB'].subConfigs['MAX_LIMIT_RECORD_FILE'] ? Config.data['CRONJOB'].subConfigs['MAX_LIMIT_RECORD_FILE'].value : 100;
            let missedFile = await TaskQueue.find({ createdAt: { '<=': moment().subtract(limitMinus, 'minutes').toDate() }, status: 'pending' }).limit(limitRecord);
            let numberDelay = Config.data['CRONJOB'] && Config.data['CRONJOB'].subConfigs['NUMBER_RECORD_FOR_DELAY'] ? Config.data['CRONJOB'].subConfigs['NUMBER_RECORD_FOR_DELAY'].value : 50;
            let timeDelay = Config.data['CRONJOB'] && Config.data['CRONJOB'].subConfigs['TIME_FOR_DELAY_LOOP_RECORD'] ? Config.data['CRONJOB'].subConfigs['TIME_FOR_DELAY_LOOP_RECORD'].value : 1000;

            if (missedFile) {
                // for (let [index, item] of missedFile.entries()) {
                for (let i = 0; i < missedFile.length; i++) {
                    if (i != 0 && i % numberDelay == 0) {
                        await wait(timeDelay);
                    }
                    Task.callImportApi(missedFile[i]).then(rs => {
                    })
                }
            }
            return res.ok({
                total: missedFile.length
            });
        } catch (e) {
            log.logFile('CronjobController', 'checkMissedImportFile', e.stack);
            return res.json(false);
        }
    },

};

async function wait(ms) {
    return new Promise(resolve => {
        console.log('time Res', new Date().toLocaleString());
        setTimeout(resolve, ms);
    });
}