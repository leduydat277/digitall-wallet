
const moment = require('moment');
module.exports = (req, res, next) => {
    let auth = req.headers.authorization || `Bearer ${req.query.token}`;
    if (!auth || !auth.startsWith('Bearer '))
        return res.view('emailVerifyStatus', {
            data: {
                title: "Email verification fail",
                content: respCode?.CAN_NOT_VERIFICATION_EMAIL?.message || "",
                icon: Config.data.EMAIL_VERIFICATION.subConfigs.ICON_EMAIL_VERIFICATION_FAILED.value
            }
        })

    let token = auth.split(' ')[1];
    Token.findOne({ token, status: Token.STATUS.VERIFY_EMAIL }).then(token => {
        if (!token) {
            return res.view('emailVerifyStatus', {
                data: {
                    title: "Email verification fail",
                    content: respCode?.CAN_NOT_VERIFICATION_EMAIL?.message || "",
                    icon: Config.data.EMAIL_VERIFICATION.subConfigs.ICON_EMAIL_VERIFICATION_FAILED.value
                }
            })
        }
        if (moment().diff(moment(token.expiredAt), 'seconds') >= 0) {
            return res.view('emailVerifyStatus', {
                data: {
                    title: "Email verification fail",
                    content: respCode?.CAN_NOT_VERIFICATION_EMAIL?.message || "",
                    icon: Config.data.EMAIL_VERIFICATION.subConfigs.ICON_EMAIL_VERIFICATION_FAILED.value
                }
            })
        }
        sails.models[token.client].findOne({ id: token.user, status: [constant.STATUS.INIT, constant.STATUS.PENDING] }).then(user => {
            if (!user)
                return res.view('emailVerifyStatus', {
                    data: {
                        title: "Email verification fail",
                        content: respCode?.CAN_NOT_VERIFICATION_EMAIL?.message || "",
                        icon: Config.data.EMAIL_VERIFICATION.subConfigs.ICON_EMAIL_VERIFICATION_FAILED.value
                    }
                })
            if (!req.info) req.info = {};
            req.info.user = user;
            req.info.token = token
            req.info.client = {
                code: token.client,
                channel: token.channel
            };
            req.body = req.body || {};
            req.body.url = req.url;
            next();
        })
    })
}