let config = require('./api/services/configEnv');

const apm = require('elastic-apm-node').start({
    serviceName: `wallet-${process.env.NODE_ENV}`,
    secretToken: config.APM_SECRET,
    serverUrl: config.APM_URL,
    captureBody: "errors",
    active: process.env.NODE_ENV !== "local",
    ignoreUrls: [
        '/', '/favicon.ico'
    ]
})

module.exports = apm;
