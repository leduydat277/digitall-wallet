const CryptoJS = require("crypto-js");

// The signature String will be encrypted by HMACSHA1 with the secret key(that is generated in the admin portal for each merchant) and hashedString
// All the input parameters (not signature), which are post by merchant, are sorted A-Z to be hashedString

module.exports = function (req, res, next) {
    try {
        const { client, user } = req.info, { SIGNATURE } = req.body;
        let objectConcat = {};
        if (!user || !user.encryptionKey) {
            return res.error(respCode.ENCRYPTION_KEY_INVALID);
        }
        if (!SIGNATURE) {
            return res.error(respCode.SIGNATURE_INVALID);
        }
        objectConcat = { ...req.body }
        delete objectConcat.SIGNATURE;
        delete objectConcat.deviceId;
        delete objectConcat.ip;
        delete objectConcat.url;
        const concatenatedString = getConcatStringByObject(objectConcat);
        console.log(concatenatedString)

        // for api merchant request hosted form encryptionKey is encryptionKey of merchant
        let encryptionKey = user.encryptionKey
        // Hash the concatenated string
        const encryptedString = CryptoJS
            .HmacSHA1(concatenatedString, encryptionKey)
            .toString()
            .toUpperCase()

        // Compare the encrypted string
        if (SIGNATURE !== encryptedString) {
            return res.error(respCode.SIGNATURE_INVALID);
        }
        return next();
    } catch (error) {
        return res.error(respCode.ERROR_WHEN_CHECK_SIGNATURE);
    }
};

function getConcatStringByObject(obj) {
    let concatenatedString = "";
    let sorted = Object.entries(obj)
        .sort((a, b) => a[0].localeCompare(b[0]))
        .reduce((acc, [key, val]) => ({ ...acc, [key]: val }), {});
    Object.keys(sorted).forEach(function (key, idx) {
        if (idx !== 0) {
            concatenatedString += "&";
        }
        concatenatedString += `${key}=${obj[key]}`;
    });
    return concatenatedString;
}
