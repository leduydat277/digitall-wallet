const moment = require('moment');

module.exports = function (req, res, next) {
    let auth = req.headers.authorization || `Bearer ${req.query.token}`;
    if (!auth || !auth.startsWith('Bearer '))
        return res.bearerAuthFail();
    let token = auth.split(' ')[1];
    Token.findOne({ token, client: 'agent' }).then(token => {
        if (!token || !Token.isValidToken(token))
            return res.bearerAuthFail();
        if (moment().diff(moment(token.expiredAt), 'seconds') >= 0) {
            return res.bearerAuthFail();
        }

        Agent.findOne({ id: token.user, status: constant.STATUS.ACTIVE }).then(user => {
            if (!user)
                return res.bearerAuthFail()
            if (['agent', 'agent_merchant'].indexOf(user.type) === -1)
                return res.forbidden()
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