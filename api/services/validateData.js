const moment = require('moment')

let validateData = {};
validateData.validateCode = async (code, client) => {
    let objData = await sails.models[client].findOne({ code: code }).select(['code']);
    if (objData) {
        return false
    }
    return true;
}
validateData.validateFormatCode = async (code, client) => {
    if (!code || !client) {
        return false;
    }
    let objData = await Counters.findOne({ client: client });
    let codeString = code.toString();
    if (objData && objData.formatValue && codeString.startsWith(objData.formatValue)) {
        if (code <= objData.seqValue) {
            return false
        } else {
            await Counters.update({ id: objData.id }).set({ seqValue: code });
            return true;
        }
    } else {
        return true;
    }
}

validateData.validateKYC = (data) => {
    let result = { isRequired: false, data: '' }
    if (data.parentValue == 'passport' && data.subType == 'passport') {
        result = {
            isRequired: true,
            data: data.fieldValue
        }
    } else if (data.parentValue == 'electoral' && (data.subType == 'electoral' || data.subType == 'electoral')) {
        result = {
            isRequired: data.subTypeRequired,
            data: data.fieldValue
        }
    }
    else if (data.parentValue == 'idCard' && (data.subType == 'idCard' || data.subType == 'nric')) {
        result = {
            isRequired: true,
            data: data.fieldValue
        }
    }
    else if ((data.parentValue == 'electoral' || data.parentValue == 'idCard') && data.subType == 'passport') {
        result = {
            isRequired: false,
            data: data.fieldValue
        }
    }
    return result;

}
validateData.validateByParent = (data) => {
    let isRequired = false;
    if (data && data.parentValue && data.parentValue == data.subType) {
        isRequired = data.subTypeRequired || isRequired;
    }
    return isRequired;
}
validateData.validateByStringArrayImage = (data) => {
    let result = false;
    if (typeof data === 'string') {
        let strx = data.split(',')
        let array = []
        result = array.concat(strx)
    }
    return result;
}
validateData.validateCopyImage = async (data, bucket, model, field) => {
    let result = { status: 1 };
    if (typeof data === 'string') {
        result.status = 0;
        result.data = await common.copyImage(data, bucket, model, field);
    }
    if (Array.isArray(data)) {
        result.data = [];
        for (let i = 0; i < data.length; i++) {
            let linkImage = await common.copyImage(data[i], bucket, model, field + i);
            if (linkImage) {
                result.status = 0;
                result.data.push(linkImage);
            }

        }
    }
    return result;
}
validateData.validateNewNric = async (nric) => {
    let result = { status: false, data: "" };
    result.status = await common.validateNRIC(nric);
    if (result.status) {
        result.data = { nric: await common.changeFormatNric(nric) };
        if (!result.data.nric || !result.data.nric.code || !result.data.nric.name || !validateData.validateNRICTownship(result.data.nric.code, result.data.nric.name)) {
            result.status = false;
        }

    }
    return result;
}
validateData.validateNRICTownship = (code, name) => {
    let listnric = (Config.data.NRIC.subConfigs.CODE_TOWNSHIP || {}).value;
    let status = true;
    if (!listnric) {
        status = false;
    } else {
        listnric.forEach(item => {
            if (code == item.stateDiviNo && !item.townships.includes(name)) {
                status = false;
            }
        })
    }
    return status;

}

validateData.validateOwnerMerchant = async (data) => {
    let result = { status: 1, data: "" };
    try {
        if (data && data.ownerPhone) {
            result.data = await Merchant.findOne({ phone: data.ownerPhone, globalStatus: constant.GLOABLE_STATUS.LIVE }).select(['id', 'phone', 'code', 'name', 'ownerName', 'regName']);
            result.data.client = constant.CLIENT.MERCHANT;
            if (result.data) {
                result.status = 0;
            }

        }
    } catch (err) {
        log.logFile('validateData', 'validateOwnerMerchant', err.stack);
    }
    return result;
}

validateData.validateSubMerchantRole = async (data) => {
    let result = { status: 1, data: "" };
    try {
        if (data && data.owner && data.roles) {
            let roles = await ClientRole.find({ code: data.roles }).limit(1);
            result.data = roles[0];
            if (!result.data || (result.data.user != data.owner.id && !result.data.isDefault)) {
                result.status = 1;
            } else {
                result.status = 0;
            }

        }
    } catch (err) {
        log.logFile('validateData', 'validateSubMerchantRole', err.stack);
    }
    return result;
}
validateData.validateListShop = async (data) => {
    let result = { status: 0, data: data.listShop };
    try {
        if (data.limitShop) {
            result.status = 1;
        }
        if (!data.limitShop) {
            result.data = [];
        }
        if (data && data.listShop && data.owner && data.owner.id) {
            let checkListShop = await Shop.find({ where: { id: data.listShop, 'owner.id': data.owner.id } }).select(['id']).meta({ enableExperimentalDeepTargets: true });
            if (checkListShop && checkListShop.length == data.listShop.length) {
                result.status = 0;
            }

        }
    } catch (err) {
        log.logFile('validateData', 'validateListShop', err.stack);
    }
    return result;
}
validateData.validateLimitShop = async (data) => {
    let result = { status: 0, data: "" };

    if (data.limitShop != true && data.limitShop != false && data.limitShop != 1 && data.limitShop != 0) {
        result.status = 1;
    }
    return result;


}


