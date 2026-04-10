/**
 * AgentPermission.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

module.exports = {

  attributes: {
    name: {type: 'string', required: true},
    ctrl: {type: 'string', required: true},
    actions: {type: 'json', required: true, columnType: 'array'},//array of actions
    desc: {type: 'string', defaultsTo: ''},
    type: {type: 'string', isIn: ['agent', 'merchant', 'agent_merchant'], defaultsTo: 'agent_merchant'},

    createdBy: {type: 'json', defaultsTo: {}}, //{id, name, roles}
    updatedBy: {type: 'json', defaultsTo: {}}, //{id, name, roles}
  }
};

