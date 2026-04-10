/**
 * Core/ClientPermission.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

module.exports = {

  attributes: {
    name: { type: 'json', required: true },
    ctrl: { type: 'string', defaultsTo: '' }, //controller name
    action: { type: 'string', required: true }, // function declared in controller
    type: { type: 'string', defaultsTo: 'normal' }, // normal , transaction(use for transaction)
    serviceTarget: { type: 'string', defaultsTo: '' },
    offer: { type: 'string', defaultsTo: '' }, //use by offer
    desc: { type: 'string', defaultsTo: '' },
    channel: { type: 'string' },// mobile, web
    client: { type: 'string' },// agent, merchant
    createdBy: { type: 'json', defaultsTo: {} }, //{id, name, roles}
    updatedBy: { type: 'json', defaultsTo: {} }, //{id, name, roles},
    ctg: { type: 'string', isIn: ['dev', 'cli', 'apiKey'], defaultsTo: 'cli' },//indicated that which target the permission is showed for (dev/cli), e.g. permission is showed for only dev, or showed for admin user also
    // parent: { type: 'string', defaultsTo: '' }
  }
};

