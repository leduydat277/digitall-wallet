/**
 * BatchJobInst.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */
const ObjectId = require('mongodb').ObjectId;

module.exports = {

  attributes: {
    refId: { type: 'string', required: true },
    runnerId: { type: 'string', required: true },
    name: { type: 'string', required: true },
    desc: { type: 'string', allowNull: true },
    priority: { type: 'number', columnType: 'integer' },
    jobs: { type: 'json', columnType: 'array' }, //listOfJob
    actionOnFail: { type: 'string', defaultsTo: 'bypass' }, // bypass/interrupt
    finishedAt: { type: 'ref', columnType: 'datetime' },
    finishCount: { type: 'number', columnType: 'integer', defaultsTo: 0 },
    progress: { type: 'number', columnType: 'integer', defaultsTo: 0 },
    refStatus: { type: 'number', defaultsTo: 0 }, //0 inactive, 1 active, 2 complete (for once runner)
    status: { type: 'string', defaultsTo: 'inProgress' },
    /**
     * {
     *    value: integer
     *    unit: seconds, minutes, hours
     * }
     */
    expiry: { type: 'json', defaultsTo: {} }
  },

  run: async (id, batchInst) => {
    if (!batchInst)
      batchInst = await BatchJobInst.findOne({ id: id });

    if (!batchInst.jobs || !batchInst.jobs.length) {
      await BatchJobInst.handleResult({ batchId: batchInst.id, status: 'done' });
      return;
    }

    if (batchInst.refStatus != 1) { // if batch is inactive, just update to done
      await BatchJobInst.handleResult({ batchId: batchInst.id, status: 'cancelled' });
      return;
    }
    //sort batch
    batchInst.jobs.sort((a, b) => a.priority < b.priority ? -1 : 1);
    //get highest priority batches
    let jobIds = [], jobs = {}, highestPriority = batchInst.jobs[0].priority;
    batchInst.jobs.forEach(el => {
      if (el.priority == highestPriority) {
        jobIds.push(el.refId);
        jobs[el.refId] = el;
      }
    });

    //create job instance
    await initNextJobs(batchInst, jobs, highestPriority);
  },

  checkNextJob: async (batch, job) => {
    let currentJobs = await JobInst.find({ batchId: job.batchId, priority: job.priority });
    for (let i = 0; i < currentJobs.length; i++) {
      let job = currentJobs[i];
      if (job.status == 'inProgress') { // if any inProgress job remain, just wait it to finish
        return;
      }
    }

    //if all job finish, get next job by priority
    batch.jobs.sort((a, b) => a.priority < b.priority ? -1 : 1);
    let nextPriority = -1, nextJobIds = [], nextJobs = {};
    for (let i = 0; i < batch.jobs.length; i++) {
      let j = batch.jobs[i];
      if (j.priority > job.priority && nextPriority == -1) {
        nextPriority = j.priority
      }

      if (j.priority == nextPriority) {
        nextJobIds.push(j.refId);
        nextJobs[j.refId] = j;
      }
    }

    if (nextPriority != -1) {
      await initNextJobs(batch, nextJobs, nextPriority);
    } else { //has no more job
      await BatchJobInst.handleResult({ batchId: batch.id, status: 'done' });
    }
  },

  handleResult: async meta => {
    let { batchId, status } = meta;

    let batchInst = await BatchJobInst.updateOne({ id: batchId }, { status: status, finishedAt: new Date() });

    let runnerInst = await RunnerInst.findOne({ id: batchInst.runnerId });
    //update progress
    if (status == 'done') {
      await RunnerInst.getDatastore().manager.collection(RunnerInst.tableName).updateOne({
        _id: ObjectId(runnerInst.id)
      },
        {
          $set: {
            progress: Math.floor((runnerInst.finishCount + 1) * 100 / runnerInst.batches.length),
            updatedAt: new Date()
          },
          $inc: { finishCount: 1 }
        })
    }

    if (runnerInst.status == 'inProgress' && (status !== 'failed' || runnerInst.actionOnFail == 'bypass')) {
      await RunnerInst.checkNextBatches(runnerInst, batchInst);
      return;
    }

    await RunnerInst.handleResult({ runnerId: batchInst.runnerId, status: 'failed' });
  },

  retry: async (inst) => {
    await BatchJobInst.updateOne({ id: inst.id }, { status: 'inProgress' });
    //find failed jobs
    let failedJobs = await JobInst.find({ status: 'failed' });
    //if no job failed, then update batch to done
    if (!failedJobs || !failedJobs.length) {
      await BatchJobInst.handleResult({ batchId: inst.id, status: 'done' });
      return { err: 0 };
    }

    //else if there is any job failed then retry job
    for (let i = 0; i < failedJobs.length; i++) {
      await JobInst.retry(failedJobs[i]);
    }

    return { err: 0 }
  },

  getPreAction: () => {
    return PRE_ACTIONS;
  }
};


