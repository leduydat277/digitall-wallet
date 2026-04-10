
module.exports = function errorReq(data, options) {

  // Get access to `req`, `res`, & `sails`
  let req = this.req;
  let res = this.res;
  let sails = req._sails;

  // Set status code
  res.status(400);

  log.logFile('http', 'responseLogger', 'ERR_CUSTOM_ERROR', {
    "reqId": req.id,
    "type": "system",
    "category": "outbound",
    "action": req.url,
    "date": new Date().toISOString(),
    "user": {},
    "feature": "debug",
    "message": "Response errorReq",
    "input": {
      "headers": {
        'authorization': req.headers.authorization,
        'clientip': req.headers.clientip,
        'ipSource': req.ipSource,
        'accept-language': req.headers['accept-language'],
        'key': req.headers.key,
        'content-length': req.headers['content-length'],
        'country': req.headers['cloudfront-viewer-country'] ? req.headers['cloudfront-viewer-country'] : undefined,
        'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
      },
      "body": Object.assign({}, req.body)
    },
    "output": {
      'statusCode': 400,
      'data': data ? Object.assign({ err: 400 }, data) : respCode.ERR_CUSTOM_ERROR
    }
  });

  if (!data) {
    data = respCode.ERR_CUSTOM_ERROR;
  }

  let acceptLanguage = req.headers['accept-language'] || 'en';
  let response = Object.assign({ err: 400 }, data);

  response.message = response.message ? (ErrorMessage?.cache?.[response.message.replace(/ /g, '')]?.['language']?.[acceptLanguage] ?
    ErrorMessage.cache[response.message.replace(/ /g, '')]['language'][acceptLanguage] : response.message) : null

  return res.json(response);

};

