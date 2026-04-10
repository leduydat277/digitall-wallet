/**
 * CustomerStatistic.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */
const moment = require('moment');
const ObjectId = require('mongodb').ObjectId;

module.exports = {

  attributes: {
    user: { type: 'string', required: true }, //user id
    phone: { type: 'string', required: true }, //user phone
    citizenId: { type: 'string', required: false },
    walletId: { type: 'string', required: false },

    transRecords: { type: 'json', defaultsTo: {} },// {period: {date/month/year: {serviceId: {pocket: {amount, numTrans}}}}}
    transTimeRecords: { type: 'json', defaultsTo: {} },//{serviceId: {lastTransAt:lastTimeMakeTransaction}}

    numPrimPocket: { type: 'number', defaultsTo: 1, columnType: 'integer' }, // number of primary pocket customer created, for now customer have just 1 primary pocket
    numExtraPocket: { type: 'number', defaultsTo: 0, columnType: 'integer' },// number of secondary pocket customer created, for now customer can not create 2nd pocket, so this value is 0
    numCard: { type: 'number', defaultsTo: 0, columnType: 'integer' }, // number of bank card customer linked, for now there is no feature for linking bank card
    numBankAccount: { type: 'number', defaultsTo: 0, columnType: 'integer' }, //number of bank account customer linked
    numNewNotification: { type: 'number', defaultsTo: 0, columnType: 'integer' }
  },

  getStatistic: async function (userId, serviceId) {
    let statistic = await CustomerStatistic.findOne({ where: { user: userId }, select: ['transRecords', 'transTimeRecords', 'numBankAccount'] });
    if (!statistic) return null;
    let periods = {
      'daily': { key: moment().format('YYYY-MM-DD'), fieldAmount: 'totalDateAmount', fieldNumTrans: 'totalDateTransaction' },
      'weekly': { key: `${moment().week()}`, fieldAmount: 'totalWeekAmount', fieldNumTrans: 'totalWeekTransaction' },
      'monthly': { key: moment().format('M'), fieldAmount: 'totalMonthAmount', fieldNumTrans: 'totalMonthTransaction' },
      'quarter': { key: `${moment().quarter()}`, fieldAmount: 'totalQuarterAmount', fieldNumTrans: 'totalQuarterTransaction' },
      'annually': { key: `${moment().year()}`, fieldAmount: 'totalYearAmount', fieldNumTrans: 'totalYearTransaction' }
    };

    statistic.transParams = {};
    Object.keys(periods).forEach(p => {
      //daily.2020-10-10.wru903rutt32tu039ur.y3298r3hrfr9r92r2:{amount, numTrans}
      if (statistic.transRecords[p]) {
        let temp = statistic.transRecords[p];
        statistic.transRecords[p] = {};
        statistic.transRecords[p][periods[p].key] = {};
        statistic.transRecords[p][periods[p].key][serviceId] = temp[periods[p].key] && temp[periods[p].key][serviceId] ? temp[periods[p].key][serviceId] : {};
      } else {
        statistic.transRecords[p] = {};
        statistic.transRecords[p][periods[p].key] = {};
        statistic.transRecords[p][periods[p].key][serviceId] = {};
      }

      let amount = 0, numTrans = 0;
      let serviceRecord = statistic.transRecords[p][periods[p].key][serviceId];
      Object.keys(serviceRecord).forEach(pocketId => {
        amount += serviceRecord[pocketId] ? serviceRecord[pocketId].amount : 0;
        numTrans += serviceRecord[pocketId] ? serviceRecord[pocketId].numTrans : 0;
      })
      statistic.transParams[periods[p].fieldAmount] = amount;
      statistic.transParams[periods[p].fieldNumTrans] = numTrans;
    });

    //lifetime
    let amount = 0, numTrans = 0;
    if (statistic.transRecords['lifetime']) {
      let serviceRecord = statistic.transRecords['lifetime'][serviceId] || {};
      Object.keys(serviceRecord).forEach(pocketId => {
        amount += serviceRecord[pocketId] ? serviceRecord[pocketId].amount : 0;
        numTrans += serviceRecord[pocketId] ? serviceRecord[pocketId].numTrans : 0;
      })
    }
    statistic.transParams['totalAmount'] = amount;
    statistic.transParams['totalTransaction'] = numTrans;

    return statistic;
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

      console.log('last: ', lastDate, lastWeek, lastMonth, lastQuarter, lastYear, 'current: ', moment().format('YYYY-MM-DD'), week, month, quarter, year)

      let valueToSet = {};//{period: {date/month/year: {serviceId: {pocket: {amount, numTrans}}}}}

      valueToSet[`transRecords.daily.${lastDate}`] = null;
      if (lastWeek < week)
        valueToSet[`transRecords.weekly.${lastWeek}`] = null;
      if (lastMonth < month)
        valueToSet[`transRecords.monthly.${lastMonth}`] = null;
      if (lastQuarter < quarter)
        valueToSet[`transRecords.quarter.${lastQuarter}`] = null;
      if (lastYear < year)
        valueToSet[`transRecords.annually.${lastYear}`] = null;

      let db = sails.getDatastore(sails.config.models.datastore).manager;

      let rs = await db.collection('customerstatistic').updateMany({}, { $unset: valueToSet });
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

    console.log('last: ', lastDate, lastWeek, lastMonth, lastQuarter, lastYear, 'current: ', moment().format('YYYY-MM-DD'), week, month, quarter, year)

    let valueToSet = {};//{period: {date/month/year: {serviceId: {pocket: {amount, numTrans}}}}}

    valueToSet[`transRecords.daily.${lastDate}`] = null;
    if (lastWeek < week)
      valueToSet[`transRecords.weekly.${lastWeek}`] = null;
    if (lastMonth < month)
      valueToSet[`transRecords.monthly.${lastMonth}`] = null;
    if (lastQuarter < quarter)
      valueToSet[`transRecords.quarter.${lastQuarter}`] = null;
    if (lastYear < year)
      valueToSet[`transRecords.annually.${lastYear}`] = null;

    let db = sails.getDatastore(sails.config.models.datastore).manager;

    let rs = await db.collection('customerstatistic').updateMany({}, { $unset: valueToSet });
    console.log(rs.result.n, rs.result.nModified, rs.result.ok);
  },

  bootstrap: async () => {
    // pubsub.subscribe('CUSTOMER_CREATED', handleCustomerCreated);

    // pubsub.subscribe('TRANSACTION_CREATED', handleTransactionCreated)
    pubsub.subscribe('TRANSACTION_SUCCESS', handleTransactionSuccess);
    // pubsub.subscribe('TRANSACTION_CANCELLED', handleTransactionCancelled);

    pubsub.subscribe('BANK_ACCOUNT_LINK', handleBankAccountLinked);
    pubsub.subscribe('BANK_ACCOUNT_DELETED', handleBankAccountDeleted);

    // pubsub.subscribe('POCKET_CREATED', handlePocketCreated);
    pubsub.subscribe('REINIT_TRANSACTION_SUCCESS', reHandleTransactionSuccess);

    pubsub.subscribe('REINIT_CUSTOMER', handleCustomerCreated);

    pubsub.subscribe('REINIT_BANKACCOUNT_CUSTOMER', handleBankAccountLinked);



  },

  handleCustomerCreated: async (user) => {
    try {
      if (!user.id) {
        return null;
      }
      let objectUser = await CustomerStatistic.findOne({ user: user.id });
      if (!objectUser) {
        objectUser = await CustomerStatistic.create({
          user: user.id, phone: user.phone
        });
        log.logFile('CustomerStatistic', 'handleCustomerCreated', 'SUCCESS !!!', { user: user.id, handleCustomerCreated });
      }

      //create referral code
      eventStream.publishEvent(eventStream.EVENT_TYPE.SEQUENCE, { className: 'customer', funcName: 'initReferralCode', metadata: { user: user.id, name: user.name } })

      return objectUser;
    } catch (err) {
      log.logFile('CustomerStatistic', 'handleCustomerCreated', 'FAIL !!!', { err: err.stack, user: user.id });
      return null;
    }

  },
  // using step service action
  createCustomerStatisticACID: async (params) => {
    const dbSession = mongoConnector.getSession();
    const collection = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection(CustomerStatistic.tableName);
    try {
      let { user, phone, citizenId, walletId } = params;
      if (!user || !phone || !citizenId || !walletId) return respCode.INVALID_PARAMS;

      let valueToCreate = {
        ...common.getDefaultFieldValue('customerstatistic'),
        createdAt: new Date(),
        updatedAt: new Date(),
        user, phone, citizenId, walletId
      }

      await dbSession.withTransaction(async function () {
        let rs = await collection.findOne({ user, phone, citizenId, walletId }, { session: dbSession });
        if (!rs) await collection.insertOne(valueToCreate, { session: dbSession });
      })

      return { err: 0 }
    } catch (err) {
      log.logFile('CustomerStatistic', 'handleCustomerCreatedACID', 'ERROR', { err: err.stack, user: user.id });
      return respCode.INTERNAL_SERVER_ERROR;
    } finally {
      dbSession.endSession();
    }

  },
};

