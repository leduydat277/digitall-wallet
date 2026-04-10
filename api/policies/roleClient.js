module.exports = function (req, res, next) {
    if (req.info && req.info.user && req.info.user.roles && req.info.client) {
        let roles = (!req.info.user.owner || req.info.user.owner.id == req.info.user.id) ? constant.ROLES.OWNER : req.info.user.roles;
        if (req.options.action) {
            let data = req.options.action.split('/');
            req.options.controller = data.length == 2 ? data[0] : data[0] + '/' + data[1];
            req.options.action = data.length == 2 ? data[1] : data[2];
        }

        sails.services.auth.checkRoleClient(roles, req.options.controller, req.options.action, req.info.client.code).then(() => {
            return next();
        }, err => {
            if (err) {
                return res.serverError({ message: err.message });

            }
            return res.forbidden();
        })

    } else {
        return res.forbidden();
    }
};
