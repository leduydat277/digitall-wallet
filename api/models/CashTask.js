/**
 * CashIn.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

module.exports = {

  attributes: {

    user: { type: 'json', required: true }, //{ID, name, phone}
    client: { type: 'string', required: true }, // agent, merchant, customer
    amount: { type: 'number', required: true, columnType: 'float' }, // amount money for transaction
    currency: { type: 'string', defaultsTo: '' }, //USD
    action: { type: 'string', defaultsTo: 'cashin' },//cashin, cashout, settle...
    createBy: { type: 'json', defaultsTo: {} },
    canceledBy: { type: 'json', defaultsTo: {} },
    canceledAt: { type: 'ref', columnType: 'datetime' },
    status: { type: 'string', isIn: ['pending', 'active', 'cancel'], defaultsTo: 'pending' },
    batchId: { type: 'string', defaultsTo: '' }, // if of collection batch
    batchStatus: { type: 'string', isIn: ['released', 'inProgress', 'error', 'none'], defaultsTo: 'none' }, // status of batch
  }
};

