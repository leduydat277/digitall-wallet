const moment = require('moment');

module.exports = async (req, res, next) => {
    try {
        const { deviceId, captcha, phone, captchaId } = req.body;

        if (!deviceId || !phone || !captcha || !captchaId) {
            return res.invalidParams();
        }

        const allowedEnvironments = ['DEV', 'LOCAL', 'SIT', 'UAT'].map(env => constant.ENV[env]);
        const isDefaultCaptchaAllowed = allowedEnvironments.includes(process.env.NODE_ENV)
            && Config?.data?.CAPTCHA_SETTING?.subConfigs?.APPROVE_DEFAULT_CAPTCHA?.value;

        if (isDefaultCaptchaAllowed) {
            const defaultCaptcha = Config?.data?.CAPTCHA_SETTING?.subConfigs?.DEFAULT_CAPTCHA?.value;
            if (captcha.toString().toLowerCase() === defaultCaptcha) {
                await Captcha.delete({ id: captchaId });
                return next();
            }
        }

        const captchaRecord = await Captcha.findOne({ id: captchaId });

        if (captchaRecord) {
            if (captchaRecord.value === captcha.toString().toLowerCase()) {
                if (moment().isAfter(moment(captchaRecord.expiredAt))) {
                    await Captcha.delete({ id: captchaId });
                    return res.error(respCode.get(res, respCode.ERR_CAPTCHA_EXPIRED));
                }
                await Captcha.delete({ id: captchaId });
                return next();
            }
        }

        await Captcha.delete({ id: captchaId });
        return res.error(respCode.get(res, respCode.ERR_WRONG_CAPTCHA));
    } catch (err) {
        log.logFile('Policy', 'verifyCaptcha', err);
        return res.serverError();
    }
};
