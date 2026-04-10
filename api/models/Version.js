/**
 * Version.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

module.exports = {

  MODEL: {
    OFFER_FACTORY: 'offerfactory'
  },

  ACTION: {
    CREATE: 'create',
    UPDATE: 'update',
    DELETE: 'delete',
    RESTORE: 'restore',
    ACTIVE: 'active',
    LOCK: 'lock'
  },

  attributes: {
    code: { type: 'string', required: true, unique: true },
    model: { type: 'string', required: true },
    metadata: { type: 'json', required: true },
    version: { type: 'number', columnType: 'integer', required: true }, // 1,2,3,...
    action: { type: 'string', required: true, isIn: ['create', 'update', 'delete', 'restore', 'active', 'lock'] },
    createdBy: { type: 'json', required: true }
  },

};

