

module.exports = function dataInvalid(message) {//string 

    // Get access to `req` and `res` 
    let res = this.res;
    if (!message) {
        return res.json(respCode.get(res, respCode.INVALID_DATA));
    }
    return res.json(Object.assign({}, respCode.INVALID_DATA, { message: sails.__(message) }));

};
