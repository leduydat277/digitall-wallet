let moment = require('moment');
let request = require('request');
let method = {};
method.initData = function (otps) {
    return new Promise((resolve, reject) => {
        try {
            let option = {
                method: 'POST',
                url: Config.data.SUPER_CLUSTER.subConfigs.LINK.value + Config.data.SUPER_CLUSTER.subConfigs.LINK_INIT_DATA.value,
                form: { data: JSON.stringify(otps), env: process.env.NODE_ENV },
                timeout: constant.REQUEST_TIMEOUT
            }
            request(option, (err, response, body) => {
                if (err) return reject(err)
                if (body && body.err == 0) {
                    resolve(body);
                } else {
                    reject();
                }
            })
        } catch (err) {
            reject(err);

        }
    })
}
method.getData = function (otps) {
    return new Promise((resolve, reject) => {
        try {
            if (Config.data.SUPER_CLUSTER.subConfigs.IS_USING && Config.data.SUPER_CLUSTER.subConfigs.IS_USING.value) {
                let option = {
                    method: 'POST',
                    url: Config.data.SUPER_CLUSTER.subConfigs.LINK.value + Config.data.SUPER_CLUSTER.subConfigs.LINK_GET_DATA.value,
                    form: otps,
                    timeout: constant.REQUEST_TIMEOUT
                }
                request(option, (err, response, body) => {
                    if (err) return reject(err)
                    try {
                        body = JSON.parse(body.trim());
                        resolve(body);
                    } catch (err) {
                        reject(err);
                    }

                })
            }
            else {
                resolve({});
            }



        } catch (err) {
            log.logFile('Cluster', 'getData', err.message)
            reject(err);

        }
    })
}
module.exports = method;
