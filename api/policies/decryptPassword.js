module.exports = function (req, res, next) {
    const pwdNames = ['password', 'PIN', 'reNewPass', 'mpin', 'oldCode', 'newCode', 'securityQuestions', 'code'];
    try {
        for (let pwd of pwdNames) {
            let encrypted = req.body[pwd];
            if (encrypted && req.body.isSecure) {
                if (pwd == 'securityQuestions') {
                    let copiedSq = [];
                    try {
                        copiedSq = JSON.parse(req.body['securityQuestions'])
                    } catch (e) {
                        copiedSq = req.body['securityQuestions']
                    }

                    for (const sq of copiedSq) {
                        sq.answer = crypto.privateDecrypt(Buffer.from(sq.answer, "base64"), configEnv.RSA_PRIVATE_KEY, 'RSA_PKCS1_PADDING');
                    }
                    req.body['securityQuestions'] = copiedSq
                } else
                    req.body[pwd] = crypto.privateDecrypt(Buffer.from(encrypted, "base64"), configEnv.RSA_PRIVATE_KEY, 'RSA_PKCS1_PADDING');
            }
        }

        next();
    } catch (e) {
        log.logFile('decryptPassword', 'decrypt', 'ERROR', { obj: req.body, errorMsg: e.stack });
        res.badRequest({ message: "Unable to decrypt data" });
    }
};