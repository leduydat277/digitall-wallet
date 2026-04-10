/**
 * MerchantStatistic.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */
const moment = require('moment');
const ObjectId = require('mongodb').ObjectId;

module.exports = {

  attributes: {
    user: { type: 'string', required: true }, //user id
    phone: { type: 'string', required: true }, //user phone

    transRecords: { type: 'json', defaultsTo: {} },// {period: {date/month/year: {serviceId: {pocket: {amount, numTrans}}}}}
    transTimeRecords: { type: 'json', defaultsTo: {} },//{pocket: {serviceId: lastTimeMakeTransaction}}

    //quick report follow service
    /*{
        serviceid: {
            currency: { amount: 200000, numTransaction: 5}
        }
    }*/
    // - report for lifetime
    transRecordsOnService: { type: 'json', defaultsTo: {} },

    //quick report follow time - not record transaction from cashin/out service
    /*{
      daily: {USD: {amount: 1000000, numTransaction: 100}},
      weekly: {USD: {amount: 10000000, numTransaction: 1000}},
      monthly: {USD: {amount: 1000000000, numTransaction: 5000}},
      lifetime: {USD: {amount: 1000000000, numTransaction: 5000}}
    }*/

    // - report for lifetime
    transRecordsOnTime: { type: 'json', defaultsTo: {} }, // {period: {currency: {amount, numTransaction}}} - daily, weekly, monthly, lifetime


    numPrimPocket: { type: 'number', defaultsTo: 1, columnType: 'integer' }, // number of primary pocket customer created, for now customer have just 1 primary pocket
    numExtraPocket: { type: 'number', defaultsTo: 0, columnType: 'integer' },// number of secondary pocket customer created, for now customer can not create 2nd pocket, so this value is 0
    numCard: { type: 'number', defaultsTo: 0, columnType: 'integer' }, // number of bank card customer linked, for now there is no feature for linking bank card
    numBankAccount: { type: 'number', defaultsTo: 0, columnType: 'integer' }, //number of bank account customer linked
    numNewNotification: { type: 'number', defaultsTo: 0, columnType: 'integer' }

  },

  bootstrap: () => {
    pubsub.subscribe('TRANSACTION_SUCCESS', handleTransactionSuccess);
    pubsub.subscribe('TRANSACTION_REFUND', handleTransactionRefund);

    pubsub.subscribe('MERCHANT_UPDATED', handleMerchantCreated);


    pubsub.subscribe('BANK_ACCOUNT_LINK', handleBankAccountLinked);
    pubsub.subscribe('BANK_ACCOUNT_DELETED', handleBankAccountDeleted);

    pubsub.subscribe('REINIT_TRANSACTION_SUCCESS', reHandleTransactionSuccess);

    pubsub.subscribe('REINIT_MERCHANT', handleMerchantCreated);

    pubsub.subscribe('REINIT_BANKACCOUNT_MERCHANT', handleBankAccountLinked);

  },
  handleMerchantCreated: async (user) => {
    try {
      if (!user.id) {
        return null;
      }
      let objectMerchant = await MerchantStatistic.findOne({ user: user.id });
      if (!objectMerchant) {
        objectMerchant = await MerchantStatistic.create({
          user: user.id, phone: user.phone
        });
        log.logFile('MerchantStatistic', 'handleMerchantCreated', 'SUCCESS !!!', { merchant: user.id, objectMerchant });
      }
      return objectMerchant;
    } catch (err) {
      log.logFile('MerchantStatistic', 'handleMerchantCreated', 'FAIL !!!', { err: err.stack, user: user.id });
      return null;
    }

  },
  handleMerchantUpdated: async (user) => {
    try {
      if (!user.id) {
        return null;
      }
      let objectMerchant = await MerchantStatistic.findOne({ user: user.id });
      if (!objectMerchant) {
        objectMerchant = await MerchantStatistic.create({
          user: user.id, phone: user.phone
        });
        log.logFile('MerchantStatistic', 'handleMerchantCreated', 'SUCCESS !!!', { merchant: user.id, objectMerchant });
      }
      return objectMerchant;
    } catch (err) {
      log.logFile('MerchantStatistic', 'handleMerchantCreated', 'FAIL !!!', { err: err.stack, user: user.id });
      return null;
    }

  },

  /**
   * run once at the beginning of date
   * @returns {Promise<boolean>}
   */
  cronjobResetStatisticsImpl: async function (meta) {
    let { eventId, resetDate } = meta;
    try {
      let lastDate = moment(resetDate).subtract(1, 'days').format('YYYY-MM-DD');
      let lastMonth = Number(moment(lastDate).endOf('month').format('M'));
      let lastWeek = moment(lastDate).week();
      let lastYear = moment(lastDate).year();
      let lastQuarter = moment(lastDate).quarter();


      let year = moment(resetDate).year();
      let month = Number(moment(resetDate).endOf('month').format('M'));
      let week = moment(resetDate).week();
      let quarter = moment(resetDate).quarter();


      let valueToSet = {};//{period: {date/month/year: {serviceId: {pocket: {amount, numTrans}}}}}

      valueToSet[`transRecords.daily.${lastDate}`] = null;
      valueToSet[`transRecordsOnTime.daily.${lastDate}`] = null;
      if (lastWeek < week) {
        valueToSet[`transRecords.weekly.${lastWeek}`] = null;
        valueToSet[`transRecordsOnTime.weekly.${lastWeek}`] = null;
      }
      if (lastMonth < month) {
        valueToSet[`transRecords.monthly.${lastMonth}`] = null;
        valueToSet[`transRecordsOnTime.monthly.${lastMonth}`] = null;
      }
      if (lastQuarter < quarter) {
        valueToSet[`transRecords.quarter.${lastQuarter}`] = null;
        valueToSet[`transRecordsOnTime.quarter.${lastQuarter}`] = null;
      }
      if (lastYear < year) {
        valueToSet[`transRecords.annually.${lastYear}`] = null;
        valueToSet[`transRecordsOnTime.annually.${lastYear}`] = null;
      }

      let db = sails.getDatastore(sails.config.models.datastore).manager;

      let rs = await db.collection('merchantstatistic').updateMany({}, { $unset: valueToSet });
      console.log(rs.result.n, rs.result.nModified, rs.result.ok);
      await MessageEvent.getDatastore().manager.collection(MessageEvent.tableName).updateOne({ _id: ObjectId(eventId) }, { $set: { status: 'done', finishedAt: new Date() } });
    } catch (e) {
      log.logFile('CustomerStatistic', 'resetStatistics', e.message)
      await MessageEvent.getDatastore().manager.collection(MessageEvent.tableName).updateOne({ _id: ObjectId(eventId) }, { $set: { status: 'failed', errorMsg: e.message, finishedAt: new Date() } });
    }
  },

  /**
   * batch management
   * version 1.0.0
   */
  jobResetStatistics: async function (meta) {
    let { resetDate } = meta;
    resetDate = resetDate || moment().format('YYYY-MM-DD');

    let lastDate = moment(resetDate).subtract(1, 'days').format('YYYY-MM-DD');
    let lastMonth = Number(moment(lastDate).endOf('month').format('M'));
    let lastWeek = moment(lastDate).week();
    let lastYear = moment(lastDate).year();
    let lastQuarter = moment(lastDate).quarter();

    let year = moment(resetDate).year();
    let month = Number(moment(resetDate).endOf('month').format('M'));
    let week = moment(resetDate).week();
    let quarter = moment(resetDate).quarter();


    let valueToSet = {};//{period: {date/month/year: {serviceId: {pocket: {amount, numTrans}}}}}

    valueToSet[`transRecords.daily.${lastDate}`] = null;
    valueToSet[`transRecordsOnTime.daily.${lastDate}`] = null;
    if (lastWeek < week) {
      valueToSet[`transRecords.weekly.${lastWeek}`] = null;
      valueToSet[`transRecordsOnTime.weekly.${lastWeek}`] = null;
    }
    if (lastMonth < month) {
      valueToSet[`transRecords.monthly.${lastMonth}`] = null;
      valueToSet[`transRecordsOnTime.monthly.${lastMonth}`] = null;
    }
    if (lastQuarter < quarter) {
      valueToSet[`transRecords.quarter.${lastQuarter}`] = null;
      valueToSet[`transRecordsOnTime.quarter.${lastQuarter}`] = null;
    }
    if (lastYear < year) {
      valueToSet[`transRecords.annually.${lastYear}`] = null;
      valueToSet[`transRecordsOnTime.annually.${lastYear}`] = null;
    }

    let db = sails.getDatastore(sails.config.models.datastore).manager;

    let rs = await db.collection('merchantstatistic').updateMany({}, { $unset: valueToSet });
    console.log(rs.result.n, rs.result.nModified, rs.result.ok);
  },

};

