/**
 * TransactionDesignHistory.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

module.exports = {

  attributes: {
    service: { type: 'string', required: true },
    versionId: { type: 'string', required: true },
    title: { type: 'string', required: true },
    version: { type: 'number', defaultsTo: 1, columnType: 'integer' },
    createdBy: { type: 'json', defaultsTo: {} },//{id, name, roles}
    transDefinition: { type: 'json', required: true, columnType: 'array' },
    transField: { type: 'json', required: true, columnType: 'array' },
    transValidation: { type: 'json', required: true, columnType: 'array' },
    type: { type: 'string', defaultsTo: '' },// transField, transValidation, transDefintion
    isUsing: { type: 'boolean', defaultsTo: false },
    desc: { type: 'string', defaultsTo: '' }

  },
  bootstrap: () => {
    pubsub.subscribe('TRANSACTION_DESIGN_UPDATE', handleHistoryUpdated);
    pubsub.subscribe('TRANSACTION_DESIGN_CREATE', handleHistoryCreated);



  },

};
let handleHistoryCreated = async (msg, data) => {
  try {
    data = data ? data.data : "";
    if (data) {

      let opts = {
        versionId: data.id,
        service: data.service,
        title: data.title,
        version: data.version,
        transDefinition: data.transDefinition,
        transField: data.transField,
        transValidation: data.transValidation,
        isUsing: data.isUsing,
        createdAt: data.createdAt,
        createdBy: data.createdBy,
        type: data.type
      }
      let crt = await TransactionDesignHistory.create(opts);

    }
  } catch (err) {
    log.logFile('TransactionDesignHistory', 'handleHistoryCreated', 'FAIL !!!', err.stack);

  }
};
let handleHistoryUpdated = async (msg, data) => {
  try {
    data = data ? data.data : "";
    if (data) {

      let opts = {
        versionId: data.id,
        service: data.service,
        title: data.title,
        version: data.version,
        transDefinition: data.transDefinition,
        transField: data.transField,
        transValidation: data.transValidation,
        isUsing: data.isUsing,
        createdAt: data.updatedAt,
        createdBy: data.updatedBy,
        type: data.type
      }
      let crt = await TransactionDesignHistory.create(opts);

    }
  } catch (err) {
    log.logFile('TransactionDesignHistory', 'handleHistoryCreated', 'FAIL !!!', err.stack);

  }
};
