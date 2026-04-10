/**
 * Core/ExtendableToken.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

module.exports = {

  attributes: {

    token: { type: 'string', required: true },
    client: { type: 'string', required: true },
    expiredAt: { type: 'ref', required: true, columnType: 'datetime' },
    user: { type: 'string', required: true },
    deviceId: { type: 'string', defaultsTo: '', allowNull: true },//for multi device login
    status: { type: 'number', defaultsTo: 1, columnType: 'integer' },//0: disable, 1: active, 
    channel: { type: 'string', defaultsTo: 'mobile' }, // mobile, web , admin,intergation
    ip: { type: 'string', defaultsTo: '', allowNull: true },
    organizationName: { type: 'string', allowNull: true, defaultsTo: '' },
    organizationId: { type: 'string', allowNull: true, defaultsTo: '' },//format= 40+2(type corporate)+ 000001  (4002000001)
    checksum: { type: 'string', required: true },
  },
  getChecksumData: (token = {}) => {
    return token.token + '-' +
      token.user + '-' +
      token.client + '-' +
      (token.deviceId || '') + '-' +
      (token.ip || '') + '-' +
      (token.organizationName || '') + '-' +
      (token.organizationId || '') + '-' +
      token.status + '-' +
      token.expiredAt.toISOString();
  },
  isValidToken: (token) => {
    let checksum = crypto.GenerateSignature({ input: ExtendableToken.getChecksumData(token), key: configEnv.RSA_CHECKSUM_KEY });
    return checksum === token.checksum;
  },
};