let handleMerchantCreated = (msg, data) => {
  let merchant = (data.user) ? data.user : data.merchant;
  MerchantStatistic.findOne({ user: merchant.id }).then(dt => {
    if (!dt) {
      MerchantStatistic.create({
        user: merchant.id, phone: merchant.phone
      }).then(statistic => {
        log.logFile('MerchantStatistic', 'handleMerchantCreated', 'SUCCESS !!!', { merchant: merchant.id, statistic });
      }, err => {
        log.logFile('MerchantStatistic', 'handleMerchantCreated', 'FAIL !!!', { err: err.message, merchant: merchant.id });
      })
    };
  }, err => {
    log.logFile('MerchantStatistic', 'handleMerchantCreated', 'FAIL !!!', { err: err.message, merchant: merchant.id });
  })
}




let handleTransactionSuccess = async (msg, data) => {
  try {
    let transaction = data.transaction;
    if (transaction.processedBy.client !== 'merchant' && transaction.receiver.client !== 'merchant' && transaction.sender.client !== 'merchant') return;
    let service = await Service.findOne({ id: transaction.service });

    let collection = MerchantStatistic.getDatastore().manager.collection(MerchantStatistic.tableName);

    let currentDate = moment().format('YYYY-MM-DD');
    let currentMonth = moment().format('M');
    let currentWeek = moment().week();
    let currentYear = moment().year();
    let currentQuarter = moment(currentDate).quarter();

    let reportTransInc = {},
      reportTransSet = { updatedAt: new Date() };
    reportTransSet[`transTimeRecords.${transaction.service}.lastTransAt`] = new Date();

    // {period: {date/month/year: {serviceId: {pocket: {amount, numTrans}}}}}
    let pocket = transaction.sender.client == 'merchant' ? transaction.sender.pocket : transaction.receiver.pocket;
    reportTransInc[`transRecords.daily.${currentDate}.${transaction.service}.${pocket}.amount`] = transaction.origAmount;
    reportTransInc[`transRecords.daily.${currentDate}.${transaction.service}.${pocket}.numTrans`] = 1;
    reportTransInc[`transRecords.weekly.${currentWeek}.${transaction.service}.${pocket}.amount`] = transaction.origAmount;
    reportTransInc[`transRecords.weekly.${currentWeek}.${transaction.service}.${pocket}.numTrans`] = 1;
    reportTransInc[`transRecords.monthly.${currentMonth}.${transaction.service}.${pocket}.amount`] = transaction.origAmount;
    reportTransInc[`transRecords.monthly.${currentMonth}.${transaction.service}.${pocket}.numTrans`] = 1;
    reportTransInc[`transRecords.annually.${currentYear}.${transaction.service}.${pocket}.amount`] = transaction.origAmount;
    reportTransInc[`transRecords.annually.${currentYear}.${transaction.service}.${pocket}.numTrans`] = 1;
    reportTransInc[`transRecords.quarter.${currentQuarter}.${transaction.service}.${pocket}.amount`] = transaction.origAmount;
    reportTransInc[`transRecords.quarter.${currentQuarter}.${transaction.service}.${pocket}.numTrans`] = 1;

    //old format - using in 360
    reportTransInc[`transRecordsOnService.${transaction.service}.${transaction.currency}.amount`] = transaction.origAmount;
    reportTransInc[`transRecordsOnService.${transaction.service}.${transaction.currency}.numTrans`] = 1;

    //transRecordsOnTime = {period: {date/month/year:{currency: {amount, numTrans}}}}
    reportTransInc[`transRecordsOnTime.daily.${currentDate}.${transaction.currency}.amount`] = transaction.origAmount;
    reportTransInc[`transRecordsOnTime.daily.${currentDate}.${transaction.currency}.numTrans`] = 1;
    reportTransInc[`transRecordsOnTime.weekly.${currentWeek}.${transaction.currency}.amount`] = transaction.origAmount;
    reportTransInc[`transRecordsOnTime.weekly.${currentWeek}.${transaction.currency}.numTrans`] = 1;
    reportTransInc[`transRecordsOnTime.monthly.${currentMonth}.${transaction.currency}.amount`] = transaction.origAmount;
    reportTransInc[`transRecordsOnTime.monthly.${currentMonth}.${transaction.currency}.numTrans`] = 1;
    reportTransInc[`transRecordsOnTime.quarter.${currentQuarter}.${transaction.currency}.amount`] = transaction.origAmount;
    reportTransInc[`transRecordsOnTime.quarter.${currentQuarter}.${transaction.currency}.numTrans`] = 1;
    reportTransInc[`transRecordsOnTime.annually.${currentYear}.${transaction.currency}.amount`] = transaction.origAmount;
    reportTransInc[`transRecordsOnTime.annually.${currentYear}.${transaction.currency}.numTrans`] = 1;


    let merchant = transaction.processedBy.owner || transaction.processedBy
    collection.updateMany({ user: { $in: [merchant.id, transaction.processedBy.id] } }, {
      $set: reportTransSet,
      $inc: reportTransInc
    }).then(rs => {

    }, err => {
      sails.log(err);
      log.logFile('MerchantStatistic', 'handleTransactionSuccess', err.message);
    })
    if (transaction.receiver.client !== 'merchant') return
    Merchant.findOne({ id: merchant.id }).then(onlineMerchant => {
      if (onlineMerchant && onlineMerchant.type === 'thirdparty' && onlineMerchant.callbackUrl) {
        let thirdPartyField = ['name', 'desc', 'origAmount', 'amount', 'sender', 'currency', 'receiver', 'fees', 'status', 'createdAt', 'transRefId', 'message', 'extTransId', 'extRefNumber', 'extMachId', 'refFields', 'processedAt']
        let result = {};
        thirdPartyField.forEach(field => {
          result[field] = transaction[field];
        });
        result['extRefNumber'] = result['extRefNumber'] ? result['extRefNumber'] : transaction['requestId'];
        delete result['fees']['feeCalculating'];
        delete result['sender']['pocket']
        delete result['sender']['client']

        delete result['receiver']['pocket']
        delete result['receiver']['client']
        let mappingFields;
        if (service.code == Service.id.PAY_ONLINE_MERCHANT) {
          mappingFields = { 'status': 'status', 'processedAt': 'transactionDatetime', 'fees.creditFee': 'fee', "refFields.REF1": "ref1", "refFields.REF2": "ref2", "sender.phone": "payerWallet", "extTransId": "requestId", "transRefId": "referenceNumber", "sender.name": "payerName", "amount": "amount" }
          result = common.getByExternalFields(result, mappingFields);
        }
        else {
          mappingFields = Object.assign({}, Transaction.EXTERNAL_FIELDS, { 'sender': 'customer', 'receiver': 'merchant' })
          result = common.mapExternalFields(result, mappingFields);
        }
        let data = {
          paymentResult: transaction.transType !== 'refund' ? crypto.AES(JSON.stringify(result), onlineMerchant.encryptionKey) : null,
          checksum: crypto.SHA256(JSON.stringify(result)),
          refundResult: transaction.transType === 'refund' ? crypto.AES(JSON.stringify(result), onlineMerchant.encryptionKey) : null,
        }
        CallBack.create({ name: onlineMerchant.name, user: onlineMerchant.id, url: onlineMerchant.callbackUrl, data: data, client: constant.CLIENT.MERCHANT }).then(record => {
          let configIntURL = onlineMerchant.callbackUrl;

          restApi.request(configIntURL, null, data).then(rs => {
            log.logFile('MerchantStatistic', 'CallBack', rs);
            CallBack.updateOne({ id: record.id }).set({ result: rs, status: constant.STATUS.SUCCESS }).then(res => {
            }, err => {
              sails.log(err);
            })
            //need to log to db and handle error (refund or reverse) if pushing to callback url not successfully
          }, err => {
            CallBack.updateOne({ id: record.id }).set({ result: err.message, status: constant.STATUS.FAILED }).then(res => {
            }, err => {
              sails.log(err);

            })
          });
        }, err => {
          sails.log(err);

        })
      }

    })
  } catch (err) {
    sails.log(err);
    log.logFile('MerchantStatistic', 'CallBack- Failed', err.message);
  }
}

