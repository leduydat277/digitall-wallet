const PubSub = require('pubsub-js/src/pubsub');

let methods = {};

methods.publish = (topic, data) => {
    PubSub.publishSync(topic, data);
}

methods.subscribe = (topic, cb) => {
    PubSub.subscribe(topic, cb);
}

module.exports = methods;
