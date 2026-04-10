/**
 * Beneficiary.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

module.exports = {

  attributes: {
    user: { type: 'string', required: true }, //{id},
    client: { type: 'string', required: true },
    name: { type: 'string', required: true },//name transaction
    favoriteName: {type:'string',defaultsTo: '' },//name favorite
    order: {type:'number',defaultsTo: 0  },//sort
    // accountName: { type: 'string', defaultsTo: '' },
    // accountNo: { type: 'string', defaultsTo: '' },// encrypt
    beneficiary: { type: 'json', defaultsTo: '' },//{id, code, name, phone, client, cardnumber....,accontName, accountNo,branch,refBank}
    // refBank: { type: 'json' },//{id, code, name},
    // branch: { type: 'json' },//{id, code, name},
    service: { type: 'string', required: true }, // serviceid: topup, transfer...
    billerFormId: {type: 'string', required : false}, // help to validate favorite field 
    status: { type: 'string', isIn: ['pending', 'active', 'deleted', 'timeout'], defaultsTo: 'active' },
    createdBy: { type: 'json' }
  },

  saveBeneficiary: async (params = {}, valueToSet, selects) => {
    try {
      valueToSet = Object.assign({}, params, valueToSet);
      // convert to nested object
      valueToSet = common.convertToNestedFromFlat(valueToSet)
      let data = null;
      let existing = await Beneficiary.find(params).meta({ enableExperimentalDeepTargets: true }).limit(1);
      if (existing.length) {
        data = await Beneficiary.updateOne({ id: existing[0].id }).set(valueToSet);
      } else {
        data = await Beneficiary.create(valueToSet)
      }

      return { errorCode: 0, data }
    } catch (e) {
      return { errorCode: respCode.INTERNAL_SERVER_ERROR.err, errorMsg: respCode.INTERNAL_SERVER_ERROR.message }
    }
  }

};








