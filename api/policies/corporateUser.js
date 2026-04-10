module.exports = function (req, res, next) {
    const { user } = req.info;

    if (!user.type || user.type !== 'corporate') {
        return res.unauthorized(respCode.get(res, respCode.ERR_WRONG_LOGIN));
    }

    next();
};