validateData.validateInput = async (fields, data, copyImage, bucket, model) => {
    fields = fields ? JSON.parse(JSON.stringify(fields)) : fields;
    let result = { status: 0, fields: fields, details: [], message: '' };
    for (let i = 0; i < result.fields.length; i++) {
        let item = result.fields[i];
        item.fieldValue = common.mappingField(data, item.field);
        if (item.paserValue && item.fieldValue) {
            item.fieldValue = (item.fieldValue.toString().trim()).toLowerCase()
            item.fieldValue = item.paserValue[item.fieldValue];
            data[item.field] = item.fieldValue;
        }
        if (item.parentField) {
            item.parentValue = common.mappingField(data, item.parentField);
        }
        if (item.paserParentValue && item.parentValue) {
            item.parentValue = item.paserValue[item.paserParentValue]
        }
        if (item.parentType == 'kyc') {
            let resVal = validateData.validateKYC(item);
            item.isRequired = resVal.isRequired;
            item.fieldValue = resVal.data;

        }
        else if (item.parentType) {
            item.isRequired = validateData.validateByParent(item);
            if (item.default != null && item.default != undefined && !item.isRequired) {
                item.fieldValue = item.default;
                data[item.field] = item.fieldValue;
            }
        }
        else if (item.paserData && item.fieldValue) {
            let resVal = await validateData[item.paserData](item.fieldValue);
            if (resVal.status && resVal.data) {
                data = Object.assign(data, resVal.data);
            }
        }

        if (item.type == 'stringArrayImage' && item.fieldValue) {
            item.fieldValue = validateData.validateByStringArrayImage(item.fieldValue);
            item.isRequired = true;
        }
        if (copyImage && bucket && item.isUpload && item.fieldValue) {
            let resVal = await validateData.validateCopyImage(item.fieldValue, bucket, model, item.field);
            item.fieldValue = resVal.data;
        }
        if ((item.type == 'string' || item.dataType == 'string') && item.fieldValue) {
            item.fieldValue = item.fieldValue.toString().replace(/\s+/g, " ").trim();
            if (item.capitalize == 'uppercase') {
                item.fieldValue = item.fieldValue.toUpperCase()
            } else if (item.capitalize == 'lowercase') {
                item.fieldValue = item.fieldValue.toLowerCase()
            }
            else if (item.capitalize == 'capitalizeFirstLetter') {
                item.fieldValue = common.capitalizeFirstLetter(item.fieldValue);
            }
            data[item.field] = item.fieldValue;

        }
        if ((item.type == 'date' || item.type == 'datetime') && item.fieldValue) {
            item.fieldValue = new Date(item.fieldValue)
        }
        if (item.dataType == "number" && item.fieldValue) {
            item.fieldValue = Number(item.fieldValue);
            data[item.field] = Number(item.fieldValue);
        }


        if (item.dropdown && item.fieldValue && !item.dropdown.includes(item.fieldValue)) {
            item.fieldValue = "";
        }
        // if (item.isRequired && ((item.fieldValue == null || item.fieldValue == undefined) || (item.dataType && !common.validateDatatype(item.fieldValue, item.dataType)))) {
        //     result.status = 1;
        //     result.details.push({ field: item.field, message: item.message });
        //     result.message = result.message ? result.message.concat(', ' + item.message) : result.message.concat(item.message);
        // }
        if (item.isRequired && (!item.fieldValue || (item.dataType && !common.validateDatatype(item.fieldValue, item.dataType)))) {
            result.status = 1;
            result.details.push({ field: item.field, message: item.message });
            result.message = result.message ? result.message.concat(', ' + item.message) : result.message.concat(item.message);
        }
        if (item.fieldValue && item.regex && !validateData.validateRegex(item.fieldValue, item.regex)) {
            result.status = 1;
            result.details.push({ field: item.field, message: item.message });
            result.message = result.message ? result.message.concat(', ' + item.message) : result.message.concat(item.message);
        }
        if (item.fieldValue && item.type == 'long' && (item.fieldValue < -180 || item.fieldValue > 180)) {
            result.status = 1;
            result.details.push({ field: item.field, message: item.message });
            result.message = result.message ? result.message.concat(', ' + item.message) : result.message.concat(item.message);

        }
        if (item.fieldValue && item.type == 'lat' && (item.fieldValue < -90 || item.fieldValue > 90)) {
            result.status = 1;
            result.details.push({ field: item.field, message: item.message });
            result.message = result.message ? result.message.concat(', ' + item.message) : result.message.concat(item.message);

        }
        if (item.fieldValue && item.type == 'email' && !common.validateEmail(item.fieldValue)) {
            result.status = 1;
            result.details.push({ field: item.field, message: item.message });
            result.message = result.message ? result.message.concat(', ' + item.message) : result.message.concat(item.message);

        }
        if (item.fieldValue && item.validateDatabase && item.model) {
            let opts = {};
            let checkWhere = 0;
            if (typeof item.where === 'object' && item.where !== null) {
                // opts[item.where] = item.fieldValue
                // if(item.where.or){
                //     if(Array.isArray(item.where.or)){
                //         item.where.or.forEach(key => {
                //             let val = common.mappingField(data, Object.values(key)[0])
                //             item.where.or.push({[Object.keys(key)[0]]: val})
                //         })
                //     }
                // }
                Object.keys(item.where).forEach(key => {
                    if (key && item.where[key] && key != "or") {
                        item.where[key] = common.mappingField(data, item.where[key]) || "";
                        if (!item.where[key]) {
                            checkWhere = 1;

                        }

                    }
                })
                opts = item.where;

            } else if (typeof item.where === 'string' && item.where !== null) {
                opts[item.where] = item.fieldValue;

            } else {
                opts.id = item.fieldValue
            }
            if (!checkWhere) {
                let object = await sails.models[item.model].findOne(opts).select(item.selectFile);
                if (!object) {
                    result.status = 1;
                    result.details.push({ field: item.field, message: item.message });
                    result.message = result.message ? result.message.concat(', ' + item.message) : result.message.concat(item.message);

                } else if (item.mappingData) {
                    item.fieldValue = object;
                    data[item.field] = item.fieldValue;


                }
            } else {
                result.status = 1;
                result.details.push({ field: item.field, message: item.message });
                result.message = result.message ? result.message.concat(', ' + item.message) : result.message.concat(item.message);

            }

        }
        if (item.specialValidation) {
            let resVal = await validateData[item.specialValidation](data, item.field, item.fieldValue);
            if (resVal.status) {
                result.status = 1;
                result.details.push({ field: item.field, message: item.message });
                result.message = result.message ? result.message.concat(', ' + item.message) : result.message.concat(item.message);
            } else {
                if (item.mappingData && resVal.data) {
                    item.fieldValue = resVal.data;
                    if (item.fieldMapping) {
                        data[item.fieldMapping] = resVal.data;

                    }
                }
            }
        }
        if ((item.minLength && item.fieldValue.length < item.minLength) || (item.maxLength && item.fieldValue.length > item.maxLength)) {
            result.status = 1;
            result.details.push({ field: item.field, message: item.message });
            result.message = result.message ? result.message.concat(', ' + item.message) : result.message.concat(item.message);
        }
    }
    return result;
}

