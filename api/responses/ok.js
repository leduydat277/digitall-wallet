

module.exports = function sendOK(data, options) {

  // Get access to `req`, `res`, & `sails`
  let req = this.req;
  let res = this.res;
  let sails = req._sails;

  sails.log.silly('res.ok() :: Sending 200 ("OK") response');

  res.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');

  // Set status code
  res.status(200);

  log.logFile('http', 'responseLogger', 'OK', {
    "reqId": req.id,
    "type": "system",
    "category": "outbound",
    "action": req.url,
    "date": new Date().toISOString(),
    "user": {},
    "feature": "debug",
    "message": "Response OK",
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
      'statusCode': 200,
      'data': data ? Object.assign({ err: 200 }, data) : respCode.OK
    }
  });

    if (!data) {
    data = respCode.OK;
  }

  let acceptLanguage = req.headers['accept-language'] || 'en';
  let response = Object.assign({ err: 200, message: "Success" }, data);
  response.message = response. message ? (ErrorMessage?.cache?.[response.message.replace(/ /g, '')]?.['language']?.[acceptLanguage] ?
    ErrorMessage.cache[response.message.replace(/ /g, '')]['language'][acceptLanguage] : response.message) : null

  return res.json(response);

};
