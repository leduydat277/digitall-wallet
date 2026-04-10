let Queue = require("bull");
const Redis = require("ioredis");

const queues = {},
  subscribers = {}; //companyId: eventName: queue
const queuesOpts = { removeOnComplete: true, removeOnFail: true };
const eventHandlers = {
  parallel: require("./eventHandler/singleCronjobHandler.js"),
  sequence: require("./eventHandler/batchCronjobHandler.js"),
  job: require("./eventHandler/jobHandler.js"),
};

const EVENT_TYPE = {
  PARALLEL: "parallel",
  SEQUENCE: "sequence",
  JOB: "job",
};
// let urlConnectRedis = sails.config.redis

const MASTER_NAME = sails.config.REDIS_MASTER_NAME || "mymaster";
let redisConfig = {
  sentinels: [
    {
      host: sails.config.REDIS_HOST,
      port: sails.config.REDIS_PORT,
    },
  ],
  name: MASTER_NAME,
  // sentinelPassword: sails.config.REDIS_PWD,
  password: sails.config.REDIS_PWD,
  enableReadyCheck: false,
  maxRetriesPerRequest: null,
};
if (process.env.NODE_ENV == "local") {
  redisConfig = {
    host: sails.config.REDIS_HOST,
    port: sails.config.REDIS_PORT,
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
  };
}
// const cluster = new Redis(redisConfig);
// cluster.on('ready', () => {
//     console.log('redis cluster ready')
// })
// cluster.on('connect', (error) => {
//     console.log('redis cluster connect', error)
// })
// cluster.on('close', (error) => {
//     console.log('redis cluster close', error)
// })
// cluster.on('end', error => {
//     console.log('redis cluster end', error)
// })
// cluster.on('reconnecting', error => {
//     console.log('redis cluster reconnecting', error)
// })
// cluster.on('error', error => {
//     console.log('redis cluster error', error.message)
// })
// const bullOptions = {
//     createClient: function () {
//         return new Redis(redisConfig);
//     }
// }

let initProducers = function () {
  Object.keys(eventHandlers).forEach((eventName) => {
    queues[eventName] =
      queues[eventName] ||
      new Queue(sails.config.queueGroup + eventName, sails.config.redis, {
        ...queuesOpts,
        limiter: {
          max: 10,
          duration: 100,
        },
        settings: {
          lockDuration: 120000,
          maxStalledCount: 0,
        },
      });

    queues[eventName].on("stalled", (job, progress) => {
      console.log("stalled: ", job.data, progress);
      job.moveToFailed({ message: "take time too long " });
    });
  });
};

let publishEvent = function (eventName, eventData) {
  log.logFile("eventStream", "publishEvent", "event", {
    event: eventData,
    eventName,
    timestamp: new Date().toLocaleString(),
  });
  if (eventName && queues[eventName])
    return queues[eventName].add(eventData, {
      removeOnComplete: true,
      removeOnFail: true,
    });
  //APIEventError.create({ category: 'publish_event', companyId, eventName, metadata: eventData, note: 'Event or Company not found' }).then(rs => { });
};

let scheduleEvent = function (eventName, eventData, delayInMillisecond) {
  log.logFile("eventStream", "publishEvent", "event", {
    event: eventData,
    eventName,
    delay: delayInMillisecond,
    timestamp: new Date().toLocaleString(),
  });
  if (eventName && queues[eventName])
    return queues[eventName].add(eventData, { delay: delayInMillisecond });
};

let subscribeEvent = function (eventName) {
  // console.log('subscribe: ', eventName)
  if (subscribers[eventName]) {
    //already
    return false;
  }
  if (!queues[eventName]) {
    log.logFile("eventStream", "subscribeEvent", "QUEUE NOT FOUND", {
      eventName,
    });
    return false;
  }

  subscribers[eventName] = queues[eventName];
  queues[eventName].process(2, eventHandlers[eventName]);
  return true;
};

let initConsumers = function () {
  subscribeEvent("parallel");
  subscribeEvent("job");
};

//Dev01
let initEventQueue = () => {
  initProducers();
  initConsumers();
};

const notificationEventHandlers = {
  "notification-sms-urgent": require("./eventHandler/smsHandler.js"),
  "notification-sms-high": require("./eventHandler/smsHandler.js"),
  "notification-sms-medium": require("./eventHandler/smsHandler.js"),
  "notification-sms-low": require("./eventHandler/smsHandler.js"),
  "notification-mail-urgent": require("./eventHandler/mailHandler.js"),
  "notification-mail-high": require("./eventHandler/mailHandler.js"),
  "notification-mail-medium": require("./eventHandler/mailHandler.js"),
  "notification-mail-low": require("./eventHandler/mailHandler.js"),
  "notification-push-urgent": require("./eventHandler/pushHandler.js"),
  "notification-push-high": require("./eventHandler/pushHandler.js"),
  "notification-push-medium": require("./eventHandler/pushHandler.js"),
  "notification-push-low": require("./eventHandler/pushHandler.js"),
};

let initNotification = function (channelConfig, priorityConfig) {
  let channels = Object.keys(channelConfig);
  let priorities = Object.keys(priorityConfig);

  channels.forEach((channel) => {
    priorities.forEach((priority) => {
      let eventName = `notification-${channel}-${priority}`;
      queues[eventName] =
        queues[eventName] ||
        new Queue(sails.config.queueGroup + eventName, sails.config.redis, {
          ...queuesOpts,
          limiter: {
            max: 1,
            duration: 10,
          },
          settings: {
            lockDuration: 120000,
            maxStalledCount: 0,
          },
        });

      subscribers[eventName] = queues[eventName];
      queues[eventName].process(
        channelConfig[channel] * priorityConfig[priority],
        notificationEventHandlers[eventName]
      );

      try {
        queues[eventName].on("stalled", (job, progress) => {
          console.log("stalled: ", job.data, progress);
          job.moveToFailed({ message: "take time too long " });
        });
      } catch (e) {}
    });
  });
};

module.exports = {
  publishEvent,
  scheduleEvent,
  subscribeEvent,
  initEventQueue,
  initNotification,
  EVENT_TYPE,
};
