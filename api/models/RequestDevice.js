/**
 * RequestDevice.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

module.exports = {

  attributes: {
    /**
     *    {
     *       id,
     *       name, phone
     *       client
     *     },
     */
    user: {type: 'json'},
    expiredAt: {type: 'ref', columnType: 'datetime'},
    /**
     *    {
     *       deviceId,
     *       deviceName,
     *       lat, lng, address
     *     },
     */

    device: {type: 'json'},
    /**
     *    {
     *       deviceId,
     *       deviceName,
     *       lat, lng, address
     *     },
     */
    authorizedDevice: {type: 'json'},
    status: {type: 'string', isIn: ['pending', 'approved', 'rejected', 'expired'], defaultsTo: 'pending'}, //pending/approved/refused
    statusChangedAt: {type: 'ref', columnType: 'datetime'},
    checksum: {type: 'string'}
  },

  getChecksumData: function(request) {
    return request.user.id + '-' + request.user.id + '-' + request.user.id + '-' +
        request.device.deviceId  + '-' +
        request.authorizedDevice.deviceId + '-' +
        request.status + '-' + request.expiredAt;
  }
};