let handleCustomerCreated = (msg, data) => {
  let customer = (data.user) ? data.user : data.customer;
  CustomerStatistic.findOne({ user: customer.id }).then(dt => {
    if (!dt) {
      CustomerStatistic.create({
        user: customer.id, phone: customer.phone
      }).then(statistic => {
        log.logFile('CustomerStatistic', 'handleCustomerCreated', 'SUCCESS !!!', { customer: customer.id, statistic });
      }, err => {
        log.logFile('CustomerStatistic', 'handleCustomerCreated', 'FAIL !!!', { err: err.message, customer: customer.id });
      })
    }
  }, err => {
    log.logFile('CustomerStatistic', 'handleCustomerCreated', 'FAIL !!!', { err: err.message, customer: customer.id });

  })
};

let handleTransactionSuccess = (msg, data) => {
  //return new Promise((resolve, reject) => {
  let { transaction } = data;
  let currentDate = moment().format('YYYY-MM-DD');
  let currentMonth = moment().format('M');
  let currentWeek = moment().week();
  let currentYear = moment().year();
  let currentQuarter = moment().quarter();

  try {
    if (transaction.sender.client !== 'customer') return ({});

    let collection = CustomerStatistic.getDatastore().manager.collection(CustomerStatistic.tableName);
    let reportTransInc = {}, reportTransSet = { updatedAt: new Date() };

    //{period: {date/month/year: {serviceId: {pocket: {amount, numTrans}}}}}
    reportTransInc[`transRecords.daily.${currentDate}.${transaction.service}.${transaction.sender.pocket}.amount`] = transaction.origAmount;
    reportTransInc[`transRecords.daily.${currentDate}.${transaction.service}.${transaction.sender.pocket}.numTrans`] = 1;
    reportTransInc[`transRecords.weekly.${currentWeek}.${transaction.service}.${transaction.sender.pocket}.amount`] = transaction.origAmount;
    reportTransInc[`transRecords.weekly.${currentWeek}.${transaction.service}.${transaction.sender.pocket}.numTrans`] = 1;
    reportTransInc[`transRecords.monthly.${currentMonth}.${transaction.service}.${transaction.sender.pocket}.amount`] = transaction.origAmount;
    reportTransInc[`transRecords.monthly.${currentMonth}.${transaction.service}.${transaction.sender.pocket}.numTrans`] = 1;
    reportTransInc[`transRecords.annually.${currentYear}.${transaction.service}.${transaction.sender.pocket}.amount`] = transaction.origAmount;
    reportTransInc[`transRecords.annually.${currentYear}.${transaction.service}.${transaction.sender.pocket}.numTrans`] = 1;
    reportTransInc[`transRecords.quarter.${currentQuarter}.${transaction.service}.${transaction.sender.pocket}.amount`] = transaction.origAmount;
    reportTransInc[`transRecords.quarter.${currentQuarter}.${transaction.service}.${transaction.sender.pocket}.numTrans`] = 1;

    reportTransInc[`transRecords.lifetime.${transaction.service}.${transaction.sender.pocket}.amount`] = transaction.origAmount;
    reportTransInc[`transRecords.lifetime.${transaction.service}.${transaction.sender.pocket}.numTrans`] = 1;

    //{serviceId: lastTimeMakeTransaction}
    reportTransSet[`transTimeRecords.${transaction.service}.lastTransAt`] = new Date();

    collection.updateOne({ user: transaction.sender.id }, {
      $set: reportTransSet,
      $inc: reportTransInc
    }).then(rs => {
      // resolve()
    }, err => {
      sails.log(err)
      //resolve()
    })
  } catch (err) {
    sails.log(err)
    //resolve()
  }

  //record onboard distribution
  //...
  try {
    if (!transaction.sender.onBoard || transaction.sender.onBoard.client !== 'agent')
      return;
    let fees = transaction.fees;//{debitFee, creditFee, feeCalculating: [{id, name, debit: number, credit: number}]}
    let distribution = transaction.distribution;//{feeid: {onBoardAgent: {debit: number, credit: number}, transAgent: {debit: number, credit: number}, ...}}
    let valueToInc = {}, distributionAmount = 0;
    fees.feeCalculating.forEach(fee => {
      distributionAmount += (distribution[fee.id].onBoardAgent.debit + distribution[fee.id].onBoardAgent.credit)
    })

    valueToInc[`onBoardingSharingRecord.daily.${currentDate}.${transaction.currency}.amount`] = distributionAmount;
    valueToInc[`onBoardingSharingRecord.daily.${currentDate}.${transaction.currency}.numTrans`] = 1;
    valueToInc[`onBoardingSharingRecord.weekly.${currentWeek}.${transaction.currency}.amount`] = distributionAmount;
    valueToInc[`onBoardingSharingRecord.weekly.${currentWeek}.${transaction.currency}.numTrans`] = 1;
    valueToInc[`onBoardingSharingRecord.monthly.${currentMonth}.${transaction.currency}.amount`] = distributionAmount;
    valueToInc[`onBoardingSharingRecord.monthly.${currentMonth}.${transaction.currency}.numTrans`] = 1;
    valueToInc[`onBoardingSharingRecord.quarter.${currentQuarter}.${transaction.currency}.amount`] = distributionAmount;
    valueToInc[`onBoardingSharingRecord.quarter.${currentQuarter}.${transaction.currency}.numTrans`] = 1;
    valueToInc[`onBoardingSharingRecord.annually.${currentYear}.${transaction.currency}.amount`] = distributionAmount;
    valueToInc[`onBoardingSharingRecord.annually.${currentYear}.${transaction.currency}.numTrans`] = 1;

    let agent = transaction.sender.onBoard;
    let agentCollection = AgentStatistic.getDatastore().manager.collection(AgentStatistic.tableName);

    agentCollection.updateOne({ user: agent.id }, {
      $inc: valueToInc
    }).then(rs => {

    }, err => {
      sails.log(err);
    })
  } catch (err) {
    sails.log(err)
  }
  // })
}

