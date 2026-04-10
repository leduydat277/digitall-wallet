/**
 * ThirdPartyChannel.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

module.exports = {

  attributes: {
    code: {type: 'string', required: true},//keyin, uneditable
    name: {type: 'string', required: true},
    phone: {type: 'string', required: true}, // = code
    apiKey: {type: 'string', required: true}, //auto create
    callbackUrl: {type: 'string', allowNull: true}, //if not existed, can not activate => move to merchant
    status: {type: 'string', isIn: ['pending', 'active', 'locked'], defaultsTo: 'pending'},

    /**
     * permissions = [permission *]
     * permission = {action}
     */
    permissions: {type: 'json', columnType: 'array'}, //each 3rd party has specific permissions to access to some api

    activatedBy: {type: 'json'}, //{id, name, roles, client}
    activatedAt: {type: 'ref', columnType: 'datetime'},

    lockedBy: {type: 'json'}, //{id, name, roles, client}
    lockedAt: {type: 'ref', columnType: 'datetime'},

    createdBy: {type: 'json'}, //{id, name, roles, client}
  },

  bootstrap: async () => {
  }

};



