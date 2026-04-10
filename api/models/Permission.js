/**
 * Permission.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

module.exports = {

  PUBLIC_FIELDS: ['name', 'ctrl', 'action', 'desc'],

  attributes: {
    name: { type: 'string', required: true }, //name of permission
    ctrl: { type: 'string', required: true }, //controller name
    action: { type: 'string', required: true }, // function declared in controller
    desc: { type: 'string', defaultsTo: '' },
    //menu: {type: 'string', defaultsTo: ''}, // id menu - quy dinh permission nay duoc list trong menu nao, cac permission khong thuoc menu nao thi se nam trong common features
    ctg: { type: 'string', isIn: ['dev', 'cli'], defaultsTo: 'cli' },//indicated that which target the permission is showed for (dev/cli), e.g. permission is showed for only dev, or showed for admin user also
    isCommon: { type: 'boolean', defaultsTo: false },// indicates permission of user feature or permission for common feature, if for common feature, this permission is automatically granted

    createdBy: { type: 'json', defaultsTo: {} }, //{id, name, roles, client}
    updatedBy: { type: 'json', defaultsTo: {} }, //{id, name, roles, client}
  },

  bootstrap: () => {
  }
};

