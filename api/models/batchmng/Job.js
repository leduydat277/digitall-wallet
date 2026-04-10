/**
 * Job.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

module.exports = {

  PUBLIC_FIELDS: ['name', 'desc', 'className', 'funcName', 'metadata', 'status'],
  attributes: {
    name: { type: 'string', required: true },
    desc: { type: 'string', allowNull: true },

    className: { type: 'string', required: true },
    funcName: { type: 'string', required: true },
    metadata: { type: 'json' },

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
    let { name, desc, className, funcName, metadata, status, expiry } = opts;
    if (requireMandatory && (!name || !className || !funcName)) {
      return respCode.INVALID_PARAMS;
    }

    if (metadata) {
      try {
        metadata = typeof metadata == "string" ? JSON.parse(metadata) : metadata
      } catch (e) {
        return respCode.BAD_REQUEST;
      }
    }

    if ((name && typeof name != 'string') || (desc && typeof desc != "string") || (status && [0, 1].indexOf(status) == -1) || (className && typeof className != 'string') || (funcName && typeof funcName != 'string')) {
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

    return { err: 0, metadata: { name, desc, className, funcName, metadata, status, expiry } }
  }

};

