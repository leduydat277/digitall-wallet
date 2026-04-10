/**
 * JobInst.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */
const ObjectId = require('mongodb').ObjectId;

module.exports = {

  attributes: {
    refId: { type: 'string', required: true },
    batchId: { type: 'string', required: true },
    runnerId: { type: 'string', required: true },
    name: { type: 'string', required: true },
    desc: { type: 'string', allowNull: true },
    priority: { type: 'number', columnType: 'integer' },
    className: { type: 'string', required: true },
    funcName: { type: 'string', required: true },
    metadata: { type: 'json' },
    finishedAt: { type: 'ref', columnType: 'datetime' },
    progress: { type: 'number', columnType: 'integer' },
    refStatus: { type: 'number', defaultsTo: 0 }, //0 inactive, 1 active, 2 complete (for once runner)
    status: { type: 'string', defaultsTo: 'inProgress' }, // inProgress/failed/done/cancelled
    /**
     * {
     *    value: integer
     *    unit: seconds, minutes, hours
     * }
     */
    expiry: { type: 'json', defaultsTo: {} }
  },

  run: async (id, jobInst) => {
    if (!jobInst)
      jobInst = await JobInst.findOne({ id: id });

    if (jobInst.refStatus != 1) { // if batch is inactive, just update to done
      await JobInst.handleResult({ jobId: jobInst.id, status: 'cancelled' });
      return;
    }
    let event = {
      className: jobInst.className,
      funcName: jobInst.funcName,
      metadata: Object.assign({ jobId: jobInst.id }, jobInst.metadata)
    }

    eventStream.publishEvent(eventStream.EVENT_TYPE.JOB, event);
  },

  handleResult: async meta => {
    let { jobId, status } = meta;
    let jobInst = await JobInst.updateOne({ id: jobId }, { status: status, finishedAt: new Date() });

    let batchInst = await BatchJobInst.findOne({ id: jobInst.batchId });
    //update progress
    if (status == 'done') {
      await BatchJobInst.getDatastore().manager.collection(BatchJobInst.tableName).updateOne({
        _id: ObjectId(batchInst.id)
      },
        {
          $set: {
            progress: Math.floor((batchInst.finishCount + 1) * 100 / batchInst.jobs.length),
            updatedAt: new Date()
          },
          $inc: { finishCount: 1 }
        })
    }

    if (batchInst.status == 'inProgress' && (status !== 'failed' || batchInst.actionOnFail == 'bypass')) {
      await BatchJobInst.checkNextJob(batchInst, jobInst);
      return;
    }

    await BatchJobInst.handleResult({ batchId: jobInst.batchId, status: 'failed' });
  },

  retry: async (inst) => {
    let jobInst = await JobInst.updateOne({ id: inst.id }, { status: 'inProgress' });
    await JobInst.run(jobInst.id, jobInst);
    return { err: 0 }
  }

};

