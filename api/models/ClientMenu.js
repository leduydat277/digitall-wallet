/**
 * ClientMenu.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

module.exports = {

  attributes: {
    clientTarget: { type: 'string', isIn: ['agent', 'merchant'], required: true },
    name: { type: 'json', required: true }, // {en: '', my: ''}
    permissions: { type: 'json', defaultsTo: [], columnType: 'array' },
    createdBy: { type: 'json', defaultsTo: {} }, //{id, name, roles}
    updatedBy: { type: 'json', defaultsTo: {} }, //{id, name, roles},
    parent: { type: 'string', defaultsTo: '' },
    icon: { type: 'string' },
    priority: { type: 'number', columnType: 'integer' },
    route: { type: 'string', defaultsTo: '' },
    status: { type: 'string', isIn: ['active', 'inactive'], defaultsTo: 'active' }
  },

};

