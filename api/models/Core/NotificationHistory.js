/**
 * NotificationHistory.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

let moment = require('moment');

module.exports = {

  attributes: {
    /**
     * @description id of notification
     */
    notificationId: { type: 'string', defaultsTo: '' },
    code: { type: 'string', defaultsTo: '' },
    channel: { type: 'string', isIn: ['push', 'sms', 'mail'], defaultsTo: 'push' },// channel push notification
    name: { type: 'string', required: true },
    title: { type: 'json' }, // title show in app // for default language 
    content: { type: 'json' }, // content format plantText //for default language 
    fullContent: { type: 'json', required: true },// content format html //for default language 
    voiceContent: { type: 'json', defaultsTo: {} },
    icon: { type: 'string', defaultsTo: '' },
    image: { type: 'string', defaultsTo: '' },
    status: { type: 'string', isIn: ['pending', 'done', 'failed'], defaultsTo: 'done' },
    isRead: { type: 'boolean', defaultsTo: false },
    cmd: { type: 'json' },   //cmd:{action:'request', requestId:'requestId'}, {action:"promotion",type:'promotionId'}
    client: { type: 'string', defaultsTo: '', allowNull: true },// customer, agent, merchant, officer, none
    user: { type: 'string', defaultsTo: '', allowNull: true },
    needSecured: { type: 'boolean', defaultsTo: false },
    needHidden: { type: 'boolean', defaultsTo: false },
    sendBy: { type: 'string', defaultsTo: 'system' },// system, loyalty, 
    sendTo: { type: 'json', defaultsTo: {} },
    createdBy: { type: 'json', defaultsTo: {} },//{id, name, roles}
    isProcess: { type: 'string', isIn: ['pending', 'process', 'done', 'failed'], defaultsTo: 'done' },
    titleLang: { type: 'json' }, // title show in app {en:"title",my:"aaaa"}
    contentLang: { type: 'json' }, // content format plantText  {en:"title",my:"aaaa"}
    fullContentLang: { type: 'json' },// content format html {en:"title",my:"aaaa"}
    externalSys: { type: 'boolean', defaultsTo: false },
    lang: { type: 'string', defaultsTo: 'en' },
    tags: { type: 'json', columnType: 'array' }, //eg. transaction, promotion, system, etc..
  },



  createData: async (opts) => {
    try {
      let { notificationId, code, channel, title, content, fullContent, cmd, user, client, sendTo, icon, name, voiceContent, tags } = opts
      if (!notificationId || !code || !channel || channel.length == 0 || !title || !content || !fullContent) {
        return;
      }
      sendTo = sendTo ? {
        id: sendTo.id ? sendTo.id : '',
        name: sendTo.name ? sendTo.name : '',
        phone: sendTo.phone ? sendTo.phone : '',
        email: sendTo.email ? sendTo.email : '',
      } : {};
      let list = [];
      channel.forEach(item => {
        list.push({
          channel: item, notificationId, code, title, content, fullContent, cmd, user, client,
          sendTo, icon, voiceContent, name, tags
        })
      });
      let crt = await NotificationHistory.createEach(list)

      pubsub.publish('NOTIFICATION_HISTORY_CREATE', { crt });
      return crt;
    } catch (err) {
      log.logFile('NotificationHistory', 'createData', err.stack);
      return;
    }


  },
  cronJobDeleteNotificationHistory: async (meta) => {
    try {
      let { startDate, endDate } = meta;
      startDate = startDate ? new Date(startDate) : null;
      endDate = endDate ? new Date(endDate) : moment().subtract(30, 'days');
      let query = {
        createdAt: {
          $lt: new Date(moment(endDate).endOf('day').format())
        }
      };
      if (startDate) query.createdAt['$gte'] = new Date(moment(startDate).startOf('day').format());
      let notificationHistory = await NotificationHistory.getDatastore().manager.collection(NotificationHistory.tableName);
      await notificationHistory.deleteMany(query);
      log.logFile('cronjob', 'end_cronJobDeleteNotificationHistory', '- time:', new Date());
      return true;
    } catch (error) {
      log.logFile('NotificationHistory', 'cronJobDeleteNotificationHistory', error, new Date());
      return false;
    }
  },
  bootstrap: () => {
    pubsub.subscribe('NOTIFICATION_HISTORY_CREATE', handleCreateNotificationHis);
    pubsub.subscribe('BANK_ACCOUNT_DELETED', handleBankAccountDeleted);
    pubsub.subscribe('LOGIN_SUCCESS_NEW_DEVICE', handleLoginSuccessNewDevice);
    pubsub.subscribe('LOGIN_FAILED_NEW_DEVICE', handleLoginFailedNewDevice);
    pubsub.subscribe('VERIFY_SECURITY_QUESTION_FAILED', handleVerifySecurityQuestionFailed);
    pubsub.subscribe('HANDLE_BLOCK_ACCOUNT', handleBlockAccount);

  }
};


