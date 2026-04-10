module.exports = function(req, res, next) {
    if (req.info && req.info.user) {
        if(!req.info.user.agent)
            return next();
        if(!req.info.user.roles)
            return res.forbidden();
       
        sails.services.auth.checkRoleSubAgent(req.info.user.roles, req.options.controller, req.options.action).then(() => {
            next();
        }, err => {
            return res.forbidden();
        })
    } else {
        return res.forbidden();
    }
};