validateData.validateUnique = async (fields, data, mode = 'normal') => {
    let result = { status: 0, message: '' }
    for (let i = 0; i < fields.length; i++) {
        let item = fields[i];
        let fieldValue = data[item.field];

        if (fieldValue) {
            let query = { where: { [item.field]: fieldValue } }
            if (mode === 'queryDiff') {
                if (item.fieldsDiff && item.fieldsDiff instanceof Array) {
                    for (let j = 0; j < item.fieldsDiff.length; j++) {
                        if (data[item.fieldsDiff[j]]) {
                            query.where[item.fieldsDiff[j]] = { '!=': data[item.fieldsDiff[j]] }
                        }
                    }
                }
            }
            if (item.where && data[item.where]) query.where[item.where] = data[item.where]

            let record = await sails.models[item.model.toLowerCase()].find(query).limit(1);
            if (record.length) {
                result.status = 1;
                result.message = result.message ? result.message.concat(', ' + item.message) : item.message;
            }
        } else {
            result.status = 1;
            result.message = result.message ? result.message.concat(', ' + item.message) : item.message;
        }
    }

    return result;
}

validateData.validateOnboard = async (data) => {
    let result = { status: 1, data: "" };
    try {
        if (data.onBoard && data.onBoard.client && data.onBoard.id) {
            result.data = await sails.models[data.onBoard.client].findOne({ id: data.onBoard.id }).select(['id', 'name', 'phone'])
            if (result.data) {
                result.status = 0;
                result.data.client = data.onBoard.client;
            }
        }
        if (data.onBoard && data.onBoard.client && data.onBoard.phone) {
            result.data = await sails.models[data.onBoard.client].findOne({ phone: data.onBoard.phone, globalStatus: constant.GLOABLE_STATUS.LIVE }).select(['id', 'name', 'phone'])
            if (result.data) {
                result.status = 0;
                result.data.client = data.onBoard.client;
            }
        }
    } catch (err) {
        log.logFile('validateData', 'validateOnboard', err.stack);
    }
    return result;
}

validateData.validateOnboardAgent = async (data) => {
    let result = { status: 0, data: "" };
    try {
        if (data.onboardAgent) {
            result.data = await Agent.findOne({ phone: data.onboardAgent, status: { '!=': [constant.STATUS.CLOSED] } }).select(['id', 'name', 'phone'])
            if (result.data) {
                result.status = 0;
                result.data.client = 'agent';
            } else {
                result.status = 1;
            }
        }
    } catch (err) {
        log.logFile('validateData', 'validateOnboardAgent', err.stack);
    }
    return result;
}

validateData.validateOfferCustomer = async (data) => {
    let result = { status: 1, data: "" };
    try {
        if (data.objOffer) {
            result.data = data.objOffer.id;
            result.status = 0;
        } else {
            let ofrLevel = 1;
            let ofroptions = { where: { role: "customer", level: ofrLevel }, select: ['id', 'name'] };
            let objOffer = await OfferFactory.findOne(ofroptions);
            if (objOffer) {
                result.data = objOffer.id;
                result.status = 0;
            }
        }
    } catch (err) {
        log.logFile('validateData', 'validateOfferCustomer', err.stack);
    }
    return result;
}

