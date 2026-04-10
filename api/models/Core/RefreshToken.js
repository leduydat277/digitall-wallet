/**
 * Core/RefreshToken.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */
const moment = require('moment');
const ObjectId = require('mongodb').ObjectId;

module.exports = {
  // triggerAction: ['history'],//history',

  attributes: {
    token: { type: 'string', required: true },
    refreshToken: { type: 'string', required: true },
    client: { type: 'string', required: true },
    expiredAt: { type: 'string', required: true, columnType: 'datetime' },
    user: { type: 'string', required: true },
    deviceId: { type: 'string', defaultsTo: '', allowNull: true },//for multi device login
  },


  cronjobRemovingRefreshTokenExpiredImpl: async (meta) => {
    let { eventId } = meta;
    try {
      await RefreshToken.getDatastore().manager.collection(RefreshToken.tableName).remove({ expiredAt: { '$lte': new Date() } });
      await MessageEvent.getDatastore().manager.collection(MessageEvent.tableName).updateOne({ _id: ObjectId(eventId) }, { $set: { status: 'done', finishedAt: new Date() } });
    } catch (e) {
      console.log('cronjobRemovingTokenExpiredImpl FAILED', e.message);
      await MessageEvent.getDatastore().manager.collection(MessageEvent.tableName).updateOne({ _id: ObjectId(eventId) }, { $set: { status: 'failed', errorMsg: e.message, finishedAt: new Date() } });
    }
  },


  removeRefreshTokenExpired: async () => {
    try {
      let expiredToken = await RefreshToken.find({ expiredAt: { '<=': new Date() } }).limit(1000);
      let ids = [];
      expiredToken.forEach(token => { ids.push(token.id) });
      let removed = await RefreshToken.destroy({ id: ids });
      if (removed && removed.length) {
        let histories = [];
        removed.forEach(token => {
          histories.push({
            action: 'delete',
            refId: token.id,
            data: token
          })
        });
        await RefreshTokenHistory.createEach(histories);
      }
      return true;
    } catch (err) {
      console.log('deleted', err.message);
      return false;
    }
  },



  createRefreshToken: (opts) => {
    return new Promise((resolve, reject) => {
      try {
        let { client, deviceId, user, token, ip } = opts;
        let refreshToken = sails.services.auth.createTokenString();
        let expiredAt = moment().add(Config.data.TOKEN_EXPIRY.subConfigs.REFRESH_TOKEN_EXPIRY.value, 'hours').toDate();
        RefreshToken.delete({ deviceId, client, user }).then(del => {
          RefreshToken.create({
            deviceId,
            user,
            client,
            token, expiredAt,
            refreshToken, ip
          }).then(created => {
            return resolve(created);
          })
        }, err => { return reject(err.message) })
      } catch (err) {
        log.logFile('RefresToken', 'createRefreshToken', err)
        return reject(err.message)
      }
    })
  }



};

