
/**
      * @author Dev02
      * @function: private
      * @creator  : Dev02: init function (21/5/2020)
  */
module.exports = function (req, res, next) {
    let ip = req.ipSource;
    log.logFile('Private', allowedIps, 'ip:' + ip);
    if (ip && ip.startsWith('::ffff:'))
        ip = ip.substring('::ffff:'.length);

    let parts = ip.split('.');
    if (parts[0] === '10' ||
        (parts[0] === '172' && (parseInt(parts[1], 10) >= 16 && parseInt(parts[1], 10) <= 31)) ||
        (parts[0] === '192' && parts[1] === '168')) {
        next()
    }
    else {
        return res.forbidden();
    }
};