let reHandleTransactionSuccess = (msg, data) => {
  try {
    console.log('MerchantStatistic - handleTransactionSuccess', data);
    let transaction = data.transaction;
    if (transaction.processedBy.client !== 'merchant' && transaction.receiver.client !== 'merchant') return;

    let collection = MerchantStatistic.getDatastore().manager.collection(MerchantStatistic.tableName);

    let currentDate = moment(transaction.createdAt).format('YYYY-MM-DD');
    let currentMonth = moment(transaction.createdAt).format('M');
    let currentWeek = moment(transaction.createdAt).week();
    let currentYear = moment(transaction.createdAt).year();
    let currentQuarter = moment(transaction.createdAt).quarter();


    let realDate = moment().format('YYYY-MM-DD');
    let realMonth = moment().format('M');
    let realWeek = moment().week();
    let realYear = moment().year();
    let realQuarter = moment(currentDate).quarter();


    let reportTransInc = {},
      reportTransSet = { updatedAt: new Date() };
    reportTransSet[`transTimeRecords.${transaction.service}.lastTransAt`] = new Date();

    // {period: {date/month/year: {serviceId: {pocket: {amount, numTrans}}}}}
    if (currentDate == realDate) {
      reportTransInc[`transRecords.daily.${currentDate}.${transaction.service}.${transaction.sender.pocket}.amount`] = transaction.origAmount;
      reportTransInc[`transRecords.daily.${currentDate}.${transaction.service}.${transaction.sender.pocket}.numTrans`] = 1;
    }
    if (currentWeek == realWeek && currentMonth == realMonth && currentYear == realYear) {
      reportTransInc[`transRecords.weekly.${currentWeek}.${transaction.service}.${transaction.sender.pocket}.amount`] = transaction.origAmount;
      reportTransInc[`transRecords.weekly.${currentWeek}.${transaction.service}.${transaction.sender.pocket}.numTrans`] = 1;
    }
    if (currentMonth == realMonth && currentYear == realYear) {
      reportTransInc[`transRecords.monthly.${currentMonth}.${transaction.service}.${transaction.sender.pocket}.amount`] = transaction.origAmount;
      reportTransInc[`transRecords.monthly.${currentMonth}.${transaction.service}.${transaction.sender.pocket}.numTrans`] = 1;
    }
    if (currentYear == realYear) {
      reportTransInc[`transRecords.annually.${currentYear}.${transaction.service}.${transaction.sender.pocket}.amount`] = transaction.origAmount;
      reportTransInc[`transRecords.annually.${currentYear}.${transaction.service}.${transaction.sender.pocket}.numTrans`] = 1;
    }
    if (currentQuarter == realQuarter && currentYear == realYear) {
      reportTransInc[`transRecords.quarter.${currentQuarter}.${transaction.service}.${transaction.sender.pocket}.amount`] = transaction.origAmount;
      reportTransInc[`transRecords.quarter.${currentQuarter}.${transaction.service}.${transaction.sender.pocket}.numTrans`] = 1;
    }

    reportTransInc[`transRecordsOnService.${transaction.service}.${transaction.currency}.amount`] = transaction.origAmount;
    reportTransInc[`transRecordsOnService.${transaction.service}.${transaction.currency}.numTrans`] = 1;

    //transRecordsOnTime = {period: {date/month/year:{currency: {amount, numTrans}}}}
    if (currentDate == realDate) {
      reportTransInc[`transRecordsOnTime.daily.${currentDate}.${transaction.currency}.amount`] = transaction.origAmount;
      reportTransInc[`transRecordsOnTime.daily.${currentDate}.${transaction.currency}.numTrans`] = 1;
    }
    if (currentWeek == realWeek && currentMonth == realMonth && currentYear == realYear) {
      reportTransInc[`transRecordsOnTime.weekly.${currentWeek}.${transaction.currency}.amount`] = transaction.origAmount;
      reportTransInc[`transRecordsOnTime.weekly.${currentWeek}.${transaction.currency}.numTrans`] = 1;
    }
    if (currentMonth == realMonth && currentYear == realYear) {
      reportTransInc[`transRecordsOnTime.monthly.${currentMonth}.${transaction.currency}.amount`] = transaction.origAmount;
      reportTransInc[`transRecordsOnTime.monthly.${currentMonth}.${transaction.currency}.numTrans`] = 1;
    }
    if (currentQuarter == realQuarter && currentYear == realYear) {
      reportTransInc[`transRecordsOnTime.quarter.${currentQuarter}.${transaction.currency}.amount`] = transaction.origAmount;
      reportTransInc[`transRecordsOnTime.quarter.${currentQuarter}.${transaction.currency}.numTrans`] = 1;
    }
    if (currentYear == realYear) {
      reportTransInc[`transRecordsOnTime.annually.${currentYear}.${transaction.currency}.amount`] = transaction.origAmount;
      reportTransInc[`transRecordsOnTime.annually.${currentYear}.${transaction.currency}.numTrans`] = 1;
    }
    let merchant = transaction.processedBy.owner || transaction.processedBy
    if (Object.keys(reportTransInc).length > 0) {
      collection.updateMany({ user: { $in: [merchant.id, transaction.processedBy.id] } }, {
        $set: reportTransSet,
        $inc: reportTransInc
      }).then(rs => {

      }, err => {
        sails.log(err);
      })
    }

  } catch (err) {
    sails.log(err);
  }
}

