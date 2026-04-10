/**
 * Runner.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

const scheduler = require('node-schedule');
const moment = require('moment');

const scheduledRunners = {};

module.exports = {

  PUBLIC_FIELDS: ['name', 'desc', 'type', 'metadata', 'schedule', 'batches', 'status', 'actionOnFail'],
  attributes: {
    name: { type: 'string', required: true },
    desc: { type: 'string', allowNull: true },

    type: { type: 'string', isIn: ['repeat', 'once', 'ondemand'], defaultsTo: 'repeat' }, //once/repeat/ondemand

    metadata: { type: 'json' },

    /**
     * {
     *    factor: 'second/minute/hour/date/week/month/year,
     *    amount: 3
     *    time: absolute value of date
     * }
     *
     * example: {factor: second, amount: 1, time: 2021-01-01T01-01-01:000} => *\/1 * * * * *
     *          {factor: minute, amount: 1, time: 2021-01-01T01-01-01:000} => 1 \/1 * * * *
     */
    schedule: { type: 'json' },

    /**
     * [
     *  {priority, refId}
     * ]
     */
    batches: { type: 'json', columnType: 'array' }, //list batch ids

    actionOnFail: { type: 'string', defaultsTo: 'bypass' }, // bypass/interrupt

    status: { type: 'number', defaultsTo: 0 }, //0 inactive, 1 active, 2 complete (for once runner)
    statusChangedAt: { type: 'ref', columnType: 'datetime' }, //0 inactive, 1 active

    lastRun: { type: 'ref', columnType: 'datetime' },

    createdBy: { type: 'json' },
    updatedBy: { type: 'json' },
    /**
     * {
     *    value: integer
     *    unit: seconds, minutes, hours
     * }
     */
    expiry: { type: 'json', defaultsTo: {} }
  },

  validateInput: (opts, requireMandatory) => {
    let { name, desc, type, schedule, batches, actionOnFail, expiry } = opts;
    if (requireMandatory && (!name || !type || ['repeat', 'once', 'ondemand'].indexOf(type) == -1 || (type == 'repeat' && !schedule))) {
      return respCode.INVALID_PARAMS;
    }

    try {
      if (schedule) schedule = typeof schedule == "string" ? JSON.parse(schedule) : schedule
    } catch (e) {
      sails.log(e);
      return respCode.BAD_REQUEST;
    }

    if (schedule && !schedule.time) {
      return respCode.INVALID_PARAMS;
    }

    if (batches) {
      try {
        batches = typeof batches == "string" ? JSON.parse(batches) : batches
      } catch (e) {
        sails.log(e);
        return respCode.BAD_REQUEST;
      }
    }

    if ((name && typeof name != 'string') || (desc && typeof desc != "string") || (actionOnFail && (typeof actionOnFail != "string" || ['bypass', 'interrupt'].indexOf(actionOnFail) == -1)) || (type && ['repeat', 'once', 'ondemand'].indexOf(type) == -1) || (schedule && new Date(schedule.time) == constant.NOT_A_DATE)) {
      return respCode.BAD_REQUEST;
    }

    // { factor: 'second/minute/hour/date/week/month/year, amount: 3, time: absolute value of date }
    if (type && type == 'repeat' && (['second', 'minute', 'hour', 'date', 'week', 'month', 'year'].indexOf(schedule.factor) == -1 || !common.validateDatatype(schedule.amount, 'integer') || schedule.amount <= 0)) {
      return respCode.BAD_REQUEST;
    }

    // if (batches && (Array.isArray(batches) || batches.filter(el => typeof el != 'string') > 0)) {
    if (batches && (!Array.isArray(batches) || batches.filter(el => typeof el != 'object' || !common.validateDatatype(el.priority, 'integer') || el.priority < 0 || typeof el.refId != 'string').length > 0)) {
      return respCode.BAD_REQUEST;
    }

    if (expiry) {
      try {
        expiry = typeof expiry == "string" ? JSON.parse(expiry) : expiry
      } catch (e) {
        return respCode.BAD_REQUEST;
      }

      if ((expiry.value && expiry.unit) && (!expiry.value || !expiry.unit || isNaN(parseInt(expiry.value)) || ['seconds', 'minutes', 'hours'].indexOf(expiry.unit) === -1)) {
        return respCode.BAD_REQUEST
      }
    }

    return { err: 0, metadata: { name, desc, type, schedule, batches, actionOnFail, expiry } }
  },

  checkAndScheduleRunner: async (meta) => {
    let { id } = meta;
    console.log('checkAndScheduleRunner running...');
    let runner = await Runner.findOne({ id });
    if (!runner) {
      return;
    }

    if (runner.status == 0) {
      //deactivate scheduler
      await deactivateScheduler(runner);
      return;
    }

    if (runner.status == 1) {
      //activate scheduler
      await activateScheduler(runner);
    }

  }

};