let reHandleTransactionSuccess = (msg, data) => {
  //return new Promise((resolve, reject) => {
  let { transaction } = data;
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

  try {
    if (transaction.sender.client !== 'customer') return ({});

    let collection = CustomerStatistic.getDatastore().manager.collection(CustomerStatistic.tableName);
    let reportTransInc = {}, reportTransSet = { updatedAt: new Date() };

    //{period: {date/month/year: {serviceId: {pocket: {amount, numTrans}}}}}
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
    //{serviceId: lastTimeMakeTransaction}
    reportTransSet[`transTimeRecords.${transaction.service}.lastTransAt`] = new Date();
    if (Object.keys(reportTransInc).length > 0) {
      collection.updateOne(
        { user: transaction.sender.id },
        {
          $set: reportTransSet,
          $inc: reportTransInc
        }
      ).then(rs => {
        // resolve()
      }, err => {
        sails.log(err)
        // resolve()
      });
    }
  } catch (err) {
    sails.log(err)
    //resolve()
  }

  //record onboard distribution
  //...
  try {
    if (!transaction.sender.onBoard || transaction.sender.onBoard.client !== 'agent')
      return;
    let fees = transaction.fees;//{debitFee, creditFee, feeCalculating: [{id, name, debit: number, credit: number}]}
    let distribution = transaction.distribution;//{feeid: {onBoardAgent: {debit: number, credit: number}, transAgent: {debit: number, credit: number}, ...}}
    let valueToInc = {}, distributionAmount = 0;
    fees.feeCalculating.forEach(fee => {
      distributionAmount += (distribution[fee.id].onBoardAgent.debit + distribution[fee.id].onBoardAgent.credit)
    })
    if (currentDate == realDate) {
      valueToInc[`onBoardingSharingRecord.daily.${currentDate}.${transaction.currency}.amount`] = distributionAmount;
      valueToInc[`onBoardingSharingRecord.daily.${currentDate}.${transaction.currency}.numTrans`] = 1;
    }
    if (currentWeek == realWeek && currentMonth == realMonth && currentYear == realYear) {
      valueToInc[`onBoardingSharingRecord.weekly.${currentWeek}.${transaction.currency}.amount`] = distributionAmount;
      valueToInc[`onBoardingSharingRecord.weekly.${currentWeek}.${transaction.currency}.numTrans`] = 1;
    }
    if (currentMonth == realMonth && currentYear == realYear) {
      valueToInc[`onBoardingSharingRecord.monthly.${currentMonth}.${transaction.currency}.amount`] = distributionAmount;
      valueToInc[`onBoardingSharingRecord.monthly.${currentMonth}.${transaction.currency}.numTrans`] = 1;
    }
    if (currentQuarter == realQuarter && currentYear == realYear) {
      valueToInc[`onBoardingSharingRecord.quarter.${currentQuarter}.${transaction.currency}.amount`] = distributionAmount;
      valueToInc[`onBoardingSharingRecord.quarter.${currentQuarter}.${transaction.currency}.numTrans`] = 1;
    }
    if (currentYear == realYear) {
      valueToInc[`onBoardingSharingRecord.annually.${currentYear}.${transaction.currency}.amount`] = distributionAmount;
      valueToInc[`onBoardingSharingRecord.annually.${currentYear}.${transaction.currency}.numTrans`] = 1;
    }
    let agent = transaction.sender.onBoard;
    let agentCollection = AgentStatistic.getDatastore().manager.collection(AgentStatistic.tableName);
    if (Object.keys(valueToInc).length > 0) {
      agentCollection.updateOne(
        { user: agent.id },
        {
          $inc: valueToInc
        }
      ).then(rs => {

      }, err => {
        sails.log(err);
      });
    }
  } catch (err) {
    sails.log(err)
  }
  // })
}