validateData.validateOfferCustomerImport = async (data) => {
    let result = { status: 1, data: "" };
    try {
        let ofrLevel = data.kycType ? 2 : 1;
        let ofroptions = { where: { role: "customer", level: ofrLevel }, select: ['id', 'name'] };
        let objOffer = await OfferFactory.findOne(ofroptions);
        if (objOffer) {
            result.data = objOffer.id;
            result.status = 0;
        }

    } catch (err) {
        log.logFile('validateData', 'validateOfferCustomer', err.stack);
    }
    return result;
}

validateData.validateBirth = async (data) => {
    let result = { status: 1, data: "" };
    try {
        if (!data || !data.birth) {
            return result
        }
        if (isNaN((new Date(data.birth)).getTime())) {
            return result;

        }
        let dis = moment().diff(data.birth, 'years');
        let maxAge = (Config.data.REGEX_RULE && Config.data.REGEX_RULE.subConfigs.MAX_AGE) ? Config.data.REGEX_RULE.subConfigs.MAX_AGE.value : constant.REGEX_RULE.MAX_AGE;
        let minAge = (Config.data.REGEX_RULE && Config.data.REGEX_RULE.subConfigs.MIN_AGE) ? Config.data.REGEX_RULE.subConfigs.MIN_AGE.value : constant.REGEX_RULE.MIN_AGE;

        if (!(_.isNumber(dis)) || dis > maxAge || dis < minAge) {
            result.status = 1;
        } else {
            result.status = 0;
            result.data = moment(data.birth).format('YYYY-MM-DD')

        }

    } catch (err) {
        log.logFile('validateData', 'validateBirth', err.stack);
    }
    return result;
}



validateData.validateImportHours = async (data, field) => {
    let result = { status: 0, data: "" };
    try {

        let days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
        let regex = new RegExp(constant.REGEX_RULE.REGEX_HOUR);
        if (!field || !days.includes(field)) {
            result.status = 1;

        }
        let item = {
            day: field,
            status: false
        }

        if (data[item.day] && data[item.day] != "closed") {
            data[item.day] = data[item.day].toString().trim();
            data[item.day] = data[item.day].split("-");
            if (!data[item.day] || data[item.day].length != 2) {
                result.status = 1;
            } else {
                let timeFrom = data[item.day][0].toString().trim();
                let timeTo = data[item.day][1].toString().trim();

                if (!regex.test(timeFrom) || !regex.test(timeTo)) {
                    result.status = 1;
                }
                else {
                    item.status = true;
                    result.data = item;
                    item.openHours = {
                        timeFrom: timeFrom,
                        timeTo: timeTo
                    }
                }

            }
        } else if (data[item.day] && data[item.day] == "closed") {
            item.status = false;
            item.openHours = {
                timeFrom: "-",
                timeTo: "-"
            }
            result.data = item;

        }

    } catch (err) {
        result.status = 1;
        log.logFile('validateData', 'validateImportHours', err.stack);
    }
    return result;
}
validateData.validateOpenHours = async (data, field) => {
    let result = { status: 0, data: [] };
    try {
        if (data.openHoursType == 'customHour') {
            let days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
            days.forEach(item => {
                if (data[item]) {
                    result.data.push(data[item])
                }
            })
        }

    } catch (err) {
        log.logFile('validateData', 'validateOpenHours', err.stack);
    }
    return result;
}

validateData.validateRegex = (input, regex) => {
    try {
        regex = (Config.data.REGEX_RULE && Config.data.REGEX_RULE.subConfigs[regex] || {}).value || "";
        if (regex) {
            let re = new RegExp(regex, 'g');
            let result = re.test(input);
            return !!result;
        } else {
            return true;
        }
    } catch (err) {
        log.logFile('validateData', 'validateRegex', err.stack);
        return false;
    }
};
validateData.validateNricCode = (data) => {
    let result = { status: 0, data: "" };
    let nricCodes = (Config.data.NRIC.subConfigs.NRC_CODES || {}).value || "";
    if (data.nricSD) {
        if (nricCodes.includes(parseInt(data.nricSD))) {
            result.data = data.nricSD;
        } else {
            result.status = 1;
        }
    }


    return result;
}
validateData.validateNricName = (data) => {
    let result = { status: 0, data: "" };
    if (data.nricSD && data.nricTownship && validateData.validateNRICTownship(data.nricSD, data.nricTownship)) {
        result.data = data.nricTownship;
    }
    if (data.nricSD && data.nricTownship && !validateData.validateNRICTownship(data.nricSD, data.nricTownship)) {
        result.status = 1;

    }
    return result;
}
validateData.validateNricType = (data) => {
    let result = { status: 0, data: "" };
    let nricTypes = (Config.data.NRIC.subConfigs.NRC_TYPES || {}).value || "";
    if (data.nricType) {
        if (nricTypes.includes(data.nricType)) {
            result.data = data.nricType;
        }
        else {
            result.status = 1;
        }
    }

    return result;
}

