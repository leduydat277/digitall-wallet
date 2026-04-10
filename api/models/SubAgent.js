/**
 * SubAgent.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

module.exports = {

  attributes: {
    code: { type: 'string', required: true },//phone
    name: { type: 'string', required: true },
    roles: { type: 'json', defaultsTo: [], columnType: 'array' },
    avatar: { type: 'string', defaultsTo: '', allowNull: true },
    phone: { type: 'string', required: true },
    email: { type: 'string', defaultsTo: '', allowNull: true },

    status: { type: 'string', defaultsTo: 'pending' },
    lockedBy: { type: 'json', defaultsTo: {} },
    activatedBy: { type: 'json', defaultsTo: {} },
    statusChangedAt: { type: 'ref', columnType: 'datetime' },

    note: { type: 'string', defaultsTo: '', allowNull: true }, //this field is only for agent

    devGrp: { type: 'number', defaultsTo: 0, columnType: 'integer' },//for only dev
  }
};

