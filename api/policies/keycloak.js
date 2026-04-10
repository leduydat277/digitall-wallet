// const keycloakService = require('../services/keycloakService');
const jwt = require('jsonwebtoken');

module.exports = async function (req, res, next) {
    try {


        let token = req.headers.authorization.substring('Bearer '.length);
        // let cert1 = '-----BEGIN PUBLIC KEY-----\n' + cert + '\n-----END PUBLIC KEY-----\n';
        let decoded = jwt.verify(token, configEnv.KEYCLOAK_PUBLIC_KEY, { algorithms: ['RS256'] });
        // console.log('Decoded: ', decoded);
        if (decoded) {
            let email = decoded.email;
            let officer = await Officer.findOne({ email: email, status: constant.STATUS.ACTIVE });
            if (officer) {
                req.info = { user: officer, client: { code: 'officer', channel: 'web' } };

                if (req.options && req.options.record == true) {
                    if (req.body.device && typeof req.body.device === 'string') {
                        req.body.device = JSON.parse(req.body.device);
                    }
                    let el = req.body.device || {};
                    let input = Object.assign({}, req.body);
                    if (req.options.encrypt) {
                        req.options.attribute.forEach(key => {
                            input[key] = '******';
                        })
                    }
                    pubsub.publish('CREATE_ACTIVITY', {
                        device: { deviceId: el.deviceId, deviceName: el.deviceName, client: 'officer', browser: el.browser, browserVersion: el.browserVersion },
                        createdBy: officer,
                        meta: input,
                        client: 'officer',
                        action: req.path,
                        type: req.path,
                        ip: req.ipSource
                    });
                }
                return next();
            }
        }

        return res.forbidden();
    } catch (e) {
        log.logFile('policy', 'keycloak', 'error', e.stack);
        res.bearerAuthFail();
    }
}