validateData.validateExpiryDate = (data, field, fieldValue) => {
    let result = { status: 0, data: "" };
    if (fieldValue) {
        if (!isNaN((new Date(fieldValue).getTime()))) {
            let dateNow = moment().format('MM/DD/YYYY');
            let dis = moment(dateNow).diff(fieldValue, 'days');
            if (_.isNumber(dis) && dis < 0) {
                result.status = 0;
                result.data = moment(fieldValue).format('YYYY-MM-DD')
            } else {
                result.status = 1;

            }
        } else {
            result.status = 1;
        }
    }
    return result;
}
validateData.validateIssueDate = (data, field, fieldValue) => {
    let result = { status: 0, data: "" };
    if (fieldValue) {
        if (!isNaN((new Date(fieldValue).getTime()))) {
            let dateNow = moment().format('MM/DD/YYYY');
            let dis = moment(dateNow).diff(fieldValue, 'days');
            if (_.isNumber(dis) && dis >= 0) {
                result.status = 0;
                result.data = moment(fieldValue).format('YYYY-MM-DD')
            } else {
                result.status = 1;

            }
        } else {
            result.status = 1;
        }
    }
    return result;
}
validateData.validatePassportCountry = (data, field, fieldValue) => {
    let result = { status: 0, data: "" };
    if (fieldValue && constant.COUNTRY_CODES) {
        fieldValue = fieldValue.toString().toLowerCase();
        result.status = 1;

        constant.COUNTRY_CODES.forEach(item => {
            if (item.Country.toLowerCase() == fieldValue || item.Code.toLowerCase() == fieldValue) {
                result.data = item.code;
                result.status = 0;
            }
        })
    }
    return result;
}

validateData.validateStringName = (string, type) => {
    if (string) {
        string = string.replace(/\s+/g, " ").trim();
        if (type == 'uppercase') {
            string = string.toUpperCase();
        }
    }
    return string;
}
validateData.validateGender = (gender) => {
    gender = gender ? common.capitalizeFirstLetter(gender) : '';
    if (gender && gender != 'Female' && gender != 'Male') {
        return null;
    }
    return gender;

}

validateData.validateStringName = (string, type) => {
    if (string) {
        string = string.replace(/\s+/g, " ").trim();
        if (type == 'uppercase') {
            string = string.toUpperCase();
        }
    }
    return string;
}

validateData.validateOffer = async (data) => {
    let { offer, userClient } = data;
    let result = { status: 0, data: "" };
    if (offer && userClient) {
        let objectOffer = await OfferFactory.findOne({ level: offer, role: userClient }).select(['id', 'code', 'name']);
        if (!objectOffer) {
            result.status = 1;
        } else {
            result.data = objectOffer.id;
        }
    }
    return result;
}

validateData.validateBankCode = async (data) => {
    let { refBank, accountNumber, accountName } = data;
    let result = { status: 0, data: "" };

    if ((accountName || accountNumber) && !refBank) {
        result.status = 1;
    }
    if (refBank) {
        let bank = await Bank.findOne({ where: { code: refBank }, select: ['id', 'bankName', 'code'] })
        if (!bank) {
            result.status = 1;
        }
        else {
            result.data = bank.id
        }
    }
    return result;
}

validateData.validateAccountName = async (data) => {
    let { refBank, accountNumber, accountName } = data;
    let result = { status: 0, data: accountName };
    if ((refBank || accountNumber) && !accountName) {
        result.status = 1;
        result.data = "";

    }
    if (accountName) {
        if (Config.data.FILE_UPLOAD_SETTING.subConfigs.CHECK_NAME_BANK_ACCOUNT && Config.data.FILE_UPLOAD_SETTING.subConfigs.CHECK_NAME_BANK_ACCOUNT.value) {
            let option = {
                method: 'POST',
                url: Config.data.BANK_CONFIGURATION.subConfigs.URL.value + Config.data.BANK_CONFIGURATION.subConfigs.VALIDATE_BANK_ACCOUNT.value,
                form: { accountNumber: accountNumber }
            }
            if (accountNumber) {
                let checkAccount = await rest.doRequest(option)
                checkAccount = JSON.parse(checkAccount)

                if (checkAccount.err !== 0 || checkAccount.data.custname !== accountName) {
                    result.status = 1;
                    result.data = "";

                }
            }
        }
    }
    return result;
}
validateData.validateBankAccountNumber = async (data) => {
    let { refBank, accountNumber, accountName } = data;
    let result = { status: 0, data: accountNumber };
    if ((refBank || accountName) && !accountNumber) {
        result.status = 1;
        result.data = "";
    }
    return result;
}


validateData.validateAutoLinkBank = (data) => {
    if ((Config.data.BANK_CONFIGURATION && Config.data.BANK_CONFIGURATION.subConfigs.NO_ALLOW_AGENT_AUTO_LINK_BANK && Config.data.BANK_CONFIGURATION.subConfigs.NO_ALLOW_AGENT_AUTO_LINK_BANK.value)) {
        data.accountNumber = "";
        data.refBank = "";
        data.accountName = "";
    } else {
        data.accountNumber = data.accountNumber ? crypto.encrypt(data.accountNumber) : "";

    }
    return data;
}




validateData.validateAPIKeys = (data) => {
    if (data) {
        data = data.trim();
    }
    return data;
}

validateData.validateHoursManual = async (data, field) => {
    let result = { status: 0, data: [], sametime: 0 };
    try {
        if (data['openHoursType'] == '247') {
            return result;
        }
        let days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
        let regex = new RegExp(constant.REGEX_RULE.REGEX_HOUR);
        if (data[field] && (!Array.isArray(data[field]))) {
            result.status = 1;
        }
        data[field].forEach(item => {
            if (!item.day || !days.includes(item.day)) {
                result.status = 1;
            }
            if (!item.status) {
                item.status = false;
                item.openHours = {
                    timeFrom: "-",
                    timeTo: "-"
                }
            }
            if (item.status && (!regex.test(item.openHours.timeFrom) || !regex.test(item.openHours.timeTo) || item.openHours.timeFrom == item.openHours.timeTo)) {
                result.status = 1;
            }
            if (item.status && item.openHours.timeFrom == item.openHours.timeTo) {
                result.sametime = 1;
            }
            result.data.push({
                day: item.day,
                status: item.status,
                openHours: item.openHours

            })
        })
        return result;


    } catch (err) {
        result.status = 1;
        log.logFile('validateData', 'validateImportHours', err.stack);
    }
    return result;
}