const handleCreateNotificationHis = async function (msg, data) {
  try {
    let list = data.crt;
    if (list) {
      list.forEach(item => {
        if (item.client && item.channel && item.channel == constant.CHANNEL.PUSH) {
          let modelClient = (item.client === 'officer') ? item.client : `${item.client}statistic`
          let collection = sails.models[modelClient].getDatastore().manager.collection(sails.models[modelClient].tableName);
          collection.updateOne(
            { user: item.user },
            {
              $inc: { numNewNotification: 1 }
            }
          ).then(rs => {

          }, err => {
            log.logFile('NotificationHistory', 'handleCreateNotificationHis', err.stack);
          })
        }
      })
    }

  } catch (err) {
    log.logFile('NotificationHistory', 'handleCreateNotificationHis', err.stack);

  }
}

let handleLoginSuccessNewDevice = (msg, data) => {
  return new Promise((resolve, reject) => {
    let { device, action, user } = data;
    if (action) {
      BruteForce.find({
        skip: 0,
        limit: 1,
        where: {
          lockEvent: action
        }
      }).then(brute => {
        if (brute && brute.length > 0) {
          if (brute[0].successNotification) {
            device.lastLoginAt = moment(device.lastLoginAt).format('DD-MM-YYYY HH:mm');
            Notification.pushTemplateToSingleUser({ templateId: brute[0].successNotification, user: user, data: device }).then(rs => {
            })
          }
        }
      }, err => {
        reject();
      })
    }
    else {
      reject();
    }
  })
}

let handleLoginFailedNewDevice = (msg, data) => {
  return new Promise((resolve, reject) => {
    let { deviceId, action, user } = data;
    if (deviceId && action) {
      Device.find({ skip: 0, limit: 1, where: { deviceId, client: user.client } }).then(devices => {
        if (devices && devices.length > 0) {
          let device = devices[0];
          BruteForce.find({
            skip: 0,
            limit: 1,
            where: {
              lockEvent: action
            }
          }).then(brute => {
            if (brute && brute.length > 0) {
              if (brute[0].failedNotification) {
                device.lastLoginAt = moment(device.lastLoginAt).format('DD-MM-YYYY HH:mm');
                Notification.pushTemplateToSingleUser({ templateId: brute[0].failedNotification, user: user, data: device }).then(rs => {
                })
              }
            }
          }, err => {
            reject();
          })
        }
        else {
          reject();
        }
      }, err => {
        reject();

      })
    }
    else {
      reject();
    }

  })
}
let handleBankAccountDeleted = (msg, data) => {
  return new Promise((resolve, reject) => {
    let { bankAccount, user } = data;
    if (Config.data.NOTIFICATION && Config.data.NOTIFICATION.subConfigs.UNLINK_BANK_ACCOUNT && Config.data.NOTIFICATION.subConfigs.UNLINK_BANK_ACCOUNT.value) {
      Notification.find({
        skip: 0,
        limit: 1,
        code: Config.data.NOTIFICATION.subConfigs.UNLINK_BANK_ACCOUNT.value
      }).then(noti => {
        if (noti && noti.length > 0) {
          Notification.pushTemplateToSingleUser({ templateId: noti[0].id, user: user, data: bankAccount }).then(rs => {
          })
        }
      }, err => {
        reject();
      })
    }

  })
}
let handleVerifySecurityQuestionFailed = async (msg, data) => {
  try {
    let { action, user } = data;
    let brute = await BruteForce.find({
      skip: 0,
      limit: 1,
      where: {
        lockEvent: action
      }
    })
    if (brute && brute.length > 0) {
      if (brute[0].failedNotification) {
        device.lastLoginAt = moment(device.lastLoginAt).format('DD-MM-YYYY HH:mm');
        Notification.pushTemplateToSingleUser({ templateId: brute[0].failedNotification, user: user, data: {} }).then(rs => {
        })
      }
    }
  } catch (e) {
    log.logFile('NotificationHistory', 'handleVerifySecurityQuestionFailed', 'error', e.stack);
  }
}
let handleBlockAccount = async (msg, data) => {
  try {
    let { user, client, lockEvent } = data;

    let userObj = await sails.models[client].findOne({ id: user }).select(['code', 'name', 'email', 'phone']);
    if (!userObj) return;
    userObj.client = client

    let bruteForces = await BruteForce.find({ lockEvent, client }).limit(1);
    if (!bruteForces.length) return;

    if (bruteForces[0].lockedNotification) {
      Notification.pushTemplateToSingleUser({ templateId: bruteForces[0].lockedNotification, user: userObj, data }).then(rs => {
      })
    }
  } catch (e) {
    log.logFile('NotificationHistory', 'handleBlockAccount', 'error', e.stack);
  }
}
