/**
 * Batch.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

module.exports = {

  attributes: {
    link: { type: 'string', required: true },
    meta: { type: 'json',defaultsTo:{}  },// {totalRow:100, totalSuccess:90, totalFails:10}
    createBy:{ type: 'json',defaultsTo:{} },
    updatedBy:{ type: 'json',defaultsTo:{} },
    status: {type: 'string', isIn:['released', 'inProgress'], defaultsTo: 'released'},
  }
};

