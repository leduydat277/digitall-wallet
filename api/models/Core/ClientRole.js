/**
 * Core/ClientRole.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

module.exports = {

  attributes: {
    code: { type: 'string', required: true },// is id increment
    name: { type: 'string', required: true },
    desc: { type: 'string', defaultsTo: '', allowNull: true },
    permissions: { type: 'json', defaultsTo: [], columnType: 'array' },//array of id
    webPermissions: { type: 'json', defaultsTo: {} },
    client: { type: 'string', required: true },// merchant, agent
    user: { type: 'string', required: true },// merchantId,agentId
    isDefault: { type: 'boolean', defaultsTo: false }, // use to design role default for system 
    createdBy: { type: 'json', defaultsTo: {} }, //{id, name, client, roles}
    updatedBy: { type: 'json', defaultsTo: {} }, //{id, name, client, roles}
  },

  getPermissionByUser: async (input) => {
    try {
      let langDefault = await Language.findOne({ isDefault: true })
      let { user, client, channel, roles } = input;
      let otps = {
        where: {
          client: client,
          code: roles,
          or: [
            { isDefault: true },
            { user: user.id }
          ]
        }
      }
      if (user.isSubMerchant) {
        otps.where.code = user.roles
      }
      let listRole = await ClientRole.find(otps).select(['code', 'permissions']);
      let arr = [];
      listRole.forEach(item => {
        arr = arr.concat(item.permissions)
      })
      let permission = await ClientPermission.find({ id: arr, channel: channel }).select(['id', 'name', 'action', 'ctrl', 'serviceTarget', 'type']);

      for (let item of permission) {
        item.name = item.name[langDefault.code || 'en']
      }

      return permission;
    } catch (err) {
      log.logFile('ClientRole', 'getPermissionByUser', err.stack)
      return false;
    }



  }

};



