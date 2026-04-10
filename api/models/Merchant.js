/**
 * Merchant.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

const ObjectId = require('mongodb').ObjectId;
const mongo = require('mongodb');
const { createCanvas, loadImage, Image } = require('canvas');
const qrcode = require('qrcode');
const path = require('path');
let moment = require('moment');

module.exports = {
    PUBLIC_FIELDS: ["id", 'code', 'address', 'nric', 'birth', 'name', 'regName', 'type', 'phone', 'email', 'gender', 'roles', 'avatar', 'mcc', 'status', 'province', 'country', 'acquirer', 'township', 'accountName', 'accountNumber', 'qrcode', 'openClosed', 'createdAt', 'lang', 'lat', 'long', 'images', 'ownerInfo', 'offer', 'owner', 'isSubMerchant', 'contactNumber', 'oldNric', 'passportInfo', 'nricImages', 'kycType', 'accountType', 'district', 'maritalStatus', 'phone2', 'electoral'],
    PUBLIC_LOCATION: ['id', 'code', 'avatar', 'name', 'regName', 'phone', 'email', 'gender', 'province', 'country', 'township', 'openClosed', 'lat', 'long', 'images', 'shopImages', 'address', 'owner', 'type', 'status'],
    SHORT_FIELDS: ['id', 'code', 'phone', 'name'],
    STATUS: {
        PENDING: 'pending',// initial state when create user on database
        INIT: 'init',// initial state when create user on database
        ACTIVE: 'active',// status of active user, after finish all registration
        INACTIVE: 'inactive',// status of active user, after finish all registration
        LOCKED: 'locked',// status when user's locked by admin
        // DEACTIVATED: 'deleted',// user is deleted by admin
        CLOSED: 'closed',// user is deleted by admin
        GENERAL_FRAUD: "generalFraud",
        BLACKLIST: "blacklist",
        SUSPEND: 'suspend'
    },
    cache: {},

    // triggerAction: ['history'],//history',
    attributes: {
        citizenId: { type: 'string', required: false }, // citizenId
        // walletId: { type: 'string', required: false, defaultsTo: '' },
        code: { type: 'string', required: true, unique: true },

        //MP custom fields
        billerId: { type: 'string', required: false, defaultsTo: '010556106207600' },
        merchantId: { type: 'string', required: false },
        citizenId: { type: 'string', required: false },

        name_en: { type: 'string', required: false },
        fee: { type: 'json', defaultsTo: {} }, // { mdr_mp: 'double', mdr_pp: 'double', transaction_mp: 'double', transaction_pp: 'double'} DECIMAL(6,2)
        tax: { type: 'json', defaultsTo: {} }, // { vat_pp: 'double', wht_pp: 'double', vat_mp: 'double', wht_mp: 'double'} DECIMAL(6,2)
        businessYear: { type: 'number' },
        businessMonth: { type: 'number' },
        printAt: { type: 'ref', columnType: 'datetime' },
        uploadedAt: { type: 'ref', columnType: 'datetime' },
        uploadedBy: { type: 'json', defaultsTo: {} }, // {id, code, phone}
        occupation: { type: 'string', defaultsTo: '' }, // {code, desc, riskLevel}
        businessType: { type: 'json', defaultsTo: {} },
        businessSalary: { type: 'string' },
        marketName: { type: 'string' },
        productImage: { type: 'string', defaultsTo: '' },
        selfieLocation: { type: 'string', defaultsTo: '' },
        selfieLocationUploadedDate: { type: 'ref', columnType: 'datetime', defaultsTo: '' },
        titleCode: { type: 'string', defaultsTo: '' },
        title: { type: 'string', defaultsTo: '' },
        title_en: { type: 'string', defaultsTo: '' },
        firstName: { type: 'string', defaultsTo: '' },
        lastName: { type: 'string', defaultsTo: '' },
        shortName: { type: 'string', defaultsTo: '' },
        shortName_en: { type: 'string', defaultsTo: '' },
        companyInfo: { type: 'json', defaultsTo: {} },
        trueBeneficiaries: { type: 'json', defaultsTo: [] },
        advPaymentConfig: { type: 'json', defaultsTo: {} },
        avgSale: { type: 'string', allowNull: true },
        settlementMethod: { type: 'json', defaultsTo: {} },
        advPaymentConfig: { type: 'json', defaultsTo: {} },
        incomeSource: { type: 'json', defaultsTo: [], columnType: 'array' },
        incomeSourceNation: { type: 'string', defaultsTo: '', allowNull: true },
        incomeSourceName: { type: 'json', defaultsTo: [], columnType: 'array' },
        incomeSourceNationName: { type: 'string', defaultsTo: '', allowNull: true },
        //End MP custom fields

        name: { type: 'string', required: true },
        regName: { type: 'string', defaultsTo: '', allowNull: true },
        ownerName: { type: 'string', defaultsTo: '' }, // name of owner 
        ownerInfo: { type: 'json' },// information for Representative
        type: { type: 'string', isIn: ['individual', 'thirdparty', 'individual_comercial', 'juristic', 'merchant'], defaultsTo: 'juristic', allowNull: true },

        phone: { type: 'string', required: true },
        phone2: { type: 'string', required: false, allowNull: true },
        contactNumber: { type: 'string', defaultsTo: '' },
        email: { type: 'string', defaultsTo: '', allowNull: true },
        maritalStatus: { type: 'string', isIn: ['single', 'married', 'divorced', 'widowed', 'separated'], defaultsTo: 'single' },
        gender: { type: 'string', isIn: ['Male', 'Female'], defaultsTo: 'Male' },
        birth: { type: 'string', allowNull: true },
        roles: { type: 'json', defaultsTo: [], columnType: 'array' },//roles for subagent
        avatar: { type: 'string', defaultsTo: '' },
        unitNo: { type: 'string', defaultsTo: '' },
        soi: { type: 'string', defaultsTo: '' },
        street: { type: 'string', defaultsTo: '' },
        township: { type: 'json', defaultsTo: {} }, // {code:1, name: "abg"}
        district: { type: 'json', defaultsTo: {} }, // {code:1, name: "abg"}
        province: { type: 'json', defaultsTo: {} }, //{id, name,code}
        country: { type: 'json', defaultsTo: {} },//{id, name,code}
        acquirer: { type: 'json', defaultsTo: {} },
        contract: { type: 'string', defaultsTo: '' },
        contractNo: { type: 'string', defaultsTo: '' },
        mcc: { type: 'json', defaultsTo: {} },
        currentContact: { type: 'json', defaultsTo: {} },
        workingContact: { type: 'json', defaultsTo: {} },
        merchantContact: { type: 'json', defaultsTo: {} },
        openHoursType: { type: 'string', defaultsTo: "customHour", allowNull: true },//["24/7", "customHour"]
        openHours: { type: 'json', defaultsTo: [], columnType: 'array' },
        shopImages: { type: 'json', defaultsTo: [], columnType: 'array' },
        address: { type: 'string', allowNull: true },

        owner: { type: 'json' },//if this is sub merchant user, it's merchant who manager the user - {id, code, phone, name, regName, roles}

        offer: { type: 'string', defaultsTo: '' },//id offer factory - hang nguoi dung


        status: { type: 'string', defaultsTo: 'pending' },//active, pending, inactive
        lockedBy: { type: 'json', defaultsTo: {} },//{id, name, roles}
        activatedBy: { type: 'json', defaultsTo: {} },//{id, name, roles}
        statusChangedAt: { type: 'ref', columnType: 'datetime' },

        /**
         * @description indecated user is doing transaction or not, if doing transaction then lock user
         */
        state: { type: 'string', isIn: ['released', 'inProgress'], defaultsTo: 'released' },
        stateChangedAt: { type: 'ref', columnType: 'datetime' }, // date when status of customer change

        //onboardAgent: {type: 'string', defaultsTo: ''}, //id of agent

        createdBy: { type: 'json', defaultsTo: {} },//{id, name, roles}
        updatedBy: { type: 'json', defaultsTo: {} },//{id, name, roles}


        lang: { type: 'string', defaultsTo: 'my', allowNull: true },

        lastOnlineAt: { type: 'ref', columnType: 'datetime' },
        firebaseToken: { type: 'string', allowNull: true },
        deviceId: { type: 'string', allowNull: true },

        note: { type: 'string', defaultsTo: '', allowNull: true }, //this field is only for officer

        devGrp: { type: 'number', defaultsTo: 0, columnType: 'integer' },//for only dev
        qrcode: { type: 'string', allowNull: true },
        qrcodeImage: { type: 'string', allowNull: true },

        lat: { type: 'number', defaultsTo: 0, columnType: 'float' },
        long: { type: 'number', defaultsTo: 0, columnType: 'float' },
        kycType: { type: 'string', isIn: ['idCard', 'electoral', 'passport'], defaultsTo: '', allowNull: true },
        oldNric: { type: 'string', allowNull: true },
        passportInfo: { type: 'json', defaultsTo: {} },//{countryCode:"MM",passportNo:"xxxxxxxxxxxx",expireDate: "2020-12-02", image:"path/filename.jpg"}
        nric: { type: 'json' }, // //{"code": NumberInt(9), "name": "MA HTA LA", "type": "N", "number": "256854"}
        nricImages: { type: 'json', defaultsTo: {} }, // [{"type": "front","url": "Uploads/8ddb1a7c-dc34-40ef-82f0-e5c8881dd919.jpg"},{"type": "back", "url": "Uploads/3393920a-08b0-459b-ac79-0911187fdb2c.jpg"}]
        // nric: { type: 'string', allowNull: true }, // identify information as string of user
        // nricStatus: { type: 'string', isIn: ['pending', 'approved', 'none'], defaultsTo: 'none' },
        electoral: { type: 'json' }, // Election card information
        electoralImages: { type: 'json', columnType: 'array' },
        favourites: { type: 'json', defaultsTo: [] },
        refBank: { type: 'string', defaultsTo: '', allowNull: true },
        bankBranch: { type: 'string', defaultsTo: '', allowNull: true },
        accountName: { type: 'string', defaultsTo: '', allowNull: true },
        accountNumber: { type: 'string', defaultsTo: '', allowNull: true },
        openClosed: { type: 'string', defaultsTo: '7h-9h00' },
        images: { type: 'json', defaultsTo: [], columnType: 'array' },
        regAt: { type: 'ref', columnType: 'datetime' },
        isSubMerchant: { type: 'boolean', defaultsTo: false },
        // batchId: { type: 'string', defaultsTo: '' }, // if of collection batch
        // batchStatus: { type: 'string', isIn: ['released', 'inProgress', 'error', 'none'], defaultsTo: 'none' }, // status of batch
        approvedAt: { type: 'ref', columnType: 'datetime' }, // date when status of customer change
        approvedBy: { type: 'json', defaultsTo: {} }, //{id, name, roles, client} - admin user who change status of the user's document

        //thirdparty callback url - to push payment result
        callbackUrl: { type: 'string', allowNull: true },
        //thirdparty redirect url - to push payment result
        redirectUrl: { type: 'string', allowNull: true },
        encryptionKey: { type: 'string', allowNull: true },
        commission: { type: 'string', defaultsTo: '', allowNull: true },
        // fee: { type: 'json', defaultsTo: {} }, //config Speical Fee
        limitShop: { type: 'boolean', defaultsTo: false },
        listShop: { type: 'json', defaultsTo: [], columnType: 'array' },

        /**
         * {type: internal/external, n: 1} - n = settlement dates
         */
        accountType: { type: 'json', defaultsTo: { type: 'external' } },
        globalStatus: { type: "string", defaultsTo: 'live' },// use for create unique index with phone, live mean status = active/locked, if user is deleted, globalStatus = 'closed' + userid

        introducerDetail: { type: 'json', defaultsTo: {} },//{type:["self",'other"], name, nric,position,phone,village, subTowership}
        documents: { type: 'json', defaultsTo: {} }, //{"bankLinkageForm":"","bankAccountForm":"","agreementContract":"","businessDocuments":""}
        nationality: { type: 'string', allowNull: true },
        typeRegister: { type: 'string', allowNull: true, defaultsTo: 'manual' },// upload, manual
        //new field
        tinNumber: { type: 'string', required: true }, // update debt Certificate to tinNumber for CR
        registeredCapital: { type: 'string', required: true },
        businessType: { type: 'string' },
        numberOfStaff: { type: 'number', required: true },
        numberOfOutlet: { type: 'number', allowNull: true },
        annualIncome: { type: 'number', allowNull: true },
        estmAnnualReveue: { type: 'number', allowNull: true },
        mapLocation: { type: 'string', required: false },
        // businessCertificate: { type: 'json', required: true },//{images : ['image1',...], issueDate : '01/01/2024', expiredDate: '05/05/2024'}
        // debtCertificate: { type: 'json', required: true },//{images : ['image1',...], issueDate : '01/01/2024', expiredDate: '05/05/2024'}
        //Introduce Information
        staffReferral: { type: 'string', required: false },
        branch: { type: 'string', defaultsTo: '' },//code of branch
        dateOpening: { type: 'ref', columnType: 'datetime' } // date when corporate open


    },

    validateCreateMerchantFields: {
        individual: [
            { fieldMapping: 'type', field: "type", isRequired: true, message: respCode.WRONG_FORMAT_CODE.message, dropdown: ['individual', 'thirdparty', 'individual_comercial', 'juristic'] },
            { fieldMapping: 'mcc', field: "businessType", isRequired: true, message: respCode.WRONG_FORMAT_CATEGORY.message },
            { fieldMapping: 'title', type: "string", field: "title", isRequired: false, message: respCode.WRONG_FORMAT_TITLENAME.message },
            { fieldMapping: 'title_en', type: "string", field: "title", isRequired: false, message: respCode.WRONG_FORMAT_TITLENAME.message },
            { fieldMapping: 'code', type: "string", field: "code", isRequired: true, message: respCode.WRONG_FORMAT_CODE.message },
            { fieldMapping: 'name', type: "string", field: "name", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_NAME.message },
            { fieldMapping: 'regName', type: "string", field: "name", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_NAME.message },
            { fieldMapping: 'firstName', type: "string", field: "firstName", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_NAME.message },
            { fieldMapping: 'lastName', type: "string", field: "lastName", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_SURNAME.message },
            { fieldMapping: 'phone', type: "string", field: "phone", isRequired: true, regex: "PHONE_RULE", message: respCode.WRONG_FORMAT_PHONE.message },
            { fieldMapping: 'email', type: "string", field: "email", isRequired: false, type: 'email', message: respCode.WRONG_FORMAT_EMAIL.message },
            { fieldMapping: 'citizenId', type: "string", field: "citizenId", isRequired: true, message: respCode.WRONG_FORMAT_CITIZENID?.message },
            { fieldMapping: 'soi', type: "string", field: "soi", isRequired: false, message: respCode.WRONG_FORMAT_SOI?.message },
            { fieldMapping: 'street', type: "string", field: "street", isRequired: false, message: respCode.WRONG_FORMAT_SOI?.message },
            { fieldMapping: 'moo', type: "string", field: "moo", isRequired: false, message: respCode.WRONG_FORMAT_MOO?.message },
            { fieldMapping: 'unitNo', type: "string", field: "unitNo", isRequired: false, message: respCode.WRONG_FORMAT_UNITNO?.message },
            { fieldMapping: 'province', field: "province", isRequired: true, message: respCode.WRONG_BUSINESS_PROVINCE.message },
            { fieldMapping: 'district', field: "district", isRequired: true, message: respCode.WRONG_BUSINESS_DISTRICT.message },
            { fieldMapping: 'township', field: "township", isRequired: true, message: respCode.WRONG_BUSINESS_TOWNSHIP.message },
            { fieldMapping: 'workingContact', field: "workingContact", isRequired: false, message: respCode.WRONG_FORMAT_WORKING_CONTACT.message },
            { fieldMapping: 'merchantContact', field: "merchantContact", isRequired: false, message: respCode.WRONG_FORMAT_MERCHANT_CONTACT.message },
            { fieldMapping: 'currentContact', field: "currentContact", isRequired: false, message: respCode.WRONG_FORMAT_CURRENT_CONTACT.message },
            { fieldMapping: 'lat', field: "lat", isRequired: false, type: 'lat', message: respCode.WRONG_FORMAT_LAT.message },
            { fieldMapping: 'long', field: "long", isRequired: false, type: 'long', message: respCode.WRONG_FORMAT_LONG.message },
            { fieldMapping: 'birth', field: "birth", isRequired: false, message: respCode.WRONG_FORMAT_BIRTH.message }, //specialValidation: "validateBirth",
            { fieldMapping: 'businessYear', field: "businessYear", isRequired: true, type: 'number', message: respCode.WRONG_FORMAT_BUSINESS_YEAR.message },
            { fieldMapping: 'businessMonth', field: "businessMonth", isRequired: false, type: 'number', message: respCode.WRONG_FORMAT_BUSINESS_MONTH.message },
            { fieldMapping: 'incomeSourceName', field: "incomeSourceName", isRequired: true, message: respCode.WRONG_FORMAT_SOURCE_INCOME.message },
            { fieldMapping: 'incomeSourceNationName', field: "incomeSourceNationName", isRequired: false, type: 'string', message: respCode.WRONG_FORMAT_SOURCE_INCOME_NATION_NAME.message },
            { fieldMapping: 'documents', field: "documents", isRequired: true, message: respCode.WRONG_FORMAT_APPLICATION_DOC.message },
            { fieldMapping: 'marketName', field: 'marketName', message: respCode.WRONG_FORMAT_MARKET_NAME.message },
            { fieldMapping: 'productImage', field: 'productImage', isRequired: true, message: respCode.WRONG_FORMAT_PRODUCT_IMAGE.message },
            { fieldMapping: 'shopImage', field: 'shopImage', isRequired: true, message: respCode.WRONG_FORMAT_SHOP_IMAGE.message },
            { fieldMapping: 'selfieLocation', field: 'selfieLocation', message: respCode.WRONG_FORMAT_SELFIE_LOCATION.message },
            { fieldMapping: 'selfieLocationUploadedDate', field: 'selfieLocationUploadedDate', message: respCode.WRONG_FORMAT_SELFIE_LOCATION.message },
            { fieldMapping: 'regAt', field: "regAt", message: respCode.WRONG_FORMAT_REG_AT?.message },
            { fieldMapping: 'offer', field: "offer", message: respCode.WRONG_OFFER.message },
        ],
        individual_comercial: [
            { fieldMapping: 'type', field: "type", isRequired: true, message: respCode.WRONG_FORMAT_CODE.message, dropdown: ['individual', 'thirdparty', 'individual_comercial', 'juristic'] },
            { fieldMapping: 'mcc', field: "businessType", isRequired: true, message: respCode.WRONG_FORMAT_CATEGORY.message },
            { fieldMapping: 'title', type: "string", field: "title.name", isRequired: false, message: respCode.WRONG_FORMAT_TITLENAME.message },
            { fieldMapping: 'title_en', type: "string", field: "title.name_en", isRequired: false, message: respCode.WRONG_FORMAT_TITLENAME.message },
            { fieldMapping: 'titleCode', type: "string", field: "title.code", isRequired: false, message: respCode.WRONG_FORMAT_TITLENAME.message },
            { fieldMapping: 'name', type: "string", field: "name", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_NAME.message },
            { fieldMapping: 'regName', type: "string", field: "name", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_NAME.message },
            { fieldMapping: 'firstName', type: "string", field: "firstName", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_NAME.message },
            { fieldMapping: 'lastName', type: "string", field: "lastName", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_SURNAME.message },
            { fieldMapping: 'shortName', type: "string", field: "shortName", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_SHORT_NAME.message },
            { fieldMapping: 'shortName_en', type: "string", field: "shortName_en", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_SHORT_NAME.message },
            { fieldMapping: 'phone', type: "string", field: "phone", isRequired: true, regex: "PHONE_RULE", message: respCode.WRONG_FORMAT_PHONE.message },
            { fieldMapping: 'email', type: "string", field: "email", isRequired: true, type: 'email', message: respCode.WRONG_FORMAT_EMAIL.message },
            { fieldMapping: 'citizenId', type: "string", field: "citizenId", isRequired: true, message: respCode.WRONG_FORMAT_CITIZENID?.message },
            { fieldMapping: 'merchantContact.soi', type: "string", field: "soi", isRequired: true, message: respCode.WRONG_FORMAT_SOI?.message },
            { fieldMapping: 'merchantContact.street', type: "string", field: "street", isRequired: true, message: respCode.WRONG_FORMAT_SOI?.message },
            { fieldMapping: 'merchantContact.moo', type: "string", field: "moo", isRequired: true, message: respCode.WRONG_FORMAT_MOO?.message },
            { fieldMapping: 'merchantContact.unitNo', type: "string", field: "unitNo", isRequired: true, message: respCode.WRONG_FORMAT_UNITNO?.message },
            { fieldMapping: 'merchantContact.province', field: "province", isRequired: true, message: respCode.WRONG_BUSINESS_PROVINCE.message },
            { fieldMapping: 'merchantContact.district', field: "district", isRequired: true, message: respCode.WRONG_BUSINESS_DISTRICT.message },
            { fieldMapping: 'merchantContact.township', field: "township", isRequired: true, message: respCode.WRONG_BUSINESS_TOWNSHIP.message },
            { fieldMapping: 'lat', field: "lat", isRequired: true, type: 'lat', message: respCode.WRONG_FORMAT_LAT.message },
            { fieldMapping: 'long', field: "long", isRequired: true, type: 'long', message: respCode.WRONG_FORMAT_LONG.message },
            { fieldMapping: 'nationality', type: "string", field: "nationality", isRequired: true, regex: "NATIONALITY_RULE", message: respCode.WRONG_FORMAT_NATIONALITY.message },
            { fieldMapping: 'birth', field: "birth", specialValidation: "validateBirth", isRequired: true, message: respCode.WRONG_FORMAT_BIRTH.message },
            { fieldMapping: 'businessYear', field: "businessYear", isRequired: true, type: 'number', message: respCode.WRONG_FORMAT_BUSINESS_YEAR.message },
            { fieldMapping: 'businessMonth', field: "businessMonth", isRequired: false, type: 'number', message: respCode.WRONG_FORMAT_BUSINESS_MONTH.message },
            { fieldMapping: 'incomeSourceName', field: "incomeSourceName", isRequired: true, type: 'string', message: respCode.WRONG_FORMAT_SOURCE_INCOME.message },
            { fieldMapping: 'incomeSourceNationName', field: "incomeSourceNationName", isRequired: true, type: 'string', message: respCode.WRONG_FORMAT_SOURCE_INCOME_NATION_NAME.message },
            { fieldMapping: 'avgSale', field: "avgSale", isRequired: true, type: 'number', message: respCode.WRONG_FORMAT_AVG_SALE.message },
            { fieldMapping: 'accountType.type', field: "settleType", isRequired: true, type: 'string', message: respCode.WRONG_FORMAT_SETTLE_CONFIG.message },
            { fieldMapping: 'accountType.n', field: "settlePeriod", type: 'number', message: respCode.WRONG_FORMAT_SETTLE_CONFIG.message },
            { fieldMapping: 'settlementMethod.netMrdFee', field: "netMrdFee", type: 'boolean', message: respCode.WRONG_FORMAT_NET_MRD_FEE.message },
            { fieldMapping: 'settlementMethod.txnByEmail', field: "txnByEmail", type: 'boolean', message: respCode.WRONG_FORMAT_TXN_BY_EMAIL.message },
            { fieldMapping: 'documents.application', field: "applicationDoc", isRequired: true, type: 'string', message: respCode.WRONG_FORMAT_APPLICATION_DOC.message },
            { fieldMapping: 'documents.supportApplication', field: "supportApplicationDoc", isRequired: true, type: 'array', message: respCode.WRONG_FORMAT_SUPPORT_APPLICATION_DOC.message },
            { fieldMapping: 'documents.other', field: "otherDoc", isRequired: true, type: 'array', message: respCode.WRONG_FORMAT_OTHER_DOC.message },

            { fieldMapping: 'refBank', field: "refBank", isRequired: true, type: 'string', message: respCode.INVALID_BANK_CODE.message },
            { fieldMapping: 'bankBranch', field: "bankBranch", isRequired: true, type: 'string', message: respCode.INVALID_BANK_CODE.message },
            { fieldMapping: 'accountName', field: "bankAccountName", isRequired: true, type: 'string', message: respCode.INVAILD_BANK_ACCOUNT_HOLDER.message },
            { fieldMapping: 'accountNumber', field: "bankAccountNo", isRequired: true, type: 'string', message: respCode.INVAILD_BANK_ACCOUNT_NUMBER.message },
            { fieldMapping: 'regAt', field: "regAt", message: respCode.WRONG_FORMAT_REG_AT?.message },
        ],
        juristic: [
            { fieldMapping: 'name', type: "string", field: "name", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_NAME.message },
            { fieldMapping: 'regName', type: "string", field: "name", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_NAME.message },
            { fieldMapping: 'mcc', field: "businessType", isRequired: true, message: respCode.WRONG_FORMAT_CATEGORY.message },
            { fieldMapping: 'shortName', type: "string", field: "shortName", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_SHORT_NAME.message },
            { fieldMapping: 'shortName_en', type: "string", field: "shortName_en", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_SHORT_NAME.message },
            { fieldMapping: 'type', field: "type", isRequired: true, message: respCode.WRONG_FORMAT_CODE.message, dropdown: ['individual', 'thirdparty', 'individual_comercial', 'juristic'] },
            { fieldMapping: 'phone', type: "string", field: "contactInfo.phone", isRequired: true, regex: "PHONE_RULE", message: respCode.WRONG_FORMAT_PHONE.message },
            { fieldMapping: 'email', type: "string", field: "contactInfo.email", isRequired: true, type: 'email', message: respCode.WRONG_FORMAT_EMAIL.message },
            { fieldMapping: 'firstName', type: "string", field: "contactInfo.firstName", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_NAME.message },
            { fieldMapping: 'lastName', type: "string", field: "contactInfo.lastName", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_NAME.message },
            // { fieldMapping: 'citizenId', type: "string", field: "citizenId", isRequired: false, message: respCode.WRONG_FORMAT_CITIZENID?.message },
            { fieldMapping: 'merchantContact.soi', type: "string", field: "soi", isRequired: true, message: respCode.WRONG_FORMAT_SOI?.message },
            { fieldMapping: 'merchantContact.street', type: "string", field: "street", isRequired: true, message: respCode.WRONG_FORMAT_SOI?.message },
            { fieldMapping: 'merchantContact.moo', type: "string", field: "moo", isRequired: true, message: respCode.WRONG_FORMAT_MOO?.message },
            { fieldMapping: 'merchantContact.unitNo', type: "string", field: "unitNo", isRequired: true, message: respCode.WRONG_FORMAT_UNITNO?.message },
            { fieldMapping: 'merchantContact.province', field: "province", isRequired: true, message: respCode.WRONG_BUSINESS_PROVINCE.message },
            { fieldMapping: 'merchantContact.district', field: "district", isRequired: true, message: respCode.WRONG_BUSINESS_DISTRICT.message },
            { fieldMapping: 'merchantContact.township', field: "township", isRequired: true, message: respCode.WRONG_BUSINESS_TOWNSHIP.message },
            { fieldMapping: 'workingContact', field: "workingContact", isRequired: true, message: respCode.WRONG_FORMAT_WORKING_CONTACT.message },
            { fieldMapping: 'lat', field: "lat", isRequired: true, type: 'lat', message: respCode.WRONG_FORMAT_LAT.message },
            { fieldMapping: 'long', field: "long", isRequired: true, type: 'long', message: respCode.WRONG_FORMAT_LONG.message },
            { fieldMapping: 'nationality', type: "string", field: "nationality", isRequired: true, regex: "NATIONALITY_RULE", message: respCode.WRONG_FORMAT_NATIONALITY.message },
            { fieldMapping: 'businessYear', field: "businessYear", isRequired: true, type: 'number', message: respCode.WRONG_FORMAT_BUSINESS_YEAR.message },
            { fieldMapping: 'businessMonth', field: "businessMonth", isRequired: false, type: 'number', message: respCode.WRONG_FORMAT_BUSINESS_MONTH.message },
            { fieldMapping: 'incomeSourceName', field: "incomeSourceName", isRequired: true, type: 'string', message: respCode.WRONG_FORMAT_SOURCE_INCOME.message },
            { fieldMapping: 'incomeSourceNationName', field: "incomeSourceNationName", isRequired: true, type: 'string', message: respCode.WRONG_FORMAT_SOURCE_INCOME_NATION_NAME.message },
            { fieldMapping: 'avgSale', field: "avgSale", isRequired: true, type: 'number', message: respCode.WRONG_FORMAT_AVG_SALE.message },
            { fieldMapping: 'accountType.type', field: "settleType", isRequired: true, type: 'string', message: respCode.WRONG_FORMAT_SETTLE_CONFIG.message },
            { fieldMapping: 'accountType.n', field: "settlePeriod", type: 'number', message: respCode.WRONG_FORMAT_SETTLE_CONFIG.message },
            { fieldMapping: 'settlementMethod.netMrdFee', field: "netMrdFee", type: 'boolean', message: respCode.WRONG_FORMAT_NET_MRD_FEE.message },
            { fieldMapping: 'settlementMethod.txnByEmail', field: "txnByEmail", type: 'boolean', message: respCode.WRONG_FORMAT_TXN_BY_EMAIL.message },
            { fieldMapping: 'documents.application', field: "applicationDoc", isRequired: true, type: 'string', message: respCode.WRONG_FORMAT_APPLICATION_DOC.message },
            { fieldMapping: 'documents.supportApplication', field: "supportApplicationDoc", isRequired: true, type: 'array', message: respCode.WRONG_FORMAT_SUPPORT_APPLICATION_DOC.message },
            { fieldMapping: 'documents.other', field: "otherDoc", isRequired: true, type: 'array', message: respCode.WRONG_FORMAT_OTHER_DOC.message },

            { fieldMapping: 'refBank', field: "refBank", isRequired: true, type: 'string', message: respCode.INVALID_BANK_CODE.message },
            { fieldMapping: 'bankBranch', field: "bankBranch", isRequired: true, type: 'string', message: respCode.INVALID_BANK_CODE.message },
            { fieldMapping: 'accountName', field: "bankAccountName", isRequired: true, type: 'string', message: respCode.INVAILD_BANK_ACCOUNT_HOLDER.message },
            { fieldMapping: 'accountNumber', field: "bankAccountNo", isRequired: true, type: 'string', message: respCode.INVAILD_BANK_ACCOUNT_NUMBER.message },

            { fieldMapping: 'companyInfo', field: "companyInfo", isRequired: true, message: respCode.WRONG_FORMAT_COMPANY_INFO.message },
            { fieldMapping: 'trueBeneficiaries', field: "trueBeneficiaries", isRequired: true, message: respCode.WRONG_FORMAT_TRUE_BENEFICIARY.message },
            { fieldMapping: 'ownerInfo', field: "ownerInfo", isRequired: true, message: respCode.WRONG_FORMAT_OWNER_NAME.message },
            { fieldMapping: 'advPaymentConfig', field: "advPaymentConfig", isRequired: true, message: respCode.WRONG_FORMAT_OWNER_NAME.message },
            { fieldMapping: 'regAt', field: "regAt", message: respCode.WRONG_FORMAT_REG_AT?.message },
        ]
    },

    validateUpdateMerchantFields: {
        individual_comercial: [
            { fieldMapping: 'type', field: "type", isRequired: true, message: respCode.WRONG_FORMAT_CODE.message, dropdown: ['individual', 'thirdparty', 'individual_comercial', 'juristic'] },
            { fieldMapping: 'mcc', field: "businessType", isRequired: true, message: respCode.WRONG_FORMAT_CATEGORY.message },
            { fieldMapping: 'title', type: "string", field: "title.name", isRequired: false, message: respCode.WRONG_FORMAT_TITLENAME.message },
            { fieldMapping: 'title_en', type: "string", field: "title.name_en", isRequired: false, message: respCode.WRONG_FORMAT_TITLENAME.message },
            { fieldMapping: 'titleCode', type: "string", field: "title.code", isRequired: false, message: respCode.WRONG_FORMAT_TITLENAME.message },
            { fieldMapping: 'name', type: "string", field: "name", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_NAME.message },
            { fieldMapping: 'regName', type: "string", field: "name", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_NAME.message },
            { fieldMapping: 'firstName', type: "string", field: "firstName", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_NAME.message },
            { fieldMapping: 'lastName', type: "string", field: "lastName", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_SURNAME.message },
            { fieldMapping: 'shortName', type: "string", field: "shortName", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_SHORT_NAME.message },
            { fieldMapping: 'shortName_en', type: "string", field: "shortName_en", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_SHORT_NAME.message },
            { fieldMapping: 'phone', type: "string", field: "phone", isRequired: true, regex: "PHONE_RULE", message: respCode.WRONG_FORMAT_PHONE.message },
            { fieldMapping: 'email', type: "string", field: "email", isRequired: true, type: 'email', message: respCode.WRONG_FORMAT_EMAIL.message },
            { fieldMapping: 'citizenId', type: "string", field: "citizenId", isRequired: true, message: respCode.WRONG_FORMAT_CITIZENID?.message },
            { fieldMapping: 'merchantContact.soi', type: "string", field: "soi", isRequired: true, message: respCode.WRONG_FORMAT_SOI?.message },
            { fieldMapping: 'merchantContact.street', type: "string", field: "street", isRequired: true, message: respCode.WRONG_FORMAT_SOI?.message },
            { fieldMapping: 'merchantContact.moo', type: "string", field: "moo", isRequired: true, message: respCode.WRONG_FORMAT_MOO?.message },
            { fieldMapping: 'merchantContact.unitNo', type: "string", field: "unitNo", isRequired: true, message: respCode.WRONG_FORMAT_UNITNO?.message },
            { fieldMapping: 'merchantContact.province', field: "province", isRequired: true, message: respCode.WRONG_BUSINESS_PROVINCE.message },
            { fieldMapping: 'merchantContact.district', field: "district", isRequired: true, message: respCode.WRONG_BUSINESS_DISTRICT.message },
            { fieldMapping: 'merchantContact.township', field: "township", isRequired: true, message: respCode.WRONG_BUSINESS_TOWNSHIP.message },
            { fieldMapping: 'lat', field: "lat", isRequired: true, type: 'lat', message: respCode.WRONG_FORMAT_LAT.message },
            { fieldMapping: 'long', field: "long", isRequired: true, type: 'long', message: respCode.WRONG_FORMAT_LONG.message },
            { fieldMapping: 'nationality', type: "string", field: "nationality", isRequired: true, regex: "NATIONALITY_RULE", message: respCode.WRONG_FORMAT_NATIONALITY.message },
            { fieldMapping: 'birth', field: "birth", specialValidation: "validateBirth", isRequired: true, message: respCode.WRONG_FORMAT_BIRTH.message },
            { fieldMapping: 'businessYear', field: "businessYear", isRequired: true, type: 'number', message: respCode.WRONG_FORMAT_BUSINESS_YEAR.message },
            { fieldMapping: 'businessMonth', field: "businessMonth", isRequired: false, type: 'number', message: respCode.WRONG_FORMAT_BUSINESS_MONTH.message },
            { fieldMapping: 'incomeSourceName', field: "incomeSourceName", isRequired: true, type: 'string', message: respCode.WRONG_FORMAT_SOURCE_INCOME.message },
            { fieldMapping: 'incomeSourceNationName', field: "incomeSourceNationName", isRequired: true, type: 'string', message: respCode.WRONG_FORMAT_SOURCE_INCOME_NATION_NAME.message },
            { fieldMapping: 'avgSale', field: "avgSale", isRequired: true, type: 'number', message: respCode.WRONG_FORMAT_AVG_SALE.message },
            { fieldMapping: 'accountType.type', field: "settleType", isRequired: true, type: 'string', message: respCode.WRONG_FORMAT_SETTLE_CONFIG.message },
            { fieldMapping: 'accountType.n', field: "settlePeriod", type: 'number', message: respCode.WRONG_FORMAT_SETTLE_CONFIG.message },
            { fieldMapping: 'settlementMethod.netMrdFee', field: "netMrdFee", type: 'boolean', message: respCode.WRONG_FORMAT_NET_MRD_FEE.message },
            { fieldMapping: 'settlementMethod.txnByEmail', field: "txnByEmail", type: 'boolean', message: respCode.WRONG_FORMAT_TXN_BY_EMAIL.message },
            { fieldMapping: 'documents.application', field: "applicationDoc", isRequired: true, type: 'string', message: respCode.WRONG_FORMAT_APPLICATION_DOC.message },
            { fieldMapping: 'documents.supportApplication', field: "supportApplicationDoc", isRequired: true, type: 'array', message: respCode.WRONG_FORMAT_SUPPORT_APPLICATION_DOC.message },
            { fieldMapping: 'documents.other', field: "otherDoc", isRequired: true, type: 'array', message: respCode.WRONG_FORMAT_OTHER_DOC.message },

            { fieldMapping: 'refBank', field: "bank.id", isRequired: true, type: 'string', message: respCode.INVALID_BANK_CODE.message },
            { fieldMapping: 'bankBranch', field: "bankBranch", isRequired: true, type: 'string', message: respCode.INVALID_BANK_CODE.message },
            { fieldMapping: 'accountName', field: "bankAccountName", isRequired: true, type: 'string', message: respCode.INVAILD_BANK_ACCOUNT_HOLDER.message },
            { fieldMapping: 'accountNumber', field: "bankAccountNo", isRequired: true, type: 'string', message: respCode.INVAILD_BANK_ACCOUNT_NUMBER.message },
        ],
        juristic: [
            { fieldMapping: 'mcc', field: "businessType", isRequired: true, message: respCode.WRONG_FORMAT_CATEGORY.message },
            { fieldMapping: 'name', type: "string", field: "name", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_NAME.message },
            { fieldMapping: 'regName', type: "string", field: "name", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_NAME.message },
            { fieldMapping: 'shortName', type: "string", field: "shortName", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_SHORT_NAME.message },
            { fieldMapping: 'shortName_en', type: "string", field: "shortName_en", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_SHORT_NAME.message },
            { fieldMapping: 'type', field: "type", isRequired: true, message: respCode.WRONG_FORMAT_CODE.message, dropdown: ['individual', 'thirdparty', 'individual_comercial', 'juristic'] },
            { fieldMapping: 'phone', type: "string", field: "phone", isRequired: true, regex: "PHONE_RULE", message: respCode.WRONG_FORMAT_PHONE.message },
            { fieldMapping: 'email', type: "string", field: "email", isRequired: true, type: 'email', message: respCode.WRONG_FORMAT_EMAIL.message },
            { fieldMapping: 'firstName', type: "string", field: "firstName", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_NAME.message },
            { fieldMapping: 'lastName', type: "string", field: "lastName", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_NAME.message },
            // { fieldMapping: 'citizenId', type: "string", field: "citizenId", isRequired: false, message: respCode.WRONG_FORMAT_CITIZENID?.message },
            { fieldMapping: 'merchantContact.soi', type: "string", field: "soi", isRequired: true, message: respCode.WRONG_FORMAT_SOI?.message },
            { fieldMapping: 'merchantContact.street', type: "string", field: "street", isRequired: true, message: respCode.WRONG_FORMAT_SOI?.message },
            { fieldMapping: 'merchantContact.moo', type: "string", field: "moo", isRequired: true, message: respCode.WRONG_FORMAT_MOO?.message },
            { fieldMapping: 'merchantContact.unitNo', type: "string", field: "unitNo", isRequired: true, message: respCode.WRONG_FORMAT_UNITNO?.message },
            { fieldMapping: 'merchantContact.province', field: "province", isRequired: true, message: respCode.WRONG_BUSINESS_PROVINCE.message },
            { fieldMapping: 'merchantContact.district', field: "district", isRequired: true, message: respCode.WRONG_BUSINESS_DISTRICT.message },
            { fieldMapping: 'merchantContact.township', field: "township", isRequired: true, message: respCode.WRONG_BUSINESS_TOWNSHIP.message },
            { fieldMapping: 'workingContact', field: "workingContact", isRequired: true, message: respCode.WRONG_FORMAT_WORKING_CONTACT.message },
            { fieldMapping: 'lat', field: "lat", isRequired: true, type: 'lat', message: respCode.WRONG_FORMAT_LAT.message },
            { fieldMapping: 'long', field: "long", isRequired: true, type: 'long', message: respCode.WRONG_FORMAT_LONG.message },
            { fieldMapping: 'nationality', type: "string", field: "nationality", isRequired: true, regex: "NATIONALITY_RULE", message: respCode.WRONG_FORMAT_NATIONALITY.message },
            { fieldMapping: 'businessYear', field: "businessYear", isRequired: true, type: 'number', message: respCode.WRONG_FORMAT_BUSINESS_YEAR.message },
            { fieldMapping: 'businessMonth', field: "businessMonth", isRequired: false, type: 'number', message: respCode.WRONG_FORMAT_BUSINESS_MONTH.message },
            { fieldMapping: 'incomeSourceName', field: "incomeSourceName", isRequired: true, type: 'string', message: respCode.WRONG_FORMAT_SOURCE_INCOME.message },
            { fieldMapping: 'incomeSourceNationName', field: "incomeSourceNationName", isRequired: true, type: 'string', message: respCode.WRONG_FORMAT_SOURCE_INCOME_NATION_NAME.message },
            { fieldMapping: 'avgSale', field: "avgSale", isRequired: true, type: 'number', message: respCode.WRONG_FORMAT_AVG_SALE.message },
            { fieldMapping: 'accountType.type', field: "settleType", isRequired: true, type: 'string', message: respCode.WRONG_FORMAT_SETTLE_CONFIG.message },
            { fieldMapping: 'accountType.n', field: "settlePeriod", type: 'number', message: respCode.WRONG_FORMAT_SETTLE_CONFIG.message },
            { fieldMapping: 'settlementMethod.netMrdFee', field: "netMrdFee", type: 'boolean', message: respCode.WRONG_FORMAT_NET_MRD_FEE.message },
            { fieldMapping: 'settlementMethod.txnByEmail', field: "txnByEmail", type: 'boolean', message: respCode.WRONG_FORMAT_TXN_BY_EMAIL.message },
            { fieldMapping: 'documents.application', field: "applicationDoc", isRequired: true, type: 'string', message: respCode.WRONG_FORMAT_APPLICATION_DOC.message },
            { fieldMapping: 'documents.supportApplication', field: "supportApplicationDoc", isRequired: true, type: 'array', message: respCode.WRONG_FORMAT_SUPPORT_APPLICATION_DOC.message },
            { fieldMapping: 'documents.other', field: "otherDoc", isRequired: true, type: 'array', message: respCode.WRONG_FORMAT_OTHER_DOC.message },

            { fieldMapping: 'refBank', field: "bank.id", isRequired: true, type: 'string', message: respCode.INVALID_BANK_CODE.message },
            { fieldMapping: 'bankBranch', field: "bankBranch", isRequired: true, type: 'string', message: respCode.INVALID_BANK_CODE.message },
            { fieldMapping: 'accountName', field: "bankAccountName", isRequired: true, type: 'string', message: respCode.INVAILD_BANK_ACCOUNT_HOLDER.message },
            { fieldMapping: 'accountNumber', field: "bankAccountNo", isRequired: true, type: 'string', message: respCode.INVAILD_BANK_ACCOUNT_NUMBER.message },

            { fieldMapping: 'companyInfo', field: "companyInfo", isRequired: true, message: respCode.WRONG_FORMAT_COMPANY_INFO.message },
            { fieldMapping: 'trueBeneficiaries', field: "trueBeneficiaries", isRequired: true, message: respCode.WRONG_FORMAT_TRUE_BENEFICIARY.message },
            { fieldMapping: 'ownerInfo', field: "ownerInfo", isRequired: true, message: respCode.WRONG_FORMAT_OWNER_NAME.message },
            { fieldMapping: 'advPaymentConfig', field: "advPaymentConfig", isRequired: true, message: respCode.WRONG_FORMAT_OWNER_NAME.message },
        ]
    },


    validateFields: [
        { field: 'code', fieldMapping: "code", isRequired: false, regex: "CODE_MERCHANT_RULE", message: respCode.WRONG_FORMAT_CODE.message },
        { field: 'type', fieldMapping: "type", isRequired: false, message: respCode.WRONG_FORMAT_CODE.message, dropdown: ['merchant', 'thirdparty'] },
        // { field: 'acquirer', fieldMapping: "acquirer", isRequired: false, validateDatabase: true, model: "acquirer", selectFile: ['id', 'code', 'name'], mappingData: true, message: respCode.WRONG_FORMAT_ACQUIRER.message },

        { field: 'mcc', fieldMapping: "mcc", isRequired: true, validateDatabase: true, model: "merchantcategory", selectFile: ['id', 'code', 'name'], mappingData: true, message: respCode.WRONG_FORMAT_CATEGORY.message },
        { field: 'ownerName', fieldMapping: "ownerName", type: "string", capitalize: "uppercase", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_OWNER_NAME.message },

        { field: 'name', type: "string", capitalize: "uppercase", fieldMapping: "name", isRequired: true, regex: "BUSSINESS_RULE", message: respCode.WRONG_FORMAT_NAME.message },
        { field: 'name', type: "string", capitalize: "uppercase", fieldMapping: "regName", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_NAME.message },

        { field: 'email', fieldMapping: "email", isRequired: false, type: 'email', message: respCode.WRONG_FORMAT_EMAIL.message },
        { field: 'avatar', fieldMapping: "avatar", isRequired: true, type: 'image', message: respCode.WRONG_FORMAT_AVATAR.message },
        { field: 'phone', fieldMapping: "phone", isRequired: true, regex: "PHONE_RULE", message: respCode.WRONG_FORMAT_PHONE.message },
        { field: 'phone2', fieldMapping: "phone2", isRequired: false, regex: "PHONE_RULE", message: respCode.WRONG_FORMAT_OTHER_CONTACT_NUMBER.message },
        { field: 'contactNumber', fieldMapping: "contactNumber", isRequired: false, regex: "PHONE_RULE", message: respCode.WRONG_FORMAT_CONTACT_NUMBER.message },



        { field: 'nationality', type: "string", fieldMapping: "nationality", isRequired: false, regex: "NATIONALITY_RULE", message: respCode.WRONG_FORMAT_NATIONALITY.message },

        { field: 'birth', fieldMapping: "birth", specialValidation: "validateBirth", mappingData: true, isRequired: true, message: respCode.WRONG_FORMAT_BIRTH.message },
        { field: 'maritalStatus', fieldMapping: "maritalStatus", type: "string", capitalize: "lowercase", isRequired: true, regex: "MARITIAL_STATUS_RULE", message: respCode.WRONG_FORMAT_MARITIAL_STATUS.message, dropdown: ['single', 'married', 'divorced', 'widowed', 'separated'] },

        { field: 'kycType', fieldMapping: "kycType", isRequired: true, regex: "KYC_TYPE_RULE", message: respCode.WRONG_KYC_TYPE.message },
        { field: 'idCard.idNumber', fieldMapping: "idNumber", source: "nric", isRequired: false, regex: "IDCARD_RULE", message: respCode.WRONG_IDCARD_NUMBER.message, parentType: "kyc", 'parentField': "kycType", subType: 'nric', subTypeRequired: true, default: "" },
        { field: 'idCard.issueDate', fieldMapping: "issueDate", source: "nric", isRequired: false, regex: "", message: respCode.WRONG_IDCARD_ISSUEDATE.message, parentType: "kyc", 'parentField': "kycType", subType: 'nric', subTypeRequired: true, default: "" },
        { field: 'idCard.expireDate', fieldMapping: "expireDate", source: "nric", isRequired: false, regex: "", message: respCode.WRONG_IDCARD_EXPIRYDATE.message, parentType: "kyc", 'parentField': "kycType", subType: 'nric', subTypeRequired: true, default: "" },
        //electoral
        { field: 'electoral.idNumber', fieldMapping: "idNumber", source: "electoral", isRequired: false, regex: "ELECTION_RULE", message: respCode.WRONG_ELECTION_NUMBER.message, parentType: "kyc", 'parentField': "kycType", subType: 'electoral', subTypeRequired: true, default: "" },
        { field: 'electoral.issueDate', fieldMapping: "issueDate", source: "electoral", isRequired: false, regex: "", message: respCode.WRONG_ELECTION_ISSUEDATE.message, parentType: "kyc", 'parentField': "kycType", subType: 'electoral', subTypeRequired: false, default: "" },
        { field: 'electoral.expireDate', fieldMapping: "expireDate", source: "electoral", isRequired: false, regex: "", message: respCode.WRONG_ELECTION_EXPIRYDATE.message, parentType: "kyc", 'parentField': "kycType", subType: 'electoral', subTypeRequired: false, default: "" },
        { field: 'electoralBack', fieldMapping: "back", source: "electoralImages", isRequired: false, type: "image", message: respCode.WRONG_BACK_ELECTION_IMAGE.message, parentType: "kyc", 'parentField': "kycType", subType: 'electoral', subTypeRequired: true, default: "" },
        { field: 'electoralFront', fieldMapping: "front", source: "electoralImages", isRequired: false, type: "image", message: respCode.WRONG_FRONT_ELECTION_IMAGE.message, parentType: "kyc", 'parentField': "kycType", subType: 'electoral', subTypeRequired: true, default: "" },

        { field: 'oldNric', type: "string", capitalize: "uppercase", fieldMapping: "oldNric", isRequired: false, regex: "OLD_NRIC_RULE", message: respCode.WRONG_OLD_NRIC.message, parentType: "kyc", 'parentField': "kycType", subType: 'oldNric' },

        { field: 'nricBack', fieldMapping: "back", source: "nricImages", isRequired: false, type: "image", message: respCode.WRONG_FRONT_NRIC_IMAGE.message, parentType: "kyc", 'parentField': "kycType", subType: 'nric' },
        { field: 'nricFront', fieldMapping: "front", source: "nricImages", isRequired: false, type: "image", message: respCode.WRONG_BACK_NRIC_IMAGE.message, parentType: "kyc", 'parentField': "kycType", subType: 'nric' },


        { field: 'passportInfo.countryCode', fieldMapping: "countryCode", source: "passportInfo", isRequired: false, specialValidation: "validatePassportCountry", regex: "PASSPORT_COUNTRY_CODE", message: respCode.WRONG_PASSPORT_COUNTRY_CODE.message, parentType: "kyc", 'parentField': "kycType", subTypeRequired: true, subType: 'passport' },
        { field: 'passportInfo.issueDate', fieldMapping: "issueDate", source: "passportInfo", isRequired: false, regex: "", specialValidation: "", message: respCode.WRONG_PASSPORT_ISSUE_DATE.message, parentType: "kyc", 'parentField': "kycType", subType: 'passport', subTypeRequired: true, default: "" },
        { field: 'passportInfo.passportNo', type: "string", capitalize: "uppercase", fieldMapping: "passportNo", source: "passportInfo", isRequired: false, regex: "PASSPORT_NO", message: respCode.WRONG_PASSPORT_NO.message, parentType: "kyc", 'parentField': "kycType", subType: 'passport' },
        { field: 'passportInfo.expireDate', fieldMapping: "expireDate", source: "passportInfo", isRequired: false, type: "date", specialValidation: "validateExpiryDate", message: respCode.WRONG_PASSPORT_EXPIRY_DATE.message, parentType: "kyc", 'parentField': "kycType", subType: 'passport', subTypeRequired: true, default: "" },
        { field: 'passportImage', fieldMapping: "image", source: "passportInfo", isRequired: false, type: "image", message: respCode.WRONG_PASSPORT_IMAGE.message, parentType: "kyc", 'parentField': "kycType", subType: 'passport' },



        { field: 'offer', fieldMapping: "offer", isRequired: true, validateDatabase: true, model: "offerfactory", selectFile: ['id', 'code', 'name'], mappingData: false, message: respCode.WRONG_OFFER.message },
        { field: 'country', fieldMapping: "country", isRequired: true, validateDatabase: true, model: "country", selectFile: ['id', 'code', 'name'], mappingData: true, message: respCode.WRONG_BUSINESS_COUNTRY.message },
        { field: 'province', fieldMapping: "province", isRequired: true, validateDatabase: true, model: "province", selectFile: ['id', 'code', 'name'], mappingData: true, message: respCode.WRONG_BUSINESS_PROVINCE.message },
        { field: 'district', fieldMapping: "district", isRequired: true, validateDatabase: true, model: "district", selectFile: ['id', 'code', 'name'], mappingData: true, message: respCode.WRONG_BUSINESS_DISTRICT.message },
        { field: 'township', fieldMapping: "township", isRequired: true, validateDatabase: true, model: "township", selectFile: ['id', 'code', 'name'], mappingData: true, message: respCode.WRONG_BUSINESS_TOWNSHIP.message },
        { field: 'address', fieldMapping: "address", isRequired: true, mappingData: true, message: respCode.WRONG_BUSINESS_ADDRESS.message },

        { field: 'lat', fieldMapping: "lat", isRequired: true, type: 'lat', message: respCode.WRONG_FORMAT_LAT.message },
        { field: 'long', fieldMapping: "long", isRequired: true, type: 'long', message: respCode.WRONG_FORMAT_LONG.message },

        { field: 'openHoursType', fieldMapping: "openHoursType", regex: "OPEN_HOUR_RULE", isRequired: true, message: respCode.WRONG_OPEN_HOUR_TYPE.message, dropdown: ['customHour', '247'] },
        { field: 'openHours', fieldMapping: "openHours", isRequired: false, mappingData: true, specialValidation: "validateHoursManual", message: respCode.WRONG_OPEN_HOUR.message, parentType: "openHoursType", 'parentField': "openHoursType", subType: 'customHour' },


        { field: 'agreementContract', fieldMapping: "agreementContract", source: "documents", isRequired: false, type: 'arrayImage', message: respCode.WRONG_FORMAT_AGREEMENT_CONTRACT.message },
        { field: 'businessDocuments', fieldMapping: "businessDocuments", source: "documents", isRequired: false, type: 'arrayImage', message: respCode.WRONG_FORMAT_BUSINESS_DOCUMENT.message },
        { field: 'bankLinkageForm', fieldMapping: "bankLinkageForm", source: "documents", isRequired: false, type: 'arrayImage', message: respCode.WRONG_FORMAT_LINK_BANKAGE_FORM.message },
        { field: 'bankAccountOpenForm', fieldMapping: "bankAccountOpenForm", source: "documents", isRequired: false, type: 'arrayImage', message: respCode.WRONG_FORMAT_BANK_OPEN_FORM.message },

        { field: 'shopImages', fieldMapping: "shopImages", default: [], isRequired: true, type: 'arrayImage', message: respCode.WRONG_FORMAT_SHOP_IMAGE.message },
        { field: 'note', type: "string", fieldMapping: "note", isRequired: false, regex: "NOTE_RULE", message: respCode.WRONG_FORMAT_NOTE.message },
        { field: 'gender', type: "string", capitalize: "capitalizeFirstLetter", fieldMapping: "gender", isRequired: true, message: respCode.WRONG_FORMAT_GENDER.message, dropdown: ['Male', 'Female'] },

        { field: 'tinNumber', fieldMapping: "tinNumber", isRequired: true, mappingData: true, message: respCode.WRONG_TINNUMBER.message },
        { field: 'registeredCapital', fieldMapping: "registeredCapital", isRequired: true, mappingData: true, message: respCode.WRONG_REGISTEREDCAPITAL.message },
        { field: 'businessType', fieldMapping: "businessType", isRequired: false, mappingData: true, message: respCode.WRONG_BUSINESSTYPE.message },
        { field: 'numberOfStaff', fieldMapping: "numberOfStaff", isRequired: true, mappingData: true, message: respCode.WRONG_NUMBEROFSTAFF.message },
        { field: 'numberOfOutlet', fieldMapping: "numberOfOutlet", allowNull: true, isRequired: false, mappingData: true, message: respCode.WRONG_NUMBEROFOUTLET.message },
        { field: 'annualIncome', fieldMapping: "annualIncome", allowNull: true, isRequired: false, mappingData: true, message: respCode.WRONG_ANNUALINCOME.message },
        { field: 'estmAnnualReveue', fieldMapping: "estmAnnualReveue", allowNull: true, isRequired: false, mappingData: true, message: respCode.WRONG_ESTIMATED.message },
        { field: 'mapLocation', fieldMapping: "mapLocation", isRequired: false, mappingData: true, message: respCode.WRONG_MAPLOCATION.message },
        { field: 'businessCertificate', fieldMapping: "businessCertificate", isRequired: true, source: "documents", mappingData: true, message: respCode.WRONG_BUSINESSCERTIFICATE.message },
        { field: 'debtCertificate', fieldMapping: "debtCertificate", isRequired: true, mappingData: true, source: "documents", message: respCode.WRONG_DEBT_CERTIFICATE.message },
        { field: 'crc', fieldMapping: "crc", source: "documents", isRequired: true, mappingData: true, message: respCode.WRONG_CRC.message },
        { field: 'licenseActivity', fieldMapping: "licenseActivity", source: "documents", isRequired: true, mappingData: true, message: respCode.WRONG_LICENSE_ACTIVITY.message },
        { field: 'staffReferral', fieldMapping: "staffReferral", isRequired: false, mappingData: true, message: respCode.WRONG_STAFFREFERRAL.message },
        { field: 'branch', fieldMapping: "branch", isRequired: true, mappingData: true, message: respCode.WRONG_BRANCH.message },
        { field: 'dateOpening', fieldMapping: "dateOpening", isRequired: true, message: respCode.WRONG_DATE_OPENING_FORMAT.message }

    ],

    validateUpdateFields: [
        // { field: 'code', fieldMapping: "code", isRequired: false, regex: "CODE_MERCHANT_RULE", message: respCode.WRONG_FORMAT_CODE.message },
        { field: 'type', fieldMapping: "type", isRequired: false, message: respCode.WRONG_FORMAT_CODE.message, dropdown: ['merchant', 'thirdparty'] },
        // { field: 'acquirer', fieldMapping: "acquirer", isRequired: false, validateDatabase: true, model: "acquirer", selectFile: ['id', 'code', 'name'], mappingData: true, message: respCode.WRONG_FORMAT_ACQUIRER.message },

        { field: 'mcc', fieldMapping: "mcc", isRequired: true, validateDatabase: true, model: "merchantcategory", selectFile: ['id', 'code', 'name'], mappingData: true, message: respCode.WRONG_FORMAT_CATEGORY.message },
        { field: 'ownerName', fieldMapping: "ownerName", type: "string", capitalize: "uppercase", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_OWNER_NAME.message },

        { field: 'name', type: "string", capitalize: "uppercase", fieldMapping: "name", isRequired: true, regex: "BUSSINESS_RULE", message: respCode.WRONG_FORMAT_NAME.message },
        { field: 'name', type: "string", capitalize: "uppercase", fieldMapping: "regName", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_NAME.message },

        { field: 'email', fieldMapping: "email", isRequired: false, type: 'email', message: respCode.WRONG_FORMAT_EMAIL.message },
        { field: 'avatar', fieldMapping: "avatar", isRequired: true, type: 'image', message: respCode.WRONG_FORMAT_AVATAR.message },
        // { field: 'phone', fieldMapping: "phone", isRequired: true, regex: "PHONE_RULE", message: respCode.WRONG_FORMAT_PHONE.message },
        { field: 'phone2', fieldMapping: "phone2", isRequired: false, regex: "PHONE_RULE", message: respCode.WRONG_FORMAT_OTHER_CONTACT_NUMBER.message },
        { field: 'contactNumber', fieldMapping: "contactNumber", isRequired: false, regex: "PHONE_RULE", message: respCode.WRONG_FORMAT_CONTACT_NUMBER.message },



        { field: 'nationality', type: "string", fieldMapping: "nationality", isRequired: false, regex: "NATIONALITY_RULE", message: respCode.WRONG_FORMAT_NATIONALITY.message },

        { field: 'birth', fieldMapping: "birth", specialValidation: "validateBirth", mappingData: true, isRequired: true, message: respCode.WRONG_FORMAT_BIRTH.message },
        { field: 'maritalStatus', fieldMapping: "maritalStatus", type: "string", capitalize: "lowercase", isRequired: true, regex: "MARITIAL_STATUS_RULE", message: respCode.WRONG_FORMAT_MARITIAL_STATUS.message, dropdown: ['single', 'married', 'divorced', 'widowed', 'separated'] },

        { field: 'kycType', fieldMapping: "kycType", isRequired: true, regex: "KYC_TYPE_RULE", message: respCode.WRONG_KYC_TYPE.message },
        { field: 'idCard.idNumber', fieldMapping: "idNumber", source: "nric", isRequired: false, regex: "IDCARD_RULE", message: respCode.WRONG_IDCARD_NUMBER.message, parentType: "kyc", 'parentField': "kycType", subType: 'nric', subTypeRequired: true, default: "" },
        { field: 'idCard.issueDate', fieldMapping: "issueDate", source: "nric", isRequired: false, regex: "", message: respCode.WRONG_IDCARD_ISSUEDATE.message, parentType: "kyc", 'parentField': "kycType", subType: 'nric', subTypeRequired: true, default: "" },
        { field: 'idCard.expireDate', fieldMapping: "expireDate", source: "nric", isRequired: false, regex: "", message: respCode.WRONG_IDCARD_EXPIRYDATE.message, parentType: "kyc", 'parentField': "kycType", subType: 'nric', subTypeRequired: true, default: "" },
        //electoral
        { field: 'electoral.idNumber', fieldMapping: "idNumber", source: "electoral", isRequired: false, regex: "ELECTION_RULE", message: respCode.WRONG_ELECTION_NUMBER.message, parentType: "kyc", 'parentField': "kycType", subType: 'electoral', subTypeRequired: true, default: "" },
        { field: 'electoral.issueDate', fieldMapping: "issueDate", source: "electoral", isRequired: false, regex: "", message: respCode.WRONG_ELECTION_ISSUEDATE.message, parentType: "kyc", 'parentField': "kycType", subType: 'electoral', subTypeRequired: false, default: "" },
        { field: 'electoral.expireDate', fieldMapping: "expireDate", source: "electoral", isRequired: false, regex: "", message: respCode.WRONG_ELECTION_EXPIRYDATE.message, parentType: "kyc", 'parentField': "kycType", subType: 'electoral', subTypeRequired: false, default: "" },
        { field: 'electoralBack', fieldMapping: "back", source: "electoralImages", isRequired: false, type: "image", message: respCode.WRONG_BACK_ELECTION_IMAGE.message, parentType: "kyc", 'parentField': "kycType", subType: 'electoral', subTypeRequired: true, default: "" },
        { field: 'electoralFront', fieldMapping: "front", source: "electoralImages", isRequired: false, type: "image", message: respCode.WRONG_FRONT_ELECTION_IMAGE.message, parentType: "kyc", 'parentField': "kycType", subType: 'electoral', subTypeRequired: true, default: "" },

        { field: 'oldNric', type: "string", capitalize: "uppercase", fieldMapping: "oldNric", isRequired: false, regex: "OLD_NRIC_RULE", message: respCode.WRONG_OLD_NRIC.message, parentType: "kyc", 'parentField': "kycType", subType: 'oldNric' },

        { field: 'nricBack', fieldMapping: "back", source: "nricImages", isRequired: false, type: "image", message: respCode.WRONG_FRONT_NRIC_IMAGE.message, parentType: "kyc", 'parentField': "kycType", subType: 'nric' },
        { field: 'nricFront', fieldMapping: "front", source: "nricImages", isRequired: false, type: "image", message: respCode.WRONG_BACK_NRIC_IMAGE.message, parentType: "kyc", 'parentField': "kycType", subType: 'nric' },


        { field: 'passportInfo.countryCode', fieldMapping: "countryCode", source: "passportInfo", isRequired: false, specialValidation: "validatePassportCountry", regex: "PASSPORT_COUNTRY_CODE", message: respCode.WRONG_PASSPORT_COUNTRY_CODE.message, parentType: "kyc", 'parentField': "kycType", subTypeRequired: true, subType: 'passport' },
        { field: 'passportInfo.issueDate', fieldMapping: "issueDate", source: "passportInfo", isRequired: false, regex: "", specialValidation: "", message: respCode.WRONG_PASSPORT_COUNTRY_CODE.message, parentType: "kyc", 'parentField': "kycType", subType: 'passport', subTypeRequired: true, default: "" },
        { field: 'passportInfo.passportNo', type: "string", capitalize: "uppercase", fieldMapping: "passportNo", source: "passportInfo", isRequired: false, regex: "PASSPORT_NO", message: respCode.WRONG_PASSPORT_NO.message, parentType: "kyc", 'parentField': "kycType", subType: 'passport' },
        { field: 'passportInfo.expireDate', fieldMapping: "expireDate", source: "passportInfo", isRequired: false, type: "date", specialValidation: "validateExpiryDate", message: respCode.WRONG_PASSPORT_EXPIRY_DATE.message, parentType: "kyc", 'parentField': "kycType", subType: 'passport', subTypeRequired: true, default: "" },
        { field: 'passportImage', fieldMapping: "image", source: "passportInfo", isRequired: false, type: "image", message: respCode.WRONG_PASSPORT_IMAGE.message, parentType: "kyc", 'parentField': "kycType", subType: 'passport' },



        { field: 'offer', fieldMapping: "offer", isRequired: true, validateDatabase: true, model: "offerfactory", selectFile: ['id', 'code', 'name'], mappingData: false, message: respCode.WRONG_OFFER.message },
        { field: 'country', fieldMapping: "country", isRequired: true, validateDatabase: true, model: "country", selectFile: ['id', 'code', 'name'], mappingData: true, message: respCode.WRONG_BUSINESS_COUNTRY.message },
        { field: 'province', fieldMapping: "province", isRequired: true, validateDatabase: true, model: "province", selectFile: ['id', 'code', 'name'], mappingData: true, message: respCode.WRONG_BUSINESS_PROVINCE.message },
        { field: 'district', fieldMapping: "district", isRequired: true, validateDatabase: true, model: "district", selectFile: ['id', 'code', 'name'], mappingData: true, message: respCode.WRONG_BUSINESS_DISTRICT.message },
        { field: 'township', fieldMapping: "township", isRequired: true, validateDatabase: true, model: "township", selectFile: ['id', 'code', 'name'], mappingData: true, message: respCode.WRONG_BUSINESS_TOWNSHIP.message },
        { field: 'address', fieldMapping: "address", isRequired: true, mappingData: true, message: respCode.WRONG_BUSINESS_ADDRESS.message },

        { field: 'lat', fieldMapping: "lat", isRequired: true, type: 'lat', message: respCode.WRONG_FORMAT_LAT.message },
        { field: 'long', fieldMapping: "long", isRequired: true, type: 'long', message: respCode.WRONG_FORMAT_LONG.message },

        { field: 'openHoursType', fieldMapping: "openHoursType", regex: "OPEN_HOUR_RULE", isRequired: true, message: respCode.WRONG_OPEN_HOUR_TYPE.message, dropdown: ['customHour', '247'] },
        { field: 'openHours', fieldMapping: "openHours", isRequired: false, mappingData: true, specialValidation: "validateHoursManual", message: respCode.WRONG_OPEN_HOUR.message, parentType: "openHoursType", 'parentField': "openHoursType", subType: 'customHour' },




        { field: 'agreementContract', fieldMapping: "agreementContract", source: "documents", isRequired: false, type: 'arrayImage', message: respCode.WRONG_FORMAT_AGREEMENT_CONTRACT.message },
        { field: 'businessDocuments', fieldMapping: "businessDocuments", source: "documents", isRequired: false, type: 'arrayImage', message: respCode.WRONG_FORMAT_BUSINESS_DOCUMENT.message },
        { field: 'bankLinkageForm', fieldMapping: "bankLinkageForm", source: "documents", isRequired: false, type: 'arrayImage', message: respCode.WRONG_FORMAT_LINK_BANKAGE_FORM.message },
        { field: 'bankAccountOpenForm', fieldMapping: "bankAccountOpenForm", source: "documents", isRequired: false, type: 'arrayImage', message: respCode.WRONG_FORMAT_BANK_OPEN_FORM.message },

        { field: 'shopImages', fieldMapping: "shopImages", default: [], isRequired: true, type: 'arrayImage', message: respCode.WRONG_FORMAT_SHOP_IMAGE.message },
        { field: 'note', type: "string", fieldMapping: "note", isRequired: false, regex: "NOTE_RULE", message: respCode.WRONG_FORMAT_NOTE.message },
        { field: 'gender', type: "string", capitalize: "capitalizeFirstLetter", fieldMapping: "gender", isRequired: true, message: respCode.WRONG_FORMAT_GENDER.message, dropdown: ['Male', 'Female'] },

        { field: 'registeredCapital', fieldMapping: "registeredCapital", isRequired: true, mappingData: true, message: respCode.WRONG_REGISTEREDCAPITAL.message },
        { field: 'businessType', fieldMapping: "businessType", isRequired: false, mappingData: true, message: respCode.WRONG_BUSINESSTYPE.message },
        { field: 'numberOfStaff', fieldMapping: "numberOfStaff", isRequired: true, mappingData: true, message: respCode.WRONG_NUMBEROFSTAFF.message },
        { field: 'numberOfOutlet', fieldMapping: "numberOfOutlet", allowNull: true, isRequired: false, mappingData: true, message: respCode.WRONG_NUMBEROFOUTLET.message },
        { field: 'annualIncome', fieldMapping: "annualIncome", allowNull: true, isRequired: false, mappingData: true, message: respCode.WRONG_ANNUALINCOME.message },
        { field: 'estmAnnualReveue', fieldMapping: "estmAnnualReveue", allowNull: true, isRequired: false, mappingData: true, message: respCode.WRONG_ESTIMATED.message },
        { field: 'mapLocation', fieldMapping: "mapLocation", isRequired: false, mappingData: true, message: respCode.WRONG_MAPLOCATION.message },
        { field: 'businessCertificate', fieldMapping: "businessCertificate", isRequired: true, source: "documents", mappingData: true, message: respCode.WRONG_BUSINESSCERTIFICATE.message },
        { field: 'debtCertificate', fieldMapping: "debtCertificate", isRequired: true, mappingData: true, source: "documents", message: respCode.WRONG_DEBT_CERTIFICATE.message },
        { field: 'crc', fieldMapping: "crc", source: "documents", isRequired: true, mappingData: true, message: respCode.WRONG_CRC.message },
        { field: 'licenseActivity', fieldMapping: "licenseActivity", source: "documents", isRequired: true, mappingData: true, message: respCode.WRONG_LICENSE_ACTIVITY.message },
        { field: 'staffReferral', fieldMapping: "staffReferral", isRequired: false, mappingData: true, message: respCode.WRONG_STAFFREFERRAL.message },
        { field: 'branch', fieldMapping: "branch", isRequired: true, mappingData: true, message: respCode.WRONG_BRANCH.message },
        { field: 'dateOpening', fieldMapping: "dateOpening", isRequired: true, message: respCode.WRONG_DATE_OPENING_FORMAT.message }
    ],
    importFields: [
        { field: 'type', fieldMapping: "type", isRequired: false, message: respCode.WRONG_FORMAT_CODE.message, dropdown: ['merchant', 'thirdparty'] },
        { field: 'acquirer', fieldMapping: "acquirer", isRequired: true, validateDatabase: true, model: "acquirer", where: { "name": "acquirer" }, selectFile: ['id', 'code', 'name'], mappingData: true, message: respCode.WRONG_FORMAT_ACQUIRER.message },

        { field: 'category', fieldMapping: "mcc", isRequired: true, validateDatabase: true, model: "merchantcategory", where: { "name": "category" }, selectFile: ['id', 'code', 'name'], mappingData: true, message: respCode.WRONG_FORMAT_CATEGORY.message },
        { field: 'maritalStatus', fieldMapping: "maritalStatus", type: "string", capitalize: "lowercase", isRequired: true, regex: "MARITIAL_STATUS_RULE", message: respCode.WRONG_FORMAT_MARITIAL_STATUS.message, dropdown: ['single', 'married', 'divorced', 'widowed', 'separated'] },
        { field: 'offer', fieldMapping: "offer", isRequired: true, where: { "name": "offer" }, validateDatabase: true, model: "offerfactory", selectFile: ['id', 'code', 'name'], mappingData: true, mappingSubField: "id", message: respCode.WRONG_OFFER.message },

        { field: 'code', fieldMapping: "code", isRequired: false, regex: "CODE_MERCHANT_RULE", message: respCode.WRONG_FORMAT_CODE.message },
        { field: 'ownerName', fieldMapping: "ownerName", type: "string", capitalize: "uppercase", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_OWNER_NAME.message },

        { field: 'businessName', type: "string", capitalize: "uppercase", fieldMapping: "name", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_BUSINESS_NAME.message },
        { field: 'businessName', type: "string", capitalize: "uppercase", fieldMapping: "regName", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_BUSINESS_NAME.message },

        { field: 'email', fieldMapping: "email", isRequired: false, type: 'email', message: respCode.WRONG_FORMAT_EMAIL.message },
        { field: 'phone', fieldMapping: "phone", isRequired: true, regex: "PHONE_RULE", message: respCode.WRONG_FORMAT_PHONE.message },
        { field: 'phone2', fieldMapping: "phone2", isRequired: false, regex: "PHONE_RULE", message: respCode.WRONG_FORMAT_OTHER_CONTACT_NUMBER.message },
        { field: 'contactNumber', fieldMapping: "contactNumber", isRequired: false, regex: "PHONE_RULE", message: respCode.WRONG_FORMAT_CONTACT_NUMBER.message },



        { field: 'nationality', type: "string", fieldMapping: "nationality", isRequired: false, regex: "NATIONALITY_RULE", message: respCode.WRONG_FORMAT_NATIONALITY.message },

        { field: 'birth', fieldMapping: "birth", specialValidation: "validateBirth", mappingData: true, isRequired: true, message: respCode.WRONG_FORMAT_BIRTH.message },
        // { field: 'maritalStatus', fieldMapping: "maritalStatus", capitalize: "lowercase", isRequired: true, regex: "MARITIAL_STATUS_RULE", message: respCode.WRONG_FORMAT_MARITIAL_STATUS.message, dropdown: ['single', 'married', 'divorced', 'widowed', 'separated'] },

        { field: 'kycType', fieldMapping: "kycType", type: "string", isRequired: true, regex: "KYC_TYPE_RULE", message: respCode.WRONG_KYC_TYPE.message, paserValue: { 'passport': 'passport', 'new nric': 'newNric', 'old nric': 'oldNric' } },
        { field: 'newNric', isRequired: false, paserData: "validateNewNric", message: respCode.WRONG_NEW_NRIC.message },


        { field: 'fatherName', type: "string", capitalize: "uppercase", fieldMapping: "fatherName", source: "ownerInfo", isRequired: true, regexRule: "NAME_RULE", message: respCode.WRONG_FORMAT_FATHER_NAME.message },
        { field: 'motherName', type: "string", capitalize: "uppercase", fieldMapping: "motherName", source: "ownerInfo", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_MOTHER_NAME.message },

        { field: 'residentCountry', fieldMapping: "country", source: "ownerInfo", isRequired: true, where: { "name": "residentCountry" }, validateDatabase: true, model: "country", mappingData: true, selectFile: ['id', 'code', 'name'], message: respCode.WRONG_RESIDENT_COUNTRY.message },
        { field: 'residentRegion', fieldMapping: "province", source: "ownerInfo", isRequired: true, where: { "name": "residentRegion", country: "residentCountry.code" }, validateDatabase: true, model: "province", mappingData: true, selectFile: ['id', 'code', 'name'], message: respCode.WRONG_RESIDENT_PROVINCE.message },
        { field: 'residentDistrict', fieldMapping: "district", source: "ownerInfo", isRequired: true, where: { "name": "residentDistrict", province: "residentRegion.code" }, validateDatabase: true, model: "district", mappingData: true, selectFile: ['id', 'code', 'name'], message: respCode.WRONG_RESIDENT_DISTRICT.message },
        { field: 'residentTownship', fieldMapping: "township", source: "ownerInfo", isRequired: true, where: { "name": "residentTownship", district: "residentDistrict.code" }, validateDatabase: true, model: "township", mappingData: true, selectFile: ['id', 'code', 'name'], message: respCode.WRONG_RESIDENT_TOWNSHIP.message },
        { field: 'residentAddress', fieldMapping: "address", source: "ownerInfo", isRequired: true, mappingData: true, message: respCode.WRONG_RESIDENT_ADDRESS.message },

        { field: 'businessCountry', fieldMapping: "country", isRequired: true, where: { "name": "businessCountry" }, validateDatabase: true, model: "country", selectFile: ['id', 'code', 'name'], mappingData: true, message: respCode.WRONG_BUSINESS_COUNTRY.message },
        { field: 'businessRegion', fieldMapping: "province", isRequired: true, where: { "name": "businessRegion", country: 'businessCountry.code' }, validateDatabase: true, model: "province", selectFile: ['id', 'code', 'name'], mappingData: true, message: respCode.WRONG_BUSINESS_PROVINCE.message },
        { field: 'businessDistrict', fieldMapping: "district", isRequired: true, where: { "name": "businessDistrict", province: "businessRegion.code" }, validateDatabase: true, model: "district", selectFile: ['id', 'code', 'name'], mappingData: true, message: respCode.WRONG_BUSINESS_DISTRICT.message },
        { field: 'businessTownship', fieldMapping: "township", isRequired: true, where: { "name": "businessTownship", district: "businessDistrict.code" }, validateDatabase: true, model: "township", selectFile: ['id', 'code', 'name'], mappingData: true, message: respCode.WRONG_BUSINESS_TOWNSHIP.message },
        { field: 'businessAddress', fieldMapping: "address", isRequired: true, mappingData: true, message: respCode.WRONG_BUSINESS_ADDRESS.message },

        { field: 'lat', fieldMapping: "lat", isRequired: true, type: 'lat', message: respCode.WRONG_FORMAT_LAT.message },
        { field: 'long', fieldMapping: "long", isRequired: true, type: 'long', message: respCode.WRONG_FORMAT_LONG.message },

        { field: 'openHoursType', fieldMapping: "openHoursType", regex: "OPEN_HOUR_RULE", isRequired: true, message: respCode.WRONG_OPEN_HOUR_TYPE.message, dropdown: ['customHour', '247'], paserValue: { 'customhour': 'customHour', '24/7': '247' } },
        { field: 'Monday', fieldMapping: "Monday", specialValidation: "validateImportHours", mappingData: true, isRequired: false, message: respCode.WRONG_OPEN_HOUR_ON_MONDAY.message, parentType: "openhour", 'parentField': "openHoursType", subType: 'customHour', subTypeRequired: true },
        { field: 'Tuesday', fieldMapping: "Tuesday", specialValidation: "validateImportHours", mappingData: true, isRequired: false, message: respCode.WRONG_OPEN_HOUR_ON_TUESDAY.message, parentType: "openhour", 'parentField': "openHoursType", subType: 'customHour', subTypeRequired: true },
        { field: 'Wednesday', fieldMapping: "Wednesday", specialValidation: "validateImportHours", mappingData: true, isRequired: false, message: respCode.WRONG_OPEN_HOUR_ON_WEDNESDAY.message, parentType: "openhour", 'parentField': "openHoursType", subType: 'customHour', subTypeRequired: true },
        { field: 'Thursday', fieldMapping: "Thursday", specialValidation: "validateImportHours", mappingData: true, isRequired: false, message: respCode.WRONG_OPEN_HOUR_ON_THURSDAY.message, parentType: "openhour", 'parentField': "openHoursType", subType: 'customHour', subTypeRequired: true },
        { field: 'Friday', fieldMapping: "Friday", specialValidation: "validateImportHours", mappingData: true, isRequired: false, message: respCode.WRONG_OPEN_HOUR_ON_FRIDAY.message, parentType: "openhour", 'parentField': "openHoursType", subType: 'customHour', subTypeRequired: true },
        { field: 'Saturday', fieldMapping: "Saturday", specialValidation: "validateImportHours", mappingData: true, isRequired: false, message: respCode.WRONG_OPEN_HOUR_ON_SATURDAY.message, parentType: "openhour", 'parentField': "openHoursType", subType: 'customHour', subTypeRequired: true },
        { field: 'Sunday', fieldMapping: "Sunday", specialValidation: "validateImportHours", mappingData: true, isRequired: false, message: respCode.WRONG_OPEN_HOUR_ON_SUNDAY.message, parentType: "openhour", 'parentField': "openHoursType", subType: 'customHour', subTypeRequired: true },

        { field: 'openHours', fieldMapping: "openHours", specialValidation: "validateOpenHours", mappingData: true, isRequired: false, message: respCode.WRONG_OPEN_HOUR.message },


        { field: 'introducerType', fieldMapping: "type", source: "introducerDetail", isRequired: false, regexRule: "INTRODUCER_TYPE_RULE", message: respCode.WRONG_FORMAT_INTRODUCER_TYPE.message, dropdown: ['self', 'other'] },
        { field: 'introducerName', type: "string", capitalize: "uppercase", fieldMapping: "name", source: "introducerDetail", isRequired: false, regexRule: "NAME_RULE", message: respCode.WRONG_FORMAT_INTRODUCER_NAME.message, parentType: "introducer", 'parentField': "introducerDetail.type", subType: 'other', subTypeRequired: true },
        { field: 'introducerPhone', fieldMapping: "phone", source: "introducerDetail", isRequired: false, regexRule: "PHONE_RULE", message: respCode.WRONG_FORMAT_INTRODUCER_PHONE.message, parentType: "introducer", 'parentField': "introducerDetail.type", subType: 'other' },
        { field: 'introducerPosition', fieldMapping: "position", source: "introducerDetail", isRequired: false, regexRule: "NAME_RULE", message: respCode.WRONG_FORMAT_INTRODUCER_POSITION.message, parentType: "introducer", 'parentField': "introducerDetail.type", subType: 'other' },
        { field: 'introducerNric', fieldMapping: "nric", source: "introducerDetail", isRequired: false, regexRule: "NRIC_INPUT_RULE", message: respCode.WRONG_FORMAT_INTRODUCER_NRIC.message, parentType: "introducer", 'parentField': "introducerDetail.type", subType: 'other' },


        { field: 'note', type: "string", fieldMapping: "note", isRequired: false, regex: "NOTE_RULE", message: respCode.WRONG_FORMAT_NOTE.message },
        { field: 'gender', type: "string", capitalize: "capitalizeFirstLetter", fieldMapping: "gender", isRequired: true, message: respCode.WRONG_FORMAT_GENDER.message, dropdown: ['Male', 'Female'] },

        { field: 'refBank', fieldMapping: "refBank", specialValidation: "validateBankCode", mappingData: true, isRequired: false, message: respCode.INVALID_BANK_CODE.message },
        { field: 'accountName', type: "string", capitalize: "uppercase", fieldMapping: "accountName", specialValidation: "validateAccountName", mappingData: true, isRequired: false, message: respCode.INVAILD_BANK_ACCOUNT_HOLDER.message, regex: "BANK_ACCOUNT_HOLDER" },
        { field: 'accountNumber', fieldMapping: "accountNumber", specialValidation: "validateBankAccountNumber", mappingData: true, isRequired: false, message: respCode.INVAILD_BANK_ACCOUNT_NUMBER.message, regex: "BANK_ACCOUNT_NUMBER" },




        { field: 'nric.code', fieldMapping: "code", source: "nric", isRequired: false, regex: "NRIC_CODE_RULE", message: respCode.WRONG_NRIC_CODE.message, parentType: "kyc", 'parentField': "kycType", subType: 'newNric' },
        { field: 'nric.name', fieldMapping: "name", source: "nric", isRequired: false, regex: "NRIC_NAME_RULE", message: respCode.WRONG_NRIC_NAME.message, parentType: "kyc", 'parentField': "kycType", subType: 'newNric' },
        { field: 'nric.type', fieldMapping: "type", source: "nric", isRequired: false, regex: "NRIC_TYPE_RULE", message: respCode.WRONG_NRIC_TYPE.message, parentType: "kyc", 'parentField': "kycType", subType: 'newNric' },
        { field: 'nric.number', fieldMapping: "number", source: "nric", isRequired: false, regex: "NRIC_NUMBER_RULE", message: respCode.WRONG_NRIC_TYPE.message, parentType: "kyc", 'parentField': "kycType", subType: 'newNric' },

        { field: 'oldNric', type: "string", capitalize: "uppercase", fieldMapping: "oldNric", isRequired: false, regex: "OLD_NRIC_RULE", message: respCode.WRONG_OLD_NRIC.message, parentType: "kyc", 'parentField': "kycType", subType: 'oldNric' },

        { field: 'nricBack', fieldMapping: "back", source: "nricImages", isRequired: false, type: "image", message: respCode.WRONG_FRONT_NRIC_IMAGE.message, parentType: "kyc", 'parentField': "kycType", subType: 'nric', isUpload: true },
        { field: 'nricFront', fieldMapping: "front", source: "nricImages", isRequired: false, type: "image", message: respCode.WRONG_BACK_NRIC_IMAGE.message, parentType: "kyc", 'parentField': "kycType", subType: 'nric', isUpload: true },


        { field: 'passportCountryCode', fieldMapping: "countryCode", source: "passportInfo", isRequired: false, regex: "PASSPORT_COUNTRY_CODE", specialValidation: "validatePassportCountry", mappingData: true, message: respCode.WRONG_PASSPORT_COUNTRY_CODE.message, parentType: "kyc", 'parentField': "kycType", subType: 'passport' },
        { field: 'passportNo', type: "string", capitalize: "uppercase", fieldMapping: "passportNo", source: "passportInfo", isRequired: false, regex: "PASSPORT_NO", message: respCode.WRONG_PASSPORT_NO.message, parentType: "kyc", 'parentField': "kycType", subType: 'passport' },
        { field: 'passportExpiryDate', fieldMapping: "expireDate", source: "passportInfo", isRequired: false, type: "date", specialValidation: "validateExpiryDate", mappingData: true, message: respCode.WRONG_PASSPORT_EXPIRY_DATE.message, parentType: "kyc", 'parentField': "kycType", subType: 'passport' },
        { field: 'passportImage', fieldMapping: "image", source: "passportInfo", isRequired: false, type: "image", message: respCode.WRONG_PASSPORT_IMAGE.message, parentType: "kyc", 'parentField': "kycType", subType: 'passport', isUpload: true },
        { field: 'shopImages', fieldMapping: "shopImages", default: [], isRequired: true, type: 'stringArrayImage', message: respCode.WRONG_FORMAT_SHOP_IMAGE.message, isUpload: true },
        { field: 'ownerPhoto', fieldMapping: "avatar", isRequired: true, type: 'image', message: respCode.WRONG_FORMAT_AVATAR.message, isUpload: true },
        { field: 'agreementContract', fieldMapping: "agreementContract", source: "documents", isRequired: false, type: 'stringArrayImage', message: respCode.WRONG_FORMAT_AGREEMENT_CONTRACT.message, isUpload: true },
        { field: 'businessDocuments', fieldMapping: "businessDocuments", source: "documents", isRequired: false, type: 'stringArrayImage', message: respCode.WRONG_FORMAT_BUSINESS_DOCUMENT.message, isUpload: true },
        { field: 'bankLinkageForm', fieldMapping: "bankLinkageForm", source: "documents", isRequired: false, type: 'stringArrayImage', message: respCode.WRONG_FORMAT_LINK_BANKAGE_FORM.message, isUpload: true },
        { field: 'bankAccountOpenForm', fieldMapping: "bankAccountOpenForm", source: "documents", isRequired: false, type: 'stringArrayImage', message: respCode.WRONG_FORMAT_BANK_OPEN_FORM.message, isUpload: true },



    ],

    bulkEditFields: [
        { field: 'type', fieldMapping: "type", isRequired: false, message: respCode.WRONG_FORMAT_CODE.message, dropdown: ['merchant', 'thirdparty'] },
        { field: 'acquirer', fieldMapping: "acquirer", isRequired: true, validateDatabase: true, model: "acquirer", where: { "name": "acquirer" }, selectFile: ['id', 'code', 'name'], mappingData: true, message: respCode.WRONG_FORMAT_ACQUIRER.message },

        { field: 'category', fieldMapping: "mcc", isRequired: true, validateDatabase: true, model: "merchantcategory", where: { "name": "category" }, selectFile: ['id', 'code', 'name'], mappingData: true, message: respCode.WRONG_FORMAT_CATEGORY.message },
        { field: 'maritalStatus', fieldMapping: "maritalStatus", type: "string", capitalize: "lowercase", isRequired: true, regex: "MARITIAL_STATUS_RULE", message: respCode.WRONG_FORMAT_MARITIAL_STATUS.message, dropdown: ['single', 'married', 'divorced', 'widowed', 'separated'] },
        { field: 'offer', fieldMapping: "offer", isRequired: true, where: { "name": "offer" }, validateDatabase: true, model: "offerfactory", selectFile: ['id', 'code', 'name'], mappingData: true, mappingSubField: "id", message: respCode.WRONG_OFFER.message },

        // { field: 'code', fieldMapping: "code", isRequired: false, regex: "CODE_MERCHANT_RULE", message: respCode.WRONG_FORMAT_CODE.message },
        { field: 'ownerName', fieldMapping: "ownerName", type: "string", capitalize: "uppercase", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_OWNER_NAME.message },

        { field: 'businessName', type: "string", capitalize: "uppercase", fieldMapping: "name", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_BUSINESS_NAME.message },
        { field: 'businessName', type: "string", capitalize: "uppercase", fieldMapping: "regName", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_BUSINESS_NAME.message },

        { field: 'email', fieldMapping: "email", isRequired: false, type: 'email', message: respCode.WRONG_FORMAT_EMAIL.message },
        { field: 'phone', fieldMapping: "phone", isRequired: true, regex: "PHONE_RULE", message: respCode.WRONG_FORMAT_PHONE.message },
        { field: 'phone2', fieldMapping: "phone2", isRequired: false, regex: "PHONE_RULE", message: respCode.WRONG_FORMAT_OTHER_CONTACT_NUMBER.message },
        { field: 'contactNumber', fieldMapping: "contactNumber", isRequired: false, regex: "PHONE_RULE", message: respCode.WRONG_FORMAT_CONTACT_NUMBER.message },



        { field: 'nationality', type: "string", fieldMapping: "nationality", isRequired: false, regex: "NATIONALITY_RULE", message: respCode.WRONG_FORMAT_NATIONALITY.message },

        { field: 'birth', fieldMapping: "birth", specialValidation: "validateBirth", mappingData: true, isRequired: true, message: respCode.WRONG_FORMAT_BIRTH.message },
        // { field: 'maritalStatus', fieldMapping: "maritalStatus", capitalize: "lowercase", isRequired: true, regex: "MARITIAL_STATUS_RULE", message: respCode.WRONG_FORMAT_MARITIAL_STATUS.message, dropdown: ['single', 'married', 'divorced', 'widowed', 'separated'] },

        { field: 'kycType', fieldMapping: "kycType", type: "string", isRequired: true, regex: "KYC_TYPE_RULE", message: respCode.WRONG_KYC_TYPE.message, paserValue: { 'passport': 'passport', 'new nric': 'newNric', 'old nric': 'oldNric' } },
        { field: 'newNric', isRequired: false, paserData: "validateNewNric", message: respCode.WRONG_NEW_NRIC.message },


        { field: 'fatherName', type: "string", capitalize: "uppercase", fieldMapping: "fatherName", source: "ownerInfo", isRequired: true, regexRule: "NAME_RULE", message: respCode.WRONG_FORMAT_FATHER_NAME.message },
        { field: 'motherName', type: "string", capitalize: "uppercase", fieldMapping: "motherName", source: "ownerInfo", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_MOTHER_NAME.message },

        { field: 'residentCountry', fieldMapping: "country", source: "ownerInfo", isRequired: true, where: { "name": "residentCountry" }, validateDatabase: true, model: "country", mappingData: true, selectFile: ['id', 'code', 'name'], message: respCode.WRONG_RESIDENT_COUNTRY.message },
        { field: 'residentRegion', fieldMapping: "province", source: "ownerInfo", isRequired: true, where: { "name": "residentRegion", country: "residentCountry.id" }, validateDatabase: true, model: "province", mappingData: true, selectFile: ['id', 'code', 'name'], message: respCode.WRONG_RESIDENT_PROVINCE.message },
        { field: 'residentDistrict', fieldMapping: "district", source: "ownerInfo", isRequired: true, where: { "name": "residentDistrict", province: "residentRegion.id" }, validateDatabase: true, model: "district", mappingData: true, selectFile: ['id', 'code', 'name'], message: respCode.WRONG_RESIDENT_DISTRICT.message },
        { field: 'residentTownship', fieldMapping: "township", source: "ownerInfo", isRequired: true, where: { "name": "residentTownship", district: "residentDistrict.id" }, validateDatabase: true, model: "township", mappingData: true, selectFile: ['id', 'code', 'name'], message: respCode.WRONG_RESIDENT_TOWNSHIP.message },
        { field: 'residentAddress', fieldMapping: "address", source: "ownerInfo", isRequired: true, mappingData: true, message: respCode.WRONG_RESIDENT_ADDRESS.message },

        { field: 'businessCountry', fieldMapping: "country", isRequired: true, where: { "name": "businessCountry" }, validateDatabase: true, model: "country", selectFile: ['id', 'code', 'name'], mappingData: true, message: respCode.WRONG_BUSINESS_COUNTRY.message },
        { field: 'businessRegion', fieldMapping: "province", isRequired: true, where: { "name": "businessRegion", country: 'businessCountry.id' }, validateDatabase: true, model: "province", selectFile: ['id', 'code', 'name'], mappingData: true, message: respCode.WRONG_BUSINESS_PROVINCE.message },
        { field: 'businessDistrict', fieldMapping: "district", isRequired: true, where: { "name": "businessDistrict", province: "businessRegion.id" }, validateDatabase: true, model: "district", selectFile: ['id', 'code', 'name'], mappingData: true, message: respCode.WRONG_BUSINESS_DISTRICT.message },
        { field: 'businessTownship', fieldMapping: "township", isRequired: true, where: { "name": "businessTownship", district: "businessDistrict.id" }, validateDatabase: true, model: "township", selectFile: ['id', 'code', 'name'], mappingData: true, message: respCode.WRONG_BUSINESS_TOWNSHIP.message },
        { field: 'businessAddress', fieldMapping: "address", isRequired: true, mappingData: true, message: respCode.WRONG_BUSINESS_ADDRESS.message },

        { field: 'lat', fieldMapping: "lat", isRequired: true, type: 'lat', message: respCode.WRONG_FORMAT_LAT.message },
        { field: 'long', fieldMapping: "long", isRequired: true, type: 'long', message: respCode.WRONG_FORMAT_LONG.message },

        { field: 'openHoursType', fieldMapping: "openHoursType", regex: "OPEN_HOUR_RULE", isRequired: true, message: respCode.WRONG_OPEN_HOUR_TYPE.message, dropdown: ['customHour', '247'], paserValue: { 'customhour': 'customHour', '24/7': '247' } },
        { field: 'Monday', fieldMapping: "Monday", specialValidation: "validateImportHours", mappingData: true, isRequired: false, message: respCode.WRONG_OPEN_HOUR_ON_MONDAY.message, parentType: "openhour", 'parentField': "openHoursType", subType: 'customHour', subTypeRequired: true },
        { field: 'Tuesday', fieldMapping: "Tuesday", specialValidation: "validateImportHours", mappingData: true, isRequired: false, message: respCode.WRONG_OPEN_HOUR_ON_TUESDAY.message, parentType: "openhour", 'parentField': "openHoursType", subType: 'customHour', subTypeRequired: true },
        { field: 'Wednesday', fieldMapping: "Wednesday", specialValidation: "validateImportHours", mappingData: true, isRequired: false, message: respCode.WRONG_OPEN_HOUR_ON_WEDNESDAY.message, parentType: "openhour", 'parentField': "openHoursType", subType: 'customHour', subTypeRequired: true },
        { field: 'Thursday', fieldMapping: "Thursday", specialValidation: "validateImportHours", mappingData: true, isRequired: false, message: respCode.WRONG_OPEN_HOUR_ON_THURSDAY.message, parentType: "openhour", 'parentField': "openHoursType", subType: 'customHour', subTypeRequired: true },
        { field: 'Friday', fieldMapping: "Friday", specialValidation: "validateImportHours", mappingData: true, isRequired: false, message: respCode.WRONG_OPEN_HOUR_ON_FRIDAY.message, parentType: "openhour", 'parentField': "openHoursType", subType: 'customHour', subTypeRequired: true },
        { field: 'Saturday', fieldMapping: "Saturday", specialValidation: "validateImportHours", mappingData: true, isRequired: false, message: respCode.WRONG_OPEN_HOUR_ON_SATURDAY.message, parentType: "openhour", 'parentField': "openHoursType", subType: 'customHour', subTypeRequired: true },
        { field: 'Sunday', fieldMapping: "Sunday", specialValidation: "validateImportHours", mappingData: true, isRequired: false, message: respCode.WRONG_OPEN_HOUR_ON_SUNDAY.message, parentType: "openhour", 'parentField': "openHoursType", subType: 'customHour', subTypeRequired: true },

        { field: 'openHours', fieldMapping: "openHours", specialValidation: "validateOpenHours", mappingData: true, isRequired: false, message: respCode.WRONG_OPEN_HOUR.message },


        { field: 'introducerType', fieldMapping: "type", source: "introducerDetail", isRequired: false, regexRule: "INTRODUCER_TYPE_RULE", message: respCode.WRONG_FORMAT_INTRODUCER_TYPE.message, dropdown: ['self', 'other'] },
        { field: 'introducerName', type: "string", capitalize: "uppercase", fieldMapping: "name", source: "introducerDetail", isRequired: false, regexRule: "NAME_RULE", message: respCode.WRONG_FORMAT_INTRODUCER_NAME.message, parentType: "introducer", 'parentField': "introducerDetail.type", subType: 'other', subTypeRequired: true },
        { field: 'introducerPhone', fieldMapping: "phone", source: "introducerDetail", isRequired: false, regexRule: "PHONE_RULE", message: respCode.WRONG_FORMAT_INTRODUCER_PHONE.message, parentType: "introducer", 'parentField': "introducerDetail.type", subType: 'other' },
        { field: 'introducerPosition', fieldMapping: "position", source: "introducerDetail", isRequired: false, regexRule: "NAME_RULE", message: respCode.WRONG_FORMAT_INTRODUCER_POSITION.message, parentType: "introducer", 'parentField': "introducerDetail.type", subType: 'other' },
        { field: 'introducerNric', fieldMapping: "nric", source: "introducerDetail", isRequired: false, regexRule: "NRIC_INPUT_RULE", message: respCode.WRONG_FORMAT_INTRODUCER_NRIC.message, parentType: "introducer", 'parentField': "introducerDetail.type", subType: 'other' },


        { field: 'note', type: "string", fieldMapping: "note", isRequired: false, regex: "NOTE_RULE", message: respCode.WRONG_FORMAT_NOTE.message },
        { field: 'gender', type: "string", capitalize: "capitalizeFirstLetter", fieldMapping: "gender", isRequired: true, message: respCode.WRONG_FORMAT_GENDER.message, dropdown: ['Male', 'Female'] },


        { field: 'nric.code', fieldMapping: "code", source: "nric", isRequired: false, regex: "NRIC_CODE_RULE", message: respCode.WRONG_NRIC_CODE.message, parentType: "kyc", 'parentField': "kycType", subType: 'newNric' },
        { field: 'nric.name', fieldMapping: "name", source: "nric", isRequired: false, regex: "NRIC_NAME_RULE", message: respCode.WRONG_NRIC_NAME.message, parentType: "kyc", 'parentField': "kycType", subType: 'newNric' },
        { field: 'nric.type', fieldMapping: "type", source: "nric", isRequired: false, regex: "NRIC_TYPE_RULE", message: respCode.WRONG_NRIC_TYPE.message, parentType: "kyc", 'parentField': "kycType", subType: 'newNric' },
        { field: 'nric.number', fieldMapping: "number", source: "nric", isRequired: false, regex: "NRIC_NUMBER_RULE", message: respCode.WRONG_NRIC_TYPE.message, parentType: "kyc", 'parentField': "kycType", subType: 'newNric' },

        { field: 'oldNric', type: "string", capitalize: "uppercase", fieldMapping: "oldNric", isRequired: false, regex: "OLD_NRIC_RULE", message: respCode.WRONG_OLD_NRIC.message, parentType: "kyc", 'parentField': "kycType", subType: 'oldNric' },

        { field: 'nricBack', fieldMapping: "back", source: "nricImages", isRequired: false, type: "image", message: respCode.WRONG_FRONT_NRIC_IMAGE.message, parentType: "kyc", 'parentField': "kycType", subType: 'nric', isUpload: true },
        { field: 'nricFront', fieldMapping: "front", source: "nricImages", isRequired: false, type: "image", message: respCode.WRONG_BACK_NRIC_IMAGE.message, parentType: "kyc", 'parentField': "kycType", subType: 'nric', isUpload: true },


        { field: 'passportCountryCode', fieldMapping: "countryCode", source: "passportInfo", isRequired: false, regex: "PASSPORT_COUNTRY_CODE", specialValidation: "validatePassportCountry", mappingData: true, message: respCode.WRONG_PASSPORT_COUNTRY_CODE.message, parentType: "kyc", 'parentField': "kycType", subType: 'passport' },
        { field: 'passportNo', type: "string", capitalize: "uppercase", fieldMapping: "passportNo", source: "passportInfo", isRequired: false, regex: "PASSPORT_NO", message: respCode.WRONG_PASSPORT_NO.message, parentType: "kyc", 'parentField': "kycType", subType: 'passport' },
        { field: 'passportExpiryDate', fieldMapping: "expireDate", source: "passportInfo", isRequired: false, type: "date", specialValidation: "validateExpiryDate", mappingData: true, message: respCode.WRONG_PASSPORT_EXPIRY_DATE.message, parentType: "kyc", 'parentField': "kycType", subType: 'passport' },
        { field: 'passportImage', fieldMapping: "image", source: "passportInfo", isRequired: false, type: "image", message: respCode.WRONG_PASSPORT_IMAGE.message, parentType: "kyc", 'parentField': "kycType", subType: 'passport', isUpload: true },
        { field: 'shopImages', fieldMapping: "shopImages", default: [], isRequired: true, type: 'stringArrayImage', message: respCode.WRONG_FORMAT_SHOP_IMAGE.message, isUpload: true },
        { field: 'ownerPhoto', fieldMapping: "avatar", isRequired: true, type: 'image', message: respCode.WRONG_FORMAT_AVATAR.message, isUpload: true },
        { field: 'agreementContract', fieldMapping: "agreementContract", source: "documents", isRequired: false, type: 'stringArrayImage', message: respCode.WRONG_FORMAT_AGREEMENT_CONTRACT.message, isUpload: true },
        { field: 'businessDocuments', fieldMapping: "businessDocuments", source: "documents", isRequired: false, type: 'stringArrayImage', message: respCode.WRONG_FORMAT_BUSINESS_DOCUMENT.message, isUpload: true },
        { field: 'bankLinkageForm', fieldMapping: "bankLinkageForm", source: "documents", isRequired: false, type: 'stringArrayImage', message: respCode.WRONG_FORMAT_LINK_BANKAGE_FORM.message, isUpload: true },
        { field: 'bankAccountOpenForm', fieldMapping: "bankAccountOpenForm", source: "documents", isRequired: false, type: 'stringArrayImage', message: respCode.WRONG_FORMAT_BANK_OPEN_FORM.message, isUpload: true },



    ],


    validateSubFields: [

        { field: 'ownerName', fieldMapping: "ownerName", type: "string", capitalize: "uppercase", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_OWNER_NAME.message },

        { field: 'name', type: "string", capitalize: "uppercase", fieldMapping: "name", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_NAME.message },
        { field: 'email', fieldMapping: "email", isRequired: false, type: 'email', message: respCode.WRONG_FORMAT_EMAIL.message },
        { field: 'avatar', fieldMapping: "avatar", isRequired: true, type: 'image', message: respCode.WRONG_FORMAT_AVATAR.message },
        { field: 'phone', fieldMapping: "phone", isRequired: true, regex: "PHONE_RULE", message: respCode.WRONG_FORMAT_PHONE.message },

        // { field: 'nationality', type: "string", fieldMapping: "nationality", isRequired: false, regex: "NATIONALITY_RULE", message: respCode.WRONG_FORMAT_NATIONALITY.message },
        { field: 'birth', fieldMapping: "birth", specialValidation: "validateBirth", mappingData: true, isRequired: true, message: respCode.WRONG_FORMAT_BIRTH.message },
        // { field: 'maritalStatus', fieldMapping: "maritalStatus", type: "string", capitalize: "lowercase", isRequired: true, regex: "MARITIAL_STATUS_RULE", message: respCode.WRONG_FORMAT_MARITIAL_STATUS.message, dropdown: ['single', 'married', 'divorced', 'widowed', 'separated'] },

        { field: 'kycType', fieldMapping: "kycType", isRequired: true, regex: "KYC_TYPE_RULE", message: respCode.WRONG_KYC_TYPE.message },
        { field: 'idCard.idNumber', fieldMapping: "idNumber", source: "nric", isRequired: false, regex: "IDCARD_RULE", message: respCode.WRONG_IDCARD_NUMBER.message, parentType: "kyc", 'parentField': "kycType", subType: 'nric', subTypeRequired: true, default: "" },
        { field: 'idCard.issueDate', fieldMapping: "issueDate", source: "nric", isRequired: false, regex: "", message: respCode.WRONG_IDCARD_ISSUEDATE.message, parentType: "kyc", 'parentField': "kycType", subType: 'nric', subTypeRequired: true, default: "" },
        { field: 'idCard.expireDate', fieldMapping: "expireDate", source: "nric", isRequired: false, regex: "", message: respCode.WRONG_IDCARD_EXPIRYDATE.message, parentType: "kyc", 'parentField': "kycType", subType: 'nric', subTypeRequired: true, default: "" },
        //electoral
        { field: 'electoral.idNumber', fieldMapping: "idNumber", source: "electoral", isRequired: false, regex: "ELECTION_RULE", message: respCode.WRONG_ELECTION_NUMBER.message, parentType: "kyc", 'parentField': "kycType", subType: 'electoral', subTypeRequired: true, default: "" },
        { field: 'electoral.issueDate', fieldMapping: "issueDate", source: "electoral", isRequired: false, regex: "", message: respCode.WRONG_ELECTION_ISSUEDATE.message, parentType: "kyc", 'parentField': "kycType", subType: 'electoral', subTypeRequired: false, default: "" },
        { field: 'electoral.expireDate', fieldMapping: "expireDate", source: "electoral", isRequired: false, regex: "", message: respCode.WRONG_ELECTION_EXPIRYDATE.message, parentType: "kyc", 'parentField': "kycType", subType: 'electoral', subTypeRequired: false, default: "" },
        { field: 'electoralBack', fieldMapping: "back", source: "electoralImages", isRequired: false, type: "image", message: respCode.WRONG_BACK_ELECTION_IMAGE.message, parentType: "kyc", 'parentField': "kycType", subType: 'electoral', subTypeRequired: true, default: "" },
        { field: 'electoralFront', fieldMapping: "front", source: "electoralImages", isRequired: false, type: "image", message: respCode.WRONG_FRONT_ELECTION_IMAGE.message, parentType: "kyc", 'parentField': "kycType", subType: 'electoral', subTypeRequired: true, default: "" },

        { field: 'oldNric', type: "string", capitalize: "uppercase", fieldMapping: "oldNric", isRequired: false, regex: "OLD_NRIC_RULE", message: respCode.WRONG_OLD_NRIC.message, parentType: "kyc", 'parentField': "kycType", subType: 'oldNric' },

        { field: 'nricBack', fieldMapping: "back", source: "nricImages", isRequired: false, type: "image", message: respCode.WRONG_FRONT_NRIC_IMAGE.message, parentType: "kyc", 'parentField': "kycType", subType: 'nric' },
        { field: 'nricFront', fieldMapping: "front", source: "nricImages", isRequired: false, type: "image", message: respCode.WRONG_BACK_NRIC_IMAGE.message, parentType: "kyc", 'parentField': "kycType", subType: 'nric' },


        { field: 'passportInfo.countryCode', fieldMapping: "countryCode", source: "passportInfo", isRequired: false, specialValidation: "validatePassportCountry", regex: "PASSPORT_COUNTRY_CODE", message: respCode.WRONG_PASSPORT_COUNTRY_CODE.message, parentType: "kyc", 'parentField': "kycType", subTypeRequired: true, subType: 'passport' },
        { field: 'passportInfo.issueDate', fieldMapping: "issueDate", source: "passportInfo", isRequired: false, regex: "", specialValidation: "", message: respCode.WRONG_PASSPORT_COUNTRY_CODE.message, parentType: "kyc", 'parentField': "kycType", subType: 'passport', subTypeRequired: true, default: "" },
        { field: 'passportInfo.passportNo', type: "string", capitalize: "uppercase", fieldMapping: "passportNo", source: "passportInfo", isRequired: false, regex: "PASSPORT_NO", message: respCode.WRONG_PASSPORT_NO.message, parentType: "kyc", 'parentField': "kycType", subType: 'passport' },
        { field: 'passportInfo.expireDate', fieldMapping: "expireDate", source: "passportInfo", isRequired: false, type: "date", specialValidation: "validateExpiryDate", message: respCode.WRONG_PASSPORT_EXPIRY_DATE.message, parentType: "kyc", 'parentField': "kycType", subType: 'passport', subTypeRequired: true, default: "" },
        { field: 'passportImage', fieldMapping: "image", source: "passportInfo", isRequired: false, type: "image", message: respCode.WRONG_PASSPORT_IMAGE.message, parentType: "kyc", 'parentField': "kycType", subType: 'passport' },


        // { field: 'ownerInfo.fatherName', type: "string", capitalize: "uppercase", fieldMapping: "fatherName", source: "ownerInfo", isRequired: true, regexRule: "NAME_RULE", message: respCode.WRONG_FORMAT_FATHER_NAME.message },
        // { field: 'ownerInfo.motherName', type: "string", capitalize: "uppercase", fieldMapping: "motherName", source: "ownerInfo", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_MOTHER_NAME.message },
        { field: 'ownerInfo.country', fieldMapping: "country", source: "ownerInfo", isRequired: true, validateDatabase: true, model: "country", mappingData: true, selectFile: ['id', 'code', 'name'], message: respCode.WRONG_RESIDENT_COUNTRY.message },
        { field: 'ownerInfo.province', fieldMapping: "province", source: "ownerInfo", isRequired: true, validateDatabase: true, model: "province", mappingData: true, selectFile: ['id', 'code', 'name'], message: respCode.WRONG_RESIDENT_PROVINCE.message },
        { field: 'ownerInfo.district', fieldMapping: "district", source: "ownerInfo", isRequired: true, validateDatabase: true, model: "district", mappingData: true, selectFile: ['id', 'code', 'name'], message: respCode.WRONG_RESIDENT_DISTRICT.message },
        { field: 'ownerInfo.township', fieldMapping: "township", source: "ownerInfo", isRequired: true, validateDatabase: true, model: "township", mappingData: true, selectFile: ['id', 'code', 'name'], message: respCode.WRONG_RESIDENT_TOWNSHIP.message },
        { field: 'ownerInfo.address', fieldMapping: "address", source: "ownerInfo", isRequired: true, mappingData: true, message: respCode.WRONG_RESIDENT_ADDRESS.message },
        { field: 'note', type: "string", fieldMapping: "note", isRequired: false, regex: "NOTE_RULE", message: respCode.WRONG_FORMAT_NOTE.message },

        { field: 'ownerPhone', fieldMapping: "owner", isRequired: true, specialValidation: "validateOwnerMerchant", mappingData: true, message: respCode.WRONG_MERCHANT.message },
        { field: 'limitShop', dataType: "boolean", fieldMapping: "limitShop", isRequired: false, specialValidation: "validateLimitShop", mappingData: true, message: respCode.WRONG_LIMIT_SHOP.message },
        { field: 'listShop', dataType: "array", fieldMapping: "listShop", isRequired: true, specialValidation: "validateListShop", mappingData: true, message: respCode.WRONG_LIST_SHOP.message },


        { field: 'roles', dataType: "string", fieldMapping: "roles", isRequired: false, specialValidation: "validateSubMerchantRole", message: respCode.WRONG_ROLE.message },
        { field: 'gender', type: "string", capitalize: "capitalizeFirstLetter", fieldMapping: "gender", isRequired: true, message: respCode.WRONG_FORMAT_GENDER.message, dropdown: ['Male', 'Female'] }

    ],

    validateUpdateSubFields: [

        { field: 'ownerName', fieldMapping: "ownerName", type: "string", capitalize: "uppercase", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_OWNER_NAME.message },

        { field: 'name', type: "string", capitalize: "uppercase", fieldMapping: "name", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_NAME.message },
        { field: 'email', fieldMapping: "email", isRequired: false, type: 'email', message: respCode.WRONG_FORMAT_EMAIL.message },
        { field: 'avatar', fieldMapping: "avatar", isRequired: true, type: 'image', message: respCode.WRONG_FORMAT_AVATAR.message },

        { field: 'birth', fieldMapping: "birth", specialValidation: "validateBirth", mappingData: true, isRequired: true, message: respCode.WRONG_FORMAT_BIRTH.message },

        { field: 'kycType', fieldMapping: "kycType", isRequired: true, regex: "KYC_TYPE_RULE", message: respCode.WRONG_KYC_TYPE.message },
        { field: 'idCard.idNumber', fieldMapping: "idNumber", source: "nric", isRequired: false, regex: "IDCARD_RULE", message: respCode.WRONG_IDCARD_NUMBER.message, parentType: "kyc", 'parentField': "kycType", subType: 'nric', subTypeRequired: true, default: "" },
        { field: 'idCard.issueDate', fieldMapping: "issueDate", source: "nric", isRequired: false, regex: "", message: respCode.WRONG_IDCARD_ISSUEDATE.message, parentType: "kyc", 'parentField': "kycType", subType: 'nric', subTypeRequired: true, default: "" },
        { field: 'idCard.expireDate', fieldMapping: "expireDate", source: "nric", isRequired: false, regex: "", message: respCode.WRONG_IDCARD_EXPIRYDATE.message, parentType: "kyc", 'parentField': "kycType", subType: 'nric', subTypeRequired: true, default: "" },
        //electoral
        { field: 'electoral.idNumber', fieldMapping: "idNumber", source: "electoral", isRequired: false, regex: "ELECTION_RULE", message: respCode.WRONG_ELECTION_NUMBER.message, parentType: "kyc", 'parentField': "kycType", subType: 'electoral', subTypeRequired: true, default: "" },
        { field: 'electoral.issueDate', fieldMapping: "issueDate", source: "electoral", isRequired: false, regex: "", message: respCode.WRONG_ELECTION_ISSUEDATE.message, parentType: "kyc", 'parentField': "kycType", subType: 'electoral', subTypeRequired: false, default: "" },
        { field: 'electoral.expireDate', fieldMapping: "expireDate", source: "electoral", isRequired: false, regex: "", message: respCode.WRONG_ELECTION_EXPIRYDATE.message, parentType: "kyc", 'parentField': "kycType", subType: 'electoral', subTypeRequired: false, default: "" },
        { field: 'electoralBack', fieldMapping: "back", source: "electoralImages", isRequired: false, type: "image", message: respCode.WRONG_BACK_ELECTION_IMAGE.message, parentType: "kyc", 'parentField': "kycType", subType: 'electoral', subTypeRequired: true, default: "" },
        { field: 'electoralFront', fieldMapping: "front", source: "electoralImages", isRequired: false, type: "image", message: respCode.WRONG_FRONT_ELECTION_IMAGE.message, parentType: "kyc", 'parentField': "kycType", subType: 'electoral', subTypeRequired: true, default: "" },

        { field: 'oldNric', type: "string", capitalize: "uppercase", fieldMapping: "oldNric", isRequired: false, regex: "OLD_NRIC_RULE", message: respCode.WRONG_OLD_NRIC.message, parentType: "kyc", 'parentField': "kycType", subType: 'oldNric' },

        { field: 'nricBack', fieldMapping: "back", source: "nricImages", isRequired: false, type: "image", message: respCode.WRONG_FRONT_NRIC_IMAGE.message, parentType: "kyc", 'parentField': "kycType", subType: 'nric' },
        { field: 'nricFront', fieldMapping: "front", source: "nricImages", isRequired: false, type: "image", message: respCode.WRONG_BACK_NRIC_IMAGE.message, parentType: "kyc", 'parentField': "kycType", subType: 'nric' },


        { field: 'passportInfo.countryCode', fieldMapping: "countryCode", source: "passportInfo", isRequired: false, specialValidation: "validatePassportCountry", regex: "PASSPORT_COUNTRY_CODE", message: respCode.WRONG_PASSPORT_COUNTRY_CODE.message, parentType: "kyc", 'parentField': "kycType", subTypeRequired: true, subType: 'passport' },
        { field: 'passportInfo.issueDate', fieldMapping: "issueDate", source: "passportInfo", isRequired: false, regex: "", specialValidation: "", message: respCode.WRONG_PASSPORT_COUNTRY_CODE.message, parentType: "kyc", 'parentField': "kycType", subType: 'passport', subTypeRequired: true, default: "" },
        { field: 'passportInfo.passportNo', type: "string", capitalize: "uppercase", fieldMapping: "passportNo", source: "passportInfo", isRequired: false, regex: "PASSPORT_NO", message: respCode.WRONG_PASSPORT_NO.message, parentType: "kyc", 'parentField': "kycType", subType: 'passport' },
        { field: 'passportInfo.expireDate', fieldMapping: "expireDate", source: "passportInfo", isRequired: false, type: "date", specialValidation: "validateExpiryDate", message: respCode.WRONG_PASSPORT_EXPIRY_DATE.message, parentType: "kyc", 'parentField': "kycType", subType: 'passport', subTypeRequired: true, default: "" },
        { field: 'passportImage', fieldMapping: "image", source: "passportInfo", isRequired: false, type: "image", message: respCode.WRONG_PASSPORT_IMAGE.message, parentType: "kyc", 'parentField': "kycType", subType: 'passport' },


        { field: 'ownerInfo.country', fieldMapping: "country", source: "ownerInfo", isRequired: true, validateDatabase: true, model: "country", mappingData: true, selectFile: ['id', 'code', 'name'], message: respCode.WRONG_RESIDENT_COUNTRY.message },
        { field: 'ownerInfo.province', fieldMapping: "province", source: "ownerInfo", isRequired: true, validateDatabase: true, model: "province", mappingData: true, selectFile: ['id', 'code', 'name'], message: respCode.WRONG_RESIDENT_PROVINCE.message },
        { field: 'ownerInfo.district', fieldMapping: "district", source: "ownerInfo", isRequired: true, validateDatabase: true, model: "district", mappingData: true, selectFile: ['id', 'code', 'name'], message: respCode.WRONG_RESIDENT_DISTRICT.message },
        { field: 'ownerInfo.township', fieldMapping: "township", source: "ownerInfo", isRequired: true, validateDatabase: true, model: "township", mappingData: true, selectFile: ['id', 'code', 'name'], message: respCode.WRONG_RESIDENT_TOWNSHIP.message },
        { field: 'ownerInfo.address', fieldMapping: "address", source: "ownerInfo", isRequired: true, mappingData: true, message: respCode.WRONG_RESIDENT_ADDRESS.message },
        { field: 'note', type: "string", fieldMapping: "note", isRequired: false, regex: "NOTE_RULE", message: respCode.WRONG_FORMAT_NOTE.message },

        { field: 'ownerPhone', fieldMapping: "owner", isRequired: true, specialValidation: "validateOwnerMerchant", mappingData: true, message: respCode.WRONG_MERCHANT.message },

        { field: 'limitShop', dataType: "boolean", fieldMapping: "limitShop", isRequired: false, specialValidation: "validateLimitShop", mappingData: true, message: respCode.WRONG_LIMIT_SHOP.message },
        { field: 'listShop', dataType: "array", fieldMapping: "listShop", isRequired: true, specialValidation: "validateListShop", mappingData: true, message: respCode.WRONG_LIST_SHOP.message },


        { field: 'roles', dataType: "string", fieldMapping: "roles", isRequired: false, specialValidation: "validateSubMerchantRole", message: respCode.WRONG_ROLE.message },
        { field: 'gender', type: "string", capitalize: "capitalizeFirstLetter", fieldMapping: "gender", isRequired: true, message: respCode.WRONG_FORMAT_GENDER.message, dropdown: ['Male', 'Female'] }

    ],



    validateSubFieldsMerchantPortal: [

        { field: 'ownerName', fieldMapping: "ownerName", type: "string", capitalize: "uppercase", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_OWNER_NAME.message },

        { field: 'name', type: "string", capitalize: "uppercase", fieldMapping: "name", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_NAME.message },
        { field: 'email', fieldMapping: "email", isRequired: false, type: 'email', message: respCode.WRONG_FORMAT_EMAIL.message },
        { field: 'avatar', fieldMapping: "avatar", isRequired: true, type: 'image', message: respCode.WRONG_FORMAT_AVATAR.message },
        { field: 'phone', fieldMapping: "phone", isRequired: true, regex: "PHONE_RULE", message: respCode.WRONG_FORMAT_PHONE.message },

        { field: 'nationality', type: "string", fieldMapping: "nationality", isRequired: false, regex: "_RULE", message: respCode.WRONG_FORMAT_NATIONALITY.message },
        { field: 'birth', fieldMapping: "birth", specialValidation: "validateBirth", mappingData: true, isRequired: true, message: respCode.WRONG_FORMAT_BIRTH.message },

        { field: 'kycType', fieldMapping: "kycType", isRequired: true, regex: "KYC_TYPE_RULE", message: respCode.WRONG_KYC_TYPE.message },
        { field: 'idCard.idNumber', fieldMapping: "idNumber", source: "nric", isRequired: false, regex: "IDCARD_RULE", message: respCode.WRONG_IDCARD_NUMBER.message, parentType: "kyc", 'parentField': "kycType", subType: 'nric', subTypeRequired: true, default: "" },
        { field: 'idCard.issueDate', fieldMapping: "issueDate", source: "nric", isRequired: false, regex: "", message: respCode.WRONG_IDCARD_ISSUEDATE.message, parentType: "kyc", 'parentField': "kycType", subType: 'nric', subTypeRequired: true, default: "" },
        { field: 'idCard.expireDate', fieldMapping: "expireDate", source: "nric", isRequired: false, regex: "", message: respCode.WRONG_IDCARD_EXPIRYDATE.message, parentType: "kyc", 'parentField': "kycType", subType: 'nric', subTypeRequired: true, default: "" },
        //electoral
        { field: 'electoral.idNumber', fieldMapping: "idNumber", source: "electoral", isRequired: false, regex: "ELECTION_RULE", message: respCode.WRONG_ELECTION_NUMBER.message, parentType: "kyc", 'parentField': "kycType", subType: 'electoral', subTypeRequired: true, default: "" },
        { field: 'electoral.issueDate', fieldMapping: "issueDate", source: "electoral", isRequired: false, regex: "", message: respCode.WRONG_ELECTION_ISSUEDATE.message, parentType: "kyc", 'parentField': "kycType", subType: 'electoral', subTypeRequired: false, default: "" },
        { field: 'electoral.expireDate', fieldMapping: "expireDate", source: "electoral", isRequired: false, regex: "", message: respCode.WRONG_ELECTION_EXPIRYDATE.message, parentType: "kyc", 'parentField': "kycType", subType: 'electoral', subTypeRequired: false, default: "" },
        { field: 'electoralBack', fieldMapping: "back", source: "electoralImages", isRequired: false, type: "image", message: respCode.WRONG_BACK_ELECTION_IMAGE.message, parentType: "kyc", 'parentField': "kycType", subType: 'electoral', subTypeRequired: true, default: "" },
        { field: 'electoralFront', fieldMapping: "front", source: "electoralImages", isRequired: false, type: "image", message: respCode.WRONG_FRONT_ELECTION_IMAGE.message, parentType: "kyc", 'parentField': "kycType", subType: 'electoral', subTypeRequired: true, default: "" },

        { field: 'oldNric', type: "string", capitalize: "uppercase", fieldMapping: "oldNric", isRequired: false, regex: "OLD_NRIC_RULE", message: respCode.WRONG_OLD_NRIC.message, parentType: "kyc", 'parentField': "kycType", subType: 'oldNric' },

        { field: 'nricBack', fieldMapping: "back", source: "nricImages", isRequired: false, type: "image", message: respCode.WRONG_FRONT_NRIC_IMAGE.message, parentType: "kyc", 'parentField': "kycType", subType: 'nric' },
        { field: 'nricFront', fieldMapping: "front", source: "nricImages", isRequired: false, type: "image", message: respCode.WRONG_BACK_NRIC_IMAGE.message, parentType: "kyc", 'parentField': "kycType", subType: 'nric' },


        { field: 'passportInfo.countryCode', fieldMapping: "countryCode", source: "passportInfo", isRequired: false, specialValidation: "validatePassportCountry", regex: "PASSPORT_COUNTRY_CODE", message: respCode.WRONG_PASSPORT_COUNTRY_CODE.message, parentType: "kyc", 'parentField': "kycType", subTypeRequired: true, subType: 'passport' },
        { field: 'passportInfo.issueDate', fieldMapping: "issueDate", source: "passportInfo", isRequired: false, regex: "", specialValidation: "", message: respCode.WRONG_PASSPORT_COUNTRY_CODE.message, parentType: "kyc", 'parentField': "kycType", subType: 'passport', subTypeRequired: true, default: "" },
        { field: 'passportInfo.passportNo', type: "string", capitalize: "uppercase", fieldMapping: "passportNo", source: "passportInfo", isRequired: false, regex: "PASSPORT_NO", message: respCode.WRONG_PASSPORT_NO.message, parentType: "kyc", 'parentField': "kycType", subType: 'passport' },
        { field: 'passportInfo.expireDate', fieldMapping: "expireDate", source: "passportInfo", isRequired: false, type: "date", specialValidation: "validateExpiryDate", message: respCode.WRONG_PASSPORT_EXPIRY_DATE.message, parentType: "kyc", 'parentField': "kycType", subType: 'passport', subTypeRequired: true, default: "" },
        { field: 'passportImage', fieldMapping: "image", source: "passportInfo", isRequired: false, type: "image", message: respCode.WRONG_PASSPORT_IMAGE.message, parentType: "kyc", 'parentField': "kycType", subType: 'passport' },

        { field: 'ownerInfo.country', fieldMapping: "country", source: "ownerInfo", isRequired: true, validateDatabase: true, model: "country", mappingData: true, selectFile: ['id', 'code', 'name'], message: respCode.WRONG_RESIDENT_COUNTRY.message },
        { field: 'ownerInfo.province', fieldMapping: "province", source: "ownerInfo", isRequired: true, validateDatabase: true, model: "province", mappingData: true, selectFile: ['id', 'code', 'name'], message: respCode.WRONG_RESIDENT_PROVINCE.message },
        { field: 'ownerInfo.district', fieldMapping: "district", source: "ownerInfo", isRequired: true, validateDatabase: true, model: "district", mappingData: true, selectFile: ['id', 'code', 'name'], message: respCode.WRONG_RESIDENT_DISTRICT.message },
        { field: 'ownerInfo.township', fieldMapping: "township", source: "ownerInfo", isRequired: true, validateDatabase: true, model: "township", mappingData: true, selectFile: ['id', 'code', 'name'], message: respCode.WRONG_RESIDENT_TOWNSHIP.message },
        { field: 'ownerInfo.address', fieldMapping: "address", source: "ownerInfo", isRequired: true, mappingData: true, message: respCode.WRONG_RESIDENT_ADDRESS.message },

        { field: 'owner', fieldMapping: "owner", isRequired: true, validateDatabase: true, model: "merchant", where: { "id": "owner" }, selectFile: ['id', 'phone', 'code', 'name', 'ownerName'], mappingData: true, message: respCode.WRONG_MERCHANT.message },

        { field: 'limitShop', dataType: "boolean", fieldMapping: "limitShop", isRequired: false, specialValidation: "validateLimitShop", mappingData: true, message: respCode.WRONG_LIMIT_SHOP.message },
        { field: 'listShop', dataType: "array", fieldMapping: "listShop", isRequired: false, specialValidation: "validateListShop", mappingData: true, message: respCode.WRONG_LIST_SHOP.message },


        { field: 'roles', dataType: "string", fieldMapping: "roles", isRequired: false, specialValidation: "validateSubMerchantRole", message: respCode.WRONG_ROLE.message },
        { field: 'gender', type: "string", capitalize: "capitalizeFirstLetter", fieldMapping: "gender", isRequired: true, message: respCode.WRONG_FORMAT_GENDER.message, dropdown: ['Male', 'Female'] },
        { field: 'note', type: "string", fieldMapping: "note", isRequired: false, regex: "NOTE_RULE", message: respCode.WRONG_FORMAT_NOTE.message },

    ],

    validateUpdateSubFieldsMerchantPortal: [

        { field: 'ownerName', fieldMapping: "ownerName", type: "string", capitalize: "uppercase", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_OWNER_NAME.message },

        { field: 'name', type: "string", capitalize: "uppercase", fieldMapping: "name", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_NAME.message },
        { field: 'email', fieldMapping: "email", isRequired: false, type: 'email', message: respCode.WRONG_FORMAT_EMAIL.message },
        { field: 'avatar', fieldMapping: "avatar", isRequired: true, type: 'image', message: respCode.WRONG_FORMAT_AVATAR.message },

        { field: 'nationality', type: "string", fieldMapping: "nationality", isRequired: false, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_NATIONALITY.message },
        { field: 'birth', fieldMapping: "birth", specialValidation: "validateBirth", mappingData: true, isRequired: true, message: respCode.WRONG_FORMAT_BIRTH.message },

        { field: 'kycType', fieldMapping: "kycType", isRequired: true, regex: "KYC_TYPE_RULE", message: respCode.WRONG_KYC_TYPE.message },
        { field: 'idCard.idNumber', fieldMapping: "idNumber", source: "nric", isRequired: false, regex: "IDCARD_RULE", message: respCode.WRONG_IDCARD_NUMBER.message, parentType: "kyc", 'parentField': "kycType", subType: 'nric', subTypeRequired: true, default: "" },
        { field: 'idCard.issueDate', fieldMapping: "issueDate", source: "nric", isRequired: false, regex: "", message: respCode.WRONG_IDCARD_ISSUEDATE.message, parentType: "kyc", 'parentField': "kycType", subType: 'nric', subTypeRequired: true, default: "" },
        { field: 'idCard.expireDate', fieldMapping: "expireDate", source: "nric", isRequired: false, regex: "", message: respCode.WRONG_IDCARD_EXPIRYDATE.message, parentType: "kyc", 'parentField': "kycType", subType: 'nric', subTypeRequired: true, default: "" },
        //electoral
        { field: 'electoral.idNumber', fieldMapping: "idNumber", source: "electoral", isRequired: false, regex: "ELECTION_RULE", message: respCode.WRONG_ELECTION_NUMBER.message, parentType: "kyc", 'parentField': "kycType", subType: 'electoral', subTypeRequired: true, default: "" },
        { field: 'electoral.issueDate', fieldMapping: "issueDate", source: "electoral", isRequired: false, regex: "", message: respCode.WRONG_ELECTION_ISSUEDATE.message, parentType: "kyc", 'parentField': "kycType", subType: 'electoral', subTypeRequired: false, default: "" },
        { field: 'electoral.expireDate', fieldMapping: "expireDate", source: "electoral", isRequired: false, regex: "", message: respCode.WRONG_ELECTION_EXPIRYDATE.message, parentType: "kyc", 'parentField': "kycType", subType: 'electoral', subTypeRequired: false, default: "" },
        { field: 'electoralBack', fieldMapping: "back", source: "electoralImages", isRequired: false, type: "image", message: respCode.WRONG_FRONT_ELECTION_IMAGE.message, parentType: "kyc", 'parentField': "kycType", subType: 'electoral', subTypeRequired: true, default: "" },
        { field: 'electoralFront', fieldMapping: "front", source: "electoralImages", isRequired: false, type: "image", message: respCode.WRONG_BACK_ELECTION_IMAGE.message, parentType: "kyc", 'parentField': "kycType", subType: 'electoral', subTypeRequired: true, default: "" },

        { field: 'oldNric', type: "string", capitalize: "uppercase", fieldMapping: "oldNric", isRequired: false, regex: "OLD_NRIC_RULE", message: respCode.WRONG_OLD_NRIC.message, parentType: "kyc", 'parentField': "kycType", subType: 'oldNric' },

        { field: 'nricBack', fieldMapping: "back", source: "nricImages", isRequired: false, type: "image", message: respCode.WRONG_FRONT_NRIC_IMAGE.message, parentType: "kyc", 'parentField': "kycType", subType: 'nric' },
        { field: 'nricFront', fieldMapping: "front", source: "nricImages", isRequired: false, type: "image", message: respCode.WRONG_BACK_NRIC_IMAGE.message, parentType: "kyc", 'parentField': "kycType", subType: 'nric' },


        { field: 'passportInfo.countryCode', fieldMapping: "countryCode", source: "passportInfo", isRequired: false, specialValidation: "validatePassportCountry", regex: "PASSPORT_COUNTRY_CODE", message: respCode.WRONG_PASSPORT_COUNTRY_CODE.message, parentType: "kyc", 'parentField': "kycType", subTypeRequired: true, subType: 'passport' },
        { field: 'passportInfo.issueDate', fieldMapping: "issueDate", source: "passportInfo", isRequired: false, regex: "", specialValidation: "", message: respCode.WRONG_PASSPORT_COUNTRY_CODE.message, parentType: "kyc", 'parentField': "kycType", subType: 'passport', subTypeRequired: true, default: "" },
        { field: 'passportInfo.passportNo', type: "string", capitalize: "uppercase", fieldMapping: "passportNo", source: "passportInfo", isRequired: false, regex: "PASSPORT_NO", message: respCode.WRONG_PASSPORT_NO.message, parentType: "kyc", 'parentField': "kycType", subType: 'passport' },
        { field: 'passportInfo.expireDate', fieldMapping: "expireDate", source: "passportInfo", isRequired: false, type: "date", specialValidation: "validateExpiryDate", message: respCode.WRONG_PASSPORT_EXPIRY_DATE.message, parentType: "kyc", 'parentField': "kycType", subType: 'passport', subTypeRequired: true, default: "" },
        { field: 'passportImage', fieldMapping: "image", source: "passportInfo", isRequired: false, type: "image", message: respCode.WRONG_PASSPORT_IMAGE.message, parentType: "kyc", 'parentField': "kycType", subType: 'passport' },

        { field: 'ownerInfo.country', fieldMapping: "country", source: "ownerInfo", isRequired: true, validateDatabase: true, model: "country", mappingData: true, selectFile: ['id', 'code', 'name'], message: respCode.WRONG_RESIDENT_COUNTRY.message },
        { field: 'ownerInfo.province', fieldMapping: "province", source: "ownerInfo", isRequired: true, validateDatabase: true, model: "province", mappingData: true, selectFile: ['id', 'code', 'name'], message: respCode.WRONG_RESIDENT_PROVINCE.message },
        { field: 'ownerInfo.district', fieldMapping: "district", source: "ownerInfo", isRequired: true, validateDatabase: true, model: "district", mappingData: true, selectFile: ['id', 'code', 'name'], message: respCode.WRONG_RESIDENT_DISTRICT.message },
        { field: 'ownerInfo.township', fieldMapping: "township", source: "ownerInfo", isRequired: true, validateDatabase: true, model: "township", mappingData: true, selectFile: ['id', 'code', 'name'], message: respCode.WRONG_RESIDENT_TOWNSHIP.message },
        { field: 'ownerInfo.address', fieldMapping: "address", source: "ownerInfo", isRequired: true, mappingData: true, message: respCode.WRONG_RESIDENT_ADDRESS.message },
        { field: 'note', type: "string", fieldMapping: "note", isRequired: false, regex: "NOTE_RULE", message: respCode.WRONG_FORMAT_NOTE.message },

        { field: 'owner', fieldMapping: "owner", isRequired: true, validateDatabase: true, model: "merchant", where: { "id": "owner" }, selectFile: ['id', 'phone', 'code', 'name', 'ownerName'], mappingData: true, message: respCode.WRONG_MERCHANT.message },

        { field: 'limitShop', dataType: "boolean", fieldMapping: "limitShop", isRequired: false, specialValidation: "validateLimitShop", mappingData: true, message: respCode.WRONG_LIMIT_SHOP.message },
        { field: 'listShop', dataType: "array", fieldMapping: "listShop", isRequired: false, specialValidation: "validateListShop", mappingData: true, message: respCode.WRONG_LIST_SHOP.message },

        { field: 'roles', dataType: "string", fieldMapping: "roles", isRequired: false, specialValidation: "validateSubMerchantRole", message: respCode.WRONG_ROLE.message },
        { field: 'gender', type: "string", capitalize: "capitalizeFirstLetter", fieldMapping: "gender", isRequired: true, message: respCode.WRONG_FORMAT_GENDER.message, dropdown: ['Male', 'Female'] },
        { field: 'note', type: "string", fieldMapping: "note", isRequired: false, regex: "NOTE_RULE", message: respCode.WRONG_FORMAT_NOTE.message },

    ],










    createMerchant: async (opts) => {
        try {
            let { type, owner, ownerName, nationality, name, phone, phone2, maritalStatus, introducerDetail, documents, isSubMerchant, status, contactNumber, email, gender, birth, roles, avatar, acquirer, township, district, province, country, contract, contractNo, mcc, ownerInfo, openHoursType, openHours, agreementContract, businessDocuments, shopImages, address, offer, lockedBy, activatedBy, statusChangedAt, state, createdBy, updatedBy, lang, note, devGrp, qrcode, lat, long, favourites, refBank, accountName, accountNumber, openClosed, images, regAt, approvedAt, approvedBy, callbackUrl, encryptionKey, commission, fee, kycType, nric, oldNric, nricImages, passportImage, passportInfo, limitShop, listShop, electoral, electoralImages, tinNumber, registeredCapital, businessType, numberOfStaff, numberOfOutlet, annualIncome, estmAnnualReveue, mapLocation, businessCertificate, debtCertificate, staffReferral, branch, dateOpening } = opts;
            let merchantCode = '';
            if (!phone) {
                return respCode.INVALID_PARAMS;
            }
            if (isSubMerchant) {
                merchantCode = String(await Counters.getNextSequenceValue("merchant"));
            }
            let db = await Merchant.getDatastore().manager;
            let collection = await db.collection(Merchant.tableName);
            let data = await collection.findOneAndUpdate(
                { phone: phone, status: { $ne: constant.STATUS.CLOSED } },
                {
                    $setOnInsert: {
                        "code": merchantCode ? merchantCode : common.generateAutoCode(tinNumber),
                        "owner": owner ? owner : "",
                        "ownerName": ownerName ? ownerName : "",
                        "name": name ? name : "",
                        "phone": phone ? phone : "",
                        "phone2": phone2 ? phone2 : "",
                        "maritalStatus": maritalStatus ? maritalStatus : "single",
                        "regName": name ? name : "",
                        "nationality": nationality ? nationality : "",
                        "isSubMerchant": isSubMerchant ? isSubMerchant : false,
                        "status": status ? status : 'pending',
                        "createdAt": new Date(),
                        "updatedAt": new Date(),
                        "type": type || 'merchant',
                        "contactNumber": contactNumber ? contactNumber : "",
                        "email": email ? email : "",
                        "gender": gender ? gender : "Male",
                        "birth": birth ? birth : "",
                        "roles": roles ? roles : [],
                        "avatar": avatar ? avatar : "",
                        "township": township ? township : {},
                        "district": district ? district : {},
                        "province": province ? province : {},
                        "country": country ? country : {},
                        "acquirer": acquirer ? acquirer : {},
                        "contract": contract ? contract : "",
                        "contractNo": contractNo ? contractNo : "",
                        "mcc": mcc ? mcc : {},
                        "ownerInfo": ownerInfo ? ownerInfo : null,
                        "openHoursType": openHoursType ? openHoursType : "customHour",
                        "openHours": openHours ? openHours : [],
                        "agreementContract": agreementContract ? agreementContract : [],
                        "businessDocuments": businessDocuments ? businessDocuments : [],
                        "shopImages": shopImages ? shopImages : [],
                        "address": address ? address : "",
                        "offer": offer ? offer : "",
                        "lockedBy": lockedBy ? lockedBy : {},
                        "activatedBy": activatedBy ? activatedBy : {},
                        "statusChangedAt": statusChangedAt ? statusChangedAt : '',
                        "state": state ? state : "released",
                        "createdBy": createdBy ? createdBy : {},
                        "updatedBy": updatedBy ? updatedBy : {},
                        "lang": lang ? lang : constant.DEFAULT_LANG,
                        "lastOnlineAt": "",
                        "firebaseToken": "",
                        "deviceId": "",
                        "note": note ? note : "",
                        "devGrp": devGrp ? devGrp : 0,
                        "qrcode": qrcode ? qrcode : "",
                        "lat": lat ? new mongo.Double(lat) : 0,
                        "long": long ? new mongo.Double(long) : 0,
                        "favourites": favourites ? favourites : [],
                        "refBank": refBank ? refBank : "",
                        "accountName": accountName ? accountName : "",
                        "accountNumber": accountNumber ? accountNumber : "",
                        "openClosed": openClosed ? openClosed : "7h-9h00",
                        "images": images ? images : [],
                        "regAt": regAt ? regAt : "",
                        "approvedAt": approvedAt ? approvedAt : "",
                        "approvedBy": approvedBy ? approvedBy : {},
                        "callbackUrl": callbackUrl ? callbackUrl : "",
                        "encryptionKey": encryptionKey ? encryptionKey : "",
                        "commission": commission ? commission : "",
                        "fee": fee ? fee : {},
                        "kycType": kycType ? kycType : constant.DEFAULT_KYC,
                        "nric": nric ? nric : {},
                        "oldNric": oldNric ? oldNric : '',
                        "passportInfo": passportInfo ? passportInfo : {},
                        "nricImages": nricImages ? nricImages : '',
                        "passportImage": passportImage ? passportImage : '',
                        "limitShop": limitShop ? limitShop : false,
                        "listShop": listShop ? listShop : [],
                        "globalStatus": constant.GLOABLE_STATUS.LIVE,
                        "introducerDetail": introducerDetail ? introducerDetail : {},
                        "documents": documents ? documents : {},
                        "electoral": electoral || {},
                        "electoralImages": electoralImages || [],
                        "tinNumber": tinNumber || "",
                        "registeredCapital": registeredCapital || "",
                        "businessType": businessType || "",
                        "numberOfStaff": numberOfStaff || null,
                        "numberOfOutlet": numberOfOutlet || null,
                        "annualIncome": annualIncome || null,
                        "estmAnnualReveue": estmAnnualReveue || null,
                        "mapLocation": mapLocation || "",
                        "businessCertificate": businessCertificate || {},
                        "staffReferral": staffReferral || "",
                        "branch": branch || "",
                        "dateOpening": dateOpening || ""
                    }
                },
                {
                    returnDocument: 'after',
                    upsert: true
                }
            );


            if (data && data.lastErrorObject && data.lastErrorObject.upserted) {
                data.value.id = data.value._id.toString();
                return data.value;
            }
            else {
                return respCode.ERR_EXISTED_DATA;

            }
        } catch (err) {
            console.log('Merchant', 'createMerchant', err.stack);
            return respCode.INTERNAL_SERVER_ERROR;


        }

    },

    createMerchantGeneral: async (data, createdBy, validateFields, copyImage, bucket) => {
        try {
            let { phone, code, offer, tinNumber } = data;
            if (!phone || !createdBy || !tinNumber) {
                return respCode.INVALID_PARAMS
            }
            let check = await validateData.validateInput(validateFields, data, copyImage, bucket, constant.CLIENT.MERCHANT);
            if (check.status) {
                return {
                    err: respCode.INVALID_PARAMS.err, message: check.message
                }
            }
            let optionCreate = common.mappingDataIntoObject(check.fields);
            if (optionCreate.kycType) {
                let validateUniqueKYC = await validateData.validateUniqueKYC(optionCreate.kycType, constant.CLIENT.MERCHANT, { nric: optionCreate.nric, oldNric: optionCreate.oldNric, passport: optionCreate.passportInfo, electoral: optionCreate.electoral }, { id: "", type: 'merchant' });
                if (!validateUniqueKYC.status) {
                    return { err: 8080, message: validateUniqueKYC.errMessage };
                }
            }
            let initStatus = (Config.data.BANK_CONFIGURATION && Config.data.BANK_CONFIGURATION.subConfigs.MERCHANT_HAVE_LINK_BANK_ACCOUNT && Config.data.BANK_CONFIGURATION.subConfigs.MERCHANT_HAVE_LINK_BANK_ACCOUNT.value) ? Merchant.STATUS.PENDING : Merchant.STATUS.ACTIVE;
            optionCreate = Object.assign({
                createdBy: createdBy,
                status: initStatus,
                lang: constant.DEFAULT_LANGUAGE
            }, optionCreate)
            let checkExist = await Merchant.find({ or: [{ phone: phone }, { tinNumber: tinNumber }], status: { '!=': [constant.STATUS.CLOSED] } }).limit(1);
            if (checkExist && checkExist.length) {
                if (checkExist[0].phone == phone) return respCode.ERR_PHONE_EXITS;
                return respCode.ERR_MERCHANT_EXITS;
            }
            let password = sails.services.auth.generatePass().toString(); // generate random a password 6 digit
            let objectCreated = "";
            // if (code) {
            //     if (!await validateData.validateCode(code, constant.CLIENT.MERCHANT)) {
            //         return respCode.INVALID_CODE;
            //     } else if (code && !isNaN(Number(code)) && !await validateData.validateFormatCode(code, constant.CLIENT.MERCHANT)) {
            //         return respCode.INVALID_CODE;
            //     }
            //     objectCreated = await Merchant.create(optionCreate);
            // }
            // else {
            // }
            objectCreated = await Merchant.createMerchant(optionCreate)


            if (objectCreated.err) {
                return objectCreated
            }
            let QRcode = await common.createQRCode(objectCreated, objectCreated, constant.CLIENT.MERCHANT)
            let updated = await Merchant.updateOne({
                where: {
                    id: objectCreated.id
                }
            }).set({ qrcode: QRcode.data });
            await Auth.createAuth({
                user: objectCreated.id, code: objectCreated.code, phone, client: constant.CLIENT.MERCHANT, password, status: (Config.data.BANK_CONFIGURATION && Config.data.BANK_CONFIGURATION.subConfigs.MERCHANT_HAVE_LINK_BANK_ACCOUNT && Config.data.BANK_CONFIGURATION.subConfigs.MERCHANT_HAVE_LINK_BANK_ACCOUNT.value) ? Merchant.STATUS.PENDING : Merchant.STATUS.ACTIVE
            })
            let poc = await Pocket.createPrimaryPocket(updated, constant.CLIENT.MERCHANT);
            let objectStatistic = await MerchantStatistic.handleMerchantCreated(updated);
            let objectShop = await Shop.createDefaultShop(updated);

            await BankAccount.handleUserCreated(objectCreated, constant.CLIENT.MERCHANT);
            if (!poc || !objectStatistic || !objectShop) {
                await Merchant.destroy({ id: updated.id });
                await Auth.destroy({ user: updated.id, client: constant.CLIENT.MERCHANT });
                await Pocket.destroy({ user: updated.id, client: constant.CLIENT.MERCHANT });
                await MerchantStatistic.destroy({ user: updated.id });
                await Shop.destroy({ 'owner.id': updated.id }).meta({ enableExperimentalDeepTargets: true });
                return respCode.ERR_CREATE_MERCHANT
            }
            pubsub.publish('MERCHANT_CREATED', { user: objectCreated, password, createdBy: createdBy, offerId: offer });
            return { data: updated };
        } catch (err) {
            sails.log(err.stack);
            log.logFile('Merchant', ' createMerchantGeneral', err.stack);
            return respCode.INTERNAL_SERVER_ERROR;
        }
    },

    updateMerchantGeneral: async (data, createdBy, validateFields, copyImage, bucket) => {
        try {
            let { phone, code, offer } = data;
            if (!phone || !createdBy) {
                return respCode.INVALID_PARAMS
            }

            let checkExist = await Merchant.findOne({ phone: phone, status: { '!=': [constant.STATUS.CLOSED] } });
            if (!checkExist) {
                return respCode.ERR_MERCHANT_NOT_EXITS;
            }
            data.userClient = constant.CLIENT.MERCHANT;
            let modelImage = constant.CLIENT.MERCHANT + '/' + common.uuid();

            let check = await validateData.validateInput(validateFields, data, copyImage, bucket, modelImage);
            if (check.status) {
                return {
                    err: respCode.INVALID_PARAMS.err, message: check.message
                }
            }
            let valueToSet = common.mappingDataIntoObject(check.fields);
            valueToSet = common.processSpecialData(valueToSet);
            if (valueToSet.kycType) {
                let validateUniqueKYC = await validateData.validateUniqueKYC(valueToSet.kycType, constant.CLIENT.MERCHANT, { nric: valueToSet.nric, oldNric: valueToSet.oldNric, passport: valueToSet.passportInfo, electoral: valueToSet.electoral }, { id: "", type: valueToSet.type || 'merchant' });
                if (!validateUniqueKYC.status) {
                    return { err: 8080, message: validateUniqueKYC.errMessage };
                }
            }
            valueToSet = Object.assign({
                updatedBy: createdBy, modifiedAt: new Date()
            }, valueToSet)
            if (valueToSet.code == "") delete valueToSet.code
            let updated = await Merchant.updateOne({ id: checkExist.id }).set(valueToSet);
            if (!updated) {
                return res.json(respCode.ERR_MERCHANT_NOT_EXITS);

            }
            // let QRcode = await common.createQRCode(updated, updated, 'merchant')
            // await Merchant.updateOne({ id: updated.id }).set({ qrcode: QRcode.data });

            let objShop = await Shop.updateDefaultShop(updated);
            if (objShop.qrcode) {
                let valueToUpdate = { qrcode: objShop.qrcode }
                let qrcodeImage = await Merchant.generateQRImage({ merchant: { ...updated, qrcode: objShop.qrcode } });
                if (qrcodeImage && qrcodeImage.all && qrcodeImage.all.Location) {
                    valueToUpdate.qrcodeImage = qrcodeImage.all.Location
                }
                await Merchant.updateOne({ id: updated.id }).set(valueToUpdate);
            }

            await MerchantStatistic.handleMerchantUpdated(updated);

            await Merchant.recordMerchantHistory(updated, valueToSet.updatedBy, MerchantHistory.ACTION.UPDATE, null);
        } catch (err) {
            sails.log(err.stack);
            log.logFile('Merchant', ' updateMerchantGeneral', err.stack);
            return respCode.INTERNAL_SERVER_ERROR;
        }
    },

    insertMerchantAccount: async (criteria, opts) => {
        try {
            let { phone } = criteria;
            if (!phone) return respCode.INVALID_PARAMS;

            let checkExist = await Merchant.findOne({ phone: phone, status: { '!=': [constant.STATUS.CLOSED] } });
            if (checkExist) {
                return respCode.ERR_MERCHANT_EXITS;
            }
            opts.userClient = constant.CLIENT.MERCHANT;
            let modelImage = constant.CLIENT.MERCHANT + '/' + common.uuid();
            let check = await validateData.validateInput(Merchant.validateInsertFields, { ...opts, phone }, opts.copyImage, bucket, modelImage);
            if (check.status) {
                return {
                    err: respCode.INVALID_PARAMS.err, message: check.message
                }
            }
            let optionCreate = common.mappingDataIntoObject(check.fields);
            optionCreate = common.processSpecialData(optionCreate);

            let result = await Merchant.createMerchant(optionCreate);
            if (result.err) {
                return result;
            }

            return { ...respCode.OK, objCreated: result };
        } catch (e) {
            log.logFile('Merchant', 'insertMerchantAccount', 'error', e.stack);
            return respCode.INTERNAL_SERVER_ERROR;
        }
    },
    updateMerchantAccount: async (criteria, opts) => {
        try {
            let { user } = criteria;
            if (!user) return respCode.INVALID_PARAMS;

            let merchant = await Merchant.findOne({ id: user });
            if (!merchant) return respCode.NOT_FOUND;

            opts.userClient = constant.CLIENT.MERCHANT;
            let modelImage = constant.CLIENT.MERCHANT + '/' + common.uuid();
            let check = await validateData.validateInput(Merchant.validateUpdateFields, { ...opts }, opts.copyImage, bucket, modelImage);
            if (check.status) {
                return {
                    err: respCode.INVALID_PARAMS.err, message: check.message
                }
            }
            let valueToSet = common.mappingDataIntoObject(check.fields);
            valueToSet = common.processSpecialData(valueToSet);

            let result = await Merchant.updateOne({ id: user }).set(valueToSet);
            return { ...respCode.OK, objUpdated: result };
        } catch (e) {
            log.logFile('Merchant', 'updateMerchantAccount', 'error', e.stack);
            return respCode.INTERNAL_SERVER_ERROR;
        }
    },


    importMerchant: async (data) => {
        let configUpload = (Config.data && Config.data.FILE_UPLOAD_SETTING) ? Config.data.FILE_UPLOAD_SETTING.subConfigs : "";
        let copyImage = (configUpload['MERCHANT'] && configUpload['MERCHANT'].value) ? configUpload['MERCHANT'].value.useCopyImage : false;
        let bucket = (Config.data.AMAZONE_S3 && Config.data.AMAZONE_S3.subConfigs.BUCKET_COPY_SOURCE) ? Config.data.AMAZONE_S3.subConfigs.BUCKET_COPY_SOURCE.value : "";
        if (data) {
            data.typeRegister = constant.TYPE_REGISTER.UPLOAD;
        }
        return await Merchant.createMerchantGeneral(data, data.createdBy, Merchant.importFields, copyImage, bucket);
    },

    bulkEditMerchant: async (data) => {
        let configUpload = (Config.data && Config.data.FILE_UPLOAD_SETTING) ? Config.data.FILE_UPLOAD_SETTING.subConfigs : "";
        let copyImage = (configUpload['MERCHANT'] && configUpload['MERCHANT'].value) ? configUpload['MERCHANT'].value.useCopyImage : false;
        let bucket = (Config.data.AMAZONE_S3 && Config.data.AMAZONE_S3.subConfigs.BUCKET_COPY_SOURCE) ? Config.data.AMAZONE_S3.subConfigs.BUCKET_COPY_SOURCE.value : "";
        if (data) {
            data.typeRegister = constant.TYPE_REGISTER.UPLOAD;
        }
        return await Merchant.updateMerchantGeneral(data, data.createdBy, Merchant.importFields, copyImage, bucket);
    },




    createSubMerchantGeneral: async (data, createdBy, validateFields, copyImage, bucket) => {
        try {
            let { phone } = data;
            if (!phone || !createdBy) {
                return respCode.INVALID_PARAMS
            }
            let check = await validateData.validateInput(validateFields, data, copyImage, bucket, constant.CLIENT.MERCHANT);
            if (check.status) {
                return {
                    err: respCode.INVALID_PARAMS.err, message: check.message
                }
            }
            let optionCreate = common.mappingDataIntoObject(check.fields);
            optionCreate = common.processSpecialData(optionCreate);

            optionCreate = Object.assign({
                createdBy: createdBy,
                isSubMerchant: true,
                status: constant.STATUS.ACTIVE,
                lang: constant.DEFAULT_LANGUAGE
            }, optionCreate)
            let checkExist = await Merchant.findOne({ phone: phone, status: { '!=': [constant.STATUS.CLOSED] } }).select(['id', 'name', 'code', 'phone']);
            if (checkExist)
                return respCode.ERR_PHONE_EXIST;
            if (optionCreate.kycType) {
                let validateUniqueKYC = await validateData.validateUniqueKYC(optionCreate.kycType, constant.CLIENT.MERCHANT, { nric: optionCreate.nric, oldNric: optionCreate.oldNric, passport: optionCreate.passportInfo, electoral: optionCreate.electoral }, { id: "", type: 'merchant' }, constant.CLIENT.MERCHANT, true);
                if (!validateUniqueKYC.status) {
                    return { err: 8080, message: validateUniqueKYC.errMessage };
                }
            }
            let password = sails.services.auth.generatePass().toString(); // generate random a password 6 digit
            let objectCreated = await Merchant.createMerchant(optionCreate);

            if (objectCreated.err) {
                return objectCreated
            }
            let QRcode = await common.createQRCode(objectCreated.owner, objectCreated, constant.CLIENT.SUBMERCHANT);
            let qrcodeImage = {}
            if (QRcode.data) {
                qrcodeImage = await Merchant.generateQRImage({ merchant: { id: objectCreated.id, name: objectCreated.name, qrcode: QRcode.data } });
            }

            let updated = await Merchant.updateOne({
                where: {
                    id: objectCreated.id
                }
            }).set({ qrcode: QRcode.data, qrcodeImage: qrcodeImage.all && qrcodeImage.all.Location || '' });
            let auths = await Auth.createAuth({
                user: objectCreated.id,
                code: objectCreated.code,
                phone,
                client: constant.CLIENT.MERCHANT,
                password,
                status: constant.STATUS.ACTIVE,
                owner: objectCreated.owner
            })

            let objectStatistic = await MerchantStatistic.handleMerchantCreated(updated);

            if (!auths || !objectStatistic) {
                await Merchant.destroy({ id: updated.id });
                await Auth.destroy({ user: updated.id, client: constant.CLIENT.MERCHANT });
                return respCode.ERR_CREATE_MERCHANT
            }
            pubsub.publish('SUB_MERCHANT_CREATED', { user: objectCreated, password, createdBy: createdBy });
            return { data: updated };
        } catch (err) {
            sails.log(err.stack);
            log.logFile('Merchant', ' createSubMerchantGeneral', err.stack);
            return respCode.INTERNAL_SERVER_ERROR;
        }
    },

    /**** For Admin
    * @author  Dev04
    * @function: recordMerchantHistory
    * @creator  : Dev04 CreatedDate-5Mar2020
    * @used_In :activeMerchant, lockMerchant, closedMerchant
   */
    recordMerchantHistory: async (objMerchant, modifyUser, action, remark = '') => {
        let statusData = {
            status: objMerchant.status,
            name: objMerchant.name,
            phone: objMerchant.phone,
            createdAt: objMerchant.createdAt
        };
        let historyData = {
            action: action,
            refId: objMerchant.id,
            data: action == MerchantHistory.ACTION.UPDATE ? objMerchant : statusData,
            note: remark,
            createdBy: modifyUser,
            createdAt: new Date()
        }

        //To Record MerchantHistory
        pubsub.publish('MERCHANT_UPDATED_HISTORY', { data: historyData });
        pubsub.publish('MERCHANT_UPDATED', { user: objMerchant });

    },


    createIndividualMerchant: async (params = {}) => {
        const dbSession = mongoConnector.getSession();
        const collection = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection(Merchant.tableName);
        try {
            params = common.convertToNestedFromFlat(params);
            let { code, citizenId, documentId } = params;
            if (!code || !citizenId) return respCode.INVALID_PARAMS;
            let createdBy = params.updatedBy
            delete params.updatedBy
            if (!params.name) params.name = params.firstName + ' ' + params.lastName
            let check = await validateData.validateInput(Merchant.validateCreateMerchantFields.individual, params);
            if (check.status) {
                return {
                    err: respCode.INVALID_PARAMS.err, message: check.message
                }
            }
            let optionCreate = common.mappingDataIntoObject(check.fields);
            optionCreate = Object.assign({},
                common.getDefaultFieldValue('merchant'),
                common.convertToNestedFromFlat(optionCreate),
                {
                    type: 'individual',
                    createdBy,
                    status: constant.STATUS.ACTIVE,
                    createdAt: new Date(),
                    regAt: new Date(),
                    approvedAt: new Date()
                });
            optionCreate.lat = optionCreate.lat ? Number(optionCreate.lat) : 0.0
            optionCreate.long = optionCreate.long ? Number(optionCreate.long) : 0.0
            optionCreate.shopImages = [optionCreate.shopImage]
            delete optionCreate.shopImage

            const merchantIdPrefix = Config.data.REGEX_RULE.subConfigs.MERCHANTID_PREFIX.value;
            let merchantInfo = null;
            await dbSession.withTransaction(async function () {
                let rs = await collection.findOne({ code, status: { $ne: 'closed' } }, { session: dbSession });
                if (rs) {
                    merchantInfo = rs
                    merchantInfo.id = merchantInfo._id.toString();
                } else {
                    optionCreate.merchantId = `${merchantIdPrefix}${moment().format('YYMMDD')}${String(await Counters.getNextSequenceValueACID(Merchant.tableName, dbSession)).padStart(4, '0')}`
                    rs = await collection.insertOne(optionCreate, { session: dbSession });
                    merchantInfo = rs.ops[0];
                    merchantInfo.id = merchantInfo._id.toString();

                    let objShop = await Shop.createShopDefaultACID({ ...merchantInfo, shopName: params.shopName });
                    if (!objShop || objShop.err) {
                        await collection.remove({ _id: ObjectId(merchantInfo.id) }, { session: dbSession })
                    } else {
                        if (objShop.data.qrcode) {
                            await collection.updateOne({ _id: ObjectId(merchantInfo._id) }, { $set: { qrcode: objShop.data.qrcode } }, { session: dbSession })
                        }
                        if (documentId)
                            await UserDocument.updateOne({ id: documentId }).set({ merchantId: merchantInfo.merchantId, walletId: merchantInfo.code, accountType: merchantInfo.accountType })
                    }
                }
                delete merchantInfo._id;
            })

            return { err: 0, data: merchantInfo };
        } catch (e) {
            log.logFile('Merchant', 'activateMerchant', 'error', e);
            return respCode.INTERNAL_SERVER_ERROR;
        } finally {
            dbSession.endSession();
        }
    },

    updateMerchantQR: async (opts = {}) => {
        try {
            const { code, terminals, shopId } = opts
            if (!code || !terminals) return respCode.INVALID_PARAMS;

            let merchant = await Merchant.findOne({ code, status: constant.STATUS.ACTIVE });
            if (!merchant) return respCode.BAD_REQUEST;

            let qrcode = QRCode.generateQRCode({ method: constant.METHOD_QR.STATIC, user: { ...merchant, terminalId: terminals[0].tid }, client: 'merchant', additionalData: { shopId } });
            if (!qrcode || qrcode.err !== 0) return respCode.BAD_REQUEST;

            await Merchant.updateOne({ id: merchant.id }).set({ qrcode: qrcode.qrcode });

            return { err: 0 }
        } catch (e) {
            return respCode.INTERNAL_SERVER_ERROR
        }
    },



    bootstrap: () => {
        pubsub.subscribe('BANK_ACCOUNT_LINK', handleBankAccountLinked);
    },

    /****
         * @author  Dev01
         * @function: validateStateAndLock
         * @creator  : Dev01: init function
         * @editor1 : Dev02: check with account != CLOSED (22/3/2020)
      */

    validateStateAndLock: async function (phone) {
        let sender = await Merchant.findOne({ phone: phone, status: { '!=': constant.STATUS.CLOSED } });
        let merchant = !!sender.owner && !!sender.owner.phone ? (await Merchant.findOne({ phone: sender.owner.phone, status: { '!=': constant.STATUS.CLOSED } })) : sender;
        if (sender.state === 'inProgress' || merchant.state === 'inProgress')
            return { status: 1, errorCode: 9078, errorMsg: 'Account is being in progress' };

        //lock user account
        await Merchant.update({ phone: [phone, merchant.phone], status: { '!=': constant.STATUS.CLOSED } }, { state: 'inProgress', stateChangedAt: new Date() });
        return { status: 0, errorCode: 0, errorMsg: '' };
    },
    /****
            * @author  Dev01
            * @function: releaseAccount
            * @creator  : Dev01: init function
            * @editor1 : Dev02: check with account != CLOSED (22/3/2020)
         */

    releaseAccount: async function (phone) {
        let sender = await Merchant.findOne({ phone: phone, status: { '!=': constant.STATUS.CLOSED } });
        let merchant = !!sender.owner && !!sender.owner.phone ? (await Merchant.findOne({ phone: sender.owner.phone, status: { '!=': constant.STATUS.CLOSED } })) : sender;
        await Merchant.update({ phone: [phone, merchant.phone], status: { '!=': constant.STATUS.CLOSED } }, { state: 'released', stateChangedAt: new Date() });
    },

    generateQRImage: async function ({ merchant }) {
        try {
            if (!merchant) {
                return respCode.INVALID_PARAMS;
            }
            if (merchant.name.length > 50) { merchant.name = merchant.name.substring(0, 48) + "..."; }
            // draw qr image
            const qr_base64 = await qrcode.toDataURL(merchant.qrcode, { type: 'image/png' });
            const merchantQRBackground = await loadImage(path.join(__dirname, '../../templates/export/image/QRcode-background.png'));
            const canvas = createCanvas(512, 726);
            const ctx = canvas.getContext('2d');
            let imgQr = new Image();
            ctx.drawImage(merchantQRBackground, 0, 0, 512, 726);
            ctx.font = '600 17px Inter, sans-serif'
            ctx.fillStyle = '#000'
            ctx.textAlign = "center";
            //fillText
            const printAtWordWrap = (context, text, x, y, lineHeight, fitWidth) => {
                fitWidth = fitWidth || 0;

                if (fitWidth <= 0) {
                    context.fillText(text, x, y);
                    return;
                }
                let words = text.split(' ');
                let currentLine = 0;
                let idx = 1;
                let listWord = [];
                while (words.length > 0 && idx <= words.length) {
                    let str = words.slice(0, idx).join(' ');
                    let w = context.measureText(str).width;
                    if (w > fitWidth) {
                        if (idx == 1) {
                            idx = 2;
                        }
                        listWord[currentLine] = words.slice(0, idx - 1).join(' ');
                        currentLine++;
                        words = words.splice(idx - 1);
                        idx = 1;
                    }
                    else { idx++; }
                }
                if (currentLine == 0) y = y + 55;
                if (currentLine == 1) y = y + 30;
                for (let i = 0; i < currentLine; i++) context.fillText(listWord[i], x, y + (lineHeight * i));
                if (idx > 0) {
                    context.fillText(words.join(' '), x, y + (lineHeight * currentLine));
                }
            }
            printAtWordWrap(ctx, merchant.name, 256, 579, 21, 480);
            ctx.font = '400 17px Inter, sans-serif';
            printAtWordWrap(ctx, merchant.phone, 256, 620, 21, 480);
            // ctx.fillText(merchant.name, 256, 105);
            imgQr.src = qr_base64;
            const widthImgQr = Number(imgQr.width);
            ctx.drawImage(imgQr, 10, 10, widthImgQr - 20, widthImgQr - 20, 110, 200, 285, 285);
            const buffer = canvas.toBuffer('image/png');

            let uploaded = await common.uploadFile('', `${Config.data.AMAZONE_S3.subConfigs.BUCKET_DOWNLOAD.value}/merchant/qrcode/${merchant.id}`, `qr_${merchant.name}.png`, buffer, 'image/png');

            return uploaded;
        } catch (error) {
            log.logFile('Merchant', 'generateQRImage', 'error', error.stack);
            return respCode.INTERNAL_SERVER_ERROR;
        }
    },

    // MP
    createIndividualComercialMerchant: async (opts) => {
        try {
            opts.type = 'individual_comercial'
            opts.mcc = { groupId: opts.businessType.groupId, name: opts.businessType.name, level: opts.businessType.level }
            opts.refBank = opts.bank.id
            opts.accountName = opts.bankAccountName
            opts.accountNumber = opts.bankAccountNo
            opts.applicationDoc = opts.documents.application[0].link
            opts.supportApplicationDoc = opts.documents.supportApplication.map(i => i.link)
            opts.otherDoc = opts.documents.other.map(i => i.link)
            opts.settleType = opts.settleType === 'BATCH' ? 'internal' : 'external'
            opts.settlePeriod = opts.settlePeriod ? Number(opts.settlePeriod) : 0
            opts.netMrdFee = opts.netMrdFee && typeof opts.netMrdFee == 'string' && opts.netMrdFee == 'Yes' ? true : false
            opts.txnByEmail = opts.txnByEmail && typeof opts.txnByEmail == 'string' && opts.txnByEmail == 'Yes' ? true : false

            if (!opts.phone || !opts.checkerId) return respCode.INVALID_PARAMS

            let officer = await Officer.findOne({ id: opts.checkerId }).select(['id', 'name', 'phone', 'email', 'roles'])
            if (!officer) return respCode.BAD_REQUEST;

            return Merchant.createMerchantGeneral(opts, officer, Merchant.validateCreateMerchantFields.individual_comercial);
        } catch (e) {
            return respCode.INTERNAL_SERVER_ERROR;
        }
    },
    createJuristicMerchant: async (opts) => {
        try {
            opts.type = 'juristic'
            opts.mcc = { groupId: opts.businessType.groupId, name: opts.businessType.name, level: opts.businessType.level }
            opts.refBank = opts.bank.id
            opts.accountName = opts.bankAccountName
            opts.accountNumber = opts.bankAccountNo
            opts.applicationDoc = opts.documents.application[0].link
            opts.supportApplicationDoc = opts.documents.supportApplication.map(i => i.link)
            opts.otherDoc = opts.documents.other.map(i => i.link)
            opts.settleType = opts.settleType === 'BATCH' ? 'internal' : 'external'
            opts.settlePeriod = opts.settlePeriod ? Number(opts.settlePeriod) : 0
            opts.netMrdFee = opts.netMrdFee && typeof opts.netMrdFee == 'string' && opts.netMrdFee == 'Yes' ? true : false
            opts.txnByEmail = opts.txnByEmail && typeof opts.txnByEmail == 'string' && opts.txnByEmail == 'Yes' ? true : false
            opts.advPaymentConfig = {
                ntfOfAddingSubMerchantInfo: opts.ntfOfAddingSubMerchantInfo && typeof opts.ntfOfAddingSubMerchantInfo == 'string' && opts.ntfOfAddingSubMerchantInfo == 'Yes' ? true : false,
                requestToAddMerchantPoints: opts.requestToAddMerchantPoints && typeof opts.requestToAddMerchantPoints == 'string' && opts.requestToAddMerchantPoints == 'Yes' ? true : false
            }
            opts.nationality = opts.companyInfo.nationality
            opts.regName = opts.name

            if (!opts.contactInfo.phone || !opts.checkerId) return respCode.INVALID_PARAMS

            let officer = await Officer.findOne({ id: opts.checkerId }).select(['id', 'name', 'phone', 'email', 'roles'])
            if (!officer) return respCode.BAD_REQUEST;

            return Merchant.createMerchantGeneral(opts, officer, Merchant.validateCreateMerchantFields.juristic);
        } catch (e) {
            return respCode.INTERNAL_SERVER_ERROR;
        }
    },
    createMerchantByWF: async (opts) => {
        try {
            let { checker = {} } = opts;
            let merchant = await Merchant.createMerchantGeneral(opts, checker, Merchant.validateFields);
            if (merchant && merchant.err) return { err: merchant.err, data: merchant, message: merchant.message || respCode.BAD_REQUEST }
            return { err: 200, data: merchant };
        } catch (error) {
            return respCode.INTERNAL_SERVER_ERROR;
        }
    }

};
// Dev01 changed in 18/11/2019 add new format for reportTrans

let handleBankAccountLinked = async (msg, data) => {
    try {
        let { bankAccount } = data;
        if (!bankAccount || bankAccount.client !== 'merchant') return;
        let valueToSet = {
            accountName: bankAccount.accountName,
            accountNumber: bankAccount.accountNo,
            refBank: bankAccount.refBank,
            actedBy: bankAccount.statusChangedBy,
            statusChangedAt: new Date(),
            status: constant.STATUS.ACTIVE

        }
        let updated = await Merchant.updateOne({ id: bankAccount.user }, valueToSet);
        let uptAuth = updated ? await Auth.update({ user: updated.id, status: constant.STATUS.PENDING, client: 'merchant' }, { status: constant.STATUS.ACTIVE }) : '';
        let uptPocket = updated ? await Pocket.update({ user: updated.id, status: constant.STATUS.PENDING, client: 'merchant' }, { status: constant.STATUS.ACTIVE }) : '';
        return;
    } catch (err) {
        log.logFile('Merchant', 'handleBankAccountLinked', err.stack);
        return;

    }
}



