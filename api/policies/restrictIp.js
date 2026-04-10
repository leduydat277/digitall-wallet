
/****
   * @author  Dev02
   * @function: use for restrict IP for APIKEY 
   * @creator  :Dev02: init function(25/08/2020)
   */
module.exports = function (req, res, next) {
    if (req.headers.key && req.info.apiKey.restrictType == 'ip') {
        sails.services.auth.restrictIp(req.info.apiKey.ip, req.ipSource).then(() => {
            next();
        }, err => {
            log.logFile('restricIp', 'forbidden', req.ipSource);
            if (err) {
                return res.serverError({ message: err.message });
            }
            return res.forbidden();
        })

    } else {
        next();
    }
}