/**
 * Core/Push.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */
const moment = require('moment');
const _ = require('lodash');

module.exports = {
  FLAG: {
    SYSTEM_MESSAGE: 1,
    BALANCE_UPDATED: 2,

  },
  attributes: {

  },

  pushMessage: async function (opts) {

    let { user, title, body, icon, client, flag, id, action } = opts;
    let devices = await Device.findDevices({ user, status: constant.STATUS.ACTIVE })
    if (devices.length > 0) {
      for (let item of devices) {
        let msg = {
          to: item.firebaseToken,
          notification: {
            title, body, icon, id, action
          },
          data: {
            title, body, icon,
            flag, id, action
          }
        }
        await Push.push(client, msg)

      }
    }


  },


  push: async function (client, message) {
    return await Firebase.push(client, message);
  }

};


