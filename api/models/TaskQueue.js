/**
 * TaskQueue.js
 *
 * @description :: A model definition.  Represents a database table/collection/etc.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */
const moment = require('moment');



let xlsx = require('node-xlsx')

module.exports = {
  TYPE: {
    RECORD: 'record',
    FILE: "file"
  },
  FUNC: {
    UPLOADCUSTOMER: 'uploadFileCustomer',
    UPLOADMERCHANT: 'uploadFileMerchant',
    UPLOADAGENT: 'uploadFileAgent',
    REGISTERCUSTOMER: 'registerCustomer',
    REGISTERAGENT: 'registerAgent',
    REGISTERMERCHANT: 'registerMerchant',
    CHANGECUSTOMEROFFER: 'changeCustomerOffer',
  },
  UPLOAD_FOR: {
    CUSTOMER: "Customer OnBoard",
    AGENT: "Agent OnBoard",
    MERCHANT: "Merchant OnBoard",
    CASHIN: "CashIn For Agent",
    RECORD_MERCHANT: "Merchant Record",
    RECORD_AGENT: "Agent Record",
    CHANGE_CUSTOMER_OFFER: "Change Customer Offer",
  },
  STATUS: {
    PENDING: 'pending',
    INPROGRESS: 'inProgress',
    COMPLETE: 'complete',
    FAIL: 'fail'
  },
  INPROGRESS: false,
  attributes: {
    type: { type: 'string' },
    meta: { type: 'json' },
    status: { type: 'string', isIn: ['pending', 'inProgress', 'complete', 'fail'] },
    timeout: { type: 'number', columnType: 'integer' },
    logDetail: { type: 'json' },
    totalRaw: { type: 'number', columnType: 'integer' },
    funcName: { type: 'string', defaultsTo: '', allowNull: true },
    parent: { type: 'string', defaultsTo: '', allowNull: true },
    models: { type: 'string', defaultsTo: '', allowNull: true },
    createdBy: { type: 'json' },
    uploadFor: { type: 'string', defaultsTo: '', allowNull: true },// file , record
    fileName: { type: 'string', defaultsTo: '', allowNull: true },
    uploadBy: { type: 'string', defaultsTo: '', allowNull: true }
  },

  //get job peding to runing
  // Edit by Dev03 01/11/2019 
  getJobToDoing: async function () {
    try {
      console.log("TaskQueue.INPROGRESS", TaskQueue.INPROGRESS)
      if (!TaskQueue.INPROGRESS) {
        TaskQueue.INPROGRESS = true
        let task = await TaskQueue.find({ where: { status: 'pending' } }).limit(1)
        if (task.length > 0) {
          task = task[0]
          let model = sails.models[task.models.toLowerCase()];
          if (model && model[task.funcName] && typeof (model[task.funcName]) == 'function') {
            let updated = await TaskQueue.update({
              where: {
                id: task.id
              }
            }, {
              status: TaskQueue.STATUS.INPROGRESS
            })
            return model[task.funcName](task);
          }
        } else {
          TaskQueue.INPROGRESS = false;


        }
      } else {
        //if task is running, just wait for next cycle
      }
    } catch (err) {
      TaskQueue.INPROGRESS = false
      log.logFile('Taskqueue', 'getJobToDoing' + 'TIME' + moment().format('YYYY-MM-DD hh:mm:ss:SSS'), err.stack);

    }


  },

  getJobToPerform: function () {
    try {
      console.log("TaskQueue.INPROGRESS", TaskQueue.INPROGRESS)
      if (!TaskQueue.INPROGRESS) {
        TaskQueue.INPROGRESS = true
        checkTaskQueue();
      } else {
        //if task is running, just wait for next cycle
      }
    } catch (err) {
      TaskQueue.INPROGRESS = false
      log.logFile('Taskqueue', 'getJobToDoing' + 'TIME' + moment().format('YYYY-MM-DD hh:mm:ss:SSS'), err.stack);

    }


  },


  finishTask: async (opts) => {
    let { task, err, status, message } = opts
    let logDetail = task.logDetail
    if (logDetail) {
      logDetail.message = message
    }

    let taskUpdate = await TaskQueue.updateOne({ where: { id: task.id } }, { status: status, logDetail: (logDetail) ? logDetail : { message: message } });

    if (taskUpdate && taskUpdate.meta && taskUpdate.meta.taskFinish) {
      pubsub.publish('IMPORT_COMPLETE', { task: taskUpdate });
    }

    return;
  },

  startUploadFile: async () => {

    console.log("startUploadFile........................")
    if (!TaskQueue.INPROGRESS) {
      log.logFile('Taskqueue', 'startUpload' + 'TIME' + moment().format('YYYY-MM-DD hh:mm:ss:SSS'));
      console.log("call getJobToDoing .........................");
      // TaskQueue.getJobToDoing()
      TaskQueue.getJobToPerform()
    }


  },

  updateInprogress: async () => {
    TaskQueue.INPROGRESS = false
  },

  /// use for import file dynamic
  recordTask: async (meta) => {
    let { data, parent } = meta;
    try {

      let number = (data.length > constant.IMPORT_LIMIT) ? constant.IMPORT_LIMIT : data.length;
      let start = 0;
      let done = 0;
      let arrData = [];
      let amountData = 0;
      while (true) {
        if (start >= data.length) {
          done = 1;
          break;
        }
        for (let i = start; i < start + number; i++) {
          let item = data[i];
          if (!item) { break; }
          let rowItem = {
            type: TaskQueue.TYPE.RECORD,
            meta: {
              jobParam: item,
              "taskFinish": false
            },
            parent: parent.id,
            status: TaskQueue.STATUS.PENDING,
            timeout: constant.UPLOAD_TIME_OUT,
            funcName: parent.funcName,
            fileName: parent.fileName,
            models: parent.models,
            uploadFor: parent.uploadFor,
            createdBy: parent.createdBy
          }
          if (parent.meta.offerId) rowItem.meta.jobParam.offerId = parent.meta.offerId
          arrData.push(rowItem)
        }
        let created = await TaskQueue.createEach(arrData);
        amountData += created.length;
        created.forEach(item => {
          let cronjobEvent = {
            className: 'taskqueue',
            funcName: 'importTaskData',
            metadata: { eventId: item.id, metadata: { id: item.id } }
          }
          try {
            eventStream.publishEvent(eventStream.EVENT_TYPE.PARALLEL, cronjobEvent);
          } catch (err) {
            log.logFile('TaskQueue', 'createSingleEvent', err.stack)
          }
        })
        start = start + number;
        arrData.length = 0;

      }


      if (done) {
        await TaskQueue.updateOne({ id: parent.id }).set({
          status: TaskQueue.STATUS.COMPLETE,
          totalRaw: amountData,
          logDetail: {
            "message": "Read file successfully"
          }
        })

      }
    } catch (err) {
      log.logFile('TaskQueue', 'recordTask', err.message);
      await TaskQueue.updateOne({ id: parent.id }).set({
        status: TaskQueue.STATUS.COMPLETE,
        logDetail: respCode.INTERNAL_SERVER_ERROR
      })
      return respCode.INTERNAL_SERVER_ERROR;
    }

  },
  /// use for import file dynamic


  importFile: async (opts) => {
    let { funcName, models, uploadFor, user, fileName, cronjobEvent, file, configName, subFieldName, offerId } = opts;
    if (!configName) {
      return respCode.BAD_SYSTEM_CONFIG_INFO;
    }
    let objectConfig = await Config.findOne({ code: 'FILE_UPLOAD_SETTING' });
    if (!objectConfig || !objectConfig.subConfigs[configName] || !objectConfig.subConfigs[configName].value || !objectConfig.subConfigs[configName].value.fields) {
      return respCode.BAD_SYSTEM_CONFIG_INFO;
    }
    let configFields = objectConfig.subConfigs[configName].value.fields;
    if (subFieldName) {
      if (!objectConfig.subConfigs[configName].value[subFieldName]) {
        return respCode.BAD_SYSTEM_CONFIG_INFO;
      }
      configFields = objectConfig.subConfigs[configName].value[subFieldName]
    }

    let s3ImageObj = await common.uploadFile(opts.file);
    if (!s3ImageObj) {
      return respCode.INTERNAL_SERVER_ERROR;
    }
    let url = (s3ImageObj) ? s3ImageObj.all.Location : ''
    let options = {
      type: TaskQueue.TYPE.FILE,
      meta: { bucket: s3ImageObj.all.Bucket, key: s3ImageObj.all.key, fileName: fileName },
      status: TaskQueue.STATUS.PENDING,
      timeout: constant.UPLOAD_TIME_OUT,
      funcName: funcName,
      fileName: fileName,
      models: models,
      uploadFor: uploadFor,
      createdBy: { id: user.id, code: user.code, name: user.name, phone: user.phone, email: user.email, client: 'officer' }
    }

    if (funcName === TaskQueue.FUNC.CHANGECUSTOMEROFFER) {
      options.meta.offerId = offerId
    }

    try {

      let worksheet = await TaskQueue.readFile(s3ImageObj, file);
      if (configFields && configFields.length > 0) {
        worksheet = TaskQueue.validateWorksheet(worksheet, configFields, file.mimetype);
        if (worksheet.status) {
          return worksheet.error;
        }
        worksheet = worksheet.data;
      }
      if (Config.data.FILE_UPLOAD_SETTING.subConfigs.MAX_ROWS_UPLOAD.value < worksheet.length) {
        options.status = TaskQueue.STATUS.FAIL

        await TaskQueue.create(options)
        return respCode.UPLOAD_FILE_TO_MAX;
      } else {
        let created = await TaskQueue.create(options);
        TaskQueue.recordTask({ data: worksheet, parent: created });
        return created;
      }
    } catch (err) {
      log.logFile('TaskQueue', ' importFile', err)
      options.status = TaskQueue.STATUS.FAIL;
      try {
        let crt = await TaskQueue.create(options);
        return respCode.INTERNAL_SERVER_ERROR

      } catch (err) {
        return respCode.INTERNAL_SERVER_ERROR
      }


    }
  },
  /// use for import file dynamic

  validateWorksheet: (worksheet, configFields, fieldType) => {
    let arr = [];
    let exit = false;
    let response = {
      status: 0,
      error: {},
      data: worksheet
    }
    for (let i = 0; i < worksheet.length; i++) {
      let item = common.replacedObjectKey(worksheet[i]);
      let objectData = {};
      for (let j = 0; j < configFields.length; j++) {
        let conf = configFields[j];
        let result = Object.keys(item).filter(key => key == conf.name);
        if (conf.isRequired && (!result || result.length == 0)) {
          response.status = 1;
          response.error = ({
            err: conf.responseError ? conf.responseError.error : respCode.INVALID_PARAMS.err,
            message: conf.responseError ? conf.responseError.message : 'Wrong ' + conf.name
          })

          break;
        }
        if (conf.type == 'json' && fieldType != 'application/json') {
          try {
            item[conf.name] = JSON.parse(item[conf.name])
          } catch (err) {

          }
        } else if (conf.type == 'array' && fieldType != 'application/json') {
          try {
            item[conf.name] = eval(item[conf.name])
          } catch (err) {

          }
        }
        if (conf.type == 'string' && item[conf.name]) {
          item[conf.name] = item[conf.name].toString().trim();
        }
        if (item[conf.name] && !common.validateDatatype(item[conf.name], conf.type)) {
          response.status = 1;
          response.error = ({
            err: conf.responseError ? conf.responseError.error : respCode.INVALID_PARAMS.err,
            message: conf.responseError ? conf.responseError.message : 'Wrong ' + conf.name
          })
          break;

        }

        objectData[conf.value] = item[conf.name];
      }

      worksheet[i] = objectData;

    }
    return response;

  },
  /// use for import file dynamic

  readFile: (s3ImageObj, files, configField) => {
    return new Promise((resolve, reject) => {
      if (files && files.mimetype == 'application/json') {
        let objectJson = files.data.toString('utf8');
        objectJson = JSON.parse(objectJson)
        resolve(objectJson)

      } else {
        let arrItem = [];
        let workbook = xlsx.parse(files.data);
        let worksheet = workbook[0] ? workbook[0].data : [];
        if (worksheet && worksheet.length > 0) {
          for (let i = 1; i < worksheet.length; i++) {
            let objectParams = {};
            for (let j = 0; j < worksheet[0].length; j++) {
              objectParams[worksheet[0][j]] = worksheet[i][j];
            }
            arrItem.push(objectParams);

          }
        }
        resolve(arrItem)

      }
    })

  },

  // use for import file
  importTaskData: async (data) => {
    try {
      let { eventId } = data;
      log.logFile('TaskQueue', 'importTask-step1', eventId);
      if (!eventId) {
        return false
      }
      // console.log("eventId", eventId);
      let task = await TaskQueue.findOne({ id: eventId });
      if (!task) {
        return false
      }

      task.meta.taskFinish = true;
      let opts = {
        status: TaskQueue.STATUS.COMPLETE,
        logDetail: {
          "message": "Import data successfully"
        },
        // meta: task.meta
      }
      task.meta.jobParam = Object.assign(task.meta.jobParam, { createdBy: task.createdBy });
      let result = await sails.models[task.models][task.funcName](task.meta.jobParam);
      if (result && (result.err || result.errorCode)) {
        opts.status = TaskQueue.STATUS.FAIL;
        opts.logDetail = result
      }
      await TaskQueue.updateOne({ id: task.id }).set(opts);
      return true;

    } catch (err) {
      log.logFile('TaskQueue', 'importTask-error', err.message)
      let opts = {
        status: TaskQueue.STATUS.FAIL,
        logDetail: respCode.INTERNAL_SERVER_ERROR
      }
      await TaskQueue.updateOne({ id: task.id }).set(opts);
      return respCode.INTERNAL_SERVER_ERROR;
    }
  },

  // get for  list import for feature import

  getListImport: async (body) => {
    let { skip, limit, funcName, type, text, models } = body;
    skip = skip || 0;
    limit = limit || constant.NUM_LIST_ITEM;
    let opts = {
      type: type, models: models
    }
    if (funcName) {
      opts.funcName = funcName;
    }
    if (models) {
      opts.models = models;

    }
    if (text) {
      opts.fileName = { 'like': '%' + text + '%' };
    }
    let list = await TaskQueue.find(opts).skip(skip).limit(limit).sort('id desc');
    let count = await TaskQueue.count(opts);

    return {
      data: list, count: count, link: Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value ? Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value : "",
    };

  },


  // get for report  import
  getDetailImport: async (req, res) => {
    try {
      let { method, skip, limit, parent, text, models, type, status, exportClient } = req.body;
      let { user, client } = req.info;
      skip = skip || 0;
      limit = limit || constant.NUM_LIST_ITEM;
      let opts = {
        parent: parent,
        models: models
      }
      if (text) {
        opts.fileName = { 'like': '%' + text + '%' };
      }
      if (status) {
        opts.status = status;
      }
      if (type && type == 'general') {
        let objectParent = await TaskQueue.findOne({ id: parent });
        if (!objectParent || objectParent.models != models || objectParent.type != 'file') {
          return respCode.INVALID_PARAMS;
        }
        let query = [
          {
            $match: {
              parent: parent
            }
          },
          {
            $group: {
              _id: { status: "$status" },
              sum: { $sum: 1 }
            }
          }

        ];


        let collection = TaskQueue.getDatastore().manager.collection(TaskQueue.tableName);
        let results = await collection.aggregate(query).toArray();
        let data = {
          // parent: objectParent,
          totalRaw: objectParent.totalRaw || 0,
          failedTotal: 0,
          completedTotal: 0,
          pendingTotal: 0,
          link: Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value ? Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value + objectParent.meta.key : "",
          fileName: objectParent.fileName,
          funcName: objectParent.funcName,
          models: objectParent.models,
          uploadFor: objectParent.uploadFor,
          logDetail: objectParent.logDetail,
          status: objectParent.status

        }
        results.forEach(item => {
          if (item && item._id) {
            data.failedTotal = item._id.status == 'fail' ? item.sum : data.failedTotal;
            data.completedTotal = item._id.status == 'complete' ? item.sum : data.completedTotal;
            data.pendingTotal = item._id.status == 'pending' ? item.sum : data.pendingTotal;
            data.totalRaw = (data.failedTotal + data.completedTotal + data.pendingTotal)
          }
        })
        return res.ok({ data: data, type: type });
      } else if (type && type == 'export' && status) {
        let clientReport = exportClient + '_' + status.toUpperCase();

        let exportFields = (Config.data.FILE_UPLOAD_SETTING.subConfigs[exportClient] || {}).value.fields || "";
        let maxRow = (Config.data.FILE_UPLOAD_SETTING.subConfigs[`${exportClient}_MAX_ROWS_EXPORT`] || {}).value || constant.MAX_ROWS_EXPORT;

        if (!exportFields) {
          return respCode.BAD_SYSTEM_CONFIG_INFO;
        }
        let headers = method == constant.METHOD_EXPORT.XLSX ? [{
          header: 'Status', key: 'status', width: 25
        }, { header: 'Message', key: 'message', width: 25 }] : ['Status', 'Message']
        let selectFields = ['status', 'message'];
        exportFields.forEach(item => {
          if (method == constant.METHOD_EXPORT.CSV) {
            headers.push(item.name || "_");
          }
          else if (method == constant.METHOD_EXPORT.XLSX) {
            headers.push({ header: item.name, key: item.value, width: item.width || 25, style: item.style })
          }
          selectFields.push(item.value);
        })
        if (selectFields.length == 0) {
          return respCode.BAD_SYSTEM_CONFIG_INFO;
        }
        let total = await TaskQueue.count(opts);
        if (!total) {
          return res.error(respCode.get(res, respCode.ERR_NO_DATA_EXPORT))
        } else if (total > maxRow) {
          return res.error(respCode.get(res, respCode.ERR_DATA_TOO_BIG))
        }
        let objReportSummary = await ReportSummary.create({
          name: constant.EXPORT_NAME[clientReport],
          user: {
            id: user.id,
            phone: user.phone,
            name: user.name,
            client: client.code
          },
          status: constant.STATUS.PROCESSING
        });

        let checkMethod = exportFile.buildMethod(method, constant.EXPORT_NAME[clientReport], headers, '')
        if (!checkMethod || checkMethod.err) {
          return res.error(checkMethod)
        }
        let { workbook, worksheet, csvWriter, dir, filename } = checkMethod;
        res.ok();
        try {
          skip = 0;
          limit = 500;
          while (true) {
            let listData = await TaskQueue.find(opts).skip(skip).limit(limit).sort('id desc');
            if (listData.length == 0) break;
            let records = [];
            listData.forEach(obj => {
              if (obj && obj.meta && obj.meta.jobParam) {
                let row = [];

                if (csvWriter) {
                  selectFields.forEach(field => {
                    if (field == 'status') {
                      row.push(obj[field]);
                    } else if (field == 'message') {
                      row.push((obj.logDetail) ? obj.logDetail[field] : "");
                    } else {
                      row.push(obj.meta.jobParam[field]);
                    }
                  })
                  records.push(row);
                }
                if (worksheet) {
                  let objectData = {};
                  selectFields.forEach(field => {
                    if (field == 'status') {
                      objectData[field] = obj[field];
                    } else if (field == 'message') {
                      objectData[field] = (obj.logDetail) ? obj.logDetail[field] : "";
                    } else {
                      objectData[field] = obj.meta.jobParam[field];
                    }
                  })
                  worksheet.addRow(objectData).commit();
                }
              }

            })
            if (csvWriter) {
              await csvWriter.writeRecords(records);
            }
            skip += listData.length;
          }
          if (worksheet && workbook) {
            worksheet.commit();
            await workbook.commit();
          }
          await exportFile.moveFile(method, user, dir, constant.EXPORT_NAME[clientReport], filename, objReportSummary, `EXPORT_${clientReport}`);
          return;
        } catch (err) {
          pubsub.publish('EXPORT_FILE', {
            report: objReportSummary, status: constant.STATUS.FAILED, user, link: "", template: `${clientReport}_FAILED`, desc: err.message
          });
          log.logFile('TaskQueue', ' getDetailImport', err.stack);
          return;
        }

      } else {
        let list = await TaskQueue.find(opts).skip(skip).limit(limit).sort('id desc');
        let count = await TaskQueue.count(opts);
        return res.ok({ data: list, count: count });
      }
    } catch (err) {
      log.logFile('TaskQueue', ' getDetailImport', err.stack);
      return res.serverError();

    }

  },

};

