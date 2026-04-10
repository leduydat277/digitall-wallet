/**

/**
 * param object data translate
 */
module.exports = function dataExists(message, param) {

    console.log('dataExists:', message)
    // Get access to `req` and `res`
    let req = this.req;
    let res = this.res;
    // let sails = req._sails;

    // Define the status code to send in the response. 
    if (!message) {
        return res.json(respCode.get(res, respCode.EXISTED_DATA));
    }
    return res.json(Object.assign({}, respCode.EXISTED_DATA, { message: sails.__(message, param) }));
};