
/**
      * @author Dev01
      * @function: internal policy
      * @creator  : Dev01: init function
      * @editor1 : Dev02: add ip for permission (10/2/2020)

  */
module.exports = function (req, res, next) {

    let allowedIps = [];
    if (Config.data.PERMISSION && Config.data.PERMISSION.subConfigs['ALLOW_IP'] && Config.data.PERMISSION.subConfigs['ALLOW_IP'].value) {
        let list = Config.data.PERMISSION.subConfigs['ALLOW_IP'].value.split(',');
        for (let i = 0; i < list.length; i++) {
            allowedIps.push(list[i])
        }
    }
    
    let ip = req.ipSource;
    log.logFile('Internal', allowedIps, 'ip:' + ip);
    log.logFile('ip', ip);

    if (ip && ip.startsWith('::ffff:'))
        ip = ip.substring('::ffff:'.length);
    if (allowedIps.indexOf(ip) == -1) {
        
        return res.forbidden();
    }

    next();
};
