
const winston = require('winston');

let _engines = {};
const engine = 'system_log';
function logDatabase(model, action, row) {
  // console.log('log model: ' + (model + 'history'));
  if (!sails.models[model + 'history']) return;
  let mirror = Object.assign({}, { action, refId: row.id }, { data: row });
  delete mirror.id;
  sails.models[model + 'history'].create(mirror).then((dt) => {
  }, err => {
    console.log(err);
  });
}
const KEYS_SHOULD_BE_ENCRYPTED = ['input.headers.authorization', 'input.headers.key', 'input.body.PIN', 'input.body.OTP', 'input.body.otp', 'input.body.password', 'input.body.oldCode', 'input.body.newCode', 'input.body.mpin', 'input.body.pin', 'input.body.BIOAUTHENID', 'input.body.encryptionKey'];
function logFile(tag, action, message, obj) {
  try {
    if (obj && typeof obj != 'object') {
      let raw = JSON.parse(JSON.stringify(obj))
      obj = { message: raw }
    }
    if (process.env.NODE_ENV == constant.ENV.PRO || sails.config.environment === constant.ENV.PROEKS) {
      if (obj) {
        obj = JSON.parse(JSON.stringify(obj))
        for (let key of KEYS_SHOULD_BE_ENCRYPTED) {
          let value = _.get(obj, key)
          if (value) {
            value = crypto.encrypt(value);
            _.set(obj, key, value);
          }
        }
      }
    }
    if (obj) {
      obj = JSON.parse(JSON.stringify(obj))
      const flattenObjects = ['input.body', 'output.data'];
      for (let key of flattenObjects) {
        let body = _.get(obj, key) || {};
        let subfields = Object.keys(body);
        subfields.forEach(f => {
          if (body[f] && typeof body[f] == 'object') {
            body[f] = JSON.stringify(body[f]);
          }
          if (f.includes('.')) {
            let fnew = f.replace('.', '_')
            body[fnew] = body[f];
            delete body[f];
          }
        });
      }
      obj.channelId = constant.INSTANCE_ID;
    }
    if (_engines[engine] == null) {
      _engines[engine] = winston.createLogger({
        format: winston.format.combine(
          winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
          winston.format.json(),
          winston.format.splat(),
        ),
        transports: []
        // transports: process.env.NODE_ENV !== "local" ? [
        //   // new winston.transports.Console(),
        //   new winston.transports.File({
        //     filename: './logs/app.log',
        //     level: 'info',
        //     maxsize: 10000000,
        //     maxFiles: 1
        //   })
        // ] : [],
      });
      _engines[engine].add(new winston.transports.Console());
    }
    _engines[engine].info(tag + "." + action + " - msg: " + message + ':::', obj);
  } catch (error) {
    console.log('Error while logging: =====================>::: ' + error.stack);
  }
}

function getLogger(engine) {
  if (_engines[engine] == null) {
    _engines[engine] = winston.createLogger({
      format: winston.format.combine(
        winston.format.timestamp({
          format: 'YYYY-MM-DD HH:mm:ss'
        }),
        winston.format.json(),
        winston.format.splat(),
        // winston.format.prettyPrint()
      ),
      transports: []
    });

    // _engines[engine].add(new winston.transports.Console());
  }
  return _engines[engine]
}
let logger = {
  logFile,
  logDatabase,
  getLogger
};
module.exports = logger;
