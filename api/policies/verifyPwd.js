const moment = require('moment');

module.exports = function (req, res, next) {
    let { phone, password, trsId } = req.body;
    let { user, client } = req.info;
    if (!phone || !password) return res.badRequest();

    sails.models[`${client.code}config`].findOne({ user: user.agent ? user.agent.id : user.id }).then(config => {
        new Promise((resolve, reject) => {
            if (config.transPwd) return resolve(config.transPwd);
            Auth.findOne({ user: user.id, client: client.code }).then(auth => {
                if (!auth) return resolve(null);
                resolve(auth.password)
            })
        }).then(pwdHash => {
            if (!pwdHash)
                return res.basicAuthFail();
            if (!sails.services.auth.comparePassword(password, pwdHash))
                return res.error(respCode.get(res, respCode.ERR_WRONG_USER_OR_PASSWORD));

            next();
        })
    })
};