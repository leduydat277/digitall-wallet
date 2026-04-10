/**
 * otp: otp of customer - required
 * password: trans_pass of agent
 * type: trans.id
 * @param {*} req 
 * @param {*} res 
 * @param {*} next 
 */
module.exports = function(req, res, next) {
    let { otp, phone, password, trsId } = req.body;
    let {user, client} = req.info;
    if (!otp || !phone || !password) return res.badRequest();

    //verify password

    AgentConfig.findOne({user: user.id, phone}).then(config => {
        new Promise((resolve, reject) => {
            if(config && config.transPwd) return resolve(config.transPwd);
            Auth.findOne({user: user.id, client: client.code}).then(auth => {
                if(!auth) return resolve(null);
                resolve(auth.password)
            })
        }).then(pwdHash => {
            if(!pwdHash)
                return res.bearerAuthFail();
            if(!sails.services.auth.comparePassword(password, pwdHash))
                return res.error(respCode.get(res, respCode.ERR_WRONG_USER_OR_PASSWORD));
            
            OTP.findOne({
                value: otp, 
                phone: phone,
                client: 'customer', 
            }).then(otpObj => {
                if(!otpObj || (otpObj.type === OTP.TYPE.TRANSACTION && otpObj.meta !== trsId))//invalid otp
                    return res.error(respCode.get(res, respCode.ERR_INVALID_OTP));
     
                next();
            }, err => {
                res.serverError({message: err.message});
            })
        })
    })
};