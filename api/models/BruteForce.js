/**
 * manage according to account, not according to device.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

const moment = require('moment');

module.exports = {

    cache: {},

    attributes: {
        client: { type: 'string', required: true },
        // code: { type: 'string', defaultsTo: '' },
        /**
         * @format [{inputIndex: indexOfFailedContinouslyAuth, lockTime: timeInMinutes, isRequireSupport: true/false, resetBlockInputTime: minutes}]
         * @field inputIndex: integer > 0 start from 1
         *      resetBlockInputTime - time to reset number of failed input in 1 block
         */
        blockInputs: { type: 'json', columnType: 'array', defaultsTo: [] },
        // resetBlockInputTime: { type: 'integer' }, //minutes - time to reset number of failed input in 1 block
        lockType: { type: 'string', isIn: ['device', 'account', 'accountOnDevice'], defaultsTo: 'accountOnDevice' },
        limitBy: { type: 'string', isIn: ['device', 'account'], defaultsTo: 'device' },
        // lockEvent: { type: 'string', enum: ['login', 'register', 'resetPin', 'changePin', 'profile', 'transaction', 'finger'], defaultsTo: '' },
        lockEvent: { type: 'string', defaultsTo: '' },
        // limitBy: { type: 'string', isIn: ['device', 'account'], defaultsTo: 'device' },
        failedNotification: { type: 'string', defaultsTo: '' },
        successNotification: { type: 'string', defaultsTo: '' },
        lockedNotification: { type: 'string', defaultsTo: '' },
        isLockedAll: { type: 'boolean', defaultsTo: true },
        status: { type: 'string', isIn: ['active', 'locked'], defaultsTo: 'active' },
        createdBy: { type: 'json' },//{id, name, roles}
        updatedBy: { type: 'json' },//{id, name, roles}
    },
    bootstrap: () => {
        refreshBruteForce();
    },
    refreshBruteForce: () => {
        refreshBruteForce();
    },
    protectRegister: (opts) => {
        return new Promise((resolve, reject) => {
            let { client, code, phone, ip } = opts;
            BruteForce.findOne({ client, code, phone, ip, type: 'register' }).then(brute => {
                if (!brute) {
                    return BruteForce.create({ client, code, phone, ip, type: 'register' }).then(brute => {
                        resolve(brute);
                    })
                }
                if (brute.count < BruteForce.BRUTE_FORCE) {
                    brute.count++;
                    brute.save().then(() => {
                        return resolve(brute);
                    });
                } else {
                    return reject();
                }
            })
        })
    },
    protectLogin: (opts) => {
        return new Promise((resolve, reject) => {
            let { client, code, phone, ip } = opts;

            BruteForce.findOne({ client, or: [{ code }, { phone }], ip, type: 'login' }).then(brute => {
                if (!brute) {
                    return BruteForce.create({ client, code, phone, ip, type: 'login' }).then(brute => {
                        resolve(brute);
                    })
                }

                if (brute.count < (Config.data.MAX_FAILED_LOGGING_IN_TIMES.value || 5)) {
                    brute.count++;
                    brute.save().then(() => {
                        return resolve(brute);
                    });
                } else {
                    if (!Config.data.MAX_FAILED_LOGGING_IN_TIMES.subConfigs.ACTION.value || Config.data.MAX_FAILED_LOGGING_IN_TIMES.subConfigs.ACTION.value.toLowerCase() === 'none')
                        return resolve(brute)

                    if (!brute.status) {
                        brute.status = 'tick';
                        brute.expiredAt = moment().add(Config.data.MAX_FAILED_LOGGING_IN_TIMES.subConfigs.TIME_INTERVAL.value, 'minutes').toDate()
                        return brute.save().then(() => {
                            let taskRaw = {
                                name: 'Unlock logging-in for user',
                                model: 'BruteForce',
                                action: 'unlockLoggingIn',
                                cronType: Task.CRON_TYPE.DATE,
                                status: Task.STATUS.ACTIVE,
                                taskType: Task.TASK_TYPE.SYSTEM,
                                date: moment().add(Config.data.MAX_FAILED_LOGGING_IN_TIMES.subConfigs.TIME_INTERVAL.value, 'minutes').toDate(),
                                meta: { id: brute.id },
                            }

                            Task.create(taskRaw).then(task => {
                                Task.schedule(task);
                            })
                            return reject({ time_interval: Config.data.MAX_FAILED_LOGGING_IN_TIMES.subConfigs.TIME_INTERVAL.value });
                        });
                    }
                    return reject({ time_interval: moment(brute.expiredAt).diff(moment(), 'minutes') });
                }
            })
        })
    },

    unlockLoggingIn: (meta) => {
        BruteForce.update({ id: meta.id }, { status: '', expiredAt: null, count: 0 }).then(rs => {
        })
    },

    removeExpiredBruteForce: () => {
        let time = moment().add(30, 'minutes').toDate();
        BruteForce.destroy({ updatedAt: { '<': time } }).then(rs => {
        });
    },


};
let refreshBruteForce = (msg, data) => {
    BruteForce.find().then(dt => {
        BruteForce.cache = {};
        dt.forEach(s => {
            s.timeout = moment().add(5, 'minutes').toDate();
            BruteForce.cache[`${s.lockEvent}-${s.client}-${s.status}`] = s;
        });
    })
}


