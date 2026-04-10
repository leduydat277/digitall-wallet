/**
 * RunnerInst.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */
const ObjectId = require('mongodb').ObjectId;

module.exports = {

  attributes: {
    refId: { type: 'string', required: true },
    name: { type: 'string', required: true },
    desc: { type: 'string', allowNull: true },
    type: { type: 'string', required: true }, //scheduled/repeat/ondemand
    batches: { type: 'json', columnType: 'array' }, //list batch ids
    actionOnFail: { type: 'string', defaultsTo: 'bypass' }, // bypass/interrupt
    finishedAt: { type: 'ref', columnType: 'datetime' },
    finishCount: { type: 'number', columnType: 'integer', defaultsTo: 0 },
    progress: { type: 'number', columnType: 'integer', defaultsTo: 0 }, // e.g 60%
    refStatus: { type: 'number', defaultsTo: 0 }, //0 inactive, 1 active, 2 complete (for once runner)
    status: { type: 'string', defaultsTo: 'inProgress' }, // inProgress/done/failed/cancelled
    /**
     * {
     *    value: integer
     *    unit: seconds, minutes, hours
     * }
     */
    expiry: { type: 'json', defaultsTo: {} }
  },

  run: async (id, runnerInst) => {
    if (!runnerInst)
      runnerInst = await RunnerInst.findOne({ id: id });
    if (!runnerInst.batches || !runnerInst.batches.length) {
      return;
    }
    //sort batch
    runnerInst.batches.sort((a, b) => a.priority < b.priority ? -1 : 1);
    //get highest priority batches
    let batchIds = [], highestPriority = runnerInst.batches[0].priority;
    runnerInst.batches.forEach(el => {
      if (el.priority == highestPriority)
        batchIds.push(el.refId);
    });

    //create batch instance
    await initNextBatches(runnerInst, batchIds, highestPriority);
  },

  /**
   * Event batch finished, then check next batch to run
   * version 1.0.0
   */
  checkNextBatches: async (runnerInst, batchInst) => {
    //check if all batches with the same priority have been finished or not
    let currentBatches = await BatchJobInst.find({ runnerId: batchInst.runnerId, priority: batchInst.priority });
    for (let i = 0; i < currentBatches.length; i++) {
      let batch = currentBatches[i];
      if (batch.status == 'inProgress') { // if any inProgress job remain, just wait it to finish
        return;
      }
    }

    //if all batches finished, get next batches by priority
    runnerInst.batches.sort((a, b) => a.priority < b.priority ? -1 : 1);
    let nextPriority = -1, nextBatchIds = [];
    for (let i = 0; i < runnerInst.batches.length; i++) {
      let b = runnerInst.batches[i];
      if (b.priority > batchInst.priority && nextPriority == -1) {
        nextPriority = b.priority
      }

      if (b.priority == nextPriority) {
        nextBatchIds.push(b.refId)
      }
    }

    if (nextPriority != -1) {
      await initNextBatches(runnerInst, nextBatchIds, nextPriority);
    } else { //has no more job
      await RunnerInst.handleResult({ runnerId: runnerInst.id, status: 'done' });
    }
  },

  handleResult: async meta => {
    let { runnerId, status } = meta;
    await RunnerInst.updateOne({ id: runnerId }, { status: status, finishedAt: new Date() });
  },

  retry: async (inst) => {
    //update runner to inProgress
    await RunnerInst.updateOne({ id: inst.id }, { status: 'inProgress' });
    //find failed batches
    let failedBatches = await BatchJobInst.find({ status: 'failed' });
    //if no batch failed, then update runner to done
    if (!failedBatches || !failedBatches.length) {
      await RunnerInst.handleResult({ runnerId: inst.id, status: 'done' });
      return { err: 0 };
    }

    //else if there is any batch failed then retry batch
    for (let i = 0; i < failedBatches.length; i++) {
      await BatchJobInst.retry(failedBatches[i]);
    }

    return { err: 0 };
  }

};

let initNextBatches = async (runnerInst, nextBatchIds, nextPriority) => {
  let existedBatchInst = await BatchJobInst.find({ runnerId: runnerInst.id, refId: nextBatchIds, priority: nextPriority });
  if (existedBatchInst.length) {// in flow retry, if a job finish then just return, not move to next job
    return;
  }

  let batches = await BatchJob.find({ where: { id: nextBatchIds }, select: BatchJob.PUBLIC_FIELDS });
  batches.forEach(el => {
    el.priority = nextPriority;
    el.refId = el.id;
    el.runnerId = runnerInst.id;
    delete el.id;

    el.refStatus = el.status;
    el.status = 'inProgress';
    el.finishCount = 0;
    el.progress = 0;
  });

  let batchInst = await BatchJobInst.createEach(batches);

  for (let i = 0; i < batchInst.length; i++) {
    await BatchJobInst.run(batchInst[i].id, batchInst[i]);
  }
}

