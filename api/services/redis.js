const redis = require("redis");
const { promisify } = require("util");
const _ = require('lodash');



let clientPublisher = null, clientSubscriber = null;
let subsribers = {}; //{event: [callback*]}

let setAsync = null;
let getAsync = null;
let delAsync = null;

let cleanAsync = null;

let redisFunc = { status: -1 }; //-1 is status that redis has not been initiated yet

redisFunc.connect = async (callback) => {
    let url = sails.config.redis
    clientPublisher = redis.createClient({ url });
    clientSubscriber = clientPublisher.duplicate()
    clientPublisher.on('error', function (err) {
        console.log('Redis error: ', err);
        redisFunc.status = 0; // require to reconnect
        if (!!callback) callback(0)
    });

    clientPublisher.on('ready', function () {
        console.log('Redis ready: ');
        redisFunc.status = 1;
        if (!!callback) callback(1)
    });


    await clientPublisher.connect();
    await clientSubscriber.connect();

    setAsync = promisify(clientPublisher.hSet).bind(clientPublisher);
    getAsync = promisify(clientPublisher.hGet).bind(clientPublisher);
    delAsync = promisify(clientPublisher.del).bind(clientPublisher);

    cleanAsync = promisify(clientPublisher.flushDb).bind(clientPublisher);
}

redisFunc.setObject = async (model, key, obj) => {
    if (!sails.models[model]) {
        console.log('Wrong model to cache: ', model)
        return false;
    }
    let allKeys = _.union(Object.keys(sails.models[model].attributes), Object.keys(obj))
    allKeys.forEach(field => {
        if (obj[field] == undefined || !sails.models[model].attributes[field] || ['json', 'array'].indexOf(sails.models[model].attributes[field].type) != -1)
            obj[field] = JSON.stringify(obj[field] || '');

    });
    return await setAsync(`${model}-${key}`, obj);
}

redisFunc.getObject = async (model, key, fields) => {
    fields = !fields || !fields.length ? Object.keys(sails.models[model].attributes) : fields;
    let res = await getAsync(`${model}-${key}`, fields);
    // console.log('get: ', `${model}-${key}`, res)
    let result = {};
    fields.forEach((field, i) => {
        if (!sails.models[model].attributes[field] || (!!sails.models[model].attributes[field] && ['json', 'array'].indexOf(sails.models[model].attributes[field].type) != -1))
            result[field] = JSON.parse(res[i]);
        else if (!!sails.models[model].attributes[field] && ['number', 'integer', 'float', 'decimal'].indexOf(sails.models[model].attributes[field].type) != -1)
            result[field] = Number(res[i]);
        else
            result[field] = res[i];
    });
    return result;
}

redisFunc.getArray = async (model, keys) => {
    let res = await getAsync(`${model}-`, keys);
    let result = [];
    res.forEach((el, i) => {
        result.push(JSON.parse(res[i]));
    });
    return result;
}

redisFunc.delObject = async (model, key) => {
    return await delAsync(`${model}-${key}`);
}

redisFunc.cleanCache = async () => {
    return await cleanAsync();
}

/**
 * @description be careful when use it, only used in cases refresh config/cache, not used in updating anything
 * @param channel
 * @param message
 */
redisFunc.publish = (channel, message) => {
    clientPublisher.publish(channel, message);
}

/**
 * @description be careful when use it, only used in cases refresh config/cache, not used in updating anything
 * @param channel
 * @param message
 */
redisFunc.subscribe = (channel, callback) => {

    clientSubscriber.subscribe(channel, callback); //if subscribe a channel multi time, still fire event once
}

redisFunc.unsubscribe = (channel, callback) => {

    clientSubscriber.unsubscribe(channel);
}

module.exports = redisFunc;