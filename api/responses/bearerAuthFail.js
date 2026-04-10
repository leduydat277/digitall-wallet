module.exports = function (data, options) {
    let req = this.req;
    let res = this.res;
    let sails = req._sails;

    // Set status code
    res.status(200);

    log.logFile('http', 'responseLogger', 'BEARER_AUTH_FAIL', {
        "reqId": req.id,
        "type": "system",
        "category": "outbound",
        "action": req.url,
        "date": new Date().toISOString(),
        "user": {},
        "feature": "debug",
        "message": "Response BEARER_AUTH_FAIL",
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
            'data': data ? Object.assign({ err: 401 }, data) : respCode.BEARER_AUTH_FAIL
        }
    });
    if (!data) {
        data = respCode.BEARER_AUTH_FAIL
    }

    let acceptLanguage = req.headers['accept-language'] || 'en';
    let response = Object.assign({ err: 401 }, data);

    response.message = response.message ? (ErrorMessage?.cache?.[response.message.replace(/ /g, '')]?.['language']?.[acceptLanguage] ?
        ErrorMessage.cache[response.message.replace(/ /g, '')]['language'][acceptLanguage] : response.message) : null

    return res.json(response);
}
