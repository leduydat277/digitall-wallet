module.exports = function(req, res, next) {
    let { password, phone } = req.body;
    let {user, client} = req.info;
    if (!password) return res.badRequest();

    sails.models[`${client.code}config`].findOne({user: user.id}).then(config => {
        new Promise((resolve, reject) => {
            Auth.findOne({user: user.id, client: client.code}).then(auth => {
                if(!auth) return resolve(null);
                resolve(auth.password)
            })
        }).then(pwdHash => {
            if(!pwdHash)
                return res.basicAuthFail();
            if(!sails.services.auth.comparePassword(password, pwdHash))
                return res.error(respCode.get(res, respCode.ERR_WRONG_USER_OR_PASSWORD));
            
            next();
        })
    })
};