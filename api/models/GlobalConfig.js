'use strict';
/**
 * GlobalConfig.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

const moment = require("moment");
const { ObjectId } = require('mongodb');
const schedule = require('node-schedule');

module.exports = {
  CODE_CONFIG: 'GLOBAL',
  STATUS: {
    ACTIVE: 'active',
    PENDING: 'pending',
    EFFECTIVE: 'effective',
    DEPRECATED: 'deprecated'
  },
  attributes: {

    code: { type: 'string', required: true },
    name: { type: 'string', required: true },
    desc: { type: 'string', allowNull: true },
    formula: { type: 'string', required: true },
    dataType: { type: 'string', defaultsTo: 'number', isIn: ['number', 'string', 'boolean',] }, // => kiểu dữ liệu convert từ formula để return: e.g: '7/100' => 0.07 ( type number)
    version: { type: 'number', columnType: 'integer', required: true },
    type: { type: 'string', isIn: ['manual', 'auto'] },
    startAt: { type: 'ref', columnType: 'datetime' },
    endAt: { type: 'ref', columnType: 'datetime' },
    status: { type: 'string', defaultsTo: 'pending', isIn: ['active', 'pending', 'deprecated'] },
    createdBy: { type: 'json', defaultsTo: {} }, //{id,name,roles}
    updatedBy: { type: 'json', defaultsTo: {} }, //{id,name,roles}
  },
 

  refreshExpiredGlbConfig: async function () {
    refreshExpiredGlbConfig()
  },

  activateGlbConfig: async function (id, user = {}) {
    try {
      if (!id) return respCode.INVALID_PARAMS
      let record = await GlobalConfig.findOne({ id })
      if (!record) return respCode.NOT_FOUND

      if (GlobalConfig.STATUS.PENDING !== record.status || !record.startAt) {
        return respCode.INVALID_PARAMS
      }
      if (1 != record.version && moment(record.startAt).isBefore()) {
        return respCode.TIME_INVALID
      }



      let result = { ...respCode.OK }, userInfo = { id: user.id, name: user.name, roles: user.roles }
      let dbSession = mongoConnector.getSession()
      await dbSession.withTransaction(async function () {
        try {
          let glbConfigCollection = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection('globalconfig');
          let configCollection = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection('config');

          let recordConfig = await configCollection.findOne({ code: GlobalConfig.CODE_CONFIG }, { session: dbSession })
          let isRefreshConfig = false

          let idNotUpdateStatus = [ObjectId(record.id)]
          let valueConfig = recordConfig?.subConfigs[record.code]?.value

          let rcUpdated = await glbConfigCollection.findOneAndUpdate(
            { _id: ObjectId(record.id) },
            { $set: { status: GlobalConfig.STATUS.ACTIVE, updatedAt: new Date(), updatedBy: userInfo } },
            { session: dbSession, returnDocument: 'after' });

          if (!rcUpdated.value) {
            throw new Error('Update failed');
          }

          rcUpdated = rcUpdated.value;
          rcUpdated.id = rcUpdated._id.toString();
          delete rcUpdated._id;

          function setToCacheConfig(data, code, key) {
            if (!Config.data[GlobalConfig.CODE_CONFIG]?.subConfigs?.[code]) {
              Config.data[GlobalConfig.CODE_CONFIG] = { subConfigs: { [code]: { value: null } } };
            }
            switch (key) {
              case 'data':
                Config.data[GlobalConfig.CODE_CONFIG].subConfigs[code] = {
                  "name": rcUpdated.name,
                  "value": { ...rcUpdated },
                  "type": "object"
                };
                break;
              case 'value':
                Config.data[GlobalConfig.CODE_CONFIG].subConfigs[code].value = { ...data }
                break;
              case 'endAt':
                Config.data[GlobalConfig.CODE_CONFIG].subConfigs[code].value.endAt = data
                break;
              default:
                break;

            }
          }

          if (valueConfig?.id) {
            idNotUpdateStatus.push(ObjectId(valueConfig.id))
            let checkFirstActive = valueConfig.status == GlobalConfig.STATUS.PENDING
            let checkCurrentActive = valueConfig.status == GlobalConfig.STATUS.ACTIVE

            async function updateGlbConfig(endAtNews) {

              await glbConfigCollection.updateOne(
                { _id: ObjectId(valueConfig.id) },
                { $set: { endAt: endAtNews, updatedAt: new Date(), updatedBy: userInfo } },
                { session: dbSession });
            }



            if (checkFirstActive) {
              let valueToUpdate = {
                [`subConfigs.${rcUpdated.code}.value`]: { ...rcUpdated },
                updatedAt: new Date(),
                updatedBy: userInfo
              }
              await configCollection.updateOne({ _id: recordConfig._id }, { $set: valueToUpdate }, { session: dbSession });
              await updateGlbConfig(valueConfig.id !== rcUpdated.id ? moment(rcUpdated.startAt).subtract(1, 'second').toDate() : null);
              isRefreshConfig = true
              setToCacheConfig(rcUpdated, rcUpdated.code, 'value')
            } else if (checkCurrentActive) {
              let endAtNews = moment(rcUpdated.startAt).subtract(1, 'second').toDate();
              let valueToUpdate = {
                [`subConfigs.${rcUpdated.code}.value.endAt`]: endAtNews,
                updatedAt: new Date(),
                updatedBy: userInfo
              }
              await configCollection.updateOne({ _id: recordConfig._id }, { $set: valueToUpdate }, { session: dbSession });
              await updateGlbConfig(endAtNews);
              isRefreshConfig = true
              setToCacheConfig(endAtNews, rcUpdated.code, 'endAt')
            }

          } else {
            let valueToUpdate = {
              [`subConfigs.${rcUpdated.code}`]: {
                "name": rcUpdated.name,
                "value": { ...rcUpdated },
                "type": "object"
              },
              updatedAt: new Date(),
              updatedBy: userInfo
            }
            await configCollection.updateOne({ _id: recordConfig._id }, { $set: valueToUpdate }, { session: dbSession });
            isRefreshConfig = true
            setToCacheConfig(rcUpdated, rcUpdated.code, 'data')
          }

          await glbConfigCollection.updateMany({ code: record.code, _id: { $nin: [...idNotUpdateStatus] }, status: GlobalConfig.STATUS.ACTIVE }, { $set: { status: GlobalConfig.STATUS.DEPRECATED, updatedAt: new Date(), updatedBy: userInfo } }, { session: dbSession });


          return result

        } catch (error) {
          log.logFile('GlobalConfigController', 'createGlbConfig', error.stack);
          result = respCode.INTERNAL_SERVER_ERROR
          throw new Error('Error create global config')
        }
      })

      return result


    } catch (error) {
      log.logFile('GlobalConfig', 'activateGlbConfig', error.stack);
      return respCode.INTERNAL_SERVER_ERROR
    }

  },





};


async function refreshExpiredGlbConfig() {
  console.log('GlobalConfig.refreshExpiredGlbConfig', moment().format('YYYY-MM-DD HH:mm:ss'));
  let data = Config.data[GlobalConfig.CODE_CONFIG]?.subConfigs || {}
  let listCode = Object.keys(data)
  try {
    for (let code of listCode) {
      if (!Config.data[GlobalConfig.CODE_CONFIG]?.subConfigs?.[code]) {
        Config.data[GlobalConfig.CODE_CONFIG] = { subConfigs: { [code]: { value: null } } };
      }
      let dataOfCode = (data[code] || { value: null }).value
      if (dataOfCode.status == GlobalConfig.STATUS.ACTIVE && dataOfCode?.endAt && moment(dataOfCode?.endAt).isBefore()) {
        let record = await GlobalConfig.find({ code, status: GlobalConfig.STATUS.ACTIVE, or: [{ endAt: { '>=': new Date() } }, { endAt: null }] }).sort('version ASC').limit(1)
        if (!record) {
          Config.data[GlobalConfig.CODE_CONFIG].subConfigs[code].value = null
          continue;
        }
        let configCollection = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection('config');
        await configCollection.updateOne({ code: GlobalConfig.CODE_CONFIG }, {
          $set: {
            [`subConfigs.${code}.value`]: record[0],
            [`subConfigs.${code}.name`]: record[0].name,
          }
        })
        Config.data[GlobalConfig.CODE_CONFIG].subConfigs[code].value = record[0]
      }
    }
  } catch (error) {
    log.logFile('GlobalConfig', 'refreshExpiredGlbConfig', error.stack)
  }



}