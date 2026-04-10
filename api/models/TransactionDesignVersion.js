/**
 * TransationDesign.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

module.exports = {

  attributes: {
    service: { type: 'string', required: true },
    version: { type: 'number', defaultsTo: 1, columnType: 'integer' },
    transDefinition: { type: 'json', required: true, columnType: 'array' },
    transField: { type: 'json', required: true, columnType: 'array' },
    transValidation: { type: 'json', required: true, columnType: 'array' },
    desc: { type: 'string', defaultsTo: '' },
    isUsing: { type: 'boolean', defaultsTo: false },
    status: { type: 'string', isIn: ['active', 'pending', 'locked', 'closed', 'inactive', 'deleted'], defaultsTo: 'active' },
    fieldBuilder: { type: 'json', columnType: 'array', defaultsTo: [] },
    actionResult: { type: 'json', columnType: 'array', defaultsTo: [] },
    createdBy: { type: 'json', defaultsTo: {} },//{id, name, roles}
    updatedBy: { type: 'json', defaultsTo: {} },//{id, name, roles}
  },
  bootstrap: () => {
    
    pubsub.subscribe('SERVICE_CREATED', handleVersionCreated);
    pubsub.subscribe('SERVICE_DELETED', handleVersionDeleted);


  },


};
let handleVersionCreated = async (msg, data) => {
  try {
    data = data ? data.data : "";
    if (data) {
      let dt = await TransactionDesignVersion.findOne({ service: data.id, isUsing: 1 });
      if (!dt) {
        let opts = {
          service: data.id, name: data.name,
          version: 1, transDefinition: [],
          transField: [],
          transValidation: [],
          isUsing: 1,
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
          createdBy: data.createdBy,
          updatedBy: data.updatedBy
        }
        let crt = await TransactionDesignVersion.create(opts);
      }

    }
  } catch (err) {
    log.logFile('TransactionDesignVersion', 'TransactionDesignVersion', 'FAIL !!!', err.stack);

  }
};

let handleVersionDeleted = async (msg, data) => {
  data = data ? data.data : "";
  if (data) {
    TransactionDesignVersion.update({ service: data.id }).set({ status: constant.STATUS.transValidationDELETED }).then(dt => {
    }, err => {
      log.logFile('TransactionDesignVersion', 'TransactionDesignVersion', 'FAIL !!!', err.stack);

    })
  }
};

