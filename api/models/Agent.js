/**
 * Agent.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

const mongo = require('mongodb');

module.exports = {
    PUBLIC_FIELDS: ['id', 'code', 'gender', 'name', 'regName', 'birth', 'type', 'phone', 'nric', 'email', 'roles', 'avatar', 'status', 'province', 'country', 'acquirer', 'township', 'accountName', 'accountNumber', 'qrcode', 'openClosed', 'createdAt', 'lang', 'lat', 'long', 'images', 'createdAt', 'address', 'accountNumber', 'ownerInfo', 'state', 'offer', 'oldNric', 'passportInfo', 'nricImages', 'kycType', 'accountType', 'district', 'favoritesCorporate', 'bankLinkageConfig'],
    PUBLIC_LOCATION: ['id', 'code', 'avatar', 'name', 'regName', 'phone', 'email', 'province', 'country', 'township', 'openClosed', 'lat', 'long', 'images', 'address', 'shopImages'],
    SELECT_FIELDS: ['id', 'code', 'ownerName', 'name', 'mcc', 'regName', 'type', 'phone', 'email', 'birth', 'gender', 'township', 'province', 'country', 'acquirer', 'address', 'owner', 'offer', 'status', 'state', 'contract', 'contractNo', 'createdAt', 'updatedAt', 'kycType', 'accountType'],

    STATUS: {
        PENDING: 'pending',// initial state when create user on database
        INIT: 'init',// initial state when create user on database
        ACTIVE: 'active',// status of active user, after finish all registration
        INACTIVE: 'inactive',// status of active user, after finish all registration
        LOCKED: 'locked',// status when user's locked by admin
        //DEACTIVATED: 'deleted',// user is deleted by admin
        CLOSED: 'closed'// user is deleted by admin

    },

    cache: {},
    // triggerAction: ['history'],//history',
    attributes: {
        code: { type: 'string', required: true, unique: true },
        name: { type: 'string', required: true },//businessName
        regName: { type: 'string', defaultsTo: '' }, // businessName
        ownerName: { type: 'string', defaultsTo: '' }, // name of owner 
        ownerInfo: { type: 'json' },//{name:"", fatherName: "", motherName: "", "province": "", "district": "", "township": "", address: "" }
        type: { type: 'string', isIn: ['agent', 'agent', 'masteragent'], defaultsTo: 'agent' },
        phone: { type: 'string', required: true },
        phone2: { type: 'string', required: false, allowNull: true },
        contactNumber: { type: 'string', defaultsTo: '' },
        email: { type: 'string', defaultsTo: '', allowNull: true },
        birth: { type: 'string', allowNull: true },
        gender: { type: 'string', isIn: ['Male', 'Female'], defaultsTo: 'Male' },
        maritalStatus: { type: 'string', isIn: ['single', 'married', 'divorced', 'widowed', 'separated'], defaultsTo: 'single' },
        roles: { type: 'json', defaultsTo: [], columnType: 'array' },//roles for subagent
        avatar: { type: 'string', defaultsTo: '', allowNull: true },
        mcc: { type: 'json', defaultsTo: {} },//category
        nationality: { type: 'string', allowNull: true },
        country: { type: 'json', defaultsTo: {} },
        province: { type: 'json', defaultsTo: {} },
        district: { type: 'json', defaultsTo: {} }, // {code:1, name: "abg"}
        township: { type: 'json', defaultsTo: {} }, // {code:1, name: "abg"}
        address: { type: 'string', allowNull: true },
        address1: { type: 'string', allowNull: true },
        lat: { type: 'number', defaultsTo: 0.0, columnType: 'float' },
        long: { type: 'number', defaultsTo: 0.0, columnType: 'float' },
        acquirer: { type: 'json', defaultsTo: {} },
        isSub: { type: 'boolean', defaultsTo: false },

        //mcc: { type: 'json', defaultsTo: {} },
        //cardSchemes: { type: 'array', defaultsTo: [] }, //[{code: 02, scheme: VISA}]

        //org: { type: 'string', defaultsTo: '' },//id org, truong nay khong co trong subagent
        // ownerInfo: {"name":"JohnDoe","email":"jd@hostname.com","nrc":"12/LAMATA(N)123456","nricImages":[{"type":"front","url":"xxxxxxxxxx"},{"type":"back","url":"xxxxxxxxxx"}],"avatar":"xxxxx"}
        openHoursType: { type: 'string', defaultsTo: "customHour", allowNull: true },//["24/7", "customHour"]
        //openHours: [{"day":"Monday","status":true,"openHours":{"timeFrom":"09:00 AM","timeTo":"10:00 PM"}},{"day":"Tuesday","status":true,"openHours":{"timeFrom":"09:00 AM","timeTo":"10:00 PM"}},{"day":"Wednesday","status":true,"openHours":{"timeFrom":"09:00 AM","timeTo":"10:00 PM"}},{"day":"Thursday","status":true,"openHours":{"timeFrom":"09:00 AM","timeTo":"10:00 PM"}},{"day":"Friday","status":true,"openHours":{"timeFrom":"09:00 AM","timeTo":"10:00 PM"}},{"day":"Saturday","status":false,"openHours":{"timeFrom":"-","timeTo":"-"}},{"day":"Sunday","status":false,"openHours":{"timeFrom":"-","timeTo":"-"}}]
        openHours: { type: 'json', defaultsTo: [], columnType: 'array' },
        // agreementContract: { type: 'json', defaultsTo: [], columnType: 'array' },
        // businessDocuments: { type: 'json', defaultsTo: [], columnType: 'array' },
        shopImages: { type: 'json', defaultsTo: [], columnType: 'array' },

        owner: { type: 'json' },// if this is sub agent user, it's agent who manager the user - {id, code, phone, name, regName, roles}

        offer: { type: 'string', defaultsTo: '', allowNull: true },//id offer factory - hang nguoi dung


        status: { type: 'string', defaultsTo: 'pending' },//active, pending, inactive
        lockedBy: { type: 'json', defaultsTo: {} },//{id, name, roles}
        activatedBy: { type: 'json', defaultsTo: {} },//{id, name, roles}
        statusChangedAt: { type: 'ref', columnType: 'datetime' },

        /**
         * @description indecated user is doing transaction or not, if doing transaction then lock user
         */
        state: { type: 'string', isIn: ['released', 'inProgress'], defaultsTo: 'released' },
        stateChangedAt: { type: 'ref', columnType: 'datetime' }, // date when status of customer change

        contract: { type: 'string', defaultsTo: '', allowNull: true },
        contractNo: { type: 'string', defaultsTo: '', allowNull: true },

        lang: { type: 'string', defaultsTo: 'my', allowNull: true },

        lastOnlineAt: { type: 'ref', columnType: 'datetime' },
        firebaseToken: { type: 'string', allowNull: true },
        deviceId: { type: 'string', allowNull: true },

        note: { type: 'string', defaultsTo: '', allowNull: true }, //this field is only for officer

        devGrp: { type: 'number', defaultsTo: 0, columnType: 'integer' },//for only dev
        qrcode: { type: 'string', allowNull: true },
        kycType: { type: 'string', isIn: ['idCard', 'electoral', 'passport'], defaultsTo: '', allowNull: true },
        oldNric: { type: 'string', allowNull: true },
        passportInfo: { type: 'json', defaultsTo: {} },//{countryCode:"MM",passportNo:"xxxxxxxxxxxx",expireDate: "2020-12-02", image:"path/filename.jpg"}
        nric: { type: 'json' }, //{"code": NumberInt(9), "name": "MA HTA LA", "type": "N", "number": "256854"}
        nricImages: { type: 'json', defaultsTo: {} }, //{front:"",back:""} identify information as image url of user
        electoral: { type: 'json' }, // Election card information
        electoralImages: { type: 'json', columnType: 'array' },
        // nricStatus: { type: 'string', isIn: ['pending', 'approved', 'none'], defaultsTo: 'none' },
        favourites: { type: 'json', defaultsTo: [] }, // favorite service

        refBank: { type: 'string', defaultsTo: '' },
        accountName: { type: 'string', defaultsTo: '' },
        accountNumber: { type: 'string', defaultsTo: '' },

        openClosed: { type: 'string', defaultsTo: '7h-18h30' },
        images: { type: 'json', defaultsTo: [], columnType: 'array' },
        regAt: { type: 'ref', columnType: 'datetime' },
        // batchId: { type: 'string', defaultsTo: '' }, // if of collection batch
        // batchStatus: { type: 'string', isIn: ['released', 'inProgress', 'error', 'none'], defaultsTo: 'none' }, // status of batch
        approvedAt: { type: 'ref', columnType: 'datetime' }, // date when status of customer change
        approvedBy: { type: 'json', defaultsTo: {} }, //{id, name, roles, client} - admin user who change status of the user's document
        isSubAgent: { type: 'boolean', defaultsTo: false },
        callbackUrl: { type: 'string', allowNull: true },
        encryptionKey: { type: 'string', allowNull: true },
        townshipvillage: { type: 'json', defaultsTo: {} }, // {code:1, name: "abg"}

        /**
         * {type: internal/external, n: 1} - n = settlement dates
         */
        accountType: { type: 'json', defaultsTo: { type: 'external' } },

        globalStatus: { type: "string", defaultsTo: 'live' }, // use for create unique index with phone, live mean status = active/locked, if user is deleted, globalStatus = 'closed' + userid
        createdBy: { type: 'json', defaultsTo: {} },//{id, name, roles}
        updatedBy: { type: 'json', defaultsTo: {} },//{id, name, roles}
        modifiedAt: { type: 'ref', columnType: 'datetime' },

        introducerDetail: { type: 'json', defaultsTo: {} },//{type:["self",'other"], name, nric,position,phone,village, subTowership}
        // ownerInfo: { type: 'json', defaultsTo: {} },//{fatherName:"",motherName:"","province":"","district":"","township":"",address:""}
        documents: { type: 'json', defaultsTo: {} }, //{"bankLinkageForm":"","bankAccountForm":"","agreementContract":"","businessDocuments":""}
        typeRegister: { type: 'string', allowNull: true, defaultsTo: 'manual' },// upload, manual
        favoritesCorporate: { type: 'json', columnType: 'array', defaultsTo: [] },
        masterAgent: { type: 'json', defaultsTo: {} }, // {id, code, name, phone}
        bankLinkageConfig: { type: 'json', defaultsTo: {} }, //{enabled: true/false, prefixAccountNo: [21,51]} 
        tinNumber: { type: 'string', required: true },
        registeredCapital: { type: 'string', required: true },
        businessType: { type: 'string' },
        numberOfStaff: { type: 'number', required: true },
        numberOfOutlet: { type: 'number', allowNull: true },
        annualIncome: { type: 'number', allowNull: true },
        estmAnnualReveue: { type: 'number', allowNull: true },
        mapLocation: { type: 'string', required: false },
        // businessCertificate: { type: 'json', required: false },//{images : ['image1',...], issueDate : '01/01/2024', expiredDate: '05/05/2024'}
        // debtCertificate: { type: 'json', required: false },//{images : ['image1',...], issueDate : '01/01/2024', expiredDate: '05/05/2024'}
        //Introduce Information
        staffReferral: { type: 'string', required: false },
        branch: { type: 'string', defaultsTo: '' },//code of branch
        dateOpening: { type: 'ref', columnType: 'datetime' } // date when corporate open
    },
    validateFields: [
        { field: 'code', fieldMapping: "code", isRequired: false, regex: "CODE_AGENT_RULE", message: respCode.WRONG_FORMAT_CODE.message },
        { field: 'mcc', fieldMapping: "mcc", isRequired: true, validateDatabase: true, model: "agentcategory", selectFile: ['id', 'code', 'name'], mappingData: true, message: respCode.WRONG_FORMAT_CATEGORY.message },
        { field: 'ownerName', fieldMapping: "ownerName", type: "string", capitalize: "uppercase", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_OWNER_NAME.message },

        { field: 'name', type: "string", capitalize: "uppercase", fieldMapping: "name", isRequired: true, regex: "BUSSINESS_RULE", message: respCode.WRONG_FORMAT_NAME.message },
        { field: 'email', dataType: "string", fieldMapping: "email", isRequired: false, type: 'email', message: respCode.WRONG_FORMAT_EMAIL.message },
        { field: 'avatar', fieldMapping: "avatar", isRequired: true, type: 'image', message: respCode.WRONG_FORMAT_AVATAR.message },
        { field: 'phone', fieldMapping: "phone", isRequired: true, regex: "PHONE_RULE", message: respCode.WRONG_FORMAT_PHONE.message },
        { field: 'phone2', fieldMapping: "phone2", isRequired: false, regex: "PHONE_RULE", message: respCode.WRONG_FORMAT_OTHER_CONTACT_NUMBER.message },
        { field: 'contactNumber', fieldMapping: "contactNumber", isRequired: false, regex: "PHONE_RULE", message: respCode.WRONG_FORMAT_CONTACT_NUMBER.message },

        { field: 'nationality', type: "string", fieldMapping: "nationality", isRequired: false, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_NATIONALITY.message },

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


        // { field: 'ownerInfo.fatherName', type: "string", capitalize: "uppercase", fieldMapping: "fatherName", source: "ownerInfo", isRequired: true, regexRule: "NAME_RULE", message: respCode.WRONG_FORMAT_FATHER_NAME.message },
        // { field: 'ownerInfo.motherName', type: "string", capitalize: "uppercase", fieldMapping: "motherName", source: "ownerInfo", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_MOTHER_NAME.message },
        // { field: 'ownerInfo.country', fieldMapping: "country", source: "ownerInfo", isRequired: true, validateDatabase: true, model: "country", mappingData: true, selectFile: ['id', 'code', 'name'], message: respCode.WRONG_RESIDENT_COUNTRY.message },
        // { field: 'ownerInfo.province', fieldMapping: "province", source: "ownerInfo", isRequired: true, validateDatabase: true, model: "province", mappingData: true, selectFile: ['id', 'code', 'name'], message: respCode.WRONG_RESIDENT_PROVINCE.message },
        // { field: 'ownerInfo.district', fieldMapping: "district", source: "ownerInfo", isRequired: true, validateDatabase: true, model: "district", mappingData: true, selectFile: ['id', 'code', 'name'], message: respCode.WRONG_RESIDENT_DISTRICT.message },
        // { field: 'ownerInfo.township', fieldMapping: "township", source: "ownerInfo", isRequired: true, validateDatabase: true, model: "township", mappingData: true, selectFile: ['id', 'code', 'name'], message: respCode.WRONG_RESIDENT_TOWNSHIP.message },
        // { field: 'ownerInfo.address', fieldMapping: "address", source: "ownerInfo", isRequired: true, mappingData: true, message: respCode.WRONG_RESIDENT_ADDRESS.message },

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


        // { field: 'introducerDetail.type', fieldMapping: "type", source: "introducerDetail", isRequired: false, regexRule: "INTRODUCER_TYPE_RULE", message: respCode.WRONG_FORMAT_INTRODUCER_TYPE.message },
        // { field: 'introducerDetail.name', type: "string", capitalize: "uppercase", fieldMapping: "name", source: "introducerDetail", isRequired: false, regexRule: "NAME_RULE", message: respCode.WRONG_FORMAT_INTRODUCER_NAME.message, parentType: "introducer", 'parentField': "introducerDetail.type", subType: 'other', subTypeRequired: true },
        // { field: 'introducerDetail.phone', fieldMapping: "phone", source: "introducerDetail", isRequired: false, regexRule: "PHONE_RULE", message: respCode.WRONG_FORMAT_INTRODUCER_PHONE.message, parentType: "introducer", 'parentField': "introducerDetail.type", subType: 'other' },
        // { field: 'introducerDetail.position', fieldMapping: "position", source: "introducerDetail", isRequired: false, regexRule: "NAME_RULE", message: respCode.WRONG_FORMAT_INTRODUCER_POSITION.message, parentType: "introducer", 'parentField': "introducerDetail.type", subType: 'other' },
        // { field: 'introducerDetail.nric', fieldMapping: "nric", source: "introducerDetail", isRequired: false, regexRule: "NRIC_INPUT_RULE", message: respCode.WRONG_FORMAT_INTRODUCER_NRIC.message, parentType: "introducer", 'parentField': "introducerDetail.type", subType: 'other' },


        { field: 'agreementContract', fieldMapping: "agreementContract", source: "documents", Required: false, type: 'arrayImage', message: respCode.WRONG_FORMAT_AGREEMENT_CONTRACT.message },
        { field: 'businessDocuments', fieldMapping: "businessDocuments", source: "documents", isRequired: false, type: 'arrayImage', message: respCode.WRONG_FORMAT_BUSINESS_DOCUMENT.message },
        // { field: 'bankLinkageForm', fieldMapping: "bankLinkageForm", source: "documents", isRequired: false, type: 'arrayImage', message: respCode.WRONG_FORMAT_LINK_BANKAGE_FORM.message },
        // { field: 'bankAccountOpenForm', fieldMapping: "bankAccountOpenForm", source: "documents", isRequired: false, type: 'arrayImage', message: respCode.WRONG_FORMAT_BANK_OPEN_FORM.message },

        { field: 'shopImages', fieldMapping: "shopImages", default: [], required: true, type: 'arrayImage', message: respCode.WRONG_FORMAT_SHOP_IMAGE.message },
        { field: 'note', type: "string", fieldMapping: "note", isRequired: false, regex: "NOTE_RULE", message: respCode.WRONG_FORMAT_NOTE.message },
        { field: 'gender', type: "string", capitalize: "capitalizeFirstLetter", fieldMapping: "gender", isRequired: true, message: respCode.WRONG_FORMAT_GENDER.message, dropdown: ['Male', 'Female'] },

        // { field: 'masterAgent', fieldMapping: "masterAgent", isRequired: false, specialValidation: "validateUserIsMasterAgent", mappingData: true, message: respCode.WRONG_MASTER_AGENT.message },
        { field: 'tinNumber', fieldMapping: "tinNumber", isRequired: true, mappingData: true, message: respCode.WRONG_TINNUMBER.message },
        { field: 'registeredCapital', fieldMapping: "registeredCapital", isRequired: true, mappingData: true, message: respCode.WRONG_REGISTEREDCAPITAL.message },
        { field: 'businessType', fieldMapping: "businessType", isRequired: false, mappingData: true, message: respCode.WRONG_BUSINESSTYPE.message },
        { field: 'numberOfStaff', fieldMapping: "numberOfStaff", isRequired: true, mappingData: true, message: respCode.WRONG_NUMBEROFSTAFF.message },
        { field: 'numberOfOutlet', fieldMapping: "numberOfOutlet", allowNull: true, isRequired: false, mappingData: true, message: respCode.WRONG_NUMBEROFOUTLET.message },
        { field: 'annualIncome', fieldMapping: "annualIncome", allowNull: true, isRequired: false, mappingData: true, message: respCode.WRONG_ANNUALINCOME.message },
        { field: 'estmAnnualReveue', fieldMapping: "estmAnnualReveue", allowNull: true, isRequired: false, mappingData: true, message: respCode.WRONG_ESTIMATED.message },
        { field: 'mapLocation', fieldMapping: "mapLocation", isRequired: false, mappingData: true, message: respCode.WRONG_MAPLOCATION.message },
        { field: 'businessCertificate', fieldMapping: "businessCertificate", source: "documents", isRequired: true, mappingData: true, message: respCode.WRONG_BUSINESSCERTIFICATE.message },
        { field: 'debtCertificate', fieldMapping: "debtCertificate", source: "documents", isRequired: true, mappingData: true, message: respCode.WRONG_DEBT_CERTIFICATE.message },
        { field: 'crc', fieldMapping: "crc", source: "documents", isRequired: true, mappingData: true, message: respCode.WRONG_CRC.message },
        { field: 'licenseActivity', fieldMapping: "licenseActivity", source: "documents", isRequired: true, mappingData: true, message: respCode.WRONG_LICENSE_ACTIVITY.message },
        { field: 'staffReferral', fieldMapping: "staffReferral", isRequired: false, mappingData: true, message: respCode.WRONG_STAFFREFERRAL.message },
        { field: 'branch', fieldMapping: "branch", isRequired: true, mappingData: true, message: respCode.WRONG_BRANCH.message },
        { field: 'dateOpening', fieldMapping: "dateOpening", isRequired: true, message: respCode.WRONG_DATE_OPENING_FORMAT.message }

    ],

    validateUpdateFields: [
        { field: 'mcc', fieldMapping: "mcc", isRequired: true, validateDatabase: true, model: "agentcategory", selectFile: ['id', 'code', 'name'], mappingData: true, message: respCode.WRONG_FORMAT_CATEGORY.message },
        { field: 'ownerName', fieldMapping: "ownerName", type: "string", capitalize: "uppercase", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_OWNER_NAME.message },

        { field: 'name', type: "string", capitalize: "uppercase", fieldMapping: "name", isRequired: true, regex: "BUSSINESS_RULE", message: respCode.WRONG_FORMAT_NAME.message },
        { field: 'email', dataType: "string", fieldMapping: "email", isRequired: false, type: 'email', message: respCode.WRONG_FORMAT_EMAIL.message },
        { field: 'avatar', fieldMapping: "avatar", isRequired: true, type: 'image', message: respCode.WRONG_FORMAT_AVATAR.message },
        { field: 'phone2', fieldMapping: "phone2", isRequired: false, regex: "PHONE_RULE", message: respCode.WRONG_FORMAT_OTHER_CONTACT_NUMBER.message },
        { field: 'contactNumber', fieldMapping: "contactNumber", isRequired: false, regex: "PHONE_RULE", message: respCode.WRONG_FORMAT_CONTACT_NUMBER.message },

        { field: 'nationality', type: "string", fieldMapping: "nationality", isRequired: false, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_NATIONALITY.message },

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


        // { field: 'ownerInfo.fatherName', type: "string", capitalize: "uppercase", fieldMapping: "fatherName", source: "ownerInfo", isRequired: true, regexRule: "NAME_RULE", message: respCode.WRONG_FORMAT_FATHER_NAME.message },
        // { field: 'ownerInfo.motherName', type: "string", capitalize: "uppercase", fieldMapping: "motherName", source: "ownerInfo", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_MOTHER_NAME.message },
        // { field: 'ownerInfo.country', fieldMapping: "country", source: "ownerInfo", isRequired: true, validateDatabase: true, model: "country", mappingData: true, selectFile: ['id', 'code', 'name'], message: respCode.WRONG_RESIDENT_COUNTRY.message },
        // { field: 'ownerInfo.province', fieldMapping: "province", source: "ownerInfo", isRequired: true, validateDatabase: true, model: "province", mappingData: true, selectFile: ['id', 'code', 'name'], message: respCode.WRONG_RESIDENT_PROVINCE.message },
        // { field: 'ownerInfo.district', fieldMapping: "district", source: "ownerInfo", isRequired: true, validateDatabase: true, model: "district", mappingData: true, selectFile: ['id', 'code', 'name'], message: respCode.WRONG_RESIDENT_DISTRICT.message },
        // { field: 'ownerInfo.township', fieldMapping: "township", source: "ownerInfo", isRequired: true, validateDatabase: true, model: "township", mappingData: true, selectFile: ['id', 'code', 'name'], message: respCode.WRONG_RESIDENT_TOWNSHIP.message },
        // { field: 'ownerInfo.address', fieldMapping: "address", source: "ownerInfo", isRequired: true, mappingData: true, message: respCode.WRONG_RESIDENT_ADDRESS.message },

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


        // { field: 'introducerDetail.type', fieldMapping: "type", source: "introducerDetail", isRequired: false, regexRule: "INTRODUCER_TYPE_RULE", message: respCode.WRONG_FORMAT_INTRODUCER_TYPE.message },
        // { field: 'introducerDetail.name', type: "string", capitalize: "uppercase", fieldMapping: "name", source: "introducerDetail", isRequired: false, regexRule: "NAME_RULE", message: respCode.WRONG_FORMAT_INTRODUCER_NAME.message, parentType: "introducer", 'parentField': "introducerDetail.type", subType: 'other', subTypeRequired: true },
        // { field: 'introducerDetail.phone', fieldMapping: "phone", source: "introducerDetail", isRequired: false, regexRule: "PHONE_RULE", message: respCode.WRONG_FORMAT_INTRODUCER_PHONE.message, parentType: "introducer", 'parentField': "introducerDetail.type", subType: 'other' },
        // { field: 'introducerDetail.position', fieldMapping: "position", source: "introducerDetail", isRequired: false, regexRule: "NAME_RULE", message: respCode.WRONG_FORMAT_INTRODUCER_POSITION.message, parentType: "introducer", 'parentField': "introducerDetail.type", subType: 'other' },
        // { field: 'introducerDetail.nric', fieldMapping: "nric", source: "introducerDetail", isRequired: false, regexRule: "NRIC_INPUT_RULE", message: respCode.WRONG_FORMAT_INTRODUCER_NRIC.message, parentType: "introducer", 'parentField': "introducerDetail.type", subType: 'other' },


        // { field: 'agreementContract', fieldMapping: "agreementContract", source: "documents", Required: false, type: 'arrayImage', message: respCode.WRONG_FORMAT_AGREEMENT_CONTRACT.message },
        // { field: 'businessDocuments', fieldMapping: "businessDocuments", source: "documents", isRequired: false, type: 'arrayImage', message: respCode.WRONG_FORMAT_BUSINESS_DOCUMENT.message },
        // { field: 'bankLinkageForm', fieldMapping: "bankLinkageForm", source: "documents", isRequired: false, type: 'arrayImage', message: respCode.WRONG_FORMAT_LINK_BANKAGE_FORM.message },
        // { field: 'bankAccountOpenForm', fieldMapping: "bankAccountOpenForm", source: "documents", isRequired: false, type: 'arrayImage', message: respCode.WRONG_FORMAT_BANK_OPEN_FORM.message },

        { field: 'shopImages', fieldMapping: "shopImages", default: [], required: true, type: 'arrayImage', message: respCode.WRONG_FORMAT_SHOP_IMAGE.message },
        { field: 'note', type: "string", fieldMapping: "note", isRequired: false, regex: "NOTE_RULE", message: respCode.WRONG_FORMAT_NOTE.message },
        { field: 'gender', type: "string", capitalize: "capitalizeFirstLetter", fieldMapping: "gender", isRequired: true, message: respCode.WRONG_FORMAT_GENDER.message, dropdown: ['Male', 'Female'] },

        // { field: 'masterAgent', fieldMapping: "masterAgent", isRequired: false, specialValidation: "validateUserIsMasterAgent", mappingData: true, message: respCode.WRONG_MASTER_AGENT.message },
        // { field: 'tinNumber', fieldMapping: "tinNumber", isRequired: true, mappingData: true, message: respCode.WRONG_TINNUMBER.message },
        { field: 'registeredCapital', fieldMapping: "registeredCapital", isRequired: true, mappingData: true, message: respCode.WRONG_REGISTEREDCAPITAL.message },
        { field: 'businessType', fieldMapping: "businessType", isRequired: false, mappingData: true, message: respCode.WRONG_BUSINESSTYPE.message },
        { field: 'numberOfStaff', fieldMapping: "numberOfStaff", isRequired: true, mappingData: true, message: respCode.WRONG_NUMBEROFSTAFF.message },
        { field: 'numberOfOutlet', fieldMapping: "numberOfOutlet", allowNull: true, isRequired: false, mappingData: true, message: respCode.WRONG_NUMBEROFOUTLET.message },
        { field: 'annualIncome', fieldMapping: "annualIncome", allowNull: true, isRequired: false, mappingData: true, message: respCode.WRONG_ANNUALINCOME.message },
        { field: 'estmAnnualReveue', fieldMapping: "estmAnnualReveue", allowNull: true, isRequired: false, mappingData: true, message: respCode.WRONG_ESTIMATED.message },
        { field: 'mapLocation', fieldMapping: "mapLocation", isRequired: false, mappingData: true, message: respCode.WRONG_MAPLOCATION.message },
        { field: 'businessCertificate', fieldMapping: "businessCertificate", source: "documents", isRequired: true, mappingData: true, message: respCode.WRONG_BUSINESSCERTIFICATE.message },
        { field: 'crc', fieldMapping: "crc", source: "documents", isRequired: true, mappingData: true, message: respCode.WRONG_CRC.message },
        { field: 'licenseActivity', fieldMapping: "licenseActivity", source: "documents", isRequired: true, mappingData: true, message: respCode.WRONG_LICENSE_ACTIVITY.message },
        { field: 'debtCertificate', fieldMapping: "debtCertificate", source: "documents", isRequired: true, mappingData: true, message: respCode.WRONG_DEBT_CERTIFICATE.message },
        { field: 'staffReferral', fieldMapping: "staffReferral", isRequired: false, mappingData: true, message: respCode.WRONG_STAFFREFERRAL.message },
        { field: 'branch', fieldMapping: "branch", isRequired: true, mappingData: true, message: respCode.WRONG_BRANCH.message },
        { field: 'dateOpening', fieldMapping: "dateOpening", isRequired: true, message: respCode.WRONG_DATE_OPENING_FORMAT.message }

    ],
    importFields: [
        { field: 'maritalStatus', fieldMapping: "maritalStatus", type: "string", capitalize: "lowercase", isRequired: true, regex: "MARITIAL_STATUS_RULE", message: respCode.WRONG_FORMAT_MARITIAL_STATUS.message, dropdown: ['single', 'married', 'divorced', 'widowed', 'separated'] },
        { field: 'offer', fieldMapping: "offer", isRequired: true, where: { "name": "offer" }, validateDatabase: true, model: "offerfactory", selectFile: ['id', 'code', 'name'], mappingData: true, mappingSubField: "id", message: respCode.WRONG_OFFER.message },

        { field: 'code', fieldMapping: "code", isRequired: false, regex: "CODE_AGENT_RULE", message: respCode.WRONG_FORMAT_CODE.message },
        { field: 'category', fieldMapping: "mcc", isRequired: true, where: { "name": "category" }, validateDatabase: true, model: "agentcategory", selectFile: ['id', 'code', 'name'], mappingData: true, message: respCode.WRONG_FORMAT_CATEGORY.message },
        { field: 'ownerName', fieldMapping: "ownerName", type: "string", capitalize: "uppercase", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_OWNER_NAME.message },

        { field: 'businessName', type: "string", capitalize: "uppercase", fieldMapping: "name", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_BUSINESS_NAME.message },
        { field: 'email', fieldMapping: "email", isRequired: false, type: 'email', message: respCode.WRONG_FORMAT_EMAIL.message },
        { field: 'phone', fieldMapping: "phone", isRequired: true, regex: "PHONE_RULE", message: respCode.WRONG_FORMAT_PHONE.message },
        { field: 'phone2', fieldMapping: "phone2", isRequired: false, regex: "PHONE_RULE", message: respCode.WRONG_FORMAT_OTHER_CONTACT_NUMBER.message },
        { field: 'contactNumber', fieldMapping: "contactNumber", isRequired: false, regex: "PHONE_RULE", message: respCode.WRONG_FORMAT_CONTACT_NUMBER.message },




        { field: 'nationality', type: "string", fieldMapping: "nationality", isRequired: false, regex: "NATIONALITY_RULE", message: respCode.WRONG_FORMAT_NATIONALITY.message },

        { field: 'birth', fieldMapping: "birth", specialValidation: "validateBirth", mappingData: true, isRequired: true, message: respCode.WRONG_FORMAT_BIRTH.message },
        // { field: 'maritalStatus', fieldMapping: "maritalStatus", capitalize: "lowercase", isRequired: true, regex: "MARITIAL_STATUS_RULE", message: respCode.WRONG_FORMAT_MARITIAL_STATUS.message, dropdown: ['single', 'married', 'divorced', 'widowed', 'separated'] },



        { field: 'fatherName', type: "string", capitalize: "uppercase", fieldMapping: "fatherName", source: "ownerInfo", isRequired: true, regexRule: "NAME_RULE", message: respCode.WRONG_FORMAT_FATHER_NAME.message },
        { field: 'motherName', type: "string", capitalize: "uppercase", fieldMapping: "motherName", source: "ownerInfo", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_MOTHER_NAME.message },

        { field: 'residentCountry', fieldMapping: "country", source: "ownerInfo", isRequired: true, where: { "name": "residentCountry" }, validateDatabase: true, model: "country", mappingData: true, selectFile: ['id', 'code', 'name'], message: respCode.WRONG_RESIDENT_COUNTRY.message },
        { field: 'residentRegion', fieldMapping: "province", source: "ownerInfo", isRequired: true, where: { "name": "residentRegion", countryId: "residentCountry.id" }, validateDatabase: true, model: "province", mappingData: true, selectFile: ['id', 'code', 'name'], message: respCode.WRONG_RESIDENT_PROVINCE.message },
        { field: 'residentDistrict', fieldMapping: "district", source: "ownerInfo", isRequired: true, where: { "name": "residentDistrict", provinceId: "residentRegion.id" }, validateDatabase: true, model: "district", mappingData: true, selectFile: ['id', 'code', 'name'], message: respCode.WRONG_RESIDENT_DISTRICT.message },
        { field: 'residentTownship', fieldMapping: "township", source: "ownerInfo", isRequired: true, where: { "name": "residentTownship", districtId: "residentDistrict.id" }, validateDatabase: true, model: "township", mappingData: true, selectFile: ['id', 'code', 'name'], message: respCode.WRONG_RESIDENT_TOWNSHIP.message },
        { field: 'residentAddress', fieldMapping: "address", source: "ownerInfo", isRequired: true, mappingData: true, message: respCode.WRONG_RESIDENT_ADDRESS.message },

        { field: 'businessCountry', fieldMapping: "country", isRequired: true, where: { "name": "businessCountry" }, validateDatabase: true, model: "country", selectFile: ['id', 'code', 'name'], mappingData: true, message: respCode.WRONG_BUSINESS_COUNTRY.message },
        { field: 'businessRegion', fieldMapping: "province", isRequired: true, where: { "name": "businessRegion", countryId: 'businessCountry.id' }, validateDatabase: true, model: "province", selectFile: ['id', 'code', 'name'], mappingData: true, message: respCode.WRONG_BUSINESS_PROVINCE.message },
        { field: 'businessDistrict', fieldMapping: "district", isRequired: true, where: { "name": "businessDistrict", provinceId: "businessRegion.id" }, validateDatabase: true, model: "district", selectFile: ['id', 'code', 'name'], mappingData: true, message: respCode.WRONG_BUSINESS_DISTRICT.message },
        { field: 'businessTownship', fieldMapping: "township", isRequired: true, where: { "name": "businessTownship", districtId: "businessDistrict.id" }, validateDatabase: true, model: "township", selectFile: ['id', 'code', 'name'], mappingData: true, message: respCode.WRONG_BUSINESS_TOWNSHIP.message },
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

        { field: 'introducerType', fieldMapping: "type", source: "introducerDetail", isRequired: false, regexRule: "INTRODUCER_TYPE_RULE", message: respCode.WRONG_FORMAT_INTRODUCER_TYPE.message },
        { field: 'introducerName', type: "string", capitalize: "uppercase", fieldMapping: "name", source: "introducerDetail", isRequired: false, regexRule: "NAME_RULE", message: respCode.WRONG_FORMAT_INTRODUCER_NAME.message, parentType: "introducer", 'parentField': "introducerDetail.type", subType: 'other', subTypeRequired: true },
        { field: 'introducerPhone', fieldMapping: "phone", source: "introducerDetail", isRequired: false, regexRule: "PHONE_RULE", message: respCode.WRONG_FORMAT_INTRODUCER_PHONE.message, parentType: "introducer", 'parentField': "introducerDetail.type", subType: 'other' },
        { field: 'introducerPosition', fieldMapping: "position", source: "introducerDetail", isRequired: false, regexRule: "NAME_RULE", message: respCode.WRONG_FORMAT_INTRODUCER_POSITION.message, parentType: "introducer", 'parentField': "introducerDetail.type", subType: 'other' },
        { field: 'introducerNric', fieldMapping: "nric", source: "introducerDetail", isRequired: false, regexRule: "NRIC_INPUT_RULE", message: respCode.WRONG_FORMAT_INTRODUCER_NRIC.message, parentType: "introducer", 'parentField': "introducerDetail.type", subType: 'other' },


        { field: 'note', type: "string", fieldMapping: "note", isRequired: false, regex: "NOTE_RULE", message: respCode.WRONG_FORMAT_NOTE.message },
        { field: 'gender', type: "string", capitalize: "capitalizeFirstLetter", fieldMapping: "gender", isRequired: true, message: respCode.WRONG_FORMAT_GENDER.message, dropdown: ['Male', 'Female'] },

        { field: 'refBank', fieldMapping: "refBank", specialValidation: "validateBankCode", mappingData: true, isRequired: false, message: respCode.INVALID_BANK_CODE.message },
        { field: 'accountName', type: "string", capitalize: "uppercase", fieldMapping: "accountName", specialValidation: "validateAccountName", mappingData: true, isRequired: false, message: respCode.INVAILD_BANK_ACCOUNT_HOLDER.message, regex: "BANK_ACCOUNT_HOLDER" },
        { field: 'accountNumber', fieldMapping: "accountNumber", specialValidation: "validateBankAccountNumber", mappingData: true, isRequired: false, message: respCode.INVAILD_BANK_ACCOUNT_NUMBER.message, regex: "BANK_ACCOUNT_NUMBER" },



        { field: 'kycType', fieldMapping: "kycType", type: "string", isRequired: true, regex: "KYC_TYPE_RULE", message: respCode.WRONG_KYC_TYPE.message, paserValue: { 'passport': 'passport', 'new nric': 'newNric', 'old nric': 'oldNric' } },
        { field: 'newNric', isRequired: false, paserData: "validateNewNric", message: respCode.WRONG_NEW_NRIC.message },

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


        { field: 'ownerPhoto', fieldMapping: "avatar", isRequired: true, type: 'image', message: respCode.WRONG_FORMAT_AVATAR.message, isUpload: true },
        { field: 'agreementContract', fieldMapping: "agreementContract", source: "documents", isRequired: false, type: 'stringArrayImage', message: respCode.WRONG_FORMAT_AGREEMENT_CONTRACT.message, isUpload: true },
        { field: 'businessDocuments', fieldMapping: "businessDocuments", source: "documents", isRequired: false, type: 'stringArrayImage', message: respCode.WRONG_FORMAT_BUSINESS_DOCUMENT.message, isUpload: true },
        // { field: 'bankLinkageForm', fieldMapping: "bankLinkageForm", source: "documents", isRequired: false, type: 'stringArrayImage', message: respCode.WRONG_FORMAT_LINK_BANKAGE_FORM.message, isUpload: true },
        { field: 'bankAccountOpenForm', fieldMapping: "bankAccountOpenForm", source: "documents", isRequired: false, type: 'stringArrayImage', message: respCode.WRONG_FORMAT_BANK_OPEN_FORM.message, isUpload: true },

        { field: 'shopImages', fieldMapping: "shopImages", default: [], isRequired: true, type: 'stringArrayImage', message: respCode.WRONG_FORMAT_SHOP_IMAGE.message, isUpload: true },

        { field: 'typeRegister', type: "string", fieldMapping: "typeRegister", isRequired: true, message: respCode.WRONG_TYPE_REGISTER.message, dropdown: ['manual', 'upload'] },

        { field: 'masterAgent', fieldMapping: "masterAgent", isRequired: false, specialValidation: "validateUserIsMasterAgent", mappingData: true, message: respCode.WRONG_MASTER_AGENT.message },
    ],

    bulkEditFields: [
        { field: 'maritalStatus', fieldMapping: "maritalStatus", type: "string", capitalize: "lowercase", isRequired: true, regex: "MARITIAL_STATUS_RULE", message: respCode.WRONG_FORMAT_MARITIAL_STATUS.message, dropdown: ['single', 'married', 'divorced', 'widowed', 'separated'] },
        { field: 'offer', fieldMapping: "offer", isRequired: true, where: { "name": "offer" }, validateDatabase: true, model: "offerfactory", selectFile: ['id', 'code', 'name'], mappingData: true, mappingSubField: "id", message: respCode.WRONG_OFFER.message },

        { field: 'category', fieldMapping: "mcc", isRequired: true, where: { "name": "category" }, validateDatabase: true, model: "agentcategory", selectFile: ['id', 'code', 'name'], mappingData: true, message: respCode.WRONG_FORMAT_CATEGORY.message },
        { field: 'ownerName', fieldMapping: "ownerName", type: "string", capitalize: "uppercase", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_OWNER_NAME.message },

        { field: 'businessName', type: "string", capitalize: "uppercase", fieldMapping: "name", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_BUSINESS_NAME.message },
        { field: 'email', fieldMapping: "email", isRequired: false, type: 'email', message: respCode.WRONG_FORMAT_EMAIL.message },
        { field: 'phone', fieldMapping: "phone", isRequired: true, regex: "PHONE_RULE", message: respCode.WRONG_FORMAT_PHONE.message },
        { field: 'phone2', fieldMapping: "phone2", isRequired: false, regex: "PHONE_RULE", message: respCode.WRONG_FORMAT_OTHER_CONTACT_NUMBER.message },
        { field: 'contactNumber', fieldMapping: "contactNumber", isRequired: false, regex: "PHONE_RULE", message: respCode.WRONG_FORMAT_CONTACT_NUMBER.message },




        { field: 'nationality', type: "string", fieldMapping: "nationality", isRequired: false, regex: "NATIONALITY_RULE", message: respCode.WRONG_FORMAT_NATIONALITY.message },

        { field: 'birth', fieldMapping: "birth", specialValidation: "validateBirth", mappingData: true, isRequired: true, message: respCode.WRONG_FORMAT_BIRTH.message },



        { field: 'fatherName', type: "string", capitalize: "uppercase", fieldMapping: "fatherName", source: "ownerInfo", isRequired: true, regexRule: "NAME_RULE", message: respCode.WRONG_FORMAT_FATHER_NAME.message },
        { field: 'motherName', type: "string", capitalize: "uppercase", fieldMapping: "motherName", source: "ownerInfo", isRequired: true, regex: "NAME_RULE", message: respCode.WRONG_FORMAT_MOTHER_NAME.message },

        { field: 'residentCountry', fieldMapping: "country", source: "ownerInfo", isRequired: true, where: { "name": "residentCountry" }, validateDatabase: true, model: "country", mappingData: true, selectFile: ['id', 'code', 'name'], message: respCode.WRONG_RESIDENT_COUNTRY.message },
        { field: 'residentRegion', fieldMapping: "province", source: "ownerInfo", isRequired: true, where: { "name": "residentRegion", countryId: "residentCountry.id" }, validateDatabase: true, model: "province", mappingData: true, selectFile: ['id', 'code', 'name'], message: respCode.WRONG_RESIDENT_PROVINCE.message },
        { field: 'residentDistrict', fieldMapping: "district", source: "ownerInfo", isRequired: true, where: { "name": "residentDistrict", provinceId: "residentRegion.id" }, validateDatabase: true, model: "district", mappingData: true, selectFile: ['id', 'code', 'name'], message: respCode.WRONG_RESIDENT_DISTRICT.message },
        { field: 'residentTownship', fieldMapping: "township", source: "ownerInfo", isRequired: true, where: { "name": "residentTownship", districtId: "residentDistrict.id" }, validateDatabase: true, model: "township", mappingData: true, selectFile: ['id', 'code', 'name'], message: respCode.WRONG_RESIDENT_TOWNSHIP.message },
        { field: 'residentAddress', fieldMapping: "address", source: "ownerInfo", isRequired: true, mappingData: true, message: respCode.WRONG_RESIDENT_ADDRESS.message },

        { field: 'businessCountry', fieldMapping: "country", isRequired: true, where: { "name": "businessCountry" }, validateDatabase: true, model: "country", selectFile: ['id', 'code', 'name'], mappingData: true, message: respCode.WRONG_BUSINESS_COUNTRY.message },
        { field: 'businessRegion', fieldMapping: "province", isRequired: true, where: { "name": "businessRegion", countryId: 'businessCountry.id' }, validateDatabase: true, model: "province", selectFile: ['id', 'code', 'name'], mappingData: true, message: respCode.WRONG_BUSINESS_PROVINCE.message },
        { field: 'businessDistrict', fieldMapping: "district", isRequired: true, where: { "name": "businessDistrict", provinceId: "businessRegion.id" }, validateDatabase: true, model: "district", selectFile: ['id', 'code', 'name'], mappingData: true, message: respCode.WRONG_BUSINESS_DISTRICT.message },
        { field: 'businessTownship', fieldMapping: "township", isRequired: true, where: { "name": "businessTownship", districtId: "businessDistrict.id" }, validateDatabase: true, model: "township", selectFile: ['id', 'code', 'name'], mappingData: true, message: respCode.WRONG_BUSINESS_TOWNSHIP.message },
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

        { field: 'introducerType', fieldMapping: "type", source: "introducerDetail", isRequired: false, regexRule: "INTRODUCER_TYPE_RULE", message: respCode.WRONG_FORMAT_INTRODUCER_TYPE.message },
        { field: 'introducerName', type: "string", capitalize: "uppercase", fieldMapping: "name", source: "introducerDetail", isRequired: false, regexRule: "NAME_RULE", message: respCode.WRONG_FORMAT_INTRODUCER_NAME.message, parentType: "introducer", 'parentField': "introducerDetail.type", subType: 'other', subTypeRequired: true },
        { field: 'introducerPhone', fieldMapping: "phone", source: "introducerDetail", isRequired: false, regexRule: "PHONE_RULE", message: respCode.WRONG_FORMAT_INTRODUCER_PHONE.message, parentType: "introducer", 'parentField': "introducerDetail.type", subType: 'other' },
        { field: 'introducerPosition', fieldMapping: "position", source: "introducerDetail", isRequired: false, regexRule: "NAME_RULE", message: respCode.WRONG_FORMAT_INTRODUCER_POSITION.message, parentType: "introducer", 'parentField': "introducerDetail.type", subType: 'other' },
        { field: 'introducerNric', fieldMapping: "nric", source: "introducerDetail", isRequired: false, regexRule: "NRIC_INPUT_RULE", message: respCode.WRONG_FORMAT_INTRODUCER_NRIC.message, parentType: "introducer", 'parentField': "introducerDetail.type", subType: 'other' },

        { field: 'note', type: "string", fieldMapping: "note", isRequired: false, regex: "NOTE_RULE", message: respCode.WRONG_FORMAT_NOTE.message },
        { field: 'gender', type: "string", capitalize: "capitalizeFirstLetter", fieldMapping: "gender", isRequired: true, message: respCode.WRONG_FORMAT_GENDER.message, dropdown: ['Male', 'Female'] },

        { field: 'kycType', fieldMapping: "kycType", type: "string", isRequired: true, regex: "KYC_TYPE_RULE", message: respCode.WRONG_KYC_TYPE.message, paserValue: { 'passport': 'passport', 'new nric': 'newNric', 'old nric': 'oldNric' } },
        { field: 'newNric', isRequired: false, paserData: "validateNewNric", message: respCode.WRONG_NEW_NRIC.message },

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


        { field: 'ownerPhoto', fieldMapping: "avatar", isRequired: true, type: 'image', message: respCode.WRONG_FORMAT_AVATAR.message, isUpload: true },
        { field: 'agreementContract', fieldMapping: "agreementContract", source: "documents", isRequired: false, type: 'stringArrayImage', message: respCode.WRONG_FORMAT_AGREEMENT_CONTRACT.message, isUpload: true },
        { field: 'businessDocuments', fieldMapping: "businessDocuments", source: "documents", isRequired: false, type: 'stringArrayImage', message: respCode.WRONG_FORMAT_BUSINESS_DOCUMENT.message, isUpload: true },
        // { field: 'bankLinkageForm', fieldMapping: "bankLinkageForm", source: "documents", isRequired: false, type: 'stringArrayImage', message: respCode.WRONG_FORMAT_LINK_BANKAGE_FORM.message, isUpload: true },
        // { field: 'bankAccountOpenForm', fieldMapping: "bankAccountOpenForm", source: "documents", isRequired: false, type: 'stringArrayImage', message: respCode.WRONG_FORMAT_BANK_OPEN_FORM.message, isUpload: true },

        { field: 'shopImages', fieldMapping: "shopImages", default: [], isRequired: true, type: 'stringArrayImage', message: respCode.WRONG_FORMAT_SHOP_IMAGE.message, isUpload: true },

        // { field: 'masterAgent', fieldMapping: "masterAgent", isRequired: false, specialValidation: "validateUserIsMasterAgent", mappingData: true, message: respCode.WRONG_MASTER_AGENT.message },


    ],
    requiredForMappingFields: [
        { field: 'offer' },
        { field: 'status', fieldValue: constant.STATUS.ACTIVE }
    ],
    mappingFields: [
        { field: 'masterAgentCode', fieldMapping: "masterAgent", isRequired: false, where: { "code": "masterAgentCode", "status": "status" }, validateDatabase: true, model: "agent", selectFile: ['id', 'code', 'name', 'phone', 'offer'], mappingData: true, mappingValidation: "validateToHaveMasterAgent", message: respCode.WRONG_MASTER_AGENT.message },
        { field: 'masterAgentPhone', fieldMapping: "masterAgent", isRequired: false, where: { "phone": "masterAgentPhone", "status": "status" }, validateDatabase: true, model: "agent", selectFile: ['id', 'code', 'name', 'phone', 'offer'], mappingData: true, mappingValidation: "validateToHaveMasterAgent", message: respCode.WRONG_MASTER_AGENT.message },
    ],
    unmappingFields: [
        { field: 'masterAgent', fieldsForUnmapping: ['masterAgentCode', 'masterAgentPhone'] }
    ],



    createAgent: async (opts) => {
        try {
            // let { name, regName, type, mcc, roles, phone, email, commissions, avatar, province, acquirer, country, createdBy } = opts;
            let { code, owner, ownerName, name, phone, nationality, mcc, phone2, maritalStatus, introducerDetail, gender, regName, isSubAgent, status, contactNumber, email, birth, roles, avatar, acquirer, township, province, district, country, contract, contractNo, ownerInfo, openHoursType, openHours, documents, shopImages, address, offer, lockedBy, activatedBy, statusChangedAt, state, createdBy, updatedBy, lang, note, devGrp, qrcode, lat, long, favourites, refBank, accountName, accountNumber, openClosed,
                images, regAt, approvedAt, approvedBy, kycType, nric, oldNric, nricImages, passportImage, passportInfo, typeRegister, masterAgent, type, electoral, electoralImages, tinNumber, registeredCapital, businessType, numberOfStaff, numberOfOutlet, annualIncome, estmAnnualReveue, mapLocation, businessCertificate, debtCertificate, staffReferral, branch, dateOpening } = opts;

            if (!name || !phone || !province || !township)
                return respCode.INVALID_PARAMS;
            let db = await Agent.getDatastore().manager;
            let collection = await db.collection(Agent.tableName);

            let data = await collection.findOneAndUpdate(
                { phone: phone, status: { $ne: constant.STATUS.CLOSED } },
                {
                    $setOnInsert: {
                        "code": common.generateAutoCode(tinNumber),
                        "mcc": mcc ? mcc : "",
                        "ownerName": ownerName ? ownerName : '',
                        "ownerInfo": ownerInfo ? ownerInfo : {},
                        "introducerDetail": introducerDetail ? introducerDetail : {},
                        "documents": documents ? documents : {},
                        "nationality": nationality ? nationality : "",
                        "owner": owner ? owner : "",
                        "name": name ? name : "",
                        "phone": phone ? phone : "",
                        "phone2": phone2 ? phone2 : "",
                        "maritalStatus": maritalStatus ? maritalStatus : "single",
                        "gender": gender ? gender : "Male",
                        "regName": name ? name : "",
                        "isSubAgent": isSubAgent ? isSubAgent : false,
                        "status": status ? status : 'pending',
                        "createdAt": new Date(),
                        "updatedAt": new Date(),
                        "type": "agent",
                        "contactNumber": contactNumber ? contactNumber : "",
                        "email": email ? email : '',
                        "birth": birth ? birth : "",
                        "roles": roles ? roles : [],
                        "avatar": avatar ? avatar : "",
                        "township": township ? township : {},
                        "province": province ? province : {},
                        "district": district ? district : {},
                        "country": country ? country : {},
                        "acquirer": acquirer ? acquirer : {},
                        "contract": contract ? contract : "",
                        "contractNo": contractNo ? contractNo : "",
                        // "mcc": mcc ? mcc : {},
                        "openHoursType": openHoursType ? openHoursType : "customHour",
                        "openHours": openHours ? openHours : [],
                        // "agreementContract": agreementContract ? agreementContract : [],
                        // "businessDocuments": businessDocuments ? businessDocuments : [],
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
                        // "nricStatus": nricStatus ? nricStatus : "none",
                        "favourites": favourites ? favourites : [],
                        "refBank": refBank ? refBank : "",
                        "accountName": accountName ? accountName : "",
                        "accountNumber": accountNumber ? accountNumber : "",
                        "openClosed": openClosed ? openClosed : "7h-9h00",
                        "images": images ? images : [],
                        "regAt": regAt ? regAt : "",
                        "approvedAt": approvedAt ? approvedAt : "",
                        "approvedBy": approvedBy ? approvedBy : {},
                        "kycType": kycType ? kycType : constant.DEFAULT_KYC,
                        "nric": nric ? nric : {},
                        "oldNric": oldNric ? oldNric : '',
                        "passportInfo": passportInfo ? passportInfo : {},
                        "nricImages": nricImages ? nricImages : '',
                        "passportImage": passportImage ? passportImage : '',
                        "globalStatus": constant.GLOABLE_STATUS.LIVE,
                        "typeRegister": typeRegister || 'manual', // upload, manual
                        "masterAgent": masterAgent || {},
                        "type": type || 'agent',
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
                        // "debtCertificate": debtCertificate || {},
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
            return respCode.ERR_EXISTED_DATA;

        } catch (err) {
            log.logFile('Agent', 'createAgent', err.stack);
            return respCode.INTERNAL_SERVER_ERROR;


        }

    },


    // createSubAgent: async (opts) => {
    //     try {
    //         let { code, owner, name, phone, gender, regName, isSubAgent, status, contactNumber, email, birth, roles, avatar, acquirer, township, province, country, contract, contractNo, mcc, ownerInfo, openHoursType, openHours, documents, shopImages, address, offer, lockedBy, activatedBy, statusChangedAt, state, createdBy, updatedBy, lang, note, devGrp, qrcode, lat, long, favourites, refBank, accountName, accountNumber, openClosed, images, regAt, approvedAt, approvedBy, kycType, nric, oldNric, nricImages, passportImage, passportInfo } = opts;
    //         if (!name || !regName || !phone)
    //             return respCode.INVALID_PARAMS;

    //         let db = await Agent.getDatastore().manager;
    //         let collection = await db.collection(Agent.tableName);
    //         let data = await collection.findAndModify(
    //             { phone: phone, status: { $ne: constant.STATUS.CLOSED } },
    //             [['_id', 'asc']],
    //             {
    //                 $setOnInsert: {
    //                     "code": String(await Counters.getNextSequenceValue("agent")),
    //                     "owner": owner ? owner : "",
    //                     "name": name ? name : "",
    //                     "phone": phone ? phone : "",
    //                     "gender": gender ? gender : "Male",
    //                     "regName": regName ? regName : "",
    //                     "isSubAgent": isSubAgent ? isSubAgent : false,
    //                     "status": status ? status : 'pending',
    //                     "createdAt": new Date(),
    //                     "updatedAt": new Date(),
    //                     "type": "agent",
    //                     "contactNumber": contactNumber ? contactNumber : "",
    //                     "email": email ? email : '',
    //                     "birth": birth ? birth : "",
    //                     "roles": roles ? roles : [],
    //                     "avatar": avatar ? avatar : "",
    //                     "township": township ? township : {},
    //                     "province": province ? province : {},
    //                     "country": country ? country : {},
    //                     "acquirer": acquirer ? acquirer : {},
    //                     "contract": contract ? contract : "",
    //                     "contractNo": contractNo ? contractNo : "",
    //                     "mcc": mcc ? mcc : {},
    //                     "ownerInfo": ownerInfo ? ownerInfo : null,
    //                     "openHoursType": openHoursType ? openHoursType : "customHour",
    //                     "openHours": openHours ? openHours : [],
    //                     documents: documents ? documents : [],
    //                     // "agreementContract": agreementContract ? agreementContract : [],
    //                     // "businessDocuments": businessDocuments ? businessDocuments : [],
    //                     "shopImages": shopImages ? shopImages : [],
    //                     "address": address ? address : "",
    //                     "offer": offer ? offer : "",
    //                     "lockedBy": lockedBy ? lockedBy : {},
    //                     "activatedBy": activatedBy ? activatedBy : {},
    //                     "statusChangedAt": statusChangedAt ? statusChangedAt : '',
    //                     "state": state ? state : "released",
    //                     "createdBy": createdBy ? createdBy : {},
    //                     "updatedBy": updatedBy ? updatedBy : {},
    //                     "lang": lang ? lang : constant.DEFAULT_LANG,
    //                     "lastOnlineAt": "",
    //                     "firebaseToken": "",
    //                     "deviceId": "",
    //                     "note": note ? note : "",
    //                     "devGrp": devGrp ? devGrp : 0,
    //                     "qrcode": qrcode ? qrcode : "",
    //                     "lat": lat ? new mongo.Double(lat) : 0,
    //                     "long": long ? new mongo.Double(long) : 0,
    //                     // "nricStatus": nricStatus ? nricStatus : "none",
    //                     "favourites": favourites ? favourites : [],
    //                     "refBank": refBank ? refBank : "",
    //                     "accountName": accountName ? accountName : "",
    //                     "accountNumber": accountNumber ? accountNumber : "",
    //                     "openClosed": openClosed ? openClosed : "7h-9h00",
    //                     "images": images ? images : [],
    //                     "regAt": regAt ? regAt : "",
    //                     "approvedAt": approvedAt ? approvedAt : "",
    //                     "approvedBy": approvedBy ? approvedBy : {},
    //                     "kycType": kycType ? kycType : constant.DEFAULT_KYC,
    //                     "nric": nric ? nric : '',
    //                     "oldNric": oldNric ? oldNric : '',
    //                     "passportInfo": passportInfo ? passportInfo : '',
    //                     "nricImages": nricImages ? nricImages : '',
    //                     "passportImage": passportImage ? passportImage : ''


    //                 }
    //             },
    //             { new: true, upsert: true });


    //         if (data && data.lastErrorObject && data.lastErrorObject.upserted) {
    //             data.value.id = data.value._id.toString();
    //             return data.value;
    //         }
    //         else {
    //             return respCode.ERR_EXISTED_DATA;

    //         }
    //     } catch (err) {
    //         console.log('Agent', 'createAgent', err.stack);
    //         return false;

    //     }

    // },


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
        let sender = await Agent.findOne({ phone: phone, status: { '!=': constant.STATUS.CLOSED } });
        let agent = !!sender.owner && !!sender.owner.phone ? (await Agent.findOne({ phone: sender.owner.phone, status: { '!=': constant.STATUS.CLOSED } })) : sender;
        if (sender.state === 'inProgress' || agent.state === 'inProgress')
            return { status: 1, errorCode: 9078, errorMsg: 'Account is being in progress' };

        //lock user account
        await Agent.update({ phone: [phone, agent.phone], status: { '!=': constant.STATUS.CLOSED } }, { state: 'inProgress', stateChangedAt: new Date() });
        return { status: 0, errorCode: 0, errorMsg: '' };
    },

    /****
         * @author  Dev01
         * @function: releaseAccount
         * @creator  :Dev01: init function
         * @editor1 : Dev02: check with account != CLOSED (22/3/2020)
      */

    releaseAccount: async function (phone) {
        let sender = await Agent.findOne({ phone: phone, status: { '!=': constant.STATUS.CLOSED } });
        let agent = !!sender.owner && !!sender.owner.phone ? (await Agent.findOne({ phone: sender.owner.phone, status: { '!=': constant.STATUS.CLOSED } })) : sender;
        await Agent.update({ phone: [phone, agent.phone], status: { '!=': constant.STATUS.CLOSED } }, { state: 'released', stateChangedAt: new Date() });
    },

    // createAgentGeneral: async (data, createdBy, validateFields, copyImage, bucket) => {
    //     try {
    //         let { phone, code, offer } = data;
    //         if (!phone || !createdBy) {
    //             return respCode.INVALID_PARAMS
    //         }
    //         let check = await validateData.validateInput(validateFields, data, copyImage, bucket, constant.CLIENT.AGENT);
    //         if (check.status) {
    //             return {
    //                 err: respCode.INVALID_PARAMS.err, message: check.message
    //             }
    //         }
    //         let optionCreate = common.mappingDataIntoObject(check.fields);
    //         optionCreate = Object.assign({
    //             createdBy: createdBy,
    //             status: (Config.data.LINK_BANK && Config.data.LINK_BANK.subConfigs.AGENT_HAVE_LINK_BANK_ACCOUNT && Config.data.LINK_BANK.subConfigs.AGENT_HAVE_LINK_BANK_ACCOUNT.value) ? Agent.STATUS.PENDING : Agent.STATUS.ACTIVE,
    //             lang: constant.DEFAULT_LANGUAGE
    //         }, optionCreate)
    //         let checkExist = await Agent.findOne({ phone: phone, status: { '!=': [constant.STATUS.CLOSED] } });
    //         if (checkExist)
    //             return respCode.ERR_AGENT_EXITS;
    //         let password = sails.services.auth.generatePass().toString(); // generate random a password 6 digit
    //         let agent = "";
    //         if (code) {
    //             if (!await validateData.validateCode(code, constant.CLIENT.AGENT)) {
    //                 return respCode.INVALID_CODE;
    //             } else if (code && !isNaN(Number(code)) && !await validateData.validateFormatCode(code, constant.CLIENT.AGENT)) {
    //                 return respCode.INVALID_CODE;
    //             }
    //             agent = await Agent.create(optionCreate)
    //         }
    //         else {
    //             agent = await Agent.createAgent(optionCreate);

    //         }
    //         if (agent.err) {
    //             return agent
    //         }
    //         let QRcode = await common.createQRCode(agent.id, null, constant.CLIENT.AGENT)
    //         let updated = await Agent.updateOne({
    //             where: {
    //                 id: agent.id
    //             }
    //         }).set({ qrcode: QRcode.data });
    //         await Auth.createAuth({
    //             user: agent.id, code: agent.code, phone, client: constant.CLIENT.AGENT, password, status: (Config.data.LINK_BANK && Config.data.LINK_BANK.subConfigs.AGENT_HAVE_LINK_BANK_ACCOUNT && Config.data.LINK_BANK.subConfigs.AGENT_HAVE_LINK_BANK_ACCOUNT.value) ? Agent.STATUS.PENDING : Agent.STATUS.ACTIVE
    //         })
    //         let poc = await Pocket.createPrimaryPocket(updated, constant.CLIENT.AGENT);
    //         let objectStatistic = await AgentStatistic.handleAgentCreated(updated);
    //         await BankAccount.handleUserCreated(agent, constant.CLIENT.AGENT);
    //         if (!poc || !objectStatistic) {
    //             await Agent.destroy({ id: updated.id });
    //             await Auth.destroy({ user: updated.id, client: constant.CLIENT.AGENT });
    //             await Pocket.destroy({ user: updated.id, client: constant.CLIENT.AGENT });
    //             await AgentStatistic.destroy({ user: updated.id });
    //             return respCode.ERR_CREATE_AGENT
    //         }
    //         updated.objectType = constant.CLIENT.AGENT;
    //         pubsub.publish('AGENT_CREATED', { user: updated, password, createdBy: createdBy, offerId: offer });
    //         return { data: updated };
    //     } catch (err) {
    //         sails.log(err.stack);
    //         log.logFile('AgentController', ' createAgent', err.stack);
    //         return respCode.INTERNAL_SERVER_ERROR;
    //     }
    // },

    createAgentGeneral: async (data, createdBy, validateFields, copyImage, bucket) => {
        try {
            let { phone, offer, tinNumber } = data;
            if (!phone || !createdBy || !tinNumber) {
                return respCode.INVALID_PARAMS
            }
            let checkExist = await Agent.find({ or: [{ phone: phone }, { tinNumber: tinNumber }], status: { '!=': [constant.STATUS.CLOSED] } }).limit(1);
            if (checkExist && checkExist.length) {
                if (checkExist[0].phone == phone) return respCode.ERR_PHONE_EXITS;
                return respCode.ERR_AGENT_EXITS;
            }
            data.userClient = constant.CLIENT.AGENT;
            let modelImage = constant.CLIENT.AGENT + '/' + common.uuid();
            let check = await validateData.validateInput(validateFields, data, copyImage, bucket, modelImage);
            if (check.status) {
                return {
                    err: respCode.INVALID_PARAMS.err, message: check.message
                }
            }
            let optionCreate = common.mappingDataIntoObject(check.fields);
            optionCreate = common.processSpecialData(optionCreate);
            if (optionCreate.kycType) {
                let validateUniqueKYC = await validateData.validateUniqueKYC(optionCreate.kycType, constant.CLIENT.AGENT, { nric: optionCreate.nric, oldNric: optionCreate.oldNric, passport: optionCreate.passportInfo, electoral: optionCreate.electoral }, { id: "", type: optionCreate.type || 'agent' });
                if (!validateUniqueKYC.status) {
                    return { err: 8080, message: validateUniqueKYC.errMessage };
                }
            }
            try {
                let masterAgentOffers = Object.values(Config.data.FILE_UPLOAD_SETTING.subConfigs.AGENT.value.offerMapping) || [];
                if (masterAgentOffers.indexOf(optionCreate.offer) !== -1) {
                    optionCreate.type = 'masteragent'
                    optionCreate.masterAgent = {}
                } else
                    optionCreate.type = 'agent'
            } catch (err) { }

            let valueSet = Object.assign({
                createdBy: createdBy,
                status: (Config.data.LINK_BANK && Config.data.LINK_BANK.subConfigs.AGENT_HAVE_LINK_BANK_ACCOUNT && Config.data.LINK_BANK.subConfigs.AGENT_HAVE_LINK_BANK_ACCOUNT.value) ? Agent.STATUS.PENDING : Agent.STATUS.ACTIVE,
                lang: constant.DEFAULT_LANGUAGE
            }, optionCreate);
            valueSet = validateData.validateAutoLinkBank(valueSet);
            let password = sails.services.auth.generatePass().toString(); // generate random a password 6 digit
            let agents = "";
            // if (code) {
            //     if (!await validateData.validateCode(code, constant.CLIENT.AGENT)) {
            //         return respCode.INVALID_CODE;
            //     } else if (code && !isNaN(Number(code)) && !await validateData.validateFormatCode(code, constant.CLIENT.AGENT)) {
            //         return respCode.INVALID_CODE;
            //     }
            //     agents = await Agent.create(valueSet)
            // }
            // else {
            // }
            agents = await Agent.createAgent(valueSet);
            if (agents.err) {
                return agents
            }
            // let QRcode = await common.createQRCode(agents.id, null, constant.CLIENT.AGENT)
            // let updated = await Agent.updateOne({
            //     where: {
            //         id: agents.id
            //     }
            // }).set({ qrcode: QRcode.data });
            let QRcode = await common.createQRCode(agents.id, null, constant.CLIENT.AGENT);
            let updated = "";
            if (QRcode && QRcode.data) {
                updated = await Agent.updateOne({
                    where: {
                        id: agents.id
                    }
                }).set({ qrcode: QRcode.data });
            }

            if (!updated) {
                await Agent.destroy({ id: agents.id });
                log.logFile('Agent', 'createAgentGeneral', 'error-updated');
                return respCode.INTERNAL_SERVER_ERROR;
            }
            await Auth.createAuth({
                user: agents.id, code: agents.code, phone, client: constant.CLIENT.AGENT, password, status: (Config.data.LINK_BANK && Config.data.LINK_BANK.subConfigs.AGENT_HAVE_LINK_BANK_ACCOUNT && Config.data.LINK_BANK.subConfigs.AGENT_HAVE_LINK_BANK_ACCOUNT.value) ? Agent.STATUS.PENDING : Agent.STATUS.ACTIVE
            })
            let poc = await Pocket.createPrimaryPocket(updated, constant.CLIENT.AGENT);
            let objectStatistic = await AgentStatistic.handleAgentCreated(updated);
            // agents.accountNumber = optionCreate.accountNumber;
            // let bankacc = await BankAccount.handleUserCreated(agents, constant.CLIENT.AGENT);
            if (!poc || !objectStatistic) { // || !bankacc
                await Agent.destroy({ id: updated.id });
                await Auth.destroy({ user: updated.id, client: constant.CLIENT.AGENT });
                await Pocket.destroy({ user: updated.id, client: constant.CLIENT.AGENT });
                await AgentStatistic.destroy({ user: updated.id });
                return respCode.ERR_CREATE_AGENT
            }
            updated.objectType = constant.CLIENT.AGENT;
            pubsub.publish('AGENT_CREATED', { user: updated, password, createdBy: createdBy, offerId: offer });
            return { data: updated };
        } catch (err) {
            sails.log(err.stack);
            log.logFile('Agent', 'createAgentGeneral', err.stack);
            return respCode.INTERNAL_SERVER_ERROR;
        }
    },


    updateAgentGeneral: async (data, createdBy, validateFields, copyImage, bucket) => {
        try {
            let { phone } = data;
            if (!phone) {
                return respCode.INVALID_PHONE;
            }
            let checkExist = await Agent.findOne({ phone: phone, status: { '!=': [constant.STATUS.CLOSED] } });
            if (!checkExist) {
                return respCode.ERR_AGENT_NOT_EXITS;
            }
            let modelImage = constant.CLIENT.AGENT + '/' + common.uuid();

            let check = await validateData.validateInput(validateFields, data, copyImage, bucket, modelImage);

            if (check.status) {
                return {
                    err: respCode.INVALID_PARAMS.err, message: check.message
                }
            }
            let valueToSet = common.mappingDataIntoObject(check.fields);
            valueToSet = common.processSpecialData(valueToSet);
            if (valueToSet.kycType) {
                let validateUniqueKYC = await validateData.validateUniqueKYC(valueToSet.kycType, constant.CLIENT.AGENT, { nric: valueToSet.nric, oldNric: valueToSet.oldNric, passport: valueToSet.passportInfo, electoral: valueToSet.electoral }, { id: checkExist.id, type: valueToSet.type || 'agent' });
                if (!validateUniqueKYC.status) {
                    return { err: 8080, message: validateUniqueKYC.errMessage };
                }
            }
            try {
                let masterAgentOffers = Object.values(Config.data.FILE_UPLOAD_SETTING.subConfigs.AGENT.value.offerMapping) || [];
                if (masterAgentOffers.indexOf(valueToSet.offer) !== -1) {
                    valueToSet.type = 'masteragent'
                    valueToSet.masterAgent = {}
                } else
                    valueToSet.type = 'agent'
            } catch (err) { }
            valueToSet = Object.assign({
                updatedBy: createdBy, modifiedAt: new Date()
            }, valueToSet)
            let QRcode = await common.createQRCode(checkExist.id, null, constant.CLIENT.AGENT);
            if (QRcode && QRcode.data) {
                valueToSet.qrcode = QRcode.data;
            }

            if (valueToSet.code == "") delete valueToSet.code
            let updated = await Agent.updateOne({ id: checkExist.id }).set(valueToSet);
            if (!updated) {
                return respCode.ERR_AGENT_NOT_EXITS;
            }

            updated.objectType = constant.CLIENT.AGENT;
            await Agent.recordAgentHistory(updated, valueToSet.updatedBy, AgentHistory.ACTION.UPDATE, null);
            return updated;
        } catch (err) {
            log.logFile('Agent', 'updateAgentGeneral', err.message);
            return respCode.INTERNAL_SERVER_ERROR;
        }

    },

    routeMappingAgent: async (data, createdBy, copyImage, bucket) => {
        const { mappingType } = data;
        if (!mappingType) {
            return respCode.INVALID_PARAMS;
        }
        switch (mappingType.toLowerCase()) {
            case constant.IMPORT_MAPPING_TYPE.MAPPING:
                return await Agent.mappingAgentGeneral(data, createdBy, Agent.mappingFields, copyImage, bucket);
            case constant.IMPORT_MAPPING_TYPE.UNMAPPING:
                return await Agent.unmappingAgentGeneral(data, createdBy, Agent.unmappingFields);
            default:
                return respCode.BAD_REQUEST;
        }
    },

    mappingAgentGeneral: async (data, createdBy, validateFields, copyImage, bucket) => {
        try {
            let { phone } = data;
            if (!phone) {
                return respCode.INVALID_PHONE;
            }
            let checkExist = await Agent.findOne({ phone: phone, status: { '!=': [constant.STATUS.CLOSED] } });
            if (!checkExist) {
                return respCode.ERR_AGENT_NOT_EXITS;
            }
            let modelImage = constant.CLIENT.AGENT + '/' + common.uuid();

            for (let i = 0; i < Agent.requiredForMappingFields.length; i++) {
                if (Agent.requiredForMappingFields[i].field && Agent.requiredForMappingFields[i].fieldValue) {
                    data[Agent.requiredForMappingFields[i].field] = Agent.requiredForMappingFields[i].fieldValue;
                } else if (Agent.requiredForMappingFields[i].field && checkExist[Agent.requiredForMappingFields[i].field]) {
                    data[Agent.requiredForMappingFields[i].field] = checkExist[Agent.requiredForMappingFields[i].field];
                }
            }

            let check = await validateData.validateInput(validateFields, data, copyImage, bucket, modelImage);

            if (check.status) {
                return {
                    err: respCode.INVALID_PARAMS.err, message: check.message
                }
            }
            let valueToSet = common.mappingDataIntoObject(check.fields);
            valueToSet = common.processSpecialData(valueToSet);
            valueToSet = Object.assign({
                updatedBy: createdBy, modifiedAt: new Date()
            }, valueToSet)
            let updated = await Agent.updateOne({ id: checkExist.id }).set(valueToSet);
            if (!updated) {
                return respCode.ERR_AGENT_NOT_EXITS;
            }

            updated.objectType = constant.CLIENT.AGENT;
            await Agent.recordAgentHistory(updated, valueToSet.updatedBy, AgentHistory.ACTION.UPDATE, null);
            return updated;
        } catch (err) {
            log.logFile('Agent', 'mappingAgentGeneral', err.message);
            return respCode.INTERNAL_SERVER_ERROR;
        }

    },

    unmappingAgentGeneral: async (data, createdBy, validateFields) => {
        try {
            let { phone } = data;
            if (!phone) {
                return respCode.INVALID_PHONE;
            }
            let checkExist = await Agent.findOne({ phone: phone, status: { '!=': [constant.STATUS.CLOSED] } });
            if (!checkExist) {
                return respCode.ERR_AGENT_NOT_EXITS;
            }

            let valueToSet =
                validateFields
                    .filter((unmappingField) => {
                        return unmappingField.fieldsForUnmapping.some(fieldForUnmapping => data.hasOwnProperty(fieldForUnmapping))
                    })
                    .reduce((res, unmappingField) => {
                        res[unmappingField.field] = null;
                        return res;
                    }, {})

            valueToSet = Object.assign({
                updatedBy: createdBy, modifiedAt: new Date()
            }, valueToSet)
            let updated = await Agent.updateOne({ id: checkExist.id }).set(valueToSet);
            if (!updated) {
                return respCode.ERR_AGENT_NOT_EXITS;
            }

            updated.objectType = constant.CLIENT.AGENT;
            await Agent.recordAgentHistory(updated, valueToSet.updatedBy, AgentHistory.ACTION.UPDATE, null);
            return updated;
        } catch (err) {
            log.logFile('Agent', 'unmappingAgentGeneral', err.message);
            return respCode.INTERNAL_SERVER_ERROR;
        }
    },

    importAgent: async (data) => {
        let configUpload = (Config.data && Config.data.FILE_UPLOAD_SETTING) ? Config.data.FILE_UPLOAD_SETTING.subConfigs : "";
        let copyImage = (configUpload['AGENT'] && configUpload['AGENT'].value) ? configUpload['AGENT'].value.useCopyImage : false;
        let bucket = (Config.data.AMAZONE_S3 && Config.data.AMAZONE_S3.subConfigs.BUCKET_COPY_SOURCE) ? Config.data.AMAZONE_S3.subConfigs.BUCKET_COPY_SOURCE.value : "";

        if (data) {
            data.typeRegister = constant.TYPE_REGISTER.UPLOAD;
        }
        return await Agent.createAgentGeneral(data, data.createdBy, Agent.importFields, copyImage, bucket);
    },

    bulkEditAgent: async (data) => {
        let configUpload = (Config.data && Config.data.FILE_UPLOAD_SETTING) ? Config.data.FILE_UPLOAD_SETTING.subConfigs : "";
        let copyImage = (configUpload['AGENT'] && configUpload['AGENT'].value) ? configUpload['AGENT'].value.useCopyImage : false;
        let bucket = (Config.data.AMAZONE_S3 && Config.data.AMAZONE_S3.subConfigs.BUCKET_COPY_SOURCE) ? Config.data.AMAZONE_S3.subConfigs.BUCKET_COPY_SOURCE.value : "";

        if (data) {
            data.typeRegister = constant.TYPE_REGISTER.UPLOAD;
        }
        return await Agent.updateAgentGeneral(data, data.createdBy, Agent.bulkEditFields, copyImage, bucket);
    },

    mappingAgent: async (data) => {
        let configUpload = (Config.data && Config.data.FILE_UPLOAD_SETTING) ? Config.data.FILE_UPLOAD_SETTING.subConfigs : "";
        let copyImage = (configUpload['AGENT'] && configUpload['AGENT'].value) ? configUpload['AGENT'].value.useCopyImage : false;
        let bucket = (Config.data.AMAZONE_S3 && Config.data.AMAZONE_S3.subConfigs.BUCKET_COPY_SOURCE) ? Config.data.AMAZONE_S3.subConfigs.BUCKET_COPY_SOURCE.value : "";

        if (data) {
            data.typeRegister = constant.TYPE_REGISTER.UPLOAD;
        }
        return await Agent.routeMappingAgent(data, data.createdBy, copyImage, bucket);
    },
    /**** For Admin
    * @author  Dev04
    * @function: recordAgentHistory
    * @creator  : Dev04 CreatedDate-5Mar2020
    * @used_In :activateAgent, lockAgent, closedAgent
    * @editor1 : Dev02 : Add publicsub for location in (02/04/2020)
 
    *
   */
    recordAgentHistory: async (objAgent, modifyUser, action, remark) => {
        let statusData = {
            status: objAgent.status,
            name: objAgent.name,
            phone: objAgent.phone,
            createdAt: objAgent.createdAt
        };
        let historyData = {
            action: action,
            refId: objAgent.id,
            data: action == AgentHistory.ACTION.UPDATE ? objAgent : statusData,
            note: remark || '',
            createdBy: modifyUser,
            createdAt: new Date()
        }

        //To Record AgentHistory
        pubsub.publish('AGENT_UPDATED_HISTORY', { data: historyData });
        pubsub.publish('AGENT_UPDATED', { user: objAgent });

    },

    closedAgentImpl: async ({ agent, remark, officer }) => {
        let id = agent.id;
        try {
            if (!id) {
                throw respCode.ERR_AGENT_EXITS;
            }
            if (!agent || agent.status == Customer.STATUS.CLOSED) {
                throw respCode.ERR_STATUS_AGENT_CLOSE;
            }
            let location = await Location.find({ user: id, type: 'agent', status: 'active' });
            if (!location) throw respCode.ERR_LOCATION_AGENT;

            let objPockets = await Pocket.find({ user: id, client: "agent" });
            if (objPockets.length > 0) {
                let accountBalance = objPockets.reduce(function (sum, obj) { return sum + obj.balance; }, 0);
                if (accountBalance > 0) {
                    throw respCode.DENIED_CLOSE_ACCOUNT;
                }
            }

            //check pending cashcode
            let cashcodes = await CashCode.getDatastore().manager.collection(CashCode.tableName).find({ 'sender.id': id, status: CashCode.STATUS.PENDING }).toArray();
            if (cashcodes && cashcodes.length > 0) {
                throw respCode.DENIED_CLOSE_ACCOUNT_CASHCODE
            }

            let modifyUser = { id: officer.id, name: officer.name, roles: officer.roles };
            let valueToSet = {
                status: constant.STATUS.CLOSED,
                actedBy: modifyUser,
                statusChangedAt: new Date(),
                globalStatus: constant.STATUS.CLOSED + id
            }
            let valueToUpdate = {
                status: constant.STATUS.CLOSED,
                statusChangedAt: new Date(),
            }

            let updatedInfo = await Agent.updateOne({ id: id }, valueToSet);
            await Auth.updateOne({ user: id, client: 'agent' }, valueToUpdate);
            await Pocket.update({ user: id, client: 'agent' }, valueToUpdate);
            await Location.update({ user: id, type: 'agent' }, { status: constant.STATUS.CLOSED });

            await Agent.recordAgentHistory(updatedInfo, modifyUser, AgentHistory.ACTION.CHANGE_STATUS, remark);
            return { err: 200, message: 'Success' }
        } catch (err) {
            log.logFile('Agent', 'closedAgentImpl', err.message);
            return err;
        }
    },
    createAgentByWF: async (opts) => {
        try {
            let { checker = {} } = opts;
            let agent = await Agent.createAgentGeneral(opts, checker, Agent.validateFields);
            if (agent && agent.err) return { err: agent.err, data: agent, message: agent.message || respCode.BAD_REQUEST }
            return { err: 200, data: agent };
        } catch (error) {
            log.logFile('Agent', 'createAgentByWF', error.message);
            return err;
        }
    }

    // registerAgent: async function (task) {
    //     let { ownerName, password, regName, phone, email, accountName, accountNumber, country, province, township, address, latidude, longitude, openHoursType, openHours, refBank, contractNo, note, gender, avatar, shopImages, agreementContract, businessDocuments, offerLevel, kycType, nric, oldNric, nricBack, nricFront, passportImage, passportExpiryDate, passportNo, passportCountryCode } = task.meta.jobParam;
    //     let officer = task.createdBy;
    //     let importBankAccount = 0;
    //     try {
    //         let nricImages = [];
    //         let passportInfo = {};
    //         if (!ownerName) {
    //             return TaskQueue.finishTask({
    //                 err: respCode.INVALID_OWNER_NAME.err,
    //                 status: TaskQueue.STATUS.FAIL,
    //                 task: task,
    //                 message: respCode.INVALID_OWNER_NAME.message
    //             })
    //         }
    //         ownerName = ownerName.trim()
    //         let checkName = await common.validateName(ownerName)
    //         if (!checkName) {
    //             return TaskQueue.finishTask({
    //                 err: respCode.INVALID_OWNER_NAME.err,
    //                 status: TaskQueue.STATUS.FAIL,
    //                 task: task,
    //                 message: respCode.INVALID_OWNER_NAME.message
    //             })
    //         }
    //         if (!regName) {
    //             return TaskQueue.finishTask({
    //                 err: respCode.INVALID_REGISTER.err,
    //                 status: TaskQueue.STATUS.FAIL,
    //                 task: task,
    //                 message: respCode.INVALID_REGISTER.message
    //             })
    //         }
    //         if (!phone) {
    //             return TaskQueue.finishTask({
    //                 err: respCode.INVALID_PHONE.err,
    //                 status: TaskQueue.STATUS.FAIL,
    //                 task: task,
    //                 message: respCode.INVALID_PHONE.message
    //             })
    //         }
    //         if (!country) {
    //             return TaskQueue.finishTask({
    //                 err: respCode.INVALID_COUNTRY.err,
    //                 status: TaskQueue.STATUS.FAIL,
    //                 task: task,
    //                 message: respCode.INVALID_COUNTRY.message
    //             })
    //         }
    //         if (!province) {
    //             return TaskQueue.finishTask({
    //                 err: respCode.INVALID_PROVINCE.err,
    //                 status: TaskQueue.STATUS.FAIL,
    //                 task: task,
    //                 message: respCode.INVALID_PROVINCE.message
    //             })
    //         }

    //         kycType = kycType ? common.validateKycType(kycType) : "";
    //         if (!kycType || (kycType != constant.KYC_TYPE.NEW_NRIC && kycType != constant.KYC_TYPE.OLD_NRIC && kycType != constant.KYC_TYPE.PASSPORT)) {
    //             return TaskQueue.finishTask({
    //                 err: respCode.INVALID_KYC_TYPE.err,
    //                 status: TaskQueue.STATUS.FAIL,
    //                 task: task,
    //                 message: respCode.INVALID_KYC_TYPE.message
    //             })
    //         }
    //         if (kycType == constant.KYC_TYPE.NEW_NRIC) {
    //             let checkNRIC = await common.validateNRIC(nric);
    //             nric = await common.changeFormatNric(nric);
    //             if (!nric || !checkNRIC || !nric.code || !nric.name || !nric.type || !nric.number) {
    //                 return TaskQueue.finishTask({
    //                     err: respCode.INVALID_NEW_NRIC.err,
    //                     status: TaskQueue.STATUS.FAIL,
    //                     task: task,
    //                     message: respCode.INVALID_NEW_NRIC.message
    //                 })
    //             }


    //         }
    //         if (kycType == constant.KYC_TYPE.OLD_NRIC) {
    //             if (!oldNric) {
    //                 return TaskQueue.finishTask({
    //                     err: respCode.INVALID_OLD_NRIC.err,
    //                     status: TaskQueue.STATUS.FAIL,
    //                     task: task,
    //                     message: respCode.INVALID_OLD_NRIC.message
    //                 })
    //             }

    //         }
    //         if (kycType == constant.KYC_TYPE.NEW_NRIC || kycType == constant.KYC_TYPE.OLD_NRIC) {
    //             if (nricFront) {
    //                 nricImages.push({
    //                     type: "front",
    //                     url: nricFront
    //                 })
    //             }
    //             if (nricBack) {
    //                 nricImages.push({
    //                     type: "back",
    //                     url: nricBack
    //                 })
    //             }
    //         }
    //         else if (kycType == constant.KYC_TYPE.PASSPORT) {
    //             if (!passportCountryCode || !passportNo || !passportExpiryDate) {
    //                 return TaskQueue.finishTask({
    //                     err: respCode.INVALID_PASSPORT.err,
    //                     status: TaskQueue.STATUS.FAIL,
    //                     task: task,
    //                     message: respCode.INVALID_PASSPORT.message
    //                 })
    //             }
    //             if (moment().diff(moment(passportExpiryDate), 'days') > 0) {
    //                 return TaskQueue.finishTask({
    //                     err: respCode.INVALID_PASSPORT_EXPIRE_DATE.err,
    //                     status: TaskQueue.STATUS.FAIL,
    //                     task: task,
    //                     message: respCode.INVALID_PASSPORT_EXPIRE_DATE.message
    //                 })
    //             }
    //             if (!common.validateCountryCode(passportCountryCode)) {
    //                 return TaskQueue.finishTask({
    //                     err: respCode.INVALID_PASSPORT_COUNTRY_CODE.err,
    //                     status: TaskQueue.STATUS.FAIL,
    //                     task: task,
    //                     message: respCode.INVALID_PASSPORT_COUNTRY_CODE.message
    //                 })
    //             }
    //             passportInfo = {
    //                 countryCode: passportCountryCode.toUpperCase(),
    //                 passportNo: passportNo.toUpperCase(),
    //                 expireDate: moment(passportExpiryDate).format('MM/DD/YYYY'),
    //                 image: passportImage ? passportImage : ''
    //             }

    //         }
    //         if (!township) {
    //             return TaskQueue.finishTask({
    //                 err: respCode.INVALID_TOWNSHIP.err,
    //                 status: TaskQueue.STATUS.FAIL,
    //                 task: task,
    //                 message: respCode.INVALID_TOWNSHIP.message
    //             })
    //         }

    //         country = await Country.findOne({ where: { name: country }, select: ['id', 'name', 'code'] })
    //         if (!country) {
    //             return TaskQueue.finishTask({
    //                 err: respCode.INVALID_COUNTRY.err,
    //                 status: TaskQueue.STATUS.FAIL,
    //                 task: task,
    //                 message: respCode.INVALID_COUNTRY.message
    //             })
    //         }
    //         province = await Province.findOne({ where: { name: province.trim() }, select: ['id', 'name', 'code'] })
    //         if (!province) {
    //             return TaskQueue.finishTask({
    //                 err: respCode.INVALID_PROVINCE.err,
    //                 status: TaskQueue.STATUS.FAIL,
    //                 task: task,
    //                 message: respCode.INVALID_PROVINCE.message
    //             })
    //         }
    //         township = await Township.findOne({ where: { name: township.trim() }, select: ['id', 'name', 'code'] })
    //         if (!township) {
    //             return TaskQueue.finishTask({
    //                 err: respCode.INVALID_TOWNSHIP.err,
    //                 status: TaskQueue.STATUS.FAIL,
    //                 task: task,
    //                 message: respCode.INVALID_TOWNSHIP.message
    //             })
    //         }
    //         if (gender) {
    //             gender = common.capitalizeFirstLetter(gender)
    //         }
    //         let checkPhone = await sails.services.auth.checkPhone(phone, 'agent')
    //         if (!checkPhone) {
    //             return TaskQueue.finishTask({
    //                 err: respCode.INVALID_PHONE.err,
    //                 status: TaskQueue.STATUS.FAIL,
    //                 task: task,
    //                 message: respCode.INVALID_PHONE.message
    //             })
    //         }
    //         let checkExist = await Agent.find({ phone: phone, status: { "!=": constant.STATUS.CLOSED } }).limit(1);

    //         if (checkExist && checkExist.length > 0) {
    //             return TaskQueue.finishTask({
    //                 err: respCode.PHONE_ALREADY_EXISTED.err,
    //                 status: TaskQueue.STATUS.FAIL,
    //                 task: task,
    //                 message: respCode.PHONE_ALREADY_EXISTED.message
    //             })
    //         }
    //         if (refBank) {
    //             let bank = await Bank.findOne({ where: { code: refBank }, select: ['id', 'bankName', 'code'] })
    //             if (!bank) {
    //                 return TaskQueue.finishTask({
    //                     err: respCode.INVALID_BANK_CODE.err,
    //                     status: TaskQueue.STATUS.FAIL,
    //                     task: task,
    //                     message: respCode.INVALID_BANK_CODE.message
    //                 })
    //             }
    //             else {
    //                 refBank = bank.id
    //             }
    //         }
    //         if ((accountName || accountNumber) && !refBank) {
    //             return TaskQueue.finishTask({
    //                 err: respCode.INVALID_BANK_CODE.err,
    //                 status: TaskQueue.STATUS.FAIL,
    //                 task: task,
    //                 message: respCode.INVALID_BANK_CODE.message
    //             })
    //         }

    //         if ((refBank || accountNumber) && !accountName) {
    //             return TaskQueue.finishTask({
    //                 err: respCode.INVALID_ACCOUNT_NAME.err,
    //                 status: TaskQueue.STATUS.FAIL,
    //                 task: task,
    //                 message: respCode.INVALID_ACCOUNT_NAME.message
    //             })
    //         }
    //         if ((refBank || accountName) && !accountNumber) {
    //             return TaskQueue.finishTask({
    //                 err: respCode.INVALID_ACCOUNT_NUMBER.err,
    //                 status: TaskQueue.STATUS.FAIL,
    //                 task: task,
    //                 message: respCode.INVALID_ACCOUNT_NUMBER.message
    //             })
    //         }
    //         if (accountName) {
    //             if (Config.data.FILE_UPLOAD_SETTING.subConfigs.CHECK_NAME_BANK_ACCOUNT && Config.data.FILE_UPLOAD_SETTING.subConfigs.CHECK_NAME_BANK_ACCOUNT.value) {
    //                 let option = {
    //                     method: 'POST',
    //                     url: Config.data.LINK_BANK.subConfigs.URL.value + Config.data.LINK_BANK.subConfigs.VALIDATE_BANK_ACCOUNT.value,
    //                     form: { accountNumber: accountNumber }
    //                 }
    //                 if (accountNumber) {
    //                     let checkAccount = await rest.doRequest(option)
    //                     checkAccount = JSON.parse(checkAccount)

    //                     if (checkAccount.err !== 0 || checkAccount.data.custname !== accountName) {
    //                         return TaskQueue.finishTask({
    //                             err: respCode.INVAILD_BANK_ACCOUNT.err,
    //                             status: TaskQueue.STATUS.FAIL,
    //                             message: respCode.INVAILD_BANK_ACCOUNT.message,
    //                             task: task
    //                         })
    //                     }
    //                 }
    //             }
    //         }

    //         if (shopImages) {
    //             let strx = shopImages.split(',')
    //             let array = []
    //             shopImages = array.concat(strx)
    //         }

    //         if (agreementContract) {
    //             let strx = agreementContract.split(',')
    //             let array = []
    //             agreementContract = array.concat(strx)
    //         }

    //         if (businessDocuments) {
    //             let strx = businessDocuments.split(',')
    //             let array = []
    //             businessDocuments = array.concat(strx)
    //         }
    //         if (refBank && accountNumber && accountName) {
    //             importBankAccount = 1;
    //         }
    //         password = password || auth.generatePass().toString();//change to auto gen pass for agent
    //         let objOffer = await OfferFactory.findOne({ where: { role: "agent", level: offerLevel }, select: ['id', 'name'] });
    //         if (!objOffer) {
    //             return TaskQueue.finishTask({
    //                 err: respCode.ERR_OFFER.err,
    //                 status: TaskQueue.STATUS.FAIL,
    //                 task: task,
    //                 message: respCode.ERR_OFFER.message,
    //             })
    //         }
    //         let offerId = objOffer.id || '';


    //         let optionCreate = {
    //             // code: code,
    //             name: ownerName.toUpperCase(),
    //             regName: regName.toUpperCase(),
    //             phone: phone,
    //             type: constant.CLIENT.AGENT,
    //             email: email,
    //             country: country,
    //             province: province,
    //             township: township,
    //             country: country,
    //             address: address,
    //             contractNo: contractNo,

    //             avatar: avatar,
    //             offer: offerId,
    //             refBank: refBank && importBankAccount ? refBank : "",
    //             accountName: accountName && importBankAccount ? accountName : "",
    //             accountNumber: accountNumber && importBankAccount ? crypto.encrypt(accountNumber) : "",
    //             status: (Config.data.LINK_BANK.subConfigs.MERCHANT_HAVE_LINK_BANK_ACCOUNT.value) ? Agent.STATUS.PENDING : Agent.STATUS.ACTIVE,
    //             lang: constant.DEFAULT_LANG,
    //             note: note,
    //             lat: latidude || 0.0,//default
    //             long: longitude || 0.0,//default
    //             openHours: openHours,
    //             shopImages: shopImages,
    //             agreementContract: agreementContract,
    //             businessDocuments: businessDocuments,
    //             createdBy: { id: officer.id, name: officer.name, roles: officer.roles, client: 'officer' },
    //             kycType,
    //             nric: kycType == constant.KYC_TYPE.NEW_NRIC && nric ? nric : '',
    //             oldNric: kycType == constant.KYC_TYPE.OLD_NRIC && oldNric ? oldNric.toUpperCase() : '',
    //             passportInfo: kycType == constant.KYC_TYPE.PASSPORT && passportInfo ? passportInfo : '',
    //             nricImages: nricImages ? nricImages : '',
    //             passportImage: passportImage ? passportImage : ''
    //         }

    //         let agent = await Agent.createAgent(optionCreate);
    //         if (agent.err) {
    //             return TaskQueue.finishTask({
    //                 err: agent.err,
    //                 status: TaskQueue.STATUS.FAIL,
    //                 task: task,
    //                 message: agent.message,
    //             })
    //         }
    //         let QRcode = await common.createQRCode(agent.id, null, constant.CLIENT.AGENT)
    //         let updated = await Agent.update({
    //             where: {
    //                 id: agent.id
    //             }
    //         }, { qrcode: QRcode.data })
    //         let createAuth = await Auth.createAuth({ user: agent.id, code: agent.code, phone, client: constant.CLIENT.AGENT, password, status: (Config.data.LINK_BANK.subConfigs.MERCHANT_HAVE_LINK_BANK_ACCOUNT.value) ? Agent.STATUS.PENDING : Agent.STATUS.ACTIVE })
    //         agent.accountNumber = accountNumber
    //         pubsub.publish('AGENT_CREATED', { user: agent, password, createdBy: officer });
    //         // pubsub.publish('MERCHANT_OFFER_CREATED', { agent });

    //         return TaskQueue.finishTask({
    //             err: 0,
    //             status: TaskQueue.STATUS.COMPLETE,
    //             task: task,
    //             message: 'Success',

    //         })

    //     } catch (err) {
    //         log.logFile('Agent', 'uploadMerchant' + moment().format('YYYY-MM-DD hh:mm:ss:SSS'), err.stack);
    //         return TaskQueue.finishTask({
    //             err: 0,
    //             status: TaskQueue.STATUS.FAIL,
    //             message: err.message,
    //             task: task
    //         })
    //     }

    // },



};

let handleBankAccountLinked = async (msg, data) => {
    try {
        let { bankAccount } = data;
        if (!bankAccount || bankAccount.client !== 'agent') return;
        let valueToSet = {
            accountName: bankAccount.accountName,
            accountNumber: bankAccount.accountNo,
            refBank: bankAccount.refBank,
            actedBy: bankAccount.statusChangedBy,
            statusChangedAt: new Date(),
            status: constant.STATUS.ACTIVE

        }

        let updated = await Agent.updateOne({ id: bankAccount.user }, valueToSet);
        let uptAuth = updated ? await Auth.update({ user: updated.id, status: constant.STATUS.PENDING, client: 'agent' }, { status: constant.STATUS.ACTIVE }) : '';
        let uptPocket = updated ? await Pocket.update({ user: updated.id, status: constant.STATUS.PENDING, client: 'agent' }, { status: constant.STATUS.ACTIVE }) : '';
        return;
    } catch (err) {
        log.logFile('Agent', 'handleBankAccountLinked', err.stack)

    }


};

