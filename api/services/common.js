let path = require('path');
let moment = require('moment');
const _ = require('lodash');
const crypto = require('./crypto.js');
const CryptoJS = require("crypto-js");
const request = require('request');
let uuid = require('uuid');

const RandExp = require('randexp');
let geoip = require('geoip-lite');
let expr = require('expression-eval');
const MMNRC = require('./validateNrcMm.js');
let xlsx = require('node-xlsx');
const fs = require('fs');
const { exec } = require("child_process");
const respCode = require('./respCode.js');
const minioService = require('./minioService.js');
const awsS3 = require('./awsS3.js');
const ObjectId = require('mongodb').ObjectId;

let common = {};

common.lastFour = (data) => {
    const last4Digits = data.slice(-4);
    return last4Digits.padStart(data.length, '*');
};

common.getDateTimeFormat = (date, startOrEnd) => {
    if (startOrEnd == 'start') {
        return new Date(moment(date).startOf('day').format());
    } else {
        return new Date(moment(date).endOf('day').format());
    }
};
common.weekOfMonth = (input = moment()) => {
    const firstDayOfMonth = input.clone().startOf('month');
    const firstDayOfWeek = firstDayOfMonth.clone().startOf('week');

    const offset = firstDayOfMonth.diff(firstDayOfWeek, 'days');

    return Math.ceil((input.date() + offset) / 7);
}
common.validateEmail = (email) => {
    return !!(/^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/.test(email));
};
common.getDateFromExcel = (number) => {
    let newDate = '';
    try {
        if (!isNaN(Number(number))) {
            let utc_value = Math.floor(number - 25569) * 86400;
            let date_info = new Date(utc_value * 1000);
            let month = parseInt(date_info.getMonth()) + 1;
            newDate = date_info.getFullYear() + "-" + month + "-" + date_info.getDate();
            return newDate;
        } else {
            return number;
        }
    } catch (err) {
        return newDate
    }
};



common.validateFormatFileAdmin = (file, regex) => {
    try {
        if (regex) {
            return regex.includes(file)
        }
        else {
            return true;
        }

    } catch (err) {
        return false;
    }
};
common.validateFileImage = (file) => {
    try {
        let reg = new RegExp(Config.data.FILE_UPLOAD_SETTING.subConfigs.FORMAT_FILE_IMAGE.value);
        return reg.test(file.name)
    } catch (err) {
        return (/\.(gif|jpg|jpeg|tiff|png)$/i).test(file.name)
    }
};
common.validateNameImage = (file) => {
    try {
        let reg = new RegExp(Config.data.FILE_UPLOAD_SETTING.subConfigs.FORMAT_FILE_IMAGE.value);
        return reg.test(file)
    } catch (err) {
        return (/\.(gif|jpg|jpeg|tiff|png)$/i).test(file)
    }
};
common.validateFileData = (file) => {
    try {
        return file.name.match(Config.data.FILE_UPLOAD_SETTING.subConfigs.FORMAT_FILE_DATA.value);
    } catch (err) {
        return (/.*\.(xlsx|xls|csv)/g).test(file.name)
    }
};

common.validateMultipleFile = (file) => {
    try {
        const allowedExtensions = Config.data.FILE_UPLOAD_SETTING.subConfigs?.FORMAT_FILE_MULTIPLE?.value?.allowedExtensions || constant.ALLOW_FILE_UPLOAD.NAME;
        const allowedMimeTypes = Config.data.FILE_UPLOAD_SETTING.subConfigs.FORMAT_FILE_MULTIPLE?.value?.allowedMimeTypes || constant.ALLOW_FILE_UPLOAD.MIME_TYPE;
        const fileName = '.' + file?.name?.split('.').pop().toLowerCase();

        return (allowedExtensions.includes(fileName) && allowedMimeTypes.includes(file.mimetype));
    } catch (err) {
        return false
    }
}

common.copyImage = async (file, bucketName, model, nameImage) => {
    let storageProvider = Config.data.AMAZONE_S3.subConfigs.STORAGE_SERVICE.value;
    const storageService = storageProvider === 'minio' ? minioService : awsS3;
    let srcBucket, destBucket, name, dataCopy = {};
    if (model) {
        model = model.toString().toLowerCase();
    }
    name = nameImage
        ? `${nameImage}_${uuid.v4()}${getExtension(file)}`
        : `${uuid.v4()}${getTypeImage(file.mimetype)}`;
    name = model ? model + '/' + name : name;
    srcBucket = bucketName || Config.data.AMAZONE_S3.subConfigs.BUCKET_TMP.value;
    destBucket = Config.data.AMAZONE_S3.subConfigs[`${storageProvider.toUpperCase()}_BUCKET_NAME`].value;
    dataCopy.params = {
        CopySource: `${srcBucket}/${file}`,
        Bucket: destBucket,
        Key: name,
        ACL: 'public-read',
    };
    let rs = await storageService.copyFile(dataCopy);
    if (!rs) return '';
    return name;
};

common.uploadImage = async (file, bucketName, model) => {
    try {
        if(!file) return false;
        let storageProvider = Config.data.AMAZONE_S3.subConfigs.STORAGE_SERVICE.value;
        const storageService = storageProvider === 'minio' ? minioService : awsS3;
        if (model) {
            model = model.toString().toLowerCase();
        }
        let fileName = model ? (model + '/' + `${uuid.v4()}${getTypeImage(file.mimetype)}`) : `${uuid.v4()}${getTypeImage(file.mimetype)}`;

        const bucketPrimary = Config.data.AMAZONE_S3.subConfigs[`${storageProvider.toUpperCase()}_BUCKET_NAME`].value;
        const bucketUpload = Config.data.AMAZONE_S3.subConfigs[`${storageProvider.toUpperCase()}_BUCKET_NAME_UPLOAD`].value;

        let dataUpload = {}
        bucketName = bucketName || bucketUpload;
        if (!bucketName.includes(bucketPrimary)) {
            fileName = bucketName + '/' + fileName;
            bucketName = bucketPrimary;
        }
        else if(bucketName.includes("/")){
            let pathBucket = bucketName.split("/") || [];
            bucketName = pathBucket[0];
            fileName = pathBucket.slice(1).join('/') + '/' + fileName;
        }
        const tempFilePath = path.join(__dirname, `../../${fileName}`);
        dataUpload.params = {
            Bucket: bucketName,
            Key: fileName,
            Body: file.data,
            ContentType: file.mimetype,
            ACL: 'public-read'
        };
        if (storageProvider == 'minio') {
            dataUpload.params.filePath = tempFilePath;
            const dir = path.dirname(tempFilePath);
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }
            fs.writeFileSync(tempFilePath, file.data);
        }
        try {
            let result = await storageService.uploadFile(dataUpload);
            if(storageProvider == 'minio') fs.unlinkSync(tempFilePath);
            return result;
        } catch (err) {
            if(storageProvider == 'minio') fs.unlinkSync(tempFilePath);
            throw new Error(err.stack);
        }
    } catch (err) {
        log.logFile('common', 'common.uploadImage', err.stack)
        return false;
    }
};

