/**
 * MerchantCategory.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

module.exports = {

  attributes: {
    code: { type: 'string', required: true },
    name: { type: 'string', required: true },
    name_pt: { type: 'string', required: false },
    name_tet: { type: 'string', required: false },
    desc: { type: 'string', defaultsTo: '' },
    status: { type: 'number', defaultsTo: 1, columnType: 'integer' },//0,1
    createdBy: { type: 'json' },//{id, name, roles}
    lockedBy: { type: 'json', defaultsTo: {} },//{id, name, roles}
    activatedBy: { type: 'json', defaultsTo: {} },//{id, name, roles}
    updatedBy: { type: 'json' },//{id, name, roles}


  },
  bootstrap: () => {
    pubsub.subscribe('MERCHANTCATEGORY_CREATED', refreshMerchantCategories);
    pubsub.subscribe('MERCHANTCATEGORY_UPDATED', refreshMerchantCategories);
    pubsub.subscribe('MERCHANTCATEGORY_DELETED', refreshMerchantCategories);
    pubsub.subscribe('MERCHANTCATEGORY_ACTIVATED', refreshMerchantCategories);
    pubsub.subscribe('MERCHANTCATEGORY_LOCKED', refreshMerchantCategories);

    refreshMerchantCategories();
  }
};

let refreshMerchantCategories = (msg, data) => {
  MerchantCategory.find().then(objResult => {
    MerchantCategory.cache = {};
    objResult.forEach(objInfo => {
      MerchantCategory.cache[objInfo.code] = objInfo;
    });
  })
}

