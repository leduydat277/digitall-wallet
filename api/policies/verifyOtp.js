const moment = require('moment');

module.exports = function (req, res, next) {
    let { otp, phone, password, trsId } = req.body;
    let { user, client } = req.info;
    if (!phone || !password) return res.badRequest();

    sails.models[`${client.code}config`].findOne({ user: user.agent ? user.agent.id : user.id }).then(config => {
        if (config.isOTPOn && !otp)
            return res.badRequest();

        new Promise((resolve, reject) => {
            if (config.transPwd) return resolve(config.transPwd);
            Auth.findOne({
                user: user.id, client: client.code, status: { '!=': constant.STATUS.CLOSED }
            }).then(auth => {
                if (!auth) return resolve(null);
                resolve(auth.password)
            })
        }).then(pwdHash => {
            if (!pwdHash)
                return res.basicAuthFail();
            if (!sails.services.auth.comparePassword(password, pwdHash))
                return res.error(respCode.get(res, respCode.ERR_WRONG_USER_OR_PASSWORD));

            if (config.isOTPOn)
                OTP.findOne({
                    value: otp,
                    phone: phone,
                    client: client.code,
                }).then(otpObj => {
                    if (!otpObj || (otpObj.type === OTP.TYPE.TRANSACTION && otpObj.meta !== trsId))//invalid otp
                        return res.error(respCode.get(res, respCode.ERR_INVALID_OTP));

                    next();
                }, err => {
                    res.serverError({ message: err.message });
                })
            else next();
        })
    })
};