let handleTransactionRefund = (msg, data) => {
  console.log('MerchantStatistic - handleTransactionRefund', data);
  let transaction = data.transaction;
  let collection = MerchantStatistic.getDatastore().manager.collection(MerchantStatistic.tableName);

  let currentDate = moment(transaction.createdAt).format('YYYY-MM-DD');
  let currentMonth = moment(transaction.createdAt).format('M');
  let currentWeek = moment(transaction.createdAt).week();
  let currentYear = moment(transaction.createdAt).year();
  let currentQuarter = moment(currentDate).quarter();

  let reportTransInc = {},
    reportTransSet = { updatedAt: new Date() };
  reportTransSet[`transTimeRecords.${transaction.service}.lastTransAt`] = new Date();

  // {period: {date/month/year: {serviceId: {pocket: {amount, numTrans}}}}}
  reportTransInc[`transRecords.daily.${currentDate}.${transaction.service}.${transaction.sender.pocket}.amount`] = -transaction.origAmount;
  reportTransInc[`transRecords.daily.${currentDate}.${transaction.service}.${transaction.sender.pocket}.numTrans`] = -1;
  reportTransInc[`transRecords.weekly.${currentWeek}.${transaction.service}.${transaction.sender.pocket}.amount`] = -transaction.origAmount;
  reportTransInc[`transRecords.weekly.${currentWeek}.${transaction.service}.${transaction.sender.pocket}.numTrans`] = -1;
  reportTransInc[`transRecords.monthly.${currentMonth}.${transaction.service}.${transaction.sender.pocket}.amount`] = -transaction.origAmount;
  reportTransInc[`transRecords.monthly.${currentMonth}.${transaction.service}.${transaction.sender.pocket}.numTrans`] = -1;
  reportTransInc[`transRecords.annually.${currentYear}.${transaction.service}.${transaction.sender.pocket}.amount`] = -transaction.origAmount;
  reportTransInc[`transRecords.annually.${currentYear}.${transaction.service}.${transaction.sender.pocket}.numTrans`] = -1;
  reportTransInc[`transRecords.quarter.${currentQuarter}.${transaction.service}.${transaction.sender.pocket}.amount`] = -transaction.origAmount;
  reportTransInc[`transRecords.quarter.${currentQuarter}.${transaction.service}.${transaction.sender.pocket}.numTrans`] = -1;

  reportTransInc[`transRecordsOnService.${transaction.service}.${transaction.currency}.amount`] = -transaction.origAmount;
  reportTransInc[`transRecordsOnService.${transaction.service}.${transaction.currency}.numTrans`] = -1;

  //transRecordsOnTime = {period: {date/month/year:{currency: {amount, numTrans}}}}
  reportTransInc[`transRecordsOnTime.daily.${currentDate}.${transaction.currency}.amount`] = -transaction.origAmount;
  reportTransInc[`transRecordsOnTime.daily.${currentDate}.${transaction.currency}.numTrans`] = -1;
  reportTransInc[`transRecordsOnTime.weekly.${currentWeek}.${transaction.currency}.amount`] = -transaction.origAmount;
  reportTransInc[`transRecordsOnTime.weekly.${currentWeek}.${transaction.currency}.numTrans`] = -1;
  reportTransInc[`transRecordsOnTime.monthly.${currentMonth}.${transaction.currency}.amount`] = -transaction.origAmount;
  reportTransInc[`transRecordsOnTime.monthly.${currentMonth}.${transaction.currency}.numTrans`] = -1;
  reportTransInc[`transRecordsOnTime.quarter.${currentQuarter}.${transaction.currency}.amount`] = -transaction.origAmount;
  reportTransInc[`transRecordsOnTime.quarter.${currentQuarter}.${transaction.currency}.numTrans`] = -1;
  reportTransInc[`transRecordsOnTime.annually.${currentYear}.${transaction.currency}.amount`] = -transaction.origAmount;
  reportTransInc[`transRecordsOnTime.annually.${currentYear}.${transaction.currency}.numTrans`] = -1;

  let merchant = transaction.processedBy.owner || transaction.processedBy
  collection.updateMany({ user: { $in: [merchant.id, transaction.processedBy.id] } }, {
    $set: reportTransSet,
    $inc: reportTransInc
  }).then(rs => {

  }, err => {
    sails.log(err);
  })
}