validateData.validateUniqueKYC = async (kycType, client, data, user, clientType, isSubMerchant = false) => {
    let { nric, electoral, passport } = data;
    let result = { status: true, errMessage: '' };
    if (!kycType) {
        result.errMessage = respCode.WRONG_FORMAT_KYC_TYPE.message;
        return result
    }
    let clientUpper = clientType ? clientType.toUpperCase() : client.toUpperCase();
    let checkUnique = (Config.data.NRIC && Config.data.NRIC.subConfigs[`VALIDATE_UNIQUE_KYC_${clientUpper}`]) ? (Config.data.NRIC.subConfigs[`VALIDATE_UNIQUE_KYC_${clientUpper}`] || {}).value : constant.VALIDATE_UNIQUE_KYC[clientUpper];
    if (!checkUnique) {
        return result;
    }
    let limit = (Config.data.NRIC.subConfigs[`LIMIT_SAME_KYC_${clientUpper}`] || {}).value || constant.LIMIT_SAME_KYC[clientUpper];
    let max = (Config.data.NRIC.subConfigs.MAX_FIND || {}).value || constant.LIMIT_SAME_KYC.MAX_FIND;
    if (!limit) {
        return result;
    }
    let opts = {};
    if (kycType == constant.KYC_TYPE.NEW_NRIC && nric) {
        opts = {
            'nric.code': [nric.code, Number(nric.code)],
            'nric.name': nric.name,
            'nric.type': nric.type,
            'nric.number': nric.number,
            'kycType': kycType
        }

    } else if (kycType == constant.KYC_TYPE.OLD_NRIC && oldNric) {
        opts = {
            'oldNric': oldNric,
            'kycType': kycType

        }

    } else if (kycType == constant.KYC_TYPE.PASSPORT && passport) {
        opts = {
            "passportInfo.passportNo": passport.passportNo,
            "passportInfo.countryCode": passport.countryCode

        }

    } else if (kycType == constant.KYC_TYPE.ID_CARD && nric) {
        opts = {
            "nric.idNumber": nric.idNumber,
            'kycType': kycType

        }
        if (passport && passport.passportNo) {
            opts = {
                'or': [
                    opts, {
                        "passportInfo.passportNo": passport.passportNo,
                        "passportInfo.countryCode": passport.countryCode
                    }
                ]
            }
        }
    } else if (kycType == constant.KYC_TYPE.ELECTION && electoral) {
        opts = {
            "electoral.idNumber": electoral.idNumber,
            'kycType': kycType

        }
        if (passport && passport.passportNo) {
            opts = {
                'or': [
                    opts, {
                        "passportInfo.passportNo": passport.passportNo,
                        "passportInfo.countryCode": passport.countryCode
                    }
                ]
            }
        }
    }
    else {
        result.status = false;
        return result;
    }
    let objData
    try {
        if (client == constant.CLIENT.MERCHANT) {
            opts.isSubMerchant = isSubMerchant ? true : false;
        }
        objData = await sails.models[client].find(opts).select(['id', 'type', 'phone', 'status', 'nric', 'electoral', 'passportInfo']).meta({ enableExperimentalDeepTargets: true }).limit(max);

    } catch (error) {
        console.log(error);
    }
    let count = objData.length;
    let listExists = [];
    objData.forEach(item => {
        if (item.type != user.type || item.id == user.id || item.phone == user.phone || item.status == constant.STATUS.CLOSED) {
            count--;
        }
        else {
            if (item.nric && item.nric.idNumber && item.nric.idNumber == nric.idNumber)
                listExists.push('idCard');
            if (item.electoral && item.electoral.idNumber && item.electoral.idNumber == electoral.idNumber)
                listExists.push('electoral');
            if (item.passportInfo && item.passportInfo.passportNo && item.passportInfo.passportNo == passport?.passportNo)
                listExists.push('passport');
        }
    })
    if (count >= limit) {
        result.status = false;
        if (listExists.includes('idCard')) result.errMessage = respCode.IDCARD_EXISTING.message;
        if (listExists.includes('electoral'))
            result.errMessage = result.errMessage.length ? result.errMessage + ", " + respCode.ELECTION_EXISTING.message : respCode.ELECTION_EXISTING.message;
        if (listExists.includes('passport'))
            result.errMessage = result.errMessage.length ? result.errMessage + ", " + respCode.PASSPORT_EXISTING.message : respCode.PASSPORT_EXISTING.message;
        if (result.errMessage == '') result.errMessage = respCode.ERR_EXISTED_KYC.message;
    }

    return result;
}