/****
         * @author  Dev01
         * @function: handleBankAccountLinked
         * @creator  : Dev01: init function
         * @editor1 : Dev02: removed update Offer (17/02/2020)
      */
let handleBankAccountLinked = (msg, data) => {
  return new Promise((resolve, reject) => {
    let { bankAccount } = data;
    if (!bankAccount || bankAccount.client !== 'customer') return resolve();
    //set up offer
    let valueToSet = { updatedAt: new Date() }

    let collection = CustomerStatistic.getDatastore().manager.collection(CustomerStatistic.tableName);

    collection.updateOne(
      { user: bankAccount.user },
      {
        $set: valueToSet,
        $inc: {
          numBankAccount: 1
        }
      }
    ).then(rs => {
      resolve();
    }, err => {
      sails.log(err);
      resolve();
    });
  })
}

/****
         * @author  Dev01
         * @function: handleBankAccountLinked
         * @creator  : Dev01: init function
         * @editor1 : Dev02:  removed  BankAccount.findOne  (17/02/2020)
      */
let handleBankAccountDeleted = (msg, data) => {
  return new Promise((resolve, reject) => {
    let { bankAccount } = data;
    if (bankAccount.client !== 'customer') return resolve();


    let valueToSet = { updatedAt: new Date() }

    let collection = CustomerStatistic.getDatastore().manager.collection(CustomerStatistic.tableName);

    collection.updateOne(
      { user: bankAccount.user, numBankAccount: { $gt: 0 } },
      {
        $set: valueToSet,
        $inc: {
          numBankAccount: -1
        }
      }
    ).then(rs => {
      resolve();
    }, err => {
      sails.log(err);
      resolve();
    });
  })
}