/**
   *    *    *    *    *    *
   ┬    ┬    ┬    ┬    ┬    ┬
   │    │    │    │    │    │
   │    │    │    │    │    └ day of week (0 - 7) (0 or 7 is Sun)
   │    │    │    │    └───── month (1 - 12)
   │    │    │    └────────── day of month (1 - 31)
   │    │    └─────────────── hour (0 - 23)
   │    └──────────────────── minute (0 - 59)
   └───────────────────────── second (0 - 59, OPTIONAL)
 */
let getRunnerRule = runner => {
  let factor = runner.schedule.factor;
  let amount = runner.schedule.amount;
  let time = moment(runner.schedule.time);
  let mapping = ['second', 'minute', 'hour', 'date', 'month', 'year'];
  let rule = ['*', '*', '*', '*', '*', '*'];
  let func = ['seconds', 'minutes', 'hours', 'date', 'month'];

  if (factor == 'second') {
    return `*/${amount || 1} * * * * *`;
  }

  if (factor == 'week') {
    return `${time.seconds()} ${time.minutes()} ${time.hours()} * * ${time.days()}`;
  }

  let index = mapping.indexOf(factor);
  for (let i = 0; i < index; i++) {
    rule[i] = func[i] == 'month' ? (moment(time)[func[i]]() + 1) : moment(time)[func[i]]();
  }

  rule[index] = '*' + (factor != 'year' && amount > 1 ? `/${amount}` : '');

  return ''.concat(rule[0]).concat(' ').concat(rule[1]).concat(' ').concat(rule[2]).concat(' ').concat(rule[3]).concat(' ').concat(rule[4]).concat(' ').concat(rule[5]);
}

let executeRunner = async (runner) => {
  //create runner instance
  if (runner.batches)
    runner.batches.sort((a, b) => a.priority < b.priority ? -1 : 1);

  let data = {
    refId: runner.id,
    name: runner.name,
    desc: runner.desc,
    type: runner.type, //scheduled/repeat/ondemand
    batches: runner.batches, //listOfBatches
    progress: 0,
    refStatus: runner.status,
    status: 'inProgress',
  }

  let runnerInst = await RunnerInst.create(data);
  await RunnerInst.run(runnerInst.id, runnerInst);
}

let activateScheduler = async runner => {
  if (scheduledRunners[runner.id]) scheduledRunners[runner.id].cancel();
  switch (runner.type) {
    case 'repeat':
      let option = {
        rule: getRunnerRule(runner)
      }
      scheduledRunners[runner.id] = scheduler.scheduleJob(option, async () => {
        await executeRunner(runner);
        await Runner.updateOne({ id: runner.id }, { lastRun: new Date() })
      });
      break;
    case Task.CRON_TYPE.DATE:
      scheduledRunners[runner.id] = scheduler.scheduleJob(new Date(runner.schedule.time), async () => {
        await executeRunner(runner);
        //destroy schedule
        scheduledRunners[runner.id].cancel();
        delete scheduledRunners[runner.id];
        await Runner.updateOne({ id: runner.id }, { lastRun: new Date(), status: 2 }).then(() => { }, err => { });
      });
      break;
  }
}
let deactivateScheduler = async (runner) => {
  if (scheduledRunners[runner.id]) {
    scheduledRunners[runner.id].cancel();
    delete scheduledRunners[runner.id];
  }
}