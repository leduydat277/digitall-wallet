
const CryptoJS = require("crypto-js");
const Crypto = require("crypto");
const Base64 = require("crypto-js/enc-base64");
const { crc16 } = require('easy-crc')
const NodeRSA = require('node-rsa');


let crypto = {};

const { CryptoXor } = require('crypto-xor');


crypto.encrypt = (text) => {
    const bufferText = Buffer.from(text, 'utf8');
    text = bufferText.toString('hex');

    const cypherText = CryptoXor.encrypt(text, configEnv.ENCRYPT_KEY);
    return cypherText.toString();
}

crypto.encryptAdvance = (text, key) => {
    const bufferText = Buffer.from(text, 'utf8');
    text = bufferText.toString('hex');

    const cypherText = CryptoXor.encrypt(text, key);
    return cypherText.toString();
}
crypto.decryptAdvance = (text, key) => {
    try {
        const decodedCypher = CryptoXor.decrypt(text, key);

        const convert = (from, to) => str => Buffer.from(str, from).toString(to)
        const hexToUtf8 = convert('hex', 'utf8')
        text = hexToUtf8(decodedCypher);

        return text;
    } catch (er) {
        return text;
    }
}

crypto.decrypt = (text) => {
    try {
        const decodedCypher = CryptoXor.decrypt(text, configEnv.ENCRYPT_KEY);

        const convert = (from, to) => str => Buffer.from(str, from).toString(to)
        const hexToUtf8 = convert('hex', 'utf8')
        text = hexToUtf8(decodedCypher);

        return text;
    } catch (er) {
        return text;
    }
}


crypto.md5 = opts => {
    let { input } = opts;
    let md5 = CryptoJS.MD5(input).toString().toUpperCase();
    return md5;
}

crypto.GenerateSignature = (opts) => {
    let { input, key } = opts;
    // input = CryptoJS.MD5(input).toString().toUpperCase();
    const sign = Crypto.createSign('RSA-SHA256');
    sign.update(input);
    return sign.sign(key, 'base64');
}

crypto.HMACMD5 = (raw) => {
    return CryptoJS.HmacMD5(raw, Config.data.MIDDLEWARE.subConfigs.KEY_ENCRYPT.value).toString().toUpperCase();
}

crypto.CRC16CCITT = (data) => {
    return crc16('CCITT-FALSE', data).toString(16);
}

crypto.SHA256 = (raw) => {
    return Crypto.createHash("sha256")
        .update(raw)
        .digest("hex");;
}

crypto.AES = (raw, key) => {
    try {
        let encryptKey = CryptoJS.enc.Utf8.parse(key);

        let data = CryptoJS.AES.encrypt(raw, encryptKey, { mode: CryptoJS.mode.ECB, padding: CryptoJS.pad.Pkcs7 }).toString()
        // rawData = JSON.parse(rawData);
        return data;
    } catch (e) {
        sails.log(e)
    }
}

crypto.decryptAES = (data, key) => {
    try {
        let decryptKey = CryptoJS.enc.Utf8.parse(key);

        let rawData = CryptoJS.AES.decrypt(data, decryptKey, { mode: CryptoJS.mode.ECB, padding: CryptoJS.pad.Pkcs7 }).toString(CryptoJS.enc.Utf8)
        // rawData = JSON.parse(rawData);
        return rawData;
    } catch (e) {
        sails.log(e)
    }
}

crypto.decryptRSA = (encrypted, privateKey) => {
    let key = new NodeRSA({ b: 512 });
    key.importKey(privateKey, 'private');
    let decrypted = key.decrypt(encrypted, 'utf8');
    return decrypted;
}

crypto.publicEncrypt = (raw, publicKey, padding = 'RSA_NO_PADDING') => {
    let encrypted = Crypto.publicEncrypt({ key: publicKey, padding: Crypto.constants[padding],oaepHash: "sha256"}, Buffer.from(raw, 'utf8'));
    return encrypted.toString('base64')
}

crypto.privateDecrypt = (encrypted, privateKey, padding = 'RSA_NO_PADDING') => {
    let decrypted = Crypto.privateDecrypt({ key: privateKey, padding: Crypto.constants[padding] }, encrypted);
    return decrypted.toString('utf8')
}

crypto.encryptWithHashSecretkey = (text) => {
    const keyHash = Crypto.createHash("sha256").update(configEnv.ENCRYPT_KEY).digest();
    const encKey = keyHash.slice(0, 16);
    const hmacKey = keyHash.slice(16, 32);

    let iv = CryptoJS.lib.WordArray.random(128 / 16).toString();
    let cipher = Crypto.createCipheriv('aes-128-cbc', encKey, iv);
    cipher.setAutoPadding(true);
    let crypted = cipher.update(text, 'utf8', 'base64');
    crypted += cipher.final('base64');

    let ivBuffer = Buffer.from(iv),
        encryptedBuffer = Buffer.from(crypted, 'base64');
    let ivData = Buffer.concat([ivBuffer, encryptedBuffer], ivBuffer.length + encryptedBuffer.length);

    let ivDataSignature = Crypto.createHmac('SHA256', hmacKey).update(ivData).digest();
    let securedData = Buffer.concat([ivData, ivDataSignature], ivData.length + ivDataSignature.length);

    return securedData.toString('base64')
}
crypto.decryptWithHashSecretkey = (encrypted) => {
    const keyHash = Crypto.createHash("sha256").update(configEnv.ENCRYPT_KEY).digest();
    const encKey = keyHash.slice(0, 16);

    let encryptedBuffer = Buffer.from(encrypted, 'base64');
    let ivData = encryptedBuffer.slice(0, -32);

    let ivBytes = ivData.slice(0, 16);
    let data = ivData.slice(16);

    let decipher = Crypto.createDecipheriv('aes-128-cbc', encKey, ivBytes);
    let decrypted = decipher.update(data, 'binary', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
}
crypto.checksumWalletID = (text) => {
    let i
    let Luhn = text
    let sum = 0
    for (i = 0; i < Luhn.length; i++) {
        sum += parseInt(Luhn.substring(i, i + 1))
    }
    let delta = [0, 1, 2, 3, 4, -4, -3, -2, -1, 0]
    for (i = Luhn.length - 1; i >= 0; i -= 2) {
        let deltaIndex = parseInt(Luhn.substring(i, i + 1))
        let deltaValue = delta[deltaIndex]
        sum += deltaValue
    }
    let mod10 = sum % 10
    mod10 = 10 - mod10
    if (mod10 == - 10) {
        mod10 = 0
    }
    return text + mod10
}

module.exports = crypto;
