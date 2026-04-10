const request = require('request');
const config = require('./config');
const moment = require('moment');
const sails = require('sails');

function callApi(path, args, token) {

    return new Promise((resolve, reject) => {
        let option = {
            method: 'POST',
            uri: config.API_URL + path,
            headers: {
                Authorization: token
            },
            form: args,
        }
        let start = moment();
        request(option, (err, response, body) => {
            if (err) return reject(err);
            try{
                body = JSON.parse(body);
            }catch (e) {}
            body.duration = moment().diff(start, "milliseconds")
            resolve(body);
        })
    })
}

function callFunc(classInst, funcName, args) {
    if (classInst && classInst[funcName]) {
        let rs = Array.isArray(args) ? classInst[funcName](...args) : classInst[funcName](args)
        return (rs);
    }
}

// function callAsyncFunc(classInst, funcName, args) {
//     return new Promise((resolve, reject) => {
//         if(classInst && classInst[funcName]){
//             (Array.isArray(args) ? classInst[funcName](...args) : classInst[funcName](args)).then(rs => {
//                 resolve(rs);
//             })
//         }
//     })
// }

// function callCtrl(classInst, funcName, req, cb) {
//     return new Promise((resolve, reject) => {
//     let res = {
//         ok: rs => {cb(rs || {});},
//         error: rs => {cb(rs || {});},
//         serverError: rs => {console.log('serverError: ', rs);cb(rs || {});},
//         notFound: rs => {cb(rs || {});},
//         badRequest: rs => {cb(rs || {});},
//         basicAuthFail: rs => {cb(rs || {});},
//         bearerAuthFail: rs => {cb(rs || {});},
//         forbidden: rs => {cb(rs || {});},
//     }
//
//     console.log('call ctrl 000: ', funcName, req)
//         if(classInst && classInst[funcName]){
//             console.log('call ctrl 111: ', funcName, req)
//             classInst[funcName](req, res).then(rs => {
//                 console.log('call ctrl 222: ', rs)
//                 // resolve(rs);
//             }, err => {})
//         }
//     })
// }

// function callCtrl(classInst, funcName, req) {
//     return new Promise((resolve, reject) => {
//         let res = {
//             ok: rs => {resolve(rs);},
//             error: rs => {resolve(rs)},
//             serverError: rs => {resolve(rs)},
//             notFound: rs => {resolve(rs);},
//             badRequest: rs => {resolve(rs);},
//             basicAuthFail: rs => {resolve(rs);},
//             bearerAuthFail: rs => {resolve(rs);},
//             forbidden: rs => {resolve(rs);},
//         }
//
//         if(classInst && classInst[funcName]){
//             classInst[funcName](req, res).then(rs => {
//                 // resolve(rs);
//             }, err => {})
//         }
//     })
// }

/**
 * [{name: 'bearerToken', variable: 'token.token', datatype: 'string}]
 */
function mapData(src, des, mapping){
    (mapping || []).forEach(el => {
        let fieldName = el.name;
        des[fieldName] = getField(src, el.variable, el.datatype);
    })
}

function generateRandomPhoneNumber() {
    const prefix = "09";
  
    let randomNumber = "";
    for (let i = 0; i < 8; i++) {
      randomNumber += Math.floor(Math.random() * 10);
    }
  
    return prefix + randomNumber;
}

function generateRandomNric() {
    let randomNumber = "";
    for (let i = 0; i < 6; i++) {
      randomNumber += Math.floor(Math.random() * 10);
    }
  
    return randomNumber;
}

function getHost() {
    let hasExplicitHost = sails.config.hooks.http && sails.config.explicitHost;
    let host = sails.config.proxyHost || hasExplicitHost || sails.config.host;
    return host;
  };

function getBaseurl() {
    let usingSSL = sails.config.ssl && sails.config.ssl.key && sails.config.ssl.cert;
    let port = sails.config.proxyPort || sails.config.port;
    let localAppURL =
      (usingSSL ? 'https' : 'http') + '://' +
      (getHost() || 'localhost') +
      (port == 80 || port == 443 ? '' : ':' + port + "/");
  
    return localAppURL;
};

module.exports = {callFunc, callApi, mapData, generateRandomPhoneNumber, generateRandomNric, getBaseurl}



let castData = (value, type) => {
    try {
        switch (type) {
            case 'boolean':
                return value == 'true' || value == true ? true : false;
            case 'number':
                return Number(value);
            case 'float':
            case 'double':
                return parseFloat(value);
            case 'integer':
                return parseInt(value);
            case 'array':
                return typeof value == "string" ? JSON.parse(value) : (Array.isArray(value) ? value : null);
            default:
                return value;
        }
    } catch (err) {
        log.logFile('Config', 'err' + value, err.stack, value);
        return null;
    }
};

let getField = (obj, field, datatype) => {
    let nestedFields = field.split('.');
    let source = obj, result = '';
    while (nestedFields.length > 1) {
        let parentField = nestedFields.shift();
        source[parentField] = source[parentField] || {};//assign if existed
        source = source[parentField];
    }
    let leafField = nestedFields.shift();
    return castData(source[leafField], datatype);
};