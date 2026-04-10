/**
 * Core/Token.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */
const moment = require('moment');
const ObjectId = require('mongodb').ObjectId;

module.exports = {
  STATUS: {
    TEMP: 0,
    ACCESS: 1,
    RESET_PWD: 2,
    VERIFY_OTP: 3,
    VERIFY_EMAIL: 4

  },
  CHANNEL: {
    MOBILE: 'mobile',
    WEB: 'web',
    ADMIN: 'admin',
    MOBILE: 'mobile',
    POS: 'pos',
    ONLINE_MERCHANT: 'onlineMerchant'



  },
  // triggerAction: ['history'],//history',

  attributes: {
    token: { type: 'string', required: true },
    client: { type: 'string', required: true },
    expiredAt: { type: 'ref', required: true, columnType: 'datetime' },
    user: { type: 'string', required: true },
    deviceId: { type: 'string', defaultsTo: '', allowNull: true },//for multi device login
    status: { type: 'number', defaultsTo: 1, columnType: 'integer' },//0: register, 1: access, 2: reset pasword, 3: verifyOtp, 4: verify email
    channel: { type: 'string', defaultsTo: 'mobile' }, // mobile, web , admin,intergation
    ip: { type: 'string', defaultsTo: '', allowNull: true },
    checksum: { type: 'string', required: true }
  },



  bootstrap: () => {
    pubsub.subscribe('MAKE_EXPIRED_INVALID_ROLE_TOKEN', makeExpiredInvalidRoleToken);
  },

  /**** 
     * @author  Dev02
     * @function: login
     * @creator  : Dev02: init function
     * @editor1  : Dev02: add channel(15/07/2020)
  
     **/
  createNewToken: (opts) => {
    return new Promise((resolve, reject) => {
      let { user, client, deviceId, status, channel, expiredAt, ip } = opts;
      channel = channel || constant.CHANNEL_APPLICATION.MOBILE
      let token = sails.services.auth.createTokenString();
      let nameToken = channel ? `${client.toUpperCase()}_${channel.toUpperCase()}` : `${client.toUpperCase()}`;
      let tokenExpired = Config.data.TOKEN_EXPIRY && Config.data.TOKEN_EXPIRY.subConfigs[nameToken] ? Config.data.TOKEN_EXPIRY.subConfigs[nameToken].value : constant.TOKEN_EXPIRY[nameToken];
      let unit = Config.data.TOKEN_EXPIRY && Config.data.TOKEN_EXPIRY.subConfigs.UNIT ? Config.data.TOKEN_EXPIRY.subConfigs.UNIT.value : constant.TOKEN_EXPIRY.UNIT;
      expiredAt = expiredAt ? expiredAt : moment().add(tokenExpired, unit).toDate();
      // expiredAt = expiredAt ? expiredAt : moment().add(Config.data.TOKEN_EXPIRY.subConfigs.TOKEN_EXPIRY.value, Config.data.TOKEN_EXPIRY.subConfigs.UNIT.value).toDate();
      let input = {
        token, expiredAt, ip,
        user, client, deviceId, channel: channel ? channel : constant.CHANNEL_APPLICATION.MOBILE
      };
      if (status == Token.STATUS.TEMP || status == Token.STATUS.RESET_PWD) {
        input.status = status;
        input.expiredAt = moment().add(Config.data.TOKEN_EXPIRY.subConfigs.TOKEN_EXPIRY_TEMP.value, Config.data.TOKEN_EXPIRY.subConfigs.UNIT.value).toDate();
      }
      if (status == Token.STATUS.VERIFY_EMAIL) {
        input.status = status;  
      }
      input.checksum = crypto.GenerateSignature({ input: Token.getChecksumData(input), key: configEnv.RSA_CHECKSUM_KEY });
      Token.create(input).then(token => {
        resolve(token);
      }, err => {
        reject(err);
      })
    })
  },

  cronjobRemovingTokenExpiredImpl: async (meta) => {
    let { eventId } = meta;
    try {
      let removed = await Token.destroy({ expiredAt: { '<=': new Date() } });
      if (removed && removed.length) {
        let histories = [];
        removed.forEach(token => {
          histories.push({
            action: 'delete',
            refId: token.id,
            data: token
          })
        });
        await TokenHistory.createEach(histories);
      }

      await MessageEvent.getDatastore().manager.collection(MessageEvent.tableName).updateOne({ _id: ObjectId(eventId) }, { $set: { status: 'done', finishedAt: new Date() } });
    } catch (e) {
      console.log('cronjobRemovingTokenExpiredImpl FAILED', e.message);
      await MessageEvent.getDatastore().manager.collection(MessageEvent.tableName).updateOne({ _id: ObjectId(eventId) }, { $set: { status: 'failed', errorMsg: e.message, finishedAt: new Date() } });
    }
  },

  /**
   * version 1.0.0 batch management
   * @returns {Promise<boolean>}
   */
  removeTokenExpired: async () => {
    try {
   

      let expiredToken = await Token.find({ expiredAt: { '<=': new Date() } }).limit(1000);
      let ids = [];
      expiredToken.forEach(token => { ids.push(token.id) });
      let removed = await Token.destroy({ id: ids });
      if (removed && removed.length) {
        let histories = [];
        removed.forEach(token => {
          histories.push({
            action: 'delete',
            refId: token.id,
            data: token
          })
        });
        await TokenHistory.createEach(histories);
      }
      return true;
    } catch (err) {
      console.log('deleted', err.message);
      return false;
    }

  },

  getChecksumData: (token = {}) => {
    return token.token + '-' +
      token.user + '-' +
      token.client + '-' +
      (token.deviceId || '') + '-' +
      (token.ip || '') + '-' +
      (token.status || 1) + '-' +
      token.expiredAt.toISOString();
  },
  isValidToken: (token) => {
    let checksum = crypto.GenerateSignature({ input: Token.getChecksumData(token), key: configEnv.RSA_CHECKSUM_KEY });
    return checksum === token.checksum;
  },

};

const makeExpiredInvalidRoleToken = async (msg, data) => {
  try {
    const { userRole, client } = data
    if (userRole && client) {
      log.logFile("Token", "makeExpiredInvalidRoleToken", client + "_" + userRole);

      let skip = 0, limit = 1000, officerNeedRemoveToken = []
      do {
        officerNeedRemoveToken = await Officer.find({
          where: { roles: [userRole], status: constant.STATUS.ACTIVE },
          select: ["name", "phone"],
        }).meta({ enableExperimentalDeepTargets: true })
          .skip(skip)
          .limit(limit);
        if (officerNeedRemoveToken?.length) {
          const queryUpdateToken = {
            client,
            status: Token.STATUS.ACCESS,
            user: officerNeedRemoveToken.map((officer) => officer.id),
          };
          let tokens = await Token.update(queryUpdateToken, {
            expiredAt: new Date(),
            updatedAt: new Date()
          });
          console.log(tokens.length);
          skip += officerNeedRemoveToken.length
        }
      } while (officerNeedRemoveToken.length === limit)
    }
  } catch (err) {
    log.logFile("Token", "makeExpiredInvalidRoleToken", err.stack);
  }
};
