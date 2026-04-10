/**
 * Core/CaptchaController
 *
 * @description :: Server-side logic for managing Core/captchas
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

module.exports = {
    getCaptcha: async (req, res) => {
        try {
            let { deviceId, type, userAgent } = req.body;

            if ((!deviceId && !userAgent) || !type) return res.badRequest();
            if (!deviceId)
                deviceId = crypto.md5(userAgent);
            
            let captcha = await Captcha.createCaptcha({ deviceId, type });
            res.ok({ data: captcha });
           
        } catch (err) {
            return res.serverError();
        }
    }
};