let initNextJobs = async (batchInst, jobs, priority) => {
  let jobTemplates = await Job.find({ where: { id: Object.keys(jobs) }, select: Job.PUBLIC_FIELDS });
  let jobInsts = [];
  for (let el of jobTemplates) {
    let jobDesc = jobs[el.id]; //{type:dynamic/fixed, priority, preAction, refId, numJobs, paramType, numItems}
    let params = null;
    if (jobDesc.preAction && PRE_ACTIONS[jobDesc.preAction]) {
      params = await PRE_ACTIONS[jobDesc.preAction]();
    }
    for (let i = 0; i < (jobDesc.numJobs || 1); i++) {
      let jobInst = JSON.parse(JSON.stringify(el));
      jobInst.priority = priority;
      jobInst.refId = jobInst.id;
      jobInst.batchId = batchInst.id
      jobInst.runnerId = batchInst.runnerId;
      delete jobInst.id;

      jobInst.refStatus = jobInst.status;
      jobInst.status = 'inProgress';
      jobInst.finishCount = 0;
      jobInst.progress = 0;
      // (el.metadata || []).forEach(field => {
      //   jobInst.metadata[field.fieldName] = common.castData(field.fieldValue, field.fieldFormat);
      // })
      jobInst.metadata.extra = params && jobDesc.paramType == 'array' ? params.slice(i * jobDesc.numItems, i * jobDesc.numItems + jobDesc.numItems) : params;
      jobInsts.push(jobInst);
      if (params && jobDesc.paramType == 'array' && params.length <= i * jobDesc.numItems + jobDesc.numItems) {
        break;
      }
    }
  };

  jobInsts = await JobInst.createEach(jobInsts);

  for (let i = 0; i < jobInsts.length; i++) {
    await JobInst.run(jobInsts[i].id, jobInsts[i]);
  }
}

const PRE_ACTIONS = {
  getExpiredCashCodes: async () => {
    const limit = Config.data['CRONJOB'] && Config.data['CRONJOB'].subConfigs['MAX_LIMIT_RECORD_FILE'] ? Config.data['CRONJOB'].subConfigs['MAX_LIMIT_RECORD_FILE'].value : 100;

    let cashcodes = await CashCode.find({
      where: {
        status: CashCode.STATUS.PENDING,
        expiredAt: { '<=': moment().toDate() },
        state: { '!=': CashCode.STATE.INPROGRESS }
      }, select: ['transRefId']
    }).limit(limit);
    return cashcodes.map(cc => cc.id);
  },
  //! for fraud scan

  getCustomerInRiskyArea: async (meta) => {
    try {
      const coll = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection('customer')
      let data = await coll.aggregate(
        [
          {
            $match: {
              status: 'active',
              // "currentContact.township.riskLevel": { $in: ['3'] },
              $or: [
                { "currentContact.township.riskLevel": { $in: ['2', '3'] } },
                { "workingContact.township.riskLevel": { $in: ['2', '3'] } },
                { "township.riskLevel": { $in: ['2', '3'] } }, // idcard
                { "merchantContact.township.riskLevel": { $in: ['2', '3'] } }
              ]
            }
          },
          { $project: { _id: 0, code: 1, } }
        ]
      ).toArray();
      if (!data.length) return [];
      return data.map(x => x.code);
    } catch (error) {
      console.log(error);
      log.logFile('FraudManagement', 'jobScanInfoCustomerInRiskyArea', error.message);
      return [];
    }

  },
  getCustomerKycLevel3: async () => {
    try {
      const coll = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection('customer')
      let data = await coll.find({ status: constant.STATUS.ACTIVE, kycLevel: 3 }).project({ _id: 0, code: 1 }).toArray();
      if (!data.length) {
        return []
      }
      return data.map(x => x.code);

    } catch (error) {
      console.log(error);
      log.logFile('BatchJobInst', 'getCustomerKycLevel3', error.message);
      return []
    }
  },
  getBalanceLessThanOrEquivalent_50: async () => {
    try {
      const coll = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection('pocket')
      let data = await coll.find({ status: constant.STATUS.ACTIVE, client: constant.CLIENT.CUSTOMER, balance: { $lte: 50 }, isDefault: true }).project({ _id: 0, code: 1 }).toArray();
      if (!data.length) {
        return []
      }
      return data.map(x => x.code).filter(x => x)
    } catch (error) {
      console.log(error);
      log.logFile('BatchJobInst', 'getBalanceLessThanOrEquivalent_50', error.message);
      return []
    }

  },
  getCustomerVulnerable: async () => {
    // for rule 2
    try {
      const coll = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection('customer')
      let data = await coll.find({ status: constant.STATUS.ACTIVE, 'occupation.code': { $in: [9, 10, 11, 12] } }).project({ _id: 0, code: 1 }).toArray();
      if (!data.length) {
        return []
      }
      return data.map(x => x.code)
    } catch (error) {
      console.log(error);
      log.logFile('BatchJobInst', 'getCustomerVulnerable', error.message);
      return []
    }
  }
}



