/**
 * BatchJob.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

module.exports = {

  PUBLIC_FIELDS: ['name', 'desc', 'metadata', 'jobs', 'status', 'actionOnFail'],
  attributes: {

    name: { type: 'string', required: true },
    desc: { type: 'string', allowNull: true },
    metadata: { type: 'json' },

    /**
     * [
     *  {priority, refId} - deprecated
     *  {type:dynamic/manual, priority: 0/1/2/3/4..., preAction: funcName, refId: job_id, numJobs: 1/2/3/4, paramType: number/integer/string/object/array/boolean, numItems: 1,2,3,4,5, runMode: parallel/sequence}
     * ]
     */
    jobs: { type: 'json', columnType: 'array' }, //list batch ids

    actionOnFail: { type: 'string', defaultsTo: 'bypass' }, // bypass/interrupt

    status: { type: 'number', defaultsTo: 0 }, //0 inactive, 1 active
    statusChangedAt: { type: 'ref', columnType: 'datetime' }, //0 inactive, 1 active

    lastRun: { type: 'ref', columnType: 'datetime' },

    createdBy: { type: 'json' },
    updatedBy: { type: 'json' },
    /**
     * {
     *    value: integer
     *    unit: seconds, minutes, hours
     * }
     */
    expiry: { type: 'json', defaultsTo: {} }

  },

  validateInput: (opts, requireMandatory) => {
    let { name, desc, jobs, status, actionOnFail, expiry } = opts;

    if (requireMandatory && !name) {
      return respCode.INVALID_PARAMS;
    }

    if (jobs) {
      try {
        jobs = typeof jobs == "string" ? JSON.parse(jobs) : jobs
      } catch (e) {
        sails.log(e);
        return respCode.BAD_REQUEST;
      }
    }

    if ((name && typeof name != 'string') || (desc && typeof desc != "string") || (actionOnFail && (typeof actionOnFail != "string" || ['bypass', 'interrupt'].indexOf(actionOnFail) == -1)) || (status && [0, 1].indexOf(status) == -1)) {
      return respCode.BAD_REQUEST;
    }

    if (jobs && (!Array.isArray(jobs) || jobs.filter(el => typeof el != 'object' || !common.validateDatatype(el.priority, 'integer') || el.priority < 0 || typeof el.refId != 'string').length > 0)) {
      return respCode.BAD_REQUEST;
    }

    if (expiry) {
      try {
        expiry = typeof expiry == "string" ? JSON.parse(expiry) : expiry
      } catch (e) {
        return respCode.BAD_REQUEST;
      }

      if ((expiry.value && expiry.unit) && (!expiry.value || !expiry.unit || isNaN(parseInt(expiry.value)) || ['seconds', 'minutes', 'hours'].indexOf(expiry.unit) === -1)) {
        return respCode.BAD_REQUEST
      }
    }

    return { err: 0, metadata: { name, desc, jobs, actionOnFail, status, expiry } }
  }

};

