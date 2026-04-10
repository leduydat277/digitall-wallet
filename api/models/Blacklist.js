/**
 * Blacklist.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

const moment = require('moment');

module.exports = {
  LEVEL: {
    BLOCK: 'block',
    WARNING: 'warning',
    REGISTRATION: 'registration',
    UPGRADE_KYM: 'upgrade_kym'
  },

  attributes: {
    name: { type: 'string', required: true },
    blockBy: { type: 'json', defaultsTo: {} }, // ip, deviceId, phone, imei, serial, citizenId
    blockLevel: { type: 'json', defaultsTo: {} },
    /*
    blockLevel: {
      level: warning / transaction / login...
      notification: templateId,
      target: [user_groupsId]
    },
    */
    note: { type: 'string' },
    expiredAt: { type: 'ref', columnType: 'datetime', defaultsTo: '' },
  },

  addBacklist: async (opts = {}) => {
    opts = common.convertToNestedFromFlat(opts);
    const { name, blockLevel, blockBy, note = '', expiryIn, expiryInUnit } = opts;
    if (!name || !blockLevel || !blockLevel.type || !blockBy) return respCode.INVALID_PARAMS;

    const valueToCreate = { name, blockBy, blockLevel, note }
    if (expiryIn && expiryInUnit) valueToCreate.expiredAt = moment().add(expiryIn, expiryInUnit).toDate();

    try {
      let data = await Blacklist.create(valueToCreate);

      return { err: 0, data };
    } catch (e) {
      return respCode.INTERNAL_SERVER_ERROR;
    }

  }
};

