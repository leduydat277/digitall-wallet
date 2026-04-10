/**
 * Loyalty.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */
const request = require('request');
const moment = require('moment');
const axios = require('axios');
module.exports = {
  get: (url) => {
    return new Promise((resolve, reject) => {
      let option = {
        uri: url,
        timeout: constant.REQUEST_TIMEOUT,
        headers: {
          'Accept-Language': localeService.getLocale() || sails.config.i18n.defaultLocale
        }
      }
      console.log('Http Request: ' + url);
      request(option, (err, response, body) => {
        console.log('Http Response: ' + url + ', ' + body);
        if (err) return reject(err)
        try {
          body = JSON.parse(body)
        } catch (e) { }
        resolve(body);
      })
    })
  },

  post: (url, data) => {
    return new Promise((resolve, reject) => {
      let option = {
        method: 'POST',
        uri: url,
        form: data,
        timeout: constant.REQUEST_TIMEOUT,
        headers: {
          'Accept-Language': localeService.getLocale() || sails.config.i18n.defaultLocale,
        }
      }
      console.log('Http Request: ' + url + ', ' + JSON.stringify(data));
      request(option, (err, response, body) => {
        console.log('Http Response: ' + url + ', ' + body);
        if (err) return reject(err)
        try {
          body = JSON.parse(body)
        } catch (e) { }
        resolve(body);
      })
    })
  },

  getV2: (url, data, headers) => {
    if (!url?.startsWith('http')) url = Config.data["BRIDGE"]?.value + url
    let queryString = ''
    if (data) {
      Object.keys(data).forEach((key) => {
        queryString += `${queryString ? '&' : '?'}${key}=${data[key]}`
      })
      url += queryString
    }
    return new Promise((resolve, reject) => {
      let options = {
        method: 'GET',
        url,
        headers: headers || { 'Content-Type': 'application/json' },
        timeout: constant.REQUEST_TIMEOUT,
      }
      log.logFile('http', 'get', 'request...', { request: options });
      axios(options).then(response => {
        log.logFile('http', 'get', 'response.SUCCESS..!', { request: options, response: response.data });
        resolve(response.data)
      }).catch(error => {
        if (error?.response?.data && error?.response?.status != 503) {
          log.logFile('http', 'get', 'response.SUCCESS..', { request: options, response: error.response.data });
          return resolve(error?.response?.data)
        }
        log.logFile('http', 'get', 'response.FAIL..', { request: options, response: { err: 500, message: (error.stack || error.message) } });
        return reject({ err: 500, message: error.message })
      })
    })
  },

  postV2: (url, data, headers) => {
    return new Promise((resolve, reject) => {
      if (!url?.startsWith('http')) url = Config.data["BRIDGE"]?.value + url
      let options = {
        method: 'POST',
        url,
        headers: headers || { 'Content-Type': 'application/json' },
        data,
        timeout: Config.data.TIME?.subConfigs?.REQUEST_TIMEOUT?.value ?? constant.REQUEST_TIMEOUT
      }
      log.logFile('http', 'post', 'request...', { request: options });
      axios(options).then(response => {
        log.logFile('http', 'post', 'response.SUCCESS..!', { request: options, response: response.data });
        resolve(response.data)
      }).catch(error => {
        if (error?.response?.data && error?.response?.status != 503) {
          log.logFile('http', 'post', 'response.SUCCESS..', { request: options, response: error.response.data });
          return resolve(error?.response?.data)
        }
        log.logFile('http', 'post', 'response.FAIL..', { request: options, response: { err: 500, message: error.message } });
        return reject({ err: 500, message: error.message })
      })
    })
  },
};

