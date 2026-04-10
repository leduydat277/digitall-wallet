/**
 * Aggregator.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

module.exports = {

  attributes: {
    code: { type: 'string', required: true },
    name: { type: 'string', required: true },
    phone: { type: 'string', allowNull: true },
    email: { type: 'string', defaultsTo: '', allowNull: true },

    settlement: { type: 'string', isIn: ['prepaid', 'postpaid'], defaultsTo: 'prepaid' },
    /**
     * @description bank account of biller, required if settlement is postpaid
     */
    bankAccount: { type: 'string', defaultsTo: '', allowNull: true },
    bankName: { type: 'string', defaultsTo: '', allowNull: true },

    // status: { type: 'number', defaultsTo: 1, columnType: 'integer' }, //0 inactive, 1 active
    status: { type: 'string', defaultsTo: 'pending' },//active, pending, inactive
    lockedBy: { type: 'json', defaultsTo: {} },//{id, name, roles}
    activatedBy: { type: 'json', defaultsTo: {} },//{id, name, roles}
    statusChangedAt: { type: 'ref', columnType: 'datetime' },

    /**
     */
    state: { type: 'string', isIn: ['released', 'inProgress'], defaultsTo: 'released', allowNull: true },
    stateChangedAt: { type: 'ref', columnType: 'datetime' }, // date when status of customer change

    // add 25/06/2020
    createdBy: { type: 'json', defaultsTo: {} },//{id, name, roles}
    updatedBy: { type: 'json', defaultsTo: {} },//{id, name, roles}

    /**
     * {type: internal/external, n: 1} - n = settlement dates
     */
    accountType: { type: 'json', defaultsTo: {type: 'external'} },
    globalStatus: {type:"string", defaultsTo: 'live'} // use for create unique index with phone, live mean status = active/locked, if user is deleted, globalStatus = 'closed' + userid
  },

  /****
   * @author  Dev01
   * @function: validateStateAndLock
   * @creator  : Dev01: init function

   */
  validateStateAndLock: async function (phone) {
    let sender = await Aggregator.findOne({ phone: phone, status: { '!=': constant.STATUS.CLOSED } });
    if (sender.state === 'inProgress')
      return { status: 1, errorCode: 9078, errorMsg: 'Account is being in progress' };

    //lock user account
    await Aggregator.updateOne({ phone: phone, status: { '!=': constant.STATUS.CLOSED } }, { state: 'inProgress', stateChangedAt: new Date() });
    return { status: 0, errorCode: 0, errorMsg: '' };
  },


  releaseAccount: async function (phone) {
    await Aggregator.updateOne({ phone: phone, status: { '!=': constant.STATUS.CLOSED } }, { state: 'released' , stateChangedAt: new Date()});
  },

  bootstrap: async () => {
    let systemAggregator = await Aggregator.findOne({ phone: 'SYSTEMAGGREGATOR' });
    if (!systemAggregator) {
      await Aggregator.create({
        code: common.createCode('aggregator', 16),
        name: 'System Aggregator',
        phone: 'SYSTEMAGGREGATOR',
        settlement: 'prepaid',
        status: 'active'
      })
    }
  }
};