let checkTaskQueue = () => {
  TaskQueue.find({ where: { status: 'pending' } }).limit(1).then(task => {
    if (task.length > 0) {
      task = task[0]
      let model = sails.models[task.models.toLowerCase()];
      if (model && model[task.funcName] && typeof (model[task.funcName]) == 'function') {
        TaskQueue.updateOne({
          where: {
            id: task.id,
            status: TaskQueue.STATUS.PENDING
          }
        }, {
          status: TaskQueue.STATUS.INPROGRESS
        }).then(taskUpdated => {
          if (taskUpdated)
            model[task.funcName](taskUpdated).then(rs => {
              //done one task, check for next task
              checkTaskQueue();
            }, err => {
              TaskQueue.updateOne({ id: task.id }, { status: TaskQueue.STATUS.FAIL, logDetail: { message: err.stack } }).then(rs => {
                checkTaskQueue();
              });
            });
          else {
            //other node is handling this task, switch to next task
            checkTaskQueue();
          }
        });
      } else {
        //if model.funcName is not truly function, it's error, update task to failed status and switch to next task
        TaskQueue.updateOne({ id: task.id }, { status: TaskQueue.STATUS.FAIL, logDetail: { message: `${model}.${task.funcName} is not a function.` } }).then(rs => {
          checkTaskQueue();
        });
      }
    } else {
      //no more task in queue, stop loop checking queue
      TaskQueue.INPROGRESS = false;
    }
  })
}



