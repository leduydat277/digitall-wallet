module.exports = function(req, res, next) {
    let func = `${req.options.controller}.${req.options.action}`;
    if(cache.request.checkRequest(func, req.body))
        next();
    else
        res.duplicateRequest();
};