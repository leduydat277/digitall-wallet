module.exports = function badRequest(data, options) {

  // Get access to `req`, `res`, & `sails`
  let req = this.req;
  let res = this.res;
  let sails = req._sails;

  // Set status code
  res.status(200);

  log.logFile('response', 'duplicateRequest', 'Response !!!', {
    url: req.url, headers: {
      authorization: req.headers.authorization,
      'content-length': req.headers['content-length']
    }, body: Object.assign({}, req.body), resp: data ? Object.assign({ err: 429 }, data) : respCode.DUPLICATE_REQUEST
  });
  if (!data) {
    return res.json(respCode.DUPLICATE_REQUEST);
  }
  return res.json(Object.assign({ err: 429 }, data));

};

