module.exports = function (req, res, next) {
    if (req.info && req.info.user) {
        if (req.options.action) {
            let data = req.options.action.split('/');
            req.options.controller = data.length == 2 ? data[0] : data[0] + '/' + data[1];
            req.options.action = data.length == 2 ? data[1] : data[2];
        }
        if (req.headers.key && req.info.apiKey && req.info.apiKey.restrictApi) {
            sails.services.auth.checkRoleByListPermissions(req.info.apiKey.permissions, req.options.controller, req.options.action, req.info.client.code).then(() => {
                next();
            }, err => {
                    log.logFile('restrictAPI', 'forbidden', req.options.action);
                if (err) {
                    return res.serverError({ message: err.message });
                }
                return res.forbidden();
            })
        } else {
            next();
        }
    } else {
        return res.forbidden();
    }
}