/**
 * AgentStatistic.js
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

    // report amount customer , who on boarded by agent
    /*{
        daily: 10,
        weekly:100,
        monthly:10000,
        annually:100000,
        lifetime:10000
    } */
    onBoardingRecord: { type: 'json', defaultsTo: {} },

    // quick report for distribution onBoading sharing
    /*{
        daily: {USD: {amount: 1000000, numTransaction: 100}, USD:{amount: 1000000, numTransaction: 100}},
        weekly: {USD: {amount: 10000000, numTransaction: 100, USD:{amount: 1000000, numTransaction: 100}},
        monthly: {USD: {amount: 1000000000, numTransaction: 100, USD:{amount: 1000000, numTransaction: 100}},
        annually: {USD: {amount: 1000000000, numTransaction: 100, USD:{amount: 1000000, numTransaction: 100}},
        lifetime: {USD: {amount: 1000000000, numTransaction: 100, USD:{amount: 1000000, numTransaction: 100}},
    }*/
    onBoardingSharingRecord: { type: 'json', defaultsTo: {} },

    /**
     * {
     *     period: {date/month/year: {service: {currency: {amount, numTrans}}}}
     * }
     */
    distributionRecord: { type: 'json', defaultsTo: {} },

    numPrimPocket: { type: 'number', defaultsTo: 1, columnType: 'integer' }, // number of primary pocket customer created, for now customer have just 1 primary pocket
    numExtraPocket: { type: 'number', defaultsTo: 0, columnType: 'integer' },// number of secondary pocket customer created, for now customer can not create 2nd pocket, so this value is 0
    numCard: { type: 'number', defaultsTo: 0, columnType: 'integer' }, // number of bank card customer linked, for now there is no feature for linking bank card
    numBankAccount: { type: 'number', defaultsTo: 0, columnType: 'integer' }, //number of bank account customer linked
    numNewNotification: { type: 'number', defaultsTo: 0, columnType: 'integer' }

  },

  bootstrap: () => {
    // pubsub.subscribe('TRANSACTION_CREATED', handleTransactionCreated);
    pubsub.subscribe('TRANSACTION_SUCCESS', handleTransactionSuccess);
    // pubsub.subscribe('TRANSACTION_CANCELLED', handleTransactionCancelled);

    // pubsub.subscribe('AGENT_CREATED', handleAgentCreated);
    pubsub.subscribe('AGENT_UPDATED', handleAgentCreated);

    // pubsub.subscribe('AGENT_NEW_UPDATED', refreshAgent);
    // pubsub.subscribe('AGENT_DELETED', handleAgentDeleted);
    // pubsub.subscribe('AGENT_NEW_ACTIVATED', refreshAgent);
    // pubsub.subscribe('AGENT_NEW_LOCKED', refreshAgent);
    pubsub.subscribe('CUSTOMER_CREATED', handleOnboarding);

    pubsub.subscribe('BANK_ACCOUNT_LINK', handleBankAccountLinked);
    pubsub.subscribe('BANK_ACCOUNT_DELETED', handleBankAccountDeleted);

    pubsub.subscribe('REINIT_TRANSACTION_SUCCESS', reHandleTransactionSuccess);
    pubsub.subscribe('REINIT_AGENT', handleAgentCreated);
    pubsub.subscribe('REINIT_BANKACCOUNT_AGENT', handleBankAccountLinked);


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
      valueToSet[`onBoardingSharingRecord.daily.${lastDate}`] = null;
      valueToSet[`transRecordsOnTime.daily.${lastDate}`] = null;
      valueToSet[`distributionRecord.daily.${lastDate}`] = null;
      if (lastWeek < week) {
        valueToSet[`transRecords.weekly.${lastWeek}`] = null;
        valueToSet[`onBoardingSharingRecord.weekly.${lastWeek}`] = null;
        valueToSet[`transRecordsOnTime.weekly.${lastWeek}`] = null;
        valueToSet[`distributionRecord.weekly.${lastWeek}`] = null;
      }
      if (lastMonth < month) {
        valueToSet[`transRecords.monthly.${lastMonth}`] = null;
        valueToSet[`onBoardingSharingRecord.monthly.${lastMonth}`] = null;
        valueToSet[`transRecordsOnTime.monthly.${lastMonth}`] = null;
        valueToSet[`distributionRecord.monthly.${lastMonth}`] = null;
      }
      if (lastQuarter < quarter) {
        valueToSet[`transRecords.quarter.${lastQuarter}`] = null;
        valueToSet[`onBoardingSharingRecord.quarter.${lastQuarter}`] = null;
        valueToSet[`transRecordsOnTime.quarter.${lastQuarter}`] = null;
        valueToSet[`distributionRecord.quarter.${lastQuarter}`] = null;
      }
      if (lastYear < year) {
        valueToSet[`transRecords.annually.${lastYear}`] = null;
        valueToSet[`onBoardingSharingRecord.annually.${lastYear}`] = null;
        valueToSet[`transRecordsOnTime.annually.${lastYear}`] = null;
        valueToSet[`distributionRecord.annually.${lastYear}`] = null;

      }

      let db = sails.getDatastore(sails.config.models.datastore).manager;

      let rs = await db.collection('agentstatistic').updateMany({}, { $unset: valueToSet });
      console.log(rs.result.n, rs.result.nModified, rs.result.ok);
      await MessageEvent.getDatastore().manager.collection(MessageEvent.tableName).updateOne({ _id: ObjectId(eventId) }, { $set: { status: 'done', finishedAt: new Date() } });
    } catch (e) {
      log.logFile('AgentStatistic', 'resetStatistics', e.message)
      await MessageEvent.getDatastore().manager.collection(MessageEvent.tableName).updateOne({ _id: ObjectId(eventId) }, { $set: { status: 'failed', errorMsg: e.message, finishedAt: new Date() } });
    }
  },

  /**
   * batch management
   * version 1.0.0
   * */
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
    valueToSet[`onBoardingSharingRecord.daily.${lastDate}`] = null;
    valueToSet[`transRecordsOnTime.daily.${lastDate}`] = null;
    valueToSet[`distributionRecord.daily.${lastDate}`] = null;
    if (lastWeek < week) {
      valueToSet[`transRecords.weekly.${lastWeek}`] = null;
      valueToSet[`onBoardingSharingRecord.weekly.${lastWeek}`] = null;
      valueToSet[`transRecordsOnTime.weekly.${lastWeek}`] = null;
      valueToSet[`distributionRecord.weekly.${lastWeek}`] = null;
    }
    if (lastMonth < month) {
      valueToSet[`transRecords.monthly.${lastMonth}`] = null;
      valueToSet[`onBoardingSharingRecord.monthly.${lastMonth}`] = null;
      valueToSet[`transRecordsOnTime.monthly.${lastMonth}`] = null;
      valueToSet[`distributionRecord.monthly.${lastMonth}`] = null;
    }
    if (lastQuarter < quarter) {
      valueToSet[`transRecords.quarter.${lastQuarter}`] = null;
      valueToSet[`onBoardingSharingRecord.quarter.${lastQuarter}`] = null;
      valueToSet[`transRecordsOnTime.quarter.${lastQuarter}`] = null;
      valueToSet[`distributionRecord.quarter.${lastQuarter}`] = null;
    }
    if (lastYear < year) {
      valueToSet[`transRecords.annually.${lastYear}`] = null;
      valueToSet[`onBoardingSharingRecord.annually.${lastYear}`] = null;
      valueToSet[`transRecordsOnTime.annually.${lastYear}`] = null;
      valueToSet[`distributionRecord.annually.${lastYear}`] = null;

    }

    let db = sails.getDatastore(sails.config.models.datastore).manager;

    let rs = await db.collection('agentstatistic').updateMany({}, { $unset: valueToSet });
    console.log(rs.result.n, rs.result.nModified, rs.result.ok);

  },

  handleAgentCreated: async (user) => {
    try {
      if (!user.id) {
        return null;
      }
      let objectUser = await AgentStatistic.findOne({ user: user.id });
      if (!objectUser) {
        objectUser = await AgentStatistic.create({
          user: user.id, phone: user.phone
        });
        log.logFile('AgentStatistic', 'handleAgentCreated', 'SUCCESS !!!', { agent: user.id, handleAgentCreated });
      }
      return objectUser;
    } catch (err) {
      log.logFile('AgentStatistic', 'handleAgentCreated', 'FAIL !!!', { err: err.stack, agent: user.id });
      return null;
    }

  },
};