common.validateMail = (email) => {
    let re = /^(([^<>()\[\]\\.,;:\s@"]+(\.[^<>()\[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/;
    return re.test(String(email).toLowerCase());

};

common.validateName = (name) => {
    let letters = /^[a-z][a-z\s]*$/;
    return letters.test(String(name).toLowerCase());
};

common.validateNRIC = (nric) => {
    try {
        let nrc = MMNRC(nric, (Config.data.NRIC.subConfigs.REGX_TOWNSHIP || {}).value);
        return true
    } catch (e) {
        console.log(e.message);
        return false
    }
};

common.changeFormatNric = (data) => {
    let nric = {};
    try {
        nric.code = data.split("/")[0];
        nric.name = data.substring(data.lastIndexOf("/") + 1, data.lastIndexOf("("));
        nric.type = data.substring(data.lastIndexOf("(") + 1, data.lastIndexOf(")"));
        nric.number = data.split(")")[1];
        nric.number = nric.number ? (nric.number).toString() : nric.number;
        nric.code = Number(nric.code);

        return nric;
    } catch (err) {
        sails.log('common.changeFormatNric', data, err.stack);
        log.logFile('common.changeFormatNric', data, err.stack);
        return nric;

    }
};

common.validateKycType = (data) => {
    try {
        let type = false;
        constant.KYC_TYPE_LIST.forEach(item => {
            if (item.name.toLowerCase() == data.toLowerCase()) {
                type = item.key;
            }
        });
        return type;

    } catch (err) {
        return false;

    }
};
common.validateCountryCode = (data) => {
    try {
        let type = false;
        constant.COUNTRY_CODES.forEach(item => {
            if (item.Code.toLowerCase() == data.toLowerCase()) {
                type = item.Code;
            }
        });
        return type;

    } catch (err) {
        return false;

    }
};

common.uploadFile = async (file, bucketName, fileName, binaryData, type, isPrivated) => {
    try {
        const storageProvider  = Config.data.AMAZONE_S3.subConfigs.STORAGE_SERVICE.value;
        const storageService = storageProvider === 'minio' ? minioService : awsS3;
        const bucketBath = Config.data.AMAZONE_S3.subConfigs.BUCKET_BATCH.value;
        const bucketPrimary = Config.data.AMAZONE_S3.subConfigs[`${storageProvider.toUpperCase()}_BUCKET_NAME`].value;

        if (!file && !binaryData) {
            throw new Error('No file or binary data provided');
        }

        fileName = fileName || `${uuid.v4()}${getExtension(file.name)}`;
        bucketName = bucketName || bucketBath;
        if (!bucketName.includes(bucketPrimary)) {
            fileName = bucketName + '/' + fileName;
            bucketName = bucketPrimary;
        }
        else if(bucketName.includes("/")){
            let pathBucket = bucketName.split("/") || [];
            bucketName = pathBucket[0];
            fileName = pathBucket.slice(1).join('/') + '/' + fileName;
        }
        const tempFilePath = path.join(__dirname, `../../${fileName}`);
        let dataUpload = {};
        let fileData = binaryData || file.data;
        const params = {
            Bucket: bucketName,
            Key: fileName,
            Body: fileData,
            ContentType: type || file.mimetype,
            ACL: !isPrivated ? 'public-read' : 'private'
        };
        dataUpload.params = params;
        if (storageProvider  === 'minio') {
            dataUpload.filePath = tempFilePath;
            const dir = path.dirname(tempFilePath);
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }
            fs.writeFileSync(tempFilePath, fileData);
        }
        try {
            let result = await storageService.uploadFile(dataUpload);
            if(storageProvider == 'minio') fs.unlinkSync(tempFilePath);
            return result;
        } catch (err) {
            if(storageProvider == 'minio') fs.unlinkSync(tempFilePath);
            throw new Error(err.stack);
        }
    } catch (error) {
        console.log(error);
        throw error;
    }
};

common.encodeBase64 = (data) => {
    return Buffer.from(data).toString('base64');
};

common.capitalizeFirstLetter = (string) => {
    if (string) {
        return string.charAt(0).toUpperCase() + string.slice(1);
    }

};

common.getAddress = (lat, long, clientIp) => {
    return new Promise((resolve, reject) => {
        if (lat && long) {
            let option = {
                url: Config.data.GOOGLE_MAP.subConfigs.LINK.value + 'latlng=' + lat + ',' + long + '&key=' + Config.data.GOOGLE_MAP.subConfigs.MAP_KEY.value,
                timeout: constant.REQUEST_TIMEOUT
            };
            request(option, (err, response, body) => {
                log.logFile('common', 'getAddress', err);
                if (err) return resolve();
                body = JSON.parse(body);
                if (body && body.results.length > 0) {
                    return resolve(body.results[0].formatted_address);
                }
                else {

                    return resolve()
                }
            })
        }
        else if (clientIp) {
            try {
                let geo = geoip.lookup(clientIp);
                if (geo) {
                    return resolve(geo.city);
                }
                else {
                    return resolve()

                }
            } catch (err) {
                return resolve()

            }
        }
        else {
            return resolve()
        }
    })
};
common.validateBirth = (data) => {
    let date = new Date(data);
    if (date == 'Invalid Date') {
        return false;

    }
    let dis = moment().diff(date, 'years');
    let t = _.isNumber(dis);
    return !(!(_.isNumber(dis)) || dis > Config.data.USER_INFO.subConfigs.MAX_AGE.value || dis < Config.data.USER_INFO.subConfigs.MIN_AGE.value);
};

common.removeSpecialCharacters = (raw) => {
    if (!raw) return raw || '';
    return raw.replace(/[^a-z0-9]/g, '');
};

common.validatePhoneNumber = (phoneNumber) => {
    const regex = /^(09)([0-9]{7,9})$/;
    let check = regex.test(phoneNumber);
    return !!(check);
};


common.validateInput = (input, regex) => {
    let re = new RegExp(regex, 'g');
    let result = re.test(input);
    return !!result;
};

common.validateDatatype = (value, typeMask) => {
    switch (typeMask) {
        case 'number':
            return !isNaN(value);
        case 'integer':
            return !isNaN(value) && parseInt(value) === Number(value);
        case 'float':
        case 'double':
            return !isNaN(value) && parseFloat(value) === Number(value);
        case 'boolean':
            return value === 'true' || value === 'false' || typeof value === 'boolean';
        case 'string':
            return typeof value === 'string';
        case 'array':
            return Array.isArray(value);
        case 'json':
            return typeof value === 'object';
        case 'datetime':
            return moment(value).isValid()

    }
};



common.randomNumber = (min, max) => {
    return Math.floor(Math.random() * (max - min)) + min;
};

common.standardizedPhone = (phoneNumber) => {
    if (!phoneNumber) return phoneNumber;
    phoneNumber = phoneNumber.replace(/ /g, '');
    phoneNumber = phoneNumber.replace(/\+84|\+51/g, '0');
    return phoneNumber;
};

common.GPSdistance = (lat1, lon1, lat2, lon2) => {
    let radlat1 = Math.PI * lat1 / 180;
    let radlat2 = Math.PI * lat2 / 180;
    let theta = lon1 - lon2;
    let radtheta = Math.PI * theta / 180;
    let dist = Math.sin(radlat1) * Math.sin(radlat2) + Math.cos(radlat1) * Math.cos(radlat2) * Math.cos(radtheta);
    dist = Math.acos(dist);
    dist = dist * 180 / Math.PI;
    dist = dist * 60 * 1.1515;
    dist = dist * 1.609344;
    return dist; //kilometer
};


common.getTemplateFolder = () => {
    return path.join(__dirname, `../../ reportTemplates`);
};

common.calculateDayShift = (time) => {
    let hour = time.getHours();
    if (hour < 7) return 'unknown';
    if (hour <= 12) return 'morning';
    if (hour <= 17) return 'afternoon';
    if (hour <= 22) return 'evening';
    return 'unknown';
};

common.multiplyBy10Factor = (x, y) => {
    if (y == 0 || !y) return x;

    let digitMask = Math.abs(y);
    while (digitMask-- > 0) x *= Math.pow(10, y < 0 ? -1 : 1);
    return x;
};

/**** For Engine
        * @author  Dev01
        * @function: common.roundMoney
        * @creator  : Dev01: init function
      * @editor3 : Dev01: add definition digit (14/4/2020)

     */
common.roundMoney = (money, digit) => {
    if (money == 0 || !money) return 0;
    let sign = money / Math.abs(money);
    if (digit == 0 || !digit) return sign * Math.floor(Math.abs(money));
    let digitMask = Math.abs(digit);
    while (digitMask-- > 0) money *= Math.pow(10, digit < 0 ? -1 : 1);
    let result = Number((sign * Math.floor(money * sign) / Math.pow(10, digit)).toFixed(Math.max(0, digit)));
    return result;
};

common.roundMoneyUp = (money, digit) => {
    if (money == 0 || !money) return 0;
    let sign = money / Math.abs(money);
    if (digit == 0 || !digit) return sign * Math.floor(Math.abs(money));
    let digitMask = Math.abs(digit);
    while (digitMask-- > 0) money *= Math.pow(10, digit < 0 ? -1 : 1);
    let result = Number((sign * Math.round(money * sign) / Math.pow(10, digit)).toFixed(Math.max(0, digit)));
    return result;
};

common.roundMoneyDown = (money, digit) => {
    if (money == 0 || !money) return 0;
    let sign = money / Math.abs(money);
    if (digit == 0 || !digit) return sign * Math.floor(Math.abs(money));
    let digitMask = Math.abs(digit);
    while (digitMask-- > 0) money *= Math.pow(10, digit < 0 ? -1 : 1);
    let result = Number((sign * Math.floor(money * sign) / Math.pow(10, digit)).toFixed(Math.max(0, digit)));
    return result;
};

/**
 * valid in 10 years
 * @param {} model
 * @param {*} length
 */

common.createCode = (model, length) => {
    const CHARACTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let prefix = CHARACTERS.charAt(Math.random() * (CHARACTERS.length - 1)) +
        CHARACTERS.charAt(Math.random() * (CHARACTERS.length - 1)) +
        CHARACTERS.charAt(Math.random() * (CHARACTERS.length - 1));
    let dateFactor = ('000000000000' + (moment().diff(moment(new Date(2018, 0, 0, 0, 0, 0, 0)), 'miliseconds'))).slice(-((length || 15) - 3));
    return prefix + dateFactor;

};

common.createDigitsCode = (model, length) => {
    let dateFactor = ('000' + (moment().diff(moment(new Date(2018, 0, 0, 0, 0, 0, 0)), 'milliseconds'))).slice(-((length || 15)));
    return '' + dateFactor;
};
common.createCriteria = (raw, expiredInSeconds) => {
    let md5 = crypto.createHash('md5').update(raw).digest("hex");
    return { criteria: md5, expired: moment().add(expiredInSeconds, 'seconds') };
};
//create code for phone user for register user
common.createCodeMixData = (data, model) => {
    model = model.toUpperCase();
    let length = (Config.data['LEN_CODE'] && Config.data['LEN_CODE'].subConfigs && Config.data['LEN_CODE'].subConfigs[model]) ? Config.data['LEN_CODE'].subConfigs[model].value : constant.CONFIG_FORMAT_CODE[`LEN_${model}`];
    let prefix = (Config.data['LEN_CODE'] && Config.data['LEN_CODE'].subConfigs && Config.data['LEN_CODE'].subConfigs[`PREFIX_${model}`]) ? Config.data['LEN_CODE'].subConfigs[`PREFIX_${model}`].value : constant.CONFIG_FORMAT_CODE[`PREFIX_${model}`];
    prefix = prefix ? prefix.toString() : "";
    let lengthRadom = length - data.length - prefix.length;
    let str = common.createDigitsCode('', lengthRadom);
    data = prefix + data.toString();
    let code = "";
    if (str) {
        for (let i = 1; i <= str.length; i++) {
            code += (data.substring(i, i - 1) + str.substring(i, i - 1));
        }
        code = code + data.substring(str.length, data.length);
    }
    return code;
}

common.createReferralCode = async (format, client) => {
    try {
        if (!format || !common.validateInput(format, '^[X,x,0,!]*$'))
            return '';

        let stringToRegex = (raw) => {
            let startChar = raw.charAt(0);
            switch (startChar) {
                case 'X':
                    return `[A-Z]{${sub.length}}`;
                case 'x':
                    return `[a-z]{${sub.length}}`;
                case '0':
                    return `[0-9]{${sub.length}}`;
                case '!':
                    return `[~,!,@,#,$,%,^,&,*,(,),-,=,+,<,>,?,]{${sub.length}}`
            }
            return '';
        };

        //split format
        let regex = '';
        let startChar = format.charAt(0), sub = '';
        let index = 0;
        do {
            let checkChar = format.charAt(index);
            if (checkChar == startChar)
                sub += checkChar;
            else {
                regex += stringToRegex(sub);

                sub = '' + checkChar;
                startChar = checkChar;
            }

            index++;
        }
        while (index < format.length);

        if (sub) regex += stringToRegex(sub);

        let prefix = new RandExp(regex).gen();
        return prefix + (await sails.models[client].count({ referralCode: { contains: prefix } }));
    } catch (err) {
        log.logFile('common.createReferralCode', err.stack);
        return ''
    }
}


/**
 * abcAbcDef => Abc Abc Def
 * @param {*} name
 */
common.splitFuncName = (name) => {
    let words = [];
    let length = name.length, offset = 0;
    for (let i = 0; i < length; i++) {
        if (name.charCodeAt(i) < 97) {
            words.push(name.substring(offset, i));
            offset = i;
        }
    }

    if (offset < i)
        words.push(name.substring(offset, i));
    if (words.length && words[0].charCodeAt(0) >= 97) {
        words[0] = words[0].replace(words[0].substring(0, 1), String.fromCharCode(words[0].charCodeAt(0) - 32));
    }

    return words.join(' ');
};

common.filterPublicFields = (model, obj, isArray = false, setPublicFields) => {
    if (obj === null || obj === undefined) return obj;
    let publicFields = sails.models[model.toLowerCase()][setPublicFields || 'PUBLIC_FIELDS'];

    if (!isArray && publicFields.length > 0) {
        let result = {};
        publicFields.forEach(field => {
            result[field] = obj[field];
        });

        return result;
    }
    let results = [];
    obj.forEach(ele => {
        let r = {};
        publicFields.forEach(field => {
            r[field] = ele[field];
        });
        results.push(r);
    });

    return results;
};

common.castData = (value, type) => {
    try {
        switch (type) {
            case 'boolean':
                return value == 'true' || value == true ? true : false;
            case 'number':
                return Number(value);
            case 'float':
            case 'double':
                return parseFloat(value);
            case 'integer':
                return parseInt(value);
            case 'array':
                return typeof value == "string" ? JSON.parse(value) : (Array.isArray(value) ? value : null);
            default:
                return value;
        }
    } catch (err) {
        log.logFile('Config', 'err' + value, err.stack, value);
        return null;
    }
};

common.getField = (obj, field, datatype) => {
    let nestedFields = field.split('.');
    let source = obj;
    while (nestedFields.length > 1) {
        let parentField = nestedFields.shift();
        source[parentField] = source[parentField] || {};//assign if existed
        source = source[parentField];
    }
    let leafField = nestedFields.shift();
    return common.castData(source[leafField], datatype);
};

let filterObjectFields = (obj, publicFields) => {
    let result = {};
    publicFields.forEach(field => {
        let nestedFields = field.split('.');
        let target = result, source = obj;
        while (nestedFields.length > 1) {
            let parentField = nestedFields.shift();
            source[parentField] = source[parentField] || {};//assign if existed
            source = source[parentField];
            target[parentField] = target[parentField] || {};//init if not existed
            target = target[parentField];
        }
        let leafField = nestedFields.shift();
        target[leafField] = source[leafField];
    });
    return result;
};
common.filterDataPublicFields = (obj, isArray = false, setPublicFields) => {
    if (obj === null || obj === undefined) return obj;
    let publicFields = setPublicFields;
    if (!isArray) {
        let result = filterObjectFields(obj, publicFields);
        return result;
    }

    let results = [];
    obj.forEach(ele => {
        let r = filterObjectFields(ele, publicFields);
        results.push(r);
    });

    return results;
};

/**
 * return original field name of external system
 * @param dataObject
 * @param mappingFields
 * @returns {Function|*}
 */
/**
       * @author  Dev01
       * @function: mapExternalFields
       * @creator  : Dev01: init function
       * @editor1 : mapExternalFields: edit return dataObject;
    */

common.mapExternalFields = (dataObject, mappingFields) => {
    if (!mappingFields) return dataObject;
    let mappedFields = mappingFields;
    Object.keys(mappedFields).forEach(field => {
        let value = dataObject[field];
        delete dataObject[field];
        dataObject[mappedFields[field]] = value;
    });

    return dataObject;
};
common.getByExternalFields = (dataObject, mappingFields) => {
    if (!mappingFields) return dataObject;
    let mappedFields = mappingFields;
    let result = {};
    Object.keys(mappedFields).forEach(field => {
        let value;
        if (field.includes(".")) value = dataObject[field.split(".")[0]]?.[field.split(".")[1]];
        else value = dataObject[field];
        delete dataObject[field];
        result[mappedFields[field]] = value;
    });

    return result;
};

common.randomString = (length) => {
    return Math.random().toString(36).slice(-Math.max(10, length));
};

common.randomFormattedString = (format) => {
    //check format
    if ((sails.config.environment === constant.ENV.DEV || sails.config.environment === constant.ENV.SIT || sails.config.environment === constant.ENV.MOCHA || sails.config.environment === constant.ENV.LOCAL) && Config.data.CASHCODE.subConfigs.CASHCODE_DEFAULT) {
        return Config.data.CASHCODE.subConfigs.CASHCODE_DEFAULT.value;
    } else {
        if (!format || !common.validateInput(format, '^[X,x,0,!]*$'))
            return null;

        let stringToRegex = (raw) => {
            let startChar = raw.charAt(0);
            switch (startChar) {
                case 'X':
                    return `[A-Z]{${sub.length}}`;
                case 'x':
                    return `[a-z]{${sub.length}}`;
                    break;
                case '0':
                    return `[0-9]{${sub.length}}`;
                    break;
                case '!':
                    return `[~,!,@,#,$,%,^,&,*,(,),-,=,+,<,>,?,]{${sub.length}}`
            }
            return '';
        };

        //split format
        let regex = '';
        let startChar = format.charAt(0), sub = '';
        let index = 0;
        do {
            let checkChar = format.charAt(index);
            if (checkChar == startChar)
                sub += checkChar;
            else {
                regex += stringToRegex(sub);

                sub = '' + checkChar;
                startChar = checkChar;
            }

            index++;
        }
        while (index < format.length);

        if (sub) regex += stringToRegex(sub);

        return new RandExp(regex).gen()
    }


};

common.validURL = (str) => {
    let pattern = new RegExp('^(https?:\\/\\/)?' + // protocol
        '((([a-z\\d]([a-z\\d-]*[a-z\\d])*)\\.)+[a-z]{2,}|' + // domain name
        '((\\d{1,3}\\.){3}\\d{1,3}))' + // OR ip (v4) address
        '(\\:\\d+)?(\\/[-a-z\\d%_.~+]*)*' + // port and path
        '(\\?[;&a-z\\d%_.~+=-]*)?' + // query string
        '(\\#[-a-z\\d_]*)?$', 'i'); // fragment locator
    return !!pattern.test(str);
};

common.createQRCode = async (user, sub_user, client) => {
    // return new Promise((resolve, reject) => {
    try {
        if (client == 'agent') {
            let qrdata = '000202';
            qrdata = qrdata + `51${user.length}${user}`;
            return ({
                err: 0,
                data: qrdata
            })
        } else if (client == 'customer') {
            let qrdata = '000203';
            qrdata = qrdata + `51${user.length}${user}`;
            return ({
                err: 0,
                data: qrdata
            })
        } else if (client == 'corporate') {
            let qrdata = '000204';
            qrdata = qrdata + `51${user.length}${user}`;
            return ({
                err: 0,
                data: qrdata
            })
        } else if (client == 'merchant') {
            let sub_merchant = sub_user;
            let merchant = user;
            let qrdata = `000201`; // Payload Format  Indicator
            qrdata = qrdata + `010211`; // Point of Initiation Method  QR tĩnh dùng chung cho từng giao dịch
            let sub_merchant_code = "";
            if (sub_merchant) {
                sub_merchant_code = sub_merchant.code;
                // accquirer Id
            }
            if (merchant.acquirer && merchant.acquirer.id) {
                let acquirerId = `00${pad(merchant.acquirer.id.length)}${merchant.acquirer.id}01${merchant.acquirer.code.length}${merchant.acquirer.code}`;
                qrdata += `50${pad(acquirerId.length)}${acquirerId}`;
            }

            let merchantAndSubMerchantId = `${merchant.code}${sub_merchant_code}`; // merchant and submerchant
            let merchantAccountInfo = `00${merchant.id.length}${merchant.id}01${merchantAndSubMerchantId.length}${merchantAndSubMerchantId}`;
            qrdata += `51${merchantAccountInfo.length}${merchantAccountInfo}`;

            // qrdata += `5204${merchant.mcc.code}`

            // qrdata += `5303${merchant.currency}`;//neu ho tro multi currency thi sao ???
            let countryCode = merchant.country && merchant.country.code ? merchant.country.code : "MM";
            qrdata += `5802${countryCode}`;

            qrdata += `59${pad(merchant.regName.length)}${merchant.regName}`;

            let provinceName = merchant.province && merchant.province.name ? merchant.province.name : "pvn";
            qrdata += `60${pad(provinceName.length)}${provinceName}`;

            if (user.shopId) {
                let formatAdditional = `${constant.FORMAT_QR.STORE_LABEL}${pad(user.shopId.length)}${user.shopId}`;
                qrdata += `${constant.FORMAT_QR.ADDITIONAL_DATA}${pad(formatAdditional.length)}${formatAdditional}`;

            }

            let merchantInfo = `0002${merchant.lang}01${pad(merchant.regName.length)}${merchant.regName}`;
            qrdata += `64${pad(merchantInfo.length)}${merchantInfo}`;

            let crc = crypto.CRC16CCITT(qrdata);
            qrdata += `63${pad(crc.length)}${crc}`;


            return ({
                err: 0,
                data: qrdata
            })
        }
        else {
            return ({})

        }
    } catch (err) {
        log.logFile('common.createQRCode', err.stack);
        return ({})

    }

    // })
};



function pad(d) {
    return (d < 10) ? '0' + d.toString() : d.toString();
}


common.readQRCode = (qrInfo) => {

    let value = '';
    let merchant = {};
    let sub_merchant = {
        acquirer: {}
    };
    let payloadFormat = '';
    let initiationMethod = '';
    let type = '';
    let length = 0;
    while (qrInfo.length > 0) {
        value = qrInfo.substr(0, 2);
        switch (value) {
            case '00':
                let payloadFormat = qrInfo.substr(0, 6);
                qrInfo = qrInfo.substr(6);
                break;
            case "01":
                let initiationMethod = qrInfo.substr(0, 6);
                qrInfo = qrInfo.substr(6);
                break;
            case "50":
                qrInfo = qrInfo.substr(2); // bo 50
                length = Number(qrInfo.substr(0, 2)); // lấy độ dài
                qrInfo = qrInfo.substr(2); // bỏ độ dài
                let acquirerId = qrInfo.substr(0, length);
                type = acquirerId.substr(2);
                if (type == "00") {
                    qrInfo = qrInfo.substr(2); // bỏ độ dài
                    length = Number(acquirerId.substr(0, 2));
                    acquirerId = acquirerId.substr(2);
                    sub_merchant.acquirer.id = acquirerId.substr(0, length);
                    acquirerId = acquirerId.substr(length);
                }
                acquirerId = acquirerId.substr(2);
                length = Number(acquirerId.substr(0, 2));
                acquirerId = acquirerId.substr(2);
                sub_merchant.acquirer.code = acquirerId.substr(0, length);
                break;
            case "51":
                qrInfo = qrInfo.substr(2); // bo 51
                length = Number(qrInfo.substr(0, 2)); // lấy độ dài
                qrInfo = qrInfo.substr(2); // bỏ độ dài
                let merchantId = qrInfo.substr(0, length);
                break;
            case "52":
                break;
            case "58":
                break;
            case "59":
                break;
            case "60":
                break;
            case "63":
                break;
            case "64":
                break;

            default:
                break;
        }


    }
    let result = {
        merchant,
        sub_merchant,
    };
    return result

};
common.checkEnum = (val, array) => {
    array.find(function (element) {
        return element = val
    });
};

common.replaceVariable = (val, data) => {
    let dataCopied = Object.assign({}, data);

    flatFields(dataCopied, '', '', dataCopied);
    Object.keys(dataCopied).forEach(key => {
        let replaced = '{{' + key + '}}';
        let regExp = new RegExp(replaced, 'g');
        val = val.replace(regExp, dataCopied[key]);
    });
    return val;


};
common.lastDate = function (y, m) {
    return new Date(y, m + 1, 0);
};

common.mappingDataFields = (obj, setPublicFields, key) => {
    if (obj === null || obj === undefined || setPublicFields == null || setPublicFields == undefined) return obj;
    let results = {};
    setPublicFields.forEach(el => {
        if (el.isMapping && !el.isFormula) {
            let a = common.mappingField(obj, el.value);
            if (el.dataType == 'currency' || el.dataType == 'number' || el.dataType == 'decimal') {
                el.value = common.mappingField(obj, el.value) ? common.mappingField(obj, el.value) : 0;
            }

            else {
                el.value = common.mappingField(obj, el.value) ? common.mappingField(obj, el.value) : "";
            }
        }

        if (el.isFormula) {
            try {
                const ast = expr.parse(el.value);
                el.value = expr.eval(ast, obj);
            } catch (err) {
                el.value = "";
                log.logFile('common', 'common.mappingDataFields', err.stack);

            }
        }
        if (key && el.needEncrypted) {
            el.value = crypto.AES(JSON.stringify(el.value), key)
        }
        if (el.parent && el.parentType == 'object') {
            if (!results[el.parent] && el.field) {
                results[el.parent] = {};
                results[el.parent][el.field] = el.value;
            }
            else if (results[el.parent]) {
                results[el.parent][el.field] = el.value;
            }
        }
        else if (el.field && el.value) {
            results[el.field] = el.value
        }
        else if (el.field && el.needsDisplay && !el.value) {
            results[el.field] = el.value
        }
    });
    return results;
};


common.mappingDataFromObject = (obj, setPublicFields, currency) => {
    if (obj === null || obj === undefined) return obj;
    let results = [];
    setPublicFields.forEach(el => {
        if (el.isMapping || el.mappingVal || (el.valueRange && el.valueRange == 'mapping')) {
            if (currency && el.dataType == 'currency') {
                el.currency = obj[currency];
            }
            if (!el.isFormula) {
                el.value = el.needSecured ? crypto.decrypt(common.mappingField(obj, el.value)) : common.mappingField(obj, el.value);
            }
            if (el.isFormula) {
                try {
                    const ast = expr.parse(el.value);
                    el.value = expr.eval(ast, obj);
                } catch (err) {
                    el.value = "";
                }
            }
            el.value = (el.value != null || el.value != undefined) ? el.value : "";
            if (el.value) {
                results.push(el);
            }
            else if (el.needsDisplay && !el.value) {
                results.push(el);
            }
        }
        else {
            results.push(el);

        }
    });

    return results;

};



common.mappingDataFromObjectSimple = (obj, setPublicFields) => {
    if (obj === null || obj === undefined) return obj;
    setPublicFields.forEach(el => {
        if (el) {
            el = common.mappingField(obj, el)

        }
    });

    return setPublicFields;
};
// add by Dev03 03/03/2020
// for request check bank account
common.doRequest = (option) => {
    option = option || {};
    option.timeout = constant.REQUEST_TIMEOUT;
    return new Promise(function (resolve, reject) {
        request(option, function (error, res, body) {
            if (!error && res.statusCode == 200) {
                resolve(body);
            } else {
                reject(error);
            }
        });
    });
};
common.mappingError = (data, mappingList) => {
    Object.keys(mappingList).forEach(key => {
        data[key] = mappingList[key];
    });
    return data;

};
common.mappingField = (obj, field) => {
    let nestedFields = field.split('.');
    let source = obj;
    while (nestedFields.length > 1) {
        let parentField = nestedFields.shift();
        source[parentField] = source[parentField] || {};//assign if existed
        source = source[parentField];

    }
    let leafField = nestedFields.shift();
    // });
    return source[leafField];

};

common.mappingDataIntoObject = (data) => {
    if (!data) return false;
    let result = {};
    data.forEach(item => {
        let defaultValue = item.default || {};
        if (item.source && item.fieldMapping) {
            result[item.source] = result[item.source] ? result[item.source] : defaultValue;
            if (item.fieldValue != null || item.fieldValue != undefined) {
                result[item.source][item.fieldMapping] = item.fieldValue;
            }
        }
        else if (item.fieldMapping && (item.fieldValue != null || item.fieldValue != undefined)) {
            result[item.fieldMapping] = item.fieldValue;
        }
        else if (item.fieldMapping && item.default) {
            result[item.fieldMapping] = item.default;
        }
        if (item.mappingSubField && item.fieldValue && typeof item.fieldValue === 'object') {
            result[item.fieldMapping] = item.fieldValue[item.mappingSubField];
        }
        if (item.allowNull && item.fieldValue == "") {
            result[item.fieldMapping] = null;
        }
    })

    return result;
};

common.validateFields = (requiredFields) => {
    try {
        if (!requiredFields)
            return true
        let fieldLength = 0;
        for (let objField of requiredFields) {
            fieldLength = (objField.field || '').length;
            if ((!objField.noRequired && !objField.field)
                || (objField.dataType && objField.field && !common.validateDatatype(objField.field, objField.dataType))
                || ((objField.minLength && fieldLength < objField.minLength) || (objField.maxLength && fieldLength > objField.maxLength))
                || (objField.regex && objField.field && !common.validateInput(objField.field, objField.regex))
            ) {

                return Object.assign({}, respCode.INVALID_DATA, { msg: sails.__(objField.message, objField.dataTranslate) });
            }

        }

        return true
    } catch (error) {
        return Object.assign({}, respCode.INVALID_PARAMS, error)
    }
}
common.done = (data) => {
    return Object.assign({}, respCode.SUCCESS, data);
}

common.sortValue = (data) => {
    return _.values(data).sort((x, y) => {
        if (x < y) {
            return -1;
        }
        if (x > y) {
            return 1;
        }
        return 0;
    })
}
common.serializer = arr => arr.reduce((x, s) => x + s, '');


common.buildNameFile = (name, format) => {
    let date = moment(new Date()).format('DDMMYYYY')
    let myUUID = uuid.v4();
    let filename = name + "_" + date + "_" + myUUID + format;
    return filename;
}
common.processSpecialData = (data) => {
    if (!data) return false;
    Object.keys(data).forEach(el => {
        if (typeof data[el] === 'object' && isNaN(new Date(data[el]).getTime())) {
            Object.keys(data[el]).forEach(key => { !data[el][key] && delete data[el][key] });
            if (Object.keys(data[el]).length == 0) {
                data[el] = null;
            }
        }

    });
    if (data.kycType == constant.KYC_TYPE.NEW_NRIC || data.kycType == constant.KYC_TYPE.OLD_NRIC) {
        data.passportInfo = null;
    }
    else if (data.kycType == constant.KYC_TYPE.PASSPORT) {
        data.nricImages = null;
    }
    return data;

}
common.uuid = () => {
    return uuid.v4();
}
common.replacedObjectKey = (obj) => {
    Object.keys(obj).forEach((key) => {
        let replacedKey = key.trim().replace(/\s\s+/g, "_");
        if (key !== replacedKey) {
            obj[replacedKey] = obj[key];
            delete obj[key];
        }
    });
    return obj;

}
common.convertWordToMoney = (value) => {
    let splitString = `${value}`.split('.');
    let naturalPart = splitString[0];
    let decimalPart = splitString[1];
    if (decimalPart) decimalPart = `.${decimalPart.substring(0, 2)}`;
    return `${naturalPart.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",")}${decimalPart || ''}`;
}
common.readFile = (files) => {
    return new Promise((resolve, reject) => {
        if (files && files.mimetype == 'application/json') {
            let objectJson = files.data.toString('utf8');
            objectJson = JSON.parse(objectJson)
            resolve(objectJson)

        } else {
            let workbook = xlsx.parse(files.data);
            let worksheet = workbook[0] ? workbook[0].data : [];
            worksheet = worksheet.filter(u => u.length > 0)

            resolve(worksheet)

        }
    })

}
common.readFileMinioOrS3 = async opts => {
  try {
    let storageProvider = Config.data.AMAZONE_S3.subConfigs.STORAGE_SERVICE.value;
    if (storageProvider != 'minio' && storageProvider != 's3')
      throw new Error('Invalid typeService');
    const storageService = storageProvider === 'minio' ? minioService : awsS3;
    let file = await storageService.getObject({
      Bucket: opts.Bucket,
      Key: opts.Key,
    });
    if (storageProvider === 's3') {
      file = file.Body;
    }
    const buffers = [];

    file.on('data', data => {
      buffers.push(data);
    });

    const buffer = await new Promise((resolve, reject) => {
      file.on('end', () => {
        const buffer = Buffer.concat(buffers);
        resolve(buffer);
      });

      file.on('error', err => {
        console.log('File Error', err);
        reject(err);
      });
    });

    const workbook = xlsx.parse(buffer);
    let worksheet = workbook[0] ? workbook[0].data : [];
    worksheet = worksheet.filter(u => u.length > 0);

    return worksheet;
  } catch (error) {
    console.err(error);
    throw error;
  }
};

common.downloadFilesFromMinioOrS3 = async (images, awsConfiguration, srcBucket) => {
  let storageProvider = Config.data.AMAZONE_S3.subConfigs.STORAGE_SERVICE.value;
  if (storageProvider != 'minio' && storageProvider != 's3') throw new Error('Invalid typeService');
  const storageService = storageProvider === 'minio' ? minioService : awsS3;
  if (!images || !srcBucket || !storageService) return 'INVALID_PARAMS';
  const bucketPrimary =
    Config.data.AMAZONE_S3.subConfigs[`${storageProvider.toUpperCase()}_BUCKET_NAME`].value;

  let files = [];
  for (const image of images) {
    try {
      const buffers = [];
      let fileName = image;
      if (!srcBucket.includes(bucketPrimary)) {
        fileName = srcBucket + '/' + image;
        srcBucket = bucketPrimary;
      } else if (srcBucket.includes('/')) {
        let pathBucket = srcBucket.split('/') || [];
        srcBucket = pathBucket[0];
        fileName = pathBucket.slice(1).join('/') + '/' + image;
      }
      let dataStream = await storageService.getObject(
        {
          Bucket: srcBucket,
          Key: fileName,
        },
        awsConfiguration
      );
      const filePath = path.join(__dirname, `../../${image.split('/').pop()}`);
      if (storageProvider === 's3') {
        fs.writeFileSync(filePath, await dataStream.Body.transformToByteArray());
        files.push(filePath);
        console.log(`Downloaded and saved to ${filePath}`);
      } else {
        dataStream.on('data', chunk => buffers.push(chunk));

        await new Promise((resolve, reject) => {
          dataStream.on('end', resolve);
          dataStream.on('error', reject);
        });
        fs.writeFileSync(filePath, Buffer.concat(buffers));
        files.push(filePath);
        console.log(`Downloaded and saved to ${filePath}`);
      }
    } catch (err) {
      console.error(`Error downloading ${image}:`, err.stack);
      throw err;
    }
  }

  return files;
};

common.generateVideo = async (images, awsConfiguration, srcBucket, bucketName, model) => {
    if (!images || !awsConfiguration || !srcBucket) return respCode.INVALID_PARAMS;

    return new Promise((resolve, reject) => {
        common.downloadFilesFromMinioOrS3(images, awsConfiguration, srcBucket)
            .then(files => {
                files = shuffle(files);
                let output = `livePhoto_${new Date().getTime()}.mp4`

                exec(`ffmpeg -loop 1 -t 1 -i ${files[0]} -loop 1 -t 1 -i ${files[1]} -loop 1 -t 1 -i ${files[2]} -loop 1 -t 1 -i ${files[3]} -filter_complex "[0:v]scale=-2:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2,setsar=1,fade=t=out:st=4:d=1[v0]; [1:v]scale=-2:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2,setsar=1,fade=t=in:st=0:d=1,fade=t=out:st=4:d=1[v1]; [2:v]scale=-2:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2,setsar=1,fade=t=in:st=0:d=1,fade=t=out:st=4:d=1[v2]; [3:v]scale=-2:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2,setsar=1,fade=t=in:st=0:d=1,fade=t=out:st=4:d=1[v3]; [v0][v1][v2][v3]concat=n=4:v=1:a=0,format=yuv420p[v]" -map "[v]" -c:v h264 -g 1 -movflags +faststart -framerate 1 -y -shortest ${output}`, (error, stdout, stderr) => {
                    log.logFile('common', 'generateVideo', 'result', JSON.stringify({ error, stderr, stdout }))
                    if (error) {
                        reject(error)
                        return;
                    }
                    let fileName = model ? `${model.toString().toLowerCase()}/${output}` : output
                    common.uploadFile(null, bucketName, fileName, fs.readFileSync(path.join(__dirname, `../../${output}`)), 'mp4')
                        .then(rs => {
                            //remove local file
                            fs.unlinkSync(path.join(__dirname, `../../${output}`));
                            fs.unlinkSync(files[0]);
                            fs.unlinkSync(files[1]);
                            fs.unlinkSync(files[2]);
                            fs.unlinkSync(files[3]);

                            resolve({ ...respCode.OK, data: rs.data })
                        })
                        .catch(err => {
                            reject(err)
                        })
                });
            })
            .catch(error => {
                log.logFile('common', 'generateVideo', 'error', error.stack)
                return reject(respCode.INTERNAL_SERVER_ERROR);
            })
    })
}

common.generateVideoV2 = async (images, awsConfiguration, srcBucket, bucketName, model) => {
    if (!images || !awsConfiguration || !srcBucket) return respCode.INVALID_PARAMS;
 

    return ''
}

common.encryptedByBodyA2Z = (payload, encryptionKey) => {
    let objectConcat = { ...payload }
    delete objectConcat.SIGNATURE;
    delete objectConcat.deviceId;
    delete objectConcat.ip;
    delete objectConcat.url;
    const concatenatedString = getConcatStringByObject(objectConcat);


    // for api merchant request hosted form encryptionKey is encryptionKey of merchant
    // let encryptionKey = user.encryptionKey
    // Hash the concatenated string
    const encryptedString = CryptoJS
        .HmacSHA1(concatenatedString, encryptionKey)
        .toString()
        .toUpperCase()
    console.log("concatenatedString= " + concatenatedString, "encryptedString= " + encryptedString)
    return encryptedString
}

common.isNumeric = (str) => {
    if (typeof str != "string") return false // we only process strings!  
    return !isNaN(str) && // use type coercion to parse the _entirety_ of the string (`parseFloat` alone does not do this)...
        !isNaN(parseFloat(str)) // ...and ensure strings of whitespace fail
}
common.validateUnique = async (field, value, collectionName, sid) => {
    let isUnique = false
    const collection = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection(collectionName.toLowerCase());
    if (!field || !value)
        return value

    let query = { [field]: value }
    if (sid) {
        query._id = { '$ne': ObjectId(sid) }
    }

    let res = await collection.find(query).limit(1).toArray()
    if (res.length) {
        isUnique = false
    } else { isUnique = true }

    return isUnique
}

common.objValid = {}

common.findPathNestedField = (dataObj, key) => {
    const path = []
    const keyLoops = (dataObj) => {
        if (!dataObj || (typeof dataObj !== 'object' && !Array.isArray(dataObj))) {
            return false
        } else if (dataObj.hasOwnProperty(key)) {
            return true
        } else if (Array.isArray(dataObj)) {
            let parentKey = path.length ? path.pop() : ''
            for (let i = 0; i < dataObj.length; i++) {
                path.push(`${parentKey}[${i}]`)
                const result = keyLoops(dataObj[i], key)
                if (result) {
                    return result
                }
                path.pop()
            }
        } else {
            for (k in dataObj) {
                path.push(k)
                const result = keyLoops(dataObj[k], key)
                if (result) {
                    return result
                }
                path.pop()
            }
        }
        return false
    }
    keyLoops(dataObj)
    return path.join('.')
}

common.nestedFieldConverting = (field, data) => {
    if (field.properties && Object.keys(field.properties).length) {
        let r = {};
        for (let f in field.properties) {
            if (data) {
                let forObj = common.validateDatatype(data[f], field.properties[f]['type'])
                if (forObj === false) {
                    common.objValid = { ...common.objValid, [f]: 'error' }
                }
                else if (forObj !== false) {
                    common.objValid = { ...common.objValid, [f]: 'success' }
                }
                r = { ...r, [f]: common.nestedFieldConverting(field.properties[f], data[f]) };
            }
        }
        // return r;
    } else if (field.items) {
        let r = {};
        if (field.items.type === 'object') {
            for (let f in field.items.properties) {
                if (data) {
                    for (let i = 0; i < data.length; i++) {
                        let forArr = common.validateDatatype(data[i][f], field.items.properties[f]['type'])
                        if (forArr === false) {
                            common.objValid = { ...common.objValid, [f]: 'error' }
                        }
                        else if (forArr !== false) {
                            common.objValid = { ...common.objValid, [f]: 'success' }
                        }
                        r = { ...r, [f]: common.nestedFieldConverting(field.items.properties[f], data[i][f]) };
                    }
                    r = { ...r, [f]: common.nestedFieldConverting(field.items.properties[f], data[f]) };
                }
            }
        } else {
            if (data) {
                for (let i = 0; i < data.length; i++) {
                    let test = common.validateDatatype(data[i], field.items.type)
                    if (test === false) {
                        common.objValid = { ...common.objValid, [field.title]: 'error' }
                    }
                    else if (test !== false) {
                        common.objValid = { ...common.objValid, [field.title]: 'success' }
                    }
                }
            }
        }
    }
    // return field;
}

common.convertToNestedFromFlat = (data) => {
    let nestedObj = {};
    for (let key in data) {
        const keys = key.split('.');
        let currentObj = nestedObj;
        for (let i = 0; i < keys.length - 1; i++) {
            const prop = keys[i];
            currentObj[prop] = currentObj[prop] || {};
            currentObj = currentObj[prop];
        }
        currentObj[keys[keys.length - 1]] = data[key];
    }
    return nestedObj
}

common.uploadFileWithServiceAction = async (params, valueToSet) => {
    let { fileName, template, userId, client } = params
    if (!userId || !client || !template) return respCode.INVALID_PARAMS
    try {
        let user = await sails.models[client].findOne({ id: userId })
        let date = moment(new Date()).format('DDMMYYYY')
        let myUUID = uuid.v4();
        let filename = fileName + "_" + date + '_' + myUUID + '.pdf'
        let buffer = Buffer.from(valueToSet.buffer, 'binary')
        let uploaded = await common.uploadFile(null, Config.data.AMAZONE_S3.subConfigs.BUCKET_DOWNLOAD.value, filename, buffer, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
        if (template && user) {
            let templateNotification = (Config.data.NOTIFICATION.subConfigs[template] || {}).value || "";
            if (!templateNotification) {
                return;
            }
            let body = {
                name: user.name,
                link: uploaded.all.Location
            }
            let notif = await Notification.findOne({
                where: {
                    code: templateNotification
                }
            });
            if (notif) {
                Notification.pushTemplateToSingleUser({ templateId: notif.id, user: user, data: body })
            }
        }
        return { err: 0, s3: uploaded }
    } catch (error) {
        return error
    }
}
common.getDefaultFieldValue = (model) => {
    let value = {}
    if (!model || !sails.models[model]) return value;

    Object.keys(sails.models[model].attributes).map(key => {
        if (sails.models[model].attributes[key].defaultsTo != undefined) {
            value[key] = sails.models[model].attributes[key].defaultsTo
        }
    })

    return value;
}



common.getInfoUserLog = ({ user = {}, client = {}, body = {}, ipSource = 'null' }) => {
    try {
        return {
            id: user.id,
            email: user.email || '--',
            name: user.name || '--',
            roles: user.roles,
            phone: user.phone,
            status: user.status,
            offer: user.offer || '--',
            deviceId: body.deviceId || '--',
            client: client.code,
            ip: ipSource,
            walletId: user.code,
        }
    } catch (error) {
        console.log('Error common getInfoUser', error.stack)
        return {
            messageI: 'Error trigger data user, please check',
            errorMsg: error.message
        }
    }

};
common.getHeadersLog = (req = {}) => {
    try {
        return {
            ...{
                'clientip': req.headers.clientip,
                'ipSource': req.ipSource,
                'accept-language': req.headers['accept-language'],
                'content-length': req.headers['content-length'],
                'country': req.headers['cloudfront-viewer-country'] || undefined,
                'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection?.remoteAddress
            }
        }
    } catch (error) {
        console.log('Error common getHeadersLog', error.stack)
        return {
            messageI: 'Error trigger data header, please check',
            errorMsg: error.message
        }
    }
}
common.getUserUpdatedBy = (data) => {
    if (!data || typeof data !== 'object') return {}
    return {
        ...{
            id: data.id,
            name: data.name,
            phone: data.phone,
            roles: data.roles,
            client: data.client,
        }
    }
}

common.generateDigitCode = (length = 8) => {
    length = Math.max(length, 6);
    let dateFactor = moment().diff(moment(new Date(2018, 0, 0, 0, 0, 0, 0)), 'milliseconds');
    let randomFator = ('000' + Math.round(Math.random() * 1000)).slice(-3);
    return ('000' + dateFactor).slice(-((length || 15) - 3)) + randomFator;
}



common.checkIsStrongPassword = (password = "") => {
    let strength = 0;
    const regex = [/[a-z]+/, /[A-Z]+/, /[0-9]+/, /[$@#&!_-]+/];
    if (!password || password.length < 6) {
        return respCode.ERR_WEAK_PASSWORD
    }
    regex.forEach((element) => {
        if (password.match(element)) {
            strength += 1;
        }
    });
    if (strength < 3) {
        return respCode.WEAK_PASSWORD_2;
    }

    return { err: 0 };
}

common.buildInternationalPhoneNumber = (phoneNumber, countryCode, areaCode, ignoreAreaCode) => {
    if (phoneNumber.startsWith('0')) {
        phoneNumber = phoneNumber.substring(1);
    }
    const defaultCountryCode = Config?.data?.STATIC_DATA?.subConfigs?.DEFAULT_COUNTRY_CALLING_CODE?.value || constant.DEFAULT_COUNTRY_CALLING_CODE;
    if (!countryCode) {
        countryCode = defaultCountryCode;
    }
    if (countryCode !== defaultCountryCode) {
        return `${countryCode}${phoneNumber}`;
    }
    if (!areaCode) {
        areaCode = Config?.data?.STATIC_DATA?.subConfigs?.DEFAULT_AREA_CALLING_CODE?.value || constant.DEFAULT_AREA_CALLING_CODE;
    }
    return `${countryCode}${ignoreAreaCode ? '' : areaCode}${phoneNumber}`;
}

common.generateAutoCode = (tid) => {
    if(!tid) return ;
    let year = moment().format("MMYY");
    let code = tid + year;
    return code;
}
common.generateAutoLongPassword = (length) =>{
    const LENGTH_PASSWORD = Number(length) || 13;
    const CHARACTERS = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ!@#$%^&_+()';
    let charactersLength = CHARACTERS.length;
    let password = '';
    for (let i = 0; i < LENGTH_PASSWORD; i++) {
        password += CHARACTERS.charAt(Math.floor(Math.random() * charactersLength));
    }
    return password;
}
common.getObjectFromStorage = async (params, credentials) => {
    try{
        const storageProvider = Config.data.AMAZONE_S3.subConfigs.STORAGE_SERVICE.value;
        if (storageProvider != 'minio' && storageProvider != 's3')
          throw new Error('Invalid typeService');
        const storageService = storageProvider === 'minio' ? minioService : awsS3;

        const file = await storageService.getObject({
          Bucket: params.Bucket,
          Key: params.Key,
        }, credentials);
        if(!file) return '';
        return storageProvider === 's3' ? file.Body : file
    }
    catch(err){
        console.log(err)
        throw new Error('Error getObjectFromStorage');
    }
}

common.requestTempLink = async (params) => {
    try {
        let storageProvider = Config.data.AMAZONE_S3.subConfigs.STORAGE_SERVICE.value;
        const storageService = storageProvider === 'minio' ? minioService : awsS3;
        let rs = await storageService.requestTempLink(params);
        return rs;
    } catch (err) {
        return '';
    }
};

common.getPresignedUrl = async (params) => {
    try{
        const storageProvider = Config.data.AMAZONE_S3.subConfigs.STORAGE_SERVICE.value;
        if (storageProvider != 'minio' && storageProvider != 's3')
          throw new Error('Invalid typeService');
        const storageService = storageProvider === 'minio' ? minioService : awsS3;

        const url = await storageService.getPresignedUrl(params);
        return url;
    }
    catch(err){
        console.log(err)
        throw new Error('Error getPresignedUrl');
    }
};
module.exports = common;
function getExtension(filename) {
    let i = filename.lastIndexOf('.');
    return (i < 0) ? '' : filename.substr(i);
}

function getTypeImage(minetype) {
    let result = ".png";
    if (minetype) {
        minetype = minetype.split('/');
        result = minetype.length > 1 ? `.${minetype[1]}` : result
    }
    return result;

}

function pad(d) {
    return (d < 10) ? '0' + d.toString() : d.toString();
}
let flatFields = (data, fullKey, key, nested) => {
    fullKey = fullKey ? (fullKey + '.' + key) : key;
    if ((data !== nested && typeof nested !== "object") || !nested) {
        if (!data[fullKey]) data[fullKey] = nested;
        return;
    }

    Object.keys(nested).forEach(key => {
        flatFields(data, fullKey, key, nested[key]);
    })
};

const shuffle = (array) => {
    let currentIndex = array.length, randomIndex;

    // While there remain elements to shuffle.
    while (currentIndex != 0) {

        // Pick a remaining element.
        randomIndex = Math.floor(Math.random() * currentIndex);
        currentIndex--;

        // And swap it with the current element.
        [array[currentIndex], array[randomIndex]] = [
            array[randomIndex], array[currentIndex]];
    }

    return array;
}

function getConcatStringByObject(obj) {
    let concatenatedString = "";
    let sorted = Object.entries(obj)
        .sort((a, b) => a[0].localeCompare(b[0]))
        .reduce((acc, [key, val]) => ({ ...acc, [key]: val }), {});
    Object.keys(sorted).forEach(function (key, idx) {
        if (idx !== 0) {
            concatenatedString += "&";
        }
        // isDate
        if (moment.isDate(obj[key])) {
            concatenatedString += `${key}=${moment(obj[key]).toISOString()}`;
            console.log(moment(obj[key]).toDate())
        } else
            concatenatedString += `${key}=${obj[key]}`;
    });
    return concatenatedString;
}

// Helper functions for safe data transformation
common.safeFormatMoment = (date, format) => {
    return date ? moment(date).format(format) : '';
};

common.safeToString = (value) => {
    return value ? value.toString() : '';
};

common.safeLookup = (obj, key) => {
    return obj?.[key] ? obj[key] : '';
};

// Safe setter for nested properties
common.setNestedProperty = (obj, objPath, value) => {
    if (!objPath) return;
    const parts = objPath.split('.');
    let current = obj;

    // Navigate to the parent of the property we want to set
    for (let i = 0; i < parts.length - 1; i++) {
        if (!current[parts[i]]) {
            current[parts[i]] = {};
        }
        current = current[parts[i]];
    }

    // Set the property
    current[parts[parts.length - 1]] = value;
}