validateData.validateTypeNewNRIC = (data) => {
    let result = { status: 0, data: "" };
    let { nric, nricFront, nricBack } = data;
    if (!nric || !nric.code || !nric.name || !nric.type || !nric.number || !nricFront || !nricBack) {
        result.status = 1;
    } else {
        let checkCode = validateData.validateNricCode({ nricSD: nric.code });
        let checkName = validateData.validateNricName({ nricSD: nric.code, nricTownship: nric.name });
        let checkType = validateData.validateNricType({ nricType: nric.type });
        if (checkCode.status || checkName.status || checkType.status) {
            result.status = 1;
        }
    }
    return result;
}
validateData.validateTypeElectoral = (data) => {
    let result = { status: 0, data: "" };
    let { electoral, electoralFront, electoralBack } = data;
    let dateNow = new Date();
    if (!electoral || !electoral.idNumber || !electoralFront || !electoralBack || (electoral.issueDate && new Date(electoral.issueDate) > dateNow) || (electoral.expireDate && new Date(electoral.expireDate) < dateNow)) {
        result.status = 1;
    }
    return result;
}
validateData.validateTypeIdCard = (data) => {
    let result = { status: 0, data: "" };
    let { nric, nricFront, nricBack } = data;
    let dateNow = new Date();
    if (!nric || !nric.idNumber || !nricFront || !nricBack || !nric.issueDate || !nric.expireDate || new Date(nric.issueDate) > dateNow || new Date(nric.expireDate) < dateNow) {
        result.status = 1;
    }
    return result;
}
validateData.validateTypeOldNRIC = (data) => {
    let result = { status: 0, data: "" };
    let { oldNric, nricFront, nricBack } = data;
    if (!oldNric || !nricFront || !nricBack) {
        result.status = 1;
    }
    return result;
}
validateData.validateTypePassport = (data) => {
    let result = { status: 0, data: "" };
    let { passport, passportImage } = data;
    if (!passport || !passport.countryCode || !passport.passportNo || !passport.expireDate || !passportImage) {
        result.status = 1;
    } else {
        let checkCountry = validateData.validatePassportCountry("", "", passport.countryCode);
        let checkExpiry = validateData.validateExpiryDate("", "", passport.expireDate);
        if (checkCountry.status || checkExpiry.status) {
            result.status = 1;
        }

    }
    return result;
}
validateData.validateOgranizationName = async (data, field) => {
    let result = { status: 0, data: "" };

    let checkOgranizationName = await Customer.findOne({
        where: {
            organizationName: data[field],
            status: { '!=': ['closed'] }
        }
    })
    if (checkOgranizationName) {
        result.status = 1;
    }
    return result;
}

validateData.validateUpdateOgranizationName = async (data, field) => {
    let result = { status: 0, data: "" };

    let checkOgranizationName = await Customer.findOne({
        where: {
            organizationName: data[field],
            status: { '!=': ['closed'] }
        }
    })
    if (checkOgranizationName && checkOgranizationName.id != data.id) {
        result.status = 1;
    }
    return result;
}

validateData.validatePin = async (data, field) => {
    let result = { status: 0, data: "" };
    if (data[field]) {
        result.data = crypto.encryptAdvance(data[field], configEnv.ENCRYPT_PASSWORD);

    }
    return result;
}

validateData.validatePassword = async (data, field) => {
    let result = { status: 0, data: "" };
    if (data[field]) {
        result.data = crypto.encryptAdvance(data[field], configEnv.ENCRYPT_PASSWORD);

    }
    return result;
}

validateData.validateOfferManual = async (data, field) => {
    let { userClient } = data;
    let result = { status: 0, data: "" };
    if (data[field] && userClient) {
        let objectOffer = await OfferFactory.findOne({ id: data[field] }).select(['id', 'code', 'name']);
        if (!objectOffer || objectOffer.role != userClient) {
            result.status = 1;
        } else {
            result.data = objectOffer.id;
        }
    }
    return result;
}

validateData.validatebusinessCategory = async (data, field) => {
    let result = { status: 0, data: "" };
    let listBusinessCategory = (Config.data.CORPORATE.subConfigs.BUSINESS_CATEGORY_LIST || {}).value || [];
    if (typeof listBusinessCategory == 'string')
        listBusinessCategory = JSON.parse(listBusinessCategory) || [];
    if (data[field] && listBusinessCategory.indexOf(data[field]) === -1) {
        result.status = 1;
    }
    return result;
}
validateData.validateUserIsMasterAgent = async (data, field) => {
    let result = { status: 0, data: "" };
    console.log(data, field)
    if (data.masterAgent) {
        let masterAgentId = data.masterAgent, agentOffer = data.offer;
        if (masterAgentId && masterAgentId.id) masterAgentId = data.masterAgent.id
        if (agentOffer && agentOffer.id) agentOffer = agentOffer.id

        let masterAgent = await Agent.findOne({ id: masterAgentId }).select(['id', 'code', 'name', 'phone', 'offer']);
        if (!masterAgent) {
            result.status = 1;
        } else {
            if (Config.data.FILE_UPLOAD_SETTING.subConfigs.AGENT.value.offerMapping[agentOffer] != masterAgent.offer) {
                result.status = 1;
            } else {
                result.data = masterAgent
            }
        }
    } else {
        result.data = {}
    }
    return result;
}