let handleAgentCreated = (msg, data) => {
  let agent = (data.user) ? data.user : data.agent;
  AgentStatistic.findOne({ user: agent.id }).then(dt => {
    if (!dt) {
      AgentStatistic.create({
        user: agent.id, phone: agent.phone
      }).then(statistic => {
        log.logFile('AgentStatistic', 'handleAgentCreated', 'SUCCESS !!!', { agent: agent.id, statistic });
      }, err => {
        log.logFile('AgentStatistic', 'handleAgentCreated', 'FAIL !!!', { err: err.message, agent: agent.id });
      })
    }
  }, err => {
    log.logFile('AgentStatistic', 'handleAgentCreated', 'FAIL !!!', { err: err.message, agent: agent.id });

  })
};




let handleTransactionSuccess = (msg, data) => {

  // console.log('AgentStatistic - handleTransactionSuccess', data);
  let transaction = data.transaction;
  if (transaction.processedBy.client !== 'agent') return;

  let collection = AgentStatistic.getDatastore().manager.collection(AgentStatistic.tableName);

  let currentDate = moment().format('YYYY-MM-DD');
  let currentMonth = moment().format('M');
  let currentWeek = moment().week();
  let currentYear = moment().year();
  let currentQuarter = moment(currentDate).quarter();
  try {
    let reportTransInc = {},
      reportTransSet = { updatedAt: new Date() };
    reportTransSet[`transTimeRecords.${transaction.service}.lastTransAt`] = new Date();

    // {period: {date/month/year: {serviceId: {pocket: {amount, numTrans}}}}}
    let pocket = transaction.sender.client == 'agent' ? transaction.sender.pocket : transaction.receiver.pocket;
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

    //old format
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


    let agent = transaction.processedBy.owner || transaction.processedBy
    collection.updateMany(
      { user: { $in: [agent.id, transaction.processedBy.id] } },
      {
        $set: reportTransSet,
        $inc: reportTransInc
      }
    ).then(rs => {
    }, err => {
      sails.log(err);
    });
  } catch (err) {
    sails.log(err);
  }

  //record distribution
  //...
  try {
    let fees = transaction.fees;//{debitFee, creditFee, feeCalculating: [{id, name, debit: number, credit: number}]}
    let distribution = transaction.distribution;//{feeid: {onBoardAgent: {debit: number, credit: number}, transAgent: {debit: number, credit: number}, ...}}
    let valueToInc = {}, distributionAmount = 0;
    fees.feeCalculating.forEach(fee => {
      distributionAmount += (distribution[fee.id].transAgent.debit + distribution[fee.id].transAgent.credit)
    })

    valueToInc[`distributionRecord.daily.${currentDate}.${transaction.currency}.amount`] = distributionAmount;
    valueToInc[`distributionRecord.daily.${currentDate}.${transaction.currency}.numTrans`] = 1;
    valueToInc[`distributionRecord.weekly.${currentWeek}.${transaction.currency}.amount`] = distributionAmount;
    valueToInc[`distributionRecord.weekly.${currentWeek}.${transaction.currency}.numTrans`] = 1;
    valueToInc[`distributionRecord.monthly.${currentMonth}.${transaction.currency}.amount`] = distributionAmount;
    valueToInc[`distributionRecord.monthly.${currentMonth}.${transaction.currency}.numTrans`] = 1;
    valueToInc[`distributionRecord.quarter.${currentQuarter}.${transaction.currency}.amount`] = distributionAmount;
    valueToInc[`distributionRecord.quarter.${currentQuarter}.${transaction.currency}.numTrans`] = 1;
    valueToInc[`distributionRecord.annually.${currentYear}.${transaction.currency}.amount`] = distributionAmount;
    valueToInc[`distributionRecord.annually.${currentYear}.${transaction.currency}.numTrans`] = 1;

    let agent = transaction.processedBy.owner || transaction.processedBy;
    collection.updateMany(
      { user: agent.id },
      {
        $inc: valueToInc
      }
    ).then(rs => {
    }, err => {
      sails.log(err);
    });
  } catch (err) {
    sails.log(err)
  }
}

