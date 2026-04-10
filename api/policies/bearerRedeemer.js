/**
 * @description policy for agent/atm, who make redeeming cashcode
 * @param req
 * @param res
 * @param next
 * @returns {*}
 */
module.exports = function (req, res, next) {
    let auth = req.headers.authorization || `Bearer ${req.query.token}`;
    if (!auth || !auth.startsWith('Bearer '))
        return res.bearerAuthFail();
    let token = auth.split(' ')[1];
    Token.findOne({ token, client: ['agent', 'bank'] }).then(token => {
        if (!token)
            return res.bearerAuthFail();
        sails.models[token.client].findOne({ id: token.user, status: constant.STATUS.ACTIVE }).then(user => {
            if (!user)
                return res.bearerAuthFail()

            if (!req.info) req.info = {};
            req.info.user = user;
            req.info.client = {
                code: token.client,
                channel: token.channel
            }
            next();
        })
    })
};