/**
 * AgentRole.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

module.exports = {

  attributes: {
    code: { type: 'string', required: true },
    name: { type: 'string', required: true },
    desc: { type: 'string', defaultsTo: '', allowNull: true },
    permissions: { type: 'json', defaultsTo: [], columnType: 'array' },//array of id
    type: { type: 'string', isIn: ['agent', 'merchant', 'agent_merchant'], defaultsTo: 'agent' },
    client: { type: 'string', required: true },
    user: { type: 'string', required: true },
    // agent: {type: 'string', required: true},

    createdBy: { type: 'json', defaultsTo: {} }, //{id, name, client, roles}
    updatedBy: { type: 'json', defaultsTo: {} }, //{id, name, client, roles}
  }
};