let reHandleTransactionSuccess = (msg, data) => {

  console.log('AgentStatistic - handleTransactionSuccess', data);
  let transaction = data.transaction;
  if (transaction.processedBy.client !== 'agent') return;

  let collection = AgentStatistic.getDatastore().manager.collection(AgentStatistic.tableName);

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
    let agent = transaction.processedBy.owner || transaction.processedBy;
    if (Object.keys(reportTransInc).length > 0) {
      collection.updateMany(
        { user: { $in: [agent.id, transaction.processedBy.id] } },
        {
          $set: reportTransSet,
          $inc: reportTransInc
        }
      ).then(rs => {
      }, err => {
        sails.log(err);
      });
    }
  } catch (err) {
    sails.log(err);
  }

  //record distribution
  //...
  try {
    let fees = transaction.fees;//{debitFee, creditFee, feeCalculating: [{id, name, debit: number, credit: number}]}
    let distribution = transaction.distribution;//{feeid: {onBoardAgent: {debit: number, credit: number}, transAgent: {debit: number, credit: number}, ...}}
    let valueToInc = {}, distributionAmount = 0;
    fees.feeCalculating.forEach(fee => {
      distributionAmount += (distribution[fee.id].transAgent.debit + distribution[fee.id].transAgent.credit)
    })
    if (currentDate == realDate) {
      valueToInc[`distributionRecord.daily.${currentDate}.${transaction.currency}.amount`] = distributionAmount;
      valueToInc[`distributionRecord.daily.${currentDate}.${transaction.currency}.numTrans`] = 1;
    }
    if (currentWeek == realWeek && currentMonth == realMonth && currentYear == realYear) {
      valueToInc[`distributionRecord.weekly.${currentWeek}.${transaction.currency}.amount`] = distributionAmount;
      valueToInc[`distributionRecord.weekly.${currentWeek}.${transaction.currency}.numTrans`] = 1;
    }
    if (currentMonth == realMonth && currentYear == realYear) {
      valueToInc[`distributionRecord.monthly.${currentMonth}.${transaction.currency}.amount`] = distributionAmount;
      valueToInc[`distributionRecord.monthly.${currentMonth}.${transaction.currency}.numTrans`] = 1;
    }
    if (currentQuarter == realQuarter && currentYear == realYear) {
      valueToInc[`distributionRecord.quarter.${currentQuarter}.${transaction.currency}.amount`] = distributionAmount;
      valueToInc[`distributionRecord.quarter.${currentQuarter}.${transaction.currency}.numTrans`] = 1;
    }
    if (currentYear == realYear) {
      valueToInc[`distributionRecord.annually.${currentYear}.${transaction.currency}.amount`] = distributionAmount;
      valueToInc[`distributionRecord.annually.${currentYear}.${transaction.currency}.numTrans`] = 1;
    }
    let agent = transaction.processedBy.owner || transaction.processedBy;
    if (Object.keys(valueToInc).length > 0) {
      collection.updateOne(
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
}

let handleBankAccountLinked = (msg, data) => {
  return new Promise((resolve, reject) => {
    let { bankAccount } = data;
    if (!bankAccount || bankAccount.client !== 'agent') return resolve();
    //set up offer
    let valueToSet = { updatedAt: new Date() }
    let collection = AgentStatistic.getDatastore().manager.collection(AgentStatistic.tableName);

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


let handleBankAccountDeleted = (msg, data) => {
  return new Promise((resolve, reject) => {
    let { bankAccount } = data;
    if (!bankAccount || bankAccount.client !== 'agent') return resolve();

    let valueToSet = { updatedAt: new Date() }

    let collection = AgentStatistic.getDatastore().manager.collection(AgentStatistic.tableName);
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

let handleOnboarding = (msg, data) => {
  try {
    let { user } = data
    if (user.onBoard && user.onBoard.id && user.onBoard.client == 'agent') {
      let currentDate = moment().format('YYYY-MM-DD');
      let currentMonth = moment().format('M');
      let currentWeek = moment().week();
      let currentYear = moment().year();
      let currentQuarter = moment(currentDate).quarter();
      let reportTransInc = {}, reportTransSet = { updatedAt: new Date() };

      reportTransInc[`onBoardingRecord.daily.${currentDate}.amount`] = 1
      reportTransInc[`onBoardingRecord.weekly.${currentWeek}.amount`] = 1
      reportTransInc[`onBoardingRecord.monthly.${currentMonth}.amount`] = 1
      reportTransInc[`onBoardingRecord.quarter.${currentQuarter}.amount`] = 1
      reportTransInc[`onBoardingRecord.annually.${currentYear}.amount`] = 1
      reportTransInc[`onBoardingRecord.lifetime.amount`] = 1

      let collection = AgentStatistic.getDatastore().manager.collection(AgentStatistic.tableName);
      collection.updateOne(
        { user: user.onBoard.id },
        {
          $set: reportTransSet,
          $inc: reportTransInc
        }
      ).then(rs => {
      }, err => {
        sails.log(err);
      });
    }
  } catch (err) {
    sails.log(err);
  }

}