/* Validate data of request follow config in config/FILTER_REQUEST */
validateData.validateFilterRequest = (reportConfig = null, req) => {
    /* 
        1. Get and check config in config/FILTER_REQUEST.
        2. Validate require fields.
        3. Validate time (startDate or endDate or both or not both).
    */

    const dataBody = req.body
    let { startDate, endDate, fromDate, toDate, limit, number, startCreated, endCreated } = dataBody
    startDate = startDate || fromDate || startCreated;
    endDate = endDate || toDate || endCreated;
    limit = limit || number || constant.NUM_LIST_ITEM;

    // 1.
    let config = Config.data.FILTER_REQUEST.subConfigs?.[reportConfig || "DEFAULT"]?.value
        || Config.data.FILTER_REQUEST.subConfigs?.DEFAULT.value
        || { defaultTime: 0, validateTime: 0, requireField: [] }

    if (config?.defaultTime && typeof config?.defaultTime != 'number') config.defaultTime = 0
    if (config?.validateTime && typeof config?.validateTime != 'number') config.validateTime = 0

    // 2.
    if (config?.requireField && config?.requireField?.length != 0) {
        for (let i = 0; i < config.requireField.length; i++) {
            if (!dataBody[config.requireField[i]]) { limit = 0; break; }
        }
    }

    // 3.
    const dateNow = new Date();
    if (limit != 0) {
        if (startDate && endDate) {
            let ranger = (new Date(endDate) - new Date(startDate)) / (1000 * 60 * 60 * 24)
            if (ranger < 0) throw new Error(`From date must less than to date !`)
            if (config?.validateTime && (ranger > config.validateTime)) {
                throw new Error(sails.__(`The date interval you search for must be smaller ${config.validateTime} day`))
            }
        } else {
            if (startDate && config?.validateTime) {
                endDate = new Date(startDate).setDate(new Date(startDate).getDate() + config.validateTime)
                if (new Date(endDate).getTime() > dateNow.getTime()) {
                    endDate = dateNow
                }
            } else if (endDate && config?.validateTime) {
                startDate = new Date(endDate).setDate(new Date(endDate).getDate() - config.validateTime)
            } else {
                if (config?.defaultTime) {
                    endDate = dateNow
                    startDate = new Date().setDate(dateNow.getDate() - config.defaultTime)
                }
            }
        }
        if ((endDate && (new Date(endDate).setHours(0, 0, 0, 0) > dateNow.getTime())) || (startDate && (new Date(startDate).setHours(0, 0, 0, 0) > dateNow.getTime()))) {
            throw new Error(`Error time must less than present time !`);
        }

        endDate = moment(endDate).format('YYYY-MM-DD')
        startDate = moment(startDate).format('YYYY-MM-DD')
    }

    return { ...dataBody, startDate, endDate, fromDate: startDate, toDate: endDate, limit };
}


validateData.getThaiAddress = async (addressIdentity = 'PROVINCE', value, additionalQuery = {}, projection = {}) => {
    try {
        let identity = Config.data.REGEX_RULE.subConfigs.THAI_ADDRESS_IDENTITY.value[addressIdentity];
        if (!identity || !value) return { status: 1 }

        let thaiName = value.substring(identity.length);
        if (!thaiName) return { status: 1 }

        let collection = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection(addressIdentity.toLowerCase());
        let data = await collection.findOne({ name: { $regex: new RegExp(thaiName.trim(), 'i') }, ...additionalQuery }, { projection });
        if (data && data._id) {
            data.id = data._id.toString()
            delete data._id
        } else {
            return { status: 1 }
        }

        return { status: 0, data };
    } catch (e) {
        return { status: 1 }
    }
}

validateData.validateInternationalPhone = (data, field, fieldValue, validateConfig) => {
    const result = { status: 0, data: "" };
    if (!fieldValue) {
        result.status = 1
        return result
    }
    let { countryCallingCode, areaCode, channel } = data
    result.data = common.buildInternationalPhoneNumber(fieldValue, countryCallingCode, areaCode, channel == 'agent')
    return result
}

validateData.validateDateRange = (data, field, fieldValue, validateConfig) => {
    const result = { status: 1, data: "" };
    try {
        if (!fieldValue) {
            result.status = 0;
            return result;
        }
        if (isNaN((new Date(fieldValue).getTime()))) {
            return result;
        }
        const { minDateBuilderKey, maxDateBuilderKey } = validateConfig;
        let minDate = null, maxDate = null;
        if (minDateBuilderKey) {
            const operations = Config?.data?.STATIC_DATA?.subConfigs?.[minDateBuilderKey]?.value || constant[minDateBuilderKey];
            minDate = common.buildDate(operations)
        }
        if (maxDateBuilderKey) {
            const operations = Config?.data?.STATIC_DATA?.subConfigs?.[maxDateBuilderKey]?.value || constant[maxDateBuilderKey];
            maxDate = common.buildDate(operations)
        }
        if (minDate && moment(fieldValue).isBefore(minDate)) {
            return result;
        }
        if (maxDate && moment(fieldValue).isAfter(maxDate)) {
            return result;
        }
        result.status = 0;
        result.data = moment(fieldValue).format('YYYY-MM-DD')
    } catch (err) {
        log.logFile('validateData', 'validateDateRange', err.stack);
    }
    return result;
}
validateData.validateElectoralId = (data) => {
    let result = { status: 0, data: "" };
    let nricCodes = (Config.data.NRIC.subConfigs.ELECTORAL_ID || {}).value || "";
    if (data.idNumber) {
        if (nricCodes.includes(parseInt(data.idNumber))) {
            result.data = data.idNumber;
        } else {
            result.status = 1;
        }
    }
    return result;
}





module.exports = validateData;