let handleBankAccountLinked = (msg, data) => {
  return new Promise((resolve, reject) => {
    let { bankAccount } = data;
    if (!bankAccount || bankAccount.client !== 'merchant') return resolve();
    //set up offer
    let valueToSet = { updatedAt: new Date() }
    let collection = MerchantStatistic.getDatastore().manager.collection(MerchantStatistic.tableName);
    collection.updateOne({ user: bankAccount.user }, {
      $set: valueToSet,
      $inc: {
        numBankAccount: 1
      }
    }).then(rs => {
      resolve()
    }, err => {
      sails.log(err)
      resolve()
    })
  })
}


let handleBankAccountDeleted = (msg, data) => {
  return new Promise((resolve, reject) => {
    let { bankAccount } = data;
    if (!bankAccount || bankAccount.client !== 'merchant') return resolve();

    //kiem tra neu user ko con bankaccount nao duoc link nua thi set down offer
    let valueToSet = { updatedAt: new Date() }

    let collection = MerchantStatistic.getDatastore().manager.collection(MerchantStatistic.tableName);
    collection.updateOne({ user: bankAccount.user, numBankAccount: { $gt: 0 } }, {
      $set: valueToSet,
      $inc: {
        numBankAccount: -1
      }
    }).then(rs => {
      resolve()
    }, err => {
      sails.log(err)
      resolve()
    })
  })
}


