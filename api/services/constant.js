let uuid = require('uuid').v4();

module.exports = {
    INSTANCE_ID: uuid,
    DEFAULT_LANGUAGE: 'en',
    PHONE_TEST: true,
    MODE: 'system',//cronjob
    NUM_LIST_ITEM: 10,
    NOT_A_DATE: 'Invalid Date',
    DEFAULT_PASSWORD: '123456',
    DEFAULT_AGENT_PASSWORD: '082019',
    STATUS: {
        INIT: 'init',
        PENDING: 'pending',
        CANCELLED: 'cancelled',
        REFUSED: 'refused',
        DONE: 'done',
        EXPIRED: 'expired',
        FAILED: 'failed',
        ACTIVE: 'active',
        LOCKED: 'locked',
        INACTIVE: 'inactive',
        PROCESSING: 'processing',
        LOCKED_ON_DEVICE: "lockedOnDevice",
        REFUNDED: 'refunded',
        COMPLETED: 'completed',
        REVERSAL: 'reversal',
        REVERSED: 'reversed',
        NORMAL: 'normal',
        REFUND: 'refund',
        CLOSED: 'closed',
        APPROVED: 'approved',
        SUCCESS: 'success',
        DELETED: 'deleted',
        PAID: 'paid',
        REJECTED: 'rejected',
        FREEZE: 'temporarily_locked',
        SUSPEND: 'Suspend',
        CFR6: 'CFR6',
        CFR7: 'CFR7',
        GENERAL_FRAUD: "generalFraud",

    },
    TRANS_TYPE: {
        NORMAL: 'normal',
        REVERSAL: 'reversal',
        REFUND: 'refund',
        CASHBACK: 'cashback',
        GL: 'gl',
        ADJUSTMENT: 'adjustment'
    },
    KYC_TYPE: {
        NEW_NRIC: 'newNric',
        OLD_NRIC: 'oldNric',
        PASSPORT: 'passport',
        ID_CARD : 'idCard',
        ELECTION:'electoral'

    },
    LOCK_TYPE: {
        DEVICE: 'device',
        ACCOUNT: 'account',
        ACCOUNT_ON_DEVICE: 'accountOnDevice'
    },
    LANGUAGE: {
        EN: 'en',
        BURMESE: 'my',
        CHINESE: 'zh',
        VIETNAMESE: 'vn'
    },

    AUTH_METHOD: {
        PIN: 'pin',
        OTP: 'otp'
    },
    STATUS_INT: {
        ACTIVE: 1,
        INACTIVE: 0,
    },

    PRICING_TYPE: {
        FEE: 'fee',
        DISCOUNT: 'discount',
        PROMOTION: 'promotion',
        DISTRIBUTION: 'distribution',
        TAX: 'tax'
    },

    SERVICES: {
        SUBSCRIBER_WITHDRAW_AT_ATM: 'Z8A141769',
        OM_REQUEST_PAYMENTCODE: 'QBQ013922',//online merchant request payment code
        OM_REFUND: 'SNH815703', //online merchant refund a payment
    },

    TEMPLATE_IDS: {
        OTP_VERIFY_FORGOT_PASSWORD: 'Z4Q00050407527',
        OTP_VERIFY_LOGIN: '7W0103230533118',
        OTP_VERIFY_TRS: '8YI103230675825',
        OTP_VERIFY_REGISTER: '88N206648371443',

        BALANCE_UPDATED: 'CSQ00028556432',
        TRANSFERRING_REQUESTED: 'TZS103229421285',
        PAYING_MERCHANT_REQUESTED: 'P6F103230394264',
        REQUEST_CREATED: '',
        REQUEST_UPDATED: '',
        VOUCHER_UPDATED: '',

        TRANSFERRING_RECEIVED: 'UAU00029933937',

        PAYING_MERCHANT_RECEIVED: 'XWE00030361766',

        GAMECARD_RESPONDED: '4C300028636408',//notify buying gamecard is done, check in list
        TOPUP_RESPONDED: 'PLN00031162330',//notify online topup is done, check in list

        TRANSACTION_FAILED: 'FN000031156223',
        CASHOUT_AGENT: 'AB8103229290539',
        OTP_VERIFY_FORGOT_PASSWORD: 'TBQ219062836010'
    },

    COUNTRIES: {
        VN: { phone: '+84', name: 'Viet Nam' },
        US: { phone: '+1', name: 'United State' },
        MM: { phone: '95', name: 'Myanmar' },
        KH: { phone: '+855', name: 'Cambodia' },
        TH: { phone: '+66', name: 'Thailand' }
    },
    DEFAULT_PHONE: '95',
    ALLOW_FILE_UPLOAD: {
        NAME: [".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx", ".jpg", ".jpeg", ".png", ".gif", ".csv", ".pdf"],
        MIME_TYPE: ["application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/vnd.ms-excel", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/vnd.ms-powerpoint", "application/vnd.openxmlformats-officedocument.presentationml.presentation", "image/jpeg", "image/png", "image/gif", "text/csv", "application/pdf"]
    },
    TEMPLATE_FILE: {
        CUSTOMER: "https://xxxx/templates/xxxxcustomer.xlsx",
        AGENT: "https://xxxx/templates/xxx.xlsx",
        MERCHANT: "https://xxxx/templates/xxxxmerchant.xlsx"
    },
    LINK_IMAGE: 'https://xxx.amazonaws.com/',

    ENV: {
        PRO: 'production',
        LOCAL: 'local',
        UAT: 'uat',
        SIT: 'sit',
        MOCHA: 'mocha',
        DEVELOPMENT: 'development',
        DEV: 'dev',
    },

    OFFERLEVEL: {
        LEVEL1: 1,
        LEVEL2: 2
    },
    EXPORT: {
        AGENT: 'agent',
        MERCHANT: 'merchant',
        CUSTOMER: 'customer',
        OFFICER: 'officer',
    },
    EXPORT_NAME: {
        AGENT: 'Agent_List',
        MERCHANT: 'Merchant_List',
        "SUB-MERCHANT": 'Sub_Merchant_List',
        CUSTOMER: 'Customer_List',
        CORPORATE_CUSTOMER: 'Corporate_Customer_List',
        CORPORATE: 'Corporate_List',
        OFFICER: 'Officer_List',
        NOTIFICATION: 'notification',
        CASHIN_AGENT: 'CashIn_for_agent ',
        SETTLEMENT: 'Settlement',
        TRANS_REPORT: 'Report_Transaction',
        VENDING_MERCHINE_SUCCESS: 'Vending_Merchine_Success',
        VENDING_MERCHINE_REFUNDED: 'Vending_Merchine_Refunded',
        REPORT_SMS: 'Report_SMS',
        PROVINCE: 'Province_List',
        USER_DOCUMENTS: "User_Documents",
        AGGREGATOR: 'Aggregator ',
        TRANSFER_BILLER_TO_AGGREGATOR: 'Transfer from Biller to Aggregator ',
        GL_SETTLEMENT: 'GL Settlement',
        REPORT_MPU: 'Report MPU',
        REPORT_AGENT: 'The Agent List',
        REPORT_MERCHANT: 'The Merchant List',
        REPORT_CUSTOMER: 'The Customer List',
        REPORT_CORPORATE: 'The Corporate List',
        "REPORT_SUB-MERCHANT": 'The Sub-Merchant List',
        "AGENT_COMPLETE": "The Complete Agent List",
        "AGENT_FAIL": "The Failed Agent List",
        "AGENT_PENDING": "The Pending Agent List",
        "MERCHANT_COMPLETE": "The Complete Merchant List",
        "MERCHANT_FAIL": "The Failed Merchant List",
        "MERCHANT_PENDING": "The Pending Merchant List",
        "CUSTOMER_COMPLETE": "The Complete Customer List",
        "CUSTOMER_FAIL": "The Failed Customer List",
        "CUSTOMER_PENDING": "The Pending Customer List",
        "CORPORATE_COMPLETE": "The Complete Corporate List",
        "CORPORATE_FAIL": "The Failed Corporate List",
        "CORPORATE_PENDING": "The Pending Corporate List",
        CORPORATE_EXPORT_CASHCODE: 'List Cash Code',
        JOURNAL_ENTRY: "Journal Entry List",
        AGENT_DAILY_TRANSACTION_REPORT: "Agent's Daily Transaction Report",
        ALL_TRANSACTION: "Transaction Detail",
        MERCHANT_DAILY_TRANSACTION_REPORT: "Merchant's Daily Transaction Report",
        CASH_COLLECTION_REPORT: "Cash Collection Report ",
        SHWE_MFI_REPORT: "SHWE MFI Report ",
        TRANSACTION_360_REPORT: "Transaction 360 Report",
        CUSTOMER_BALANCE_REPORT: "Customer Balance Report",
        REPORT_SAVING_ACCOUNT: "Saving Account Report",
        FRAUD_RULE_EXPORT: "Fraud Rule Export",
        DAILY_BALANCE_REPORT: "Daily balance report"

    },
    EXPORT_TEMP: {
        AGENT: 'agent.xlsx',
        MERCHANT: 'merchant.xlsx',
        CUSTOMER: 'customer.xlsx',
        CORPORATE_CUSTOMER: 'corporateCustomer.xlsx',
        OFFICER: 'officer.xlsx',
        NOTIFICATION: 'notification.xlsx',
        CASHIN_AGENT: 'cashInForAgent.xlsx',
        SETTLEMENT: 'settlement.xlsx',
        TRANS_REPORT: 'transReport.xlsx',
        VENDING_MERCHINE_SUCCESS: 'vendingMerchineSuccess.xlsx',
        VENDING_MERCHINE_REFUNDED: 'vendingMerchineRefunded.xlsx',
        REPORT_SMS: 'reportSMS.xlsx',
        PROVINCE: 'province.xlsx',
        USER_DOCUMENTS: "userdocuments.xlsx",
        AGGREGATOR: 'aggregator.xlsx',
        TRANSFER_BILLER_TO_AGGREGATOR: 'transferBillerToAggregator.xlsx',
        GL_SETTLEMENT: 'glSettlement.xlsx',
        REPORT_MPU: 'reportMPU.xlsx',
        CORPORATE_EXPORT_CASHCODE: 'corporateListCashcode.xlsx',
        REPORT_SAVING_ACCOUNT: 'reportSavingAccount.xlsx'
    },
    REPORT: {
        CUSTOMER: 'customer',
        TRANSACTION: 'transactionType',
        GL: 'gl',
        ALL_TRANSACTION: 'transactionReport',
        PROFIT_LOSS_DETAIL: "Profit_Loss_Detail",
        TASKQUEUE_CUSTOMER: 'report_batch_customer',
        TASKQUEUE_AGENT: 'report_batch_agent',
        TASKQUEUE_MERCHANT: 'report_batch_merchant',
        TOWNSHIP: 'export_township'
    },
    REPORT_TEMP: {
        TRANSACTION_SUMMARY: 'transactionSummary.xlsx',
        CUSTOMER: 'reportCustomer.xlsx',
        ONBOARD_CUSTOMER: 'onboardCustomer.xlsx',
        GL: 'reportGL.xlsx',
        ALL_TRANSACTION: 'transactionReport.xlsx',
        BANK_ACCOUNT: 'reportBankAccount.xlsx',
        PROFIT_LOSS_DETAIL: "profitLossDetail.xlsx",
        TASKQUEUE_CUSTOMER: 'reportBatchCustomer.xlsx',
        TASKQUEUE_AGENT: 'reportBatchAgent.xlsx',
        TASKQUEUE_MERCHANT: 'reportBatchMerchant.xlsx',
        TOWNSHIP: 'exportTownship.xlsx',
      
        ALL_BANK_ACCOUNT: 'reportAllBankAccount.xlsx'
    },
    REPORT_NAME: {
        TRANSACTION_SUMMARY: 'Transaction_Summary',
        CUSTOMER: 'Report_Customer',
        ONBOARD_CUSTOMER: 'Report_Onboard_Customer',
        GL: 'Report_GL',
        ALL_TRANSACTION: "Transaction_Report",
        BANK_ACCOUNT: 'Report_Bank_Account',
        PROFIT_LOSS_DETAIL: "Profit_Loss_Detail",
    
        ALL_BANK_ACCOUNT: 'Report_All_Bank_Account',
    },
    IS_SYNC: {
        PENDING: 'pending',
        PROCESS: 'process',
        DONE: 'done',
        FAILED: 'failed',

    },
    CLIENT: {
        AGENT: 'agent',
        MERCHANT: 'merchant',
        CUSTOMER: 'customer',
        ATM: 'atm',
        BRANCH: 'branch',
        SUBMERCHANT: 'submerchant',
        CORPORATE: "corporate"
    },
    TYPE_DOCUMENT: {
        KYC: 'kyc',
        LOCATION: 'location',
        INFO: 'info'
    },
    STATUS_DOCUMENT: {
        APPROVED: 'approved',
        REFUSED: 'refused',
        PENDING: 'pending'
    },
    TYPE_COA: {
        ASSETS: 'assets',
        EXPENSE: 'expense',
        DEVIDENDS: 'dividends',
        LIABILITY: 'liability',
        REVENUE: 'Revenue',
        COMMON_SHARES: 'Common shares',
        RETAINED_EARNING: 'Retained earnings'
    },
    CASHCODE: {
        TRY_GENERATE: 200
    },
    LOCATION_TYPE: {
        AGENT: 'agent',
        MERCHANT: 'merchant',
        ATM: 'atm',
        BRANCH: 'branch',
        SHOP: 'shop',
    },
    API: {
        MAX_RECORDS: 50,
        MAX_RECORDS_POS: 100,
        MAX_RECORDS_AGENT: 100,
        MAX_RECORDS_CUSTOMER: 100,
        MAX_RECORDS_MERCHANT: 100,
        MAX_RECORDS_OFFICER: 100,
        MAX_DAYS_AGENT: 100,
        MAX_DAYS_CUSTOMER: 100,
        MAX_DAYS_MERCHANT: 100,
        MAX_DAYS_OFFICER: 100,
    },
    LEN_CODE: 10,
    ACTION_PRIORITY: {
        BEFORE: 'before',
        AFTER: 'after'
    },
    CHANNEL: {
        PUSH: 'push',
        MAIL: 'mail',
        SMS: 'sms'

    },
    TRANSACTION_DESIGN: {
        INIT_VERSION: {
            id: 'init', name: 'Init Version'
        },
        DEFINITION: {
            id: 'definition', name: 'Transaction Definition'

        },
        VALIDATIONS: {
            id: 'validations', name: "Transaction Validations"
        },
        FIELDS: {
            id: 'fields', name: "Transaction Fields"
        },
        INFORMATION_VERSION: {
            id: 'info', name: 'Infomation Version'
        },
        DELETE_VERSION: {
            id: 'delete', name: "Delete Version"
        },
        PUSH_BACK: {
            id: 'pushback', name: "Push Back Version"
        },
        FIELDS_BUILDER: {
            id: 'fieldsbuider', name: "Fields Builder"
        },
        ACTION_RESULT: {
            id: 'actionResult', name: "Action Result"
        }
    },
    CODE: {
        AGENT: '10',
        MERCHANT: '20'
    },
    DEFAULT_LANG: "my",
    DEFAULT_COUNTRY: "MM",
    DEFAULT_KYC: 'newNric',
    KYC_TYPE_LIST: [
        { "key": 'newNric', "name": "New NRIC" },
        { "key": 'oldNric', "name": "Old NRIC" },
        { "key": 'passport', "name": "Passport" }
    ],
    COUNTRY_CODES: [{ "Country": "Afghanistan", "Code": "AF" }, { "Country": "Albania", "Code": "AL" }, { "Country": "Algeria", "Code": "DZ" }, { "Country": "American Samoa", "Code": "AS" }, { "Country": "Andorra", "Code": "AD" }, { "Country": "Angola", "Code": "AO" }, { "Country": "Anguilla", "Code": "AI" }, { "Country": "Antarctica", "Code": "AQ" }, { "Country": "Antigua and Barbuda", "Code": "AG" }, { "Country": "Argentina", "Code": "AR" }, { "Country": "Armenia", "Code": "AM" }, { "Country": "Aruba", "Code": "AW" }, { "Country": "Australia", "Code": "AU" }, { "Country": "Austria", "Code": "AT" }, { "Country": "Azerbaijan", "Code": "AZ" }, { "Country": "Bahamas (the)", "Code": "BS" }, { "Country": "Bahrain", "Code": "BH" }, { "Country": "Bangladesh", "Code": "BD" }, { "Country": "Barbados", "Code": "BB" }, { "Country": "Belarus", "Code": "BY" }, { "Country": "Belgium", "Code": "BE" }, { "Country": "Belize", "Code": "BZ" }, { "Country": "Benin", "Code": "BJ" }, { "Country": "Bermuda", "Code": "BM" }, { "Country": "Bhutan", "Code": "BT" }, { "Country": "Bolivia (Plurinational State of)", "Code": "BO" }, { "Country": "Bonaire, Sint Eustatius and Saba", "Code": "BQ" }, { "Country": "Bosnia and Herzegovina", "Code": "BA" }, { "Country": "Botswana", "Code": "BW" }, { "Country": "Bouvet Island", "Code": "BV" }, { "Country": "Brazil", "Code": "BR" }, { "Country": "British Indian Ocean Territory (the)", "Code": "IO" }, { "Country": "Brunei Darussalam", "Code": "BN" }, { "Country": "Bulgaria", "Code": "BG" }, { "Country": "Burkina Faso", "Code": "BF" }, { "Country": "Burundi", "Code": "BI" }, { "Country": "Cabo Verde", "Code": "CV" }, { "Country": "Cambodia", "Code": "KH" }, { "Country": "Cameroon", "Code": "CM" }, { "Country": "Canada", "Code": "CA" }, { "Country": "Cayman Islands (the)", "Code": "KY" }, { "Country": "Central African Republic (the)", "Code": "CF" }, { "Country": "Chad", "Code": "TD" }, { "Country": "Chile", "Code": "CL" }, { "Country": "China", "Code": "CN" }, { "Country": "Christmas Island", "Code": "CX" }, { "Country": "Cocos (Keeling) Islands (the)", "Code": "CC" }, { "Country": "Colombia", "Code": "CO" }, { "Country": "Comoros (the)", "Code": "KM" }, { "Country": "Congo (the Democratic Republic of the)", "Code": "CD" }, { "Country": "Congo (the)", "Code": "CG" }, { "Country": "Cook Islands (the)", "Code": "CK" }, { "Country": "Costa Rica", "Code": "CR" }, { "Country": "Croatia", "Code": "HR" }, { "Country": "Cuba", "Code": "CU" }, { "Country": "Curaçao", "Code": "CW" }, { "Country": "Cyprus", "Code": "CY" }, { "Country": "Czechia", "Code": "CZ" }, { "Country": "Côte d'Ivoire", "Code": "CI" }, { "Country": "Denmark", "Code": "DK" }, { "Country": "Djibouti", "Code": "DJ" }, { "Country": "Dominica", "Code": "DM" }, { "Country": "Dominican Republic (the)", "Code": "DO" }, { "Country": "Ecuador", "Code": "EC" }, { "Country": "Egypt", "Code": "EG" }, { "Country": "El Salvador", "Code": "SV" }, { "Country": "Equatorial Guinea", "Code": "GQ" }, { "Country": "Eritrea", "Code": "ER" }, { "Country": "Estonia", "Code": "EE" }, { "Country": "Eswatini", "Code": "SZ" }, { "Country": "Ethiopia", "Code": "ET" }, { "Country": "Falkland Islands (the) [Malvinas]", "Code": "FK" }, { "Country": "Faroe Islands (the)", "Code": "FO" }, { "Country": "Fiji", "Code": "FJ" }, { "Country": "Finland", "Code": "FI" }, { "Country": "France", "Code": "FR" }, { "Country": "French Guiana", "Code": "GF" }, { "Country": "French Polynesia", "Code": "PF" }, { "Country": "French Southern Territories (the)", "Code": "TF" }, { "Country": "Gabon", "Code": "GA" }, { "Country": "Gambia (the)", "Code": "GM" }, { "Country": "Georgia", "Code": "GE" }, { "Country": "Germany", "Code": "DE" }, { "Country": "Ghana", "Code": "GH" }, { "Country": "Gibraltar", "Code": "GI" }, { "Country": "Greece", "Code": "GR" }, { "Country": "Greenland", "Code": "GL" }, { "Country": "Grenada", "Code": "GD" }, { "Country": "Guadeloupe", "Code": "GP" }, { "Country": "Guam", "Code": "GU" }, { "Country": "Guatemala", "Code": "GT" }, { "Country": "Guernsey", "Code": "GG" }, { "Country": "Guinea", "Code": "GN" }, { "Country": "Guinea-Bissau", "Code": "GW" }, { "Country": "Guyana", "Code": "GY" }, { "Country": "Haiti", "Code": "HT" }, { "Country": "Heard Island and McDonald Islands", "Code": "HM" }, { "Country": "Holy See (the)", "Code": "VA" }, { "Country": "Honduras", "Code": "HN" }, { "Country": "Hong Kong", "Code": "HK" }, { "Country": "Hungary", "Code": "HU" }, { "Country": "Iceland", "Code": "IS" }, { "Country": "India", "Code": "IN" }, { "Country": "Indonesia", "Code": "ID" }, { "Country": "Iran (Islamic Republic of)", "Code": "IR" }, { "Country": "Iraq", "Code": "IQ" }, { "Country": "Ireland", "Code": "IE" }, { "Country": "Isle of Man", "Code": "IM" }, { "Country": "Israel", "Code": "IL" }, { "Country": "Italy", "Code": "IT" }, { "Country": "Jamaica", "Code": "JM" }, { "Country": "Japan", "Code": "JP" }, { "Country": "Jersey", "Code": "JE" }, { "Country": "Jordan", "Code": "JO" }, { "Country": "Kazakhstan", "Code": "KZ" }, { "Country": "Kenya", "Code": "KE" }, { "Country": "Kiribati", "Code": "KI" }, { "Country": "Korea (the Democratic People's Republic of)", "Code": "KP" }, { "Country": "Korea (the Republic of)", "Code": "KR" }, { "Country": "Kuwait", "Code": "KW" }, { "Country": "Kyrgyzstan", "Code": "KG" }, { "Country": "Lao People's Democratic Republic (the)", "Code": "LA" }, { "Country": "Latvia", "Code": "LV" }, { "Country": "Lebanon", "Code": "LB" }, { "Country": "Lesotho", "Code": "LS" }, { "Country": "Liberia", "Code": "LR" }, { "Country": "Libya", "Code": "LY" }, { "Country": "Liechtenstein", "Code": "LI" }, { "Country": "Lithuania", "Code": "LT" }, { "Country": "Luxembourg", "Code": "LU" }, { "Country": "Macao", "Code": "MO" }, { "Country": "Madagascar", "Code": "MG" }, { "Country": "Malawi", "Code": "MW" }, { "Country": "Malaysia", "Code": "MY" }, { "Country": "Maldives", "Code": "MV" }, { "Country": "Mali", "Code": "ML" }, { "Country": "Malta", "Code": "MT" }, { "Country": "Marshall Islands (the)", "Code": "MH" }, { "Country": "Martinique", "Code": "MQ" }, { "Country": "Mauritania", "Code": "MR" }, { "Country": "Mauritius", "Code": "MU" }, { "Country": "Mayotte", "Code": "YT" }, { "Country": "Mexico", "Code": "MX" }, { "Country": "Micronesia (Federated States of)", "Code": "FM" }, { "Country": "Moldova (the Republic of)", "Code": "MD" }, { "Country": "Monaco", "Code": "MC" }, { "Country": "Mongolia", "Code": "MN" }, { "Country": "Montenegro", "Code": "ME" }, { "Country": "Montserrat", "Code": "MS" }, { "Country": "Morocco", "Code": "MA" }, { "Country": "Mozambique", "Code": "MZ" }, { "Country": "Myanmar", "Code": "MM" }, { "Country": "Namibia", "Code": "NA" }, { "Country": "Nauru", "Code": "NR" }, { "Country": "Nepal", "Code": "NP" }, { "Country": "Netherlands (the)", "Code": "NL" }, { "Country": "New Caledonia", "Code": "NC" }, { "Country": "New Zealand", "Code": "NZ" }, { "Country": "Nicaragua", "Code": "NI" }, { "Country": "Niger (the)", "Code": "NE" }, { "Country": "Nigeria", "Code": "NG" }, { "Country": "Niue", "Code": "NU" }, { "Country": "Norfolk Island", "Code": "NF" }, { "Country": "Northern Mariana Islands (the)", "Code": "MP" }, { "Country": "Norway", "Code": "NO" }, { "Country": "Oman", "Code": "OM" }, { "Country": "Pakistan", "Code": "PK" }, { "Country": "Palau", "Code": "PW" }, { "Country": "Palestine, State of", "Code": "PS" }, { "Country": "Panama", "Code": "PA" }, { "Country": "Papua New Guinea", "Code": "PG" }, { "Country": "Paraguay", "Code": "PY" }, { "Country": "Peru", "Code": "PE" }, { "Country": "Philippines (the)", "Code": "PH" }, { "Country": "Pitcairn", "Code": "PN" }, { "Country": "Poland", "Code": "PL" }, { "Country": "Portugal", "Code": "PT" }, { "Country": "Puerto Rico", "Code": "PR" }, { "Country": "Qatar", "Code": "QA" }, { "Country": "Republic of North Macedonia", "Code": "MK" }, { "Country": "Romania", "Code": "RO" }, { "Country": "Russian Federation (the)", "Code": "RU" }, { "Country": "Rwanda", "Code": "RW" }, { "Country": "Réunion", "Code": "RE" }, { "Country": "Saint Barthélemy", "Code": "BL" }, { "Country": "Saint Helena, Ascension and Tristan da Cunha", "Code": "SH" }, { "Country": "Saint Kitts and Nevis", "Code": "KN" }, { "Country": "Saint Lucia", "Code": "LC" }, { "Country": "Saint Martin (French part)", "Code": "MF" }, { "Country": "Saint Pierre and Miquelon", "Code": "PM" }, { "Country": "Saint Vincent and the Grenadines", "Code": "VC" }, { "Country": "Samoa", "Code": "WS" }, { "Country": "San Marino", "Code": "SM" }, { "Country": "Sao Tome and Principe", "Code": "ST" }, { "Country": "Saudi Arabia", "Code": "SA" }, { "Country": "Senegal", "Code": "SN" }, { "Country": "Serbia", "Code": "RS" }, { "Country": "Seychelles", "Code": "SC" }, { "Country": "Sierra Leone", "Code": "SL" }, { "Country": "Singapore", "Code": "SG" }, { "Country": "Sint Maarten (Dutch part)", "Code": "SX" }, { "Country": "Slovakia", "Code": "SK" }, { "Country": "Slovenia", "Code": "SI" }, { "Country": "Solomon Islands", "Code": "SB" }, { "Country": "Somalia", "Code": "SO" }, { "Country": "South Africa", "Code": "ZA" }, { "Country": "South Georgia and the South Sandwich Islands", "Code": "GS" }, { "Country": "South Sudan", "Code": "SS" }, { "Country": "Spain", "Code": "ES" }, { "Country": "Sri Lanka", "Code": "LK" }, { "Country": "Sudan (the)", "Code": "SD" }, { "Country": "Suriname", "Code": "SR" }, { "Country": "Svalbard and Jan Mayen", "Code": "SJ" }, { "Country": "Sweden", "Code": "SE" }, { "Country": "Switzerland", "Code": "CH" }, { "Country": "Syrian Arab Republic", "Code": "SY" }, { "Country": "Taiwan (Province of China)", "Code": "TW" }, { "Country": "Tajikistan", "Code": "TJ" }, { "Country": "Tanzania, United Republic of", "Code": "TZ" }, { "Country": "Thailand", "Code": "TH" }, { "Country": "Timor-Leste", "Code": "TL" }, { "Country": "Togo", "Code": "TG" }, { "Country": "Tokelau", "Code": "TK" }, { "Country": "Tonga", "Code": "TO" }, { "Country": "Trinidad and Tobago", "Code": "TT" }, { "Country": "Tunisia", "Code": "TN" }, { "Country": "Turkey", "Code": "TR" }, { "Country": "Turkmenistan", "Code": "TM" }, { "Country": "Turks and Caicos Islands (the)", "Code": "TC" }, { "Country": "Tuvalu", "Code": "TV" }, { "Country": "Uganda", "Code": "UG" }, { "Country": "Ukraine", "Code": "UA" }, { "Country": "United Arab Emirates (the)", "Code": "AE" }, { "Country": "United Kingdom of Great Britain and Northern Ireland (the)", "Code": "GB" }, { "Country": "United States Minor Outlying Islands (the)", "Code": "UM" }, { "Country": "United States of America (the)", "Code": "US" }, { "Country": "Uruguay", "Code": "UY" }, { "Country": "Uzbekistan", "Code": "UZ" }, { "Country": "Vanuatu", "Code": "VU" }, { "Country": "Venezuela (Bolivarian Republic of)", "Code": "VE" }, { "Country": "Viet Nam", "Code": "VN" }, { "Country": "Virgin Islands (British)", "Code": "VG" }, { "Country": "Virgin Islands (U.S.)", "Code": "VI" }, { "Country": "Wallis and Futuna", "Code": "WF" }, { "Country": "Western Sahara", "Code": "EH" }, { "Country": "Yemen", "Code": "YE" }, { "Country": "Zambia", "Code": "ZM" }, { "Country": "Zimbabwe", "Code": "ZW" }, { "Country": "Åland Islands", "Code": "AX" }],
    LIMIT_INIT_CACHE: 500,
    FORMAT_QR: {
        PAYLOAD_FORMAT_INDICATOR: '000201', //Payload Format
        POINT_METHOD_STATIC: '010211', // “11”= Static QRC (Same QR Code is shown for more than one transaction)
        POINT_METHOD_DYNAMIC: '010212',//“12” = Dynamic QRC (New QR code is shown for each transaction)
        QR_FOR_MERCHANT: '30',
        QR_FOR_AGENT: '02',
        QR_FOR_CUSTOMER: '29',
        AID: '00',
        AID_CUSTOMER: 'A000000677010111',
        AID_MERCHANT: 'A000000677010112',
        BILLER_ID: '01',
        MERCHANT_ID: '02',
        WALLET_ID: '03',
        REF2: '03',


        FORMAT_MERCHANT: '000201',
        FORMAT_AGENT: '000202',
        FORMAT_CUSTOMER: '000203',

        ACQUIRER_ID_DOMESTIC: '50', //Acquirer ID for Domestic
        GLOBAL_UUID: '00', //Globally Unique Identifier
        ACQUIRER_ID: '01', //Merchant ID and Sub Merchant ID

        ACCOUNT_INFO: '51',//Merchant Account Information for Domestic
        //GLOBAL_UUID: '00', //Globally Unique Identifier
        MERCHANT_ID_SUBMERCHANT_ID: '01', //Merchant ID and Sub Merchant ID

        MERCHANT_CATEGORY: '52',

        CURRENCY: '53', //Transaction Currency

        AMOUNT: '54', //Merchant Category Code

        COUNTRY_CODE: '58', // Country Code
        COUNTRY_CODE_THAILAND: '02TH', // Country Code

        NAME: '59',// Merchant Name

        PROVINCE: '60', //Merchant City

        ADDITIONAL_DATA: '62', // use for additional data fields
        ADDITIONAL_DATA_SHOPID: '03', // use for additional data fields
        ADDITIONAL_DATA_TERMINAL: '07', // use for additional data fields
        BILL_NUMBER: '01', // Bill Number (Invoice Number or Bill No)
        MOBILE_NUMBER: '02',
        STORE_LABEL: '03',//Store Label
        LOYALTY_NUMBER: '04',
        REFERENCE_NUMBER: '05',
        CUSTOMER_LABEL: '06',
        TERMINAL_LABEL: '07',
        PURPOSE_LABEL: '08',
        ADDITIONAL_CONSUMER_DATA: '09',
        ADDRESS: "A",
        MOBILE: 'M',
        EMAIL: "E",
        // CODE_QR: '05', // code of QR
        SERVICE_TARGET: '50',// serviceTarget
        METHOD_TYPE: '51', // for qr dynamic use manytimes
        VOUCHER_ID: '52',
        SHOP_ID: '53',


        LANGUAGE: '64', //Merchant Information - Language Template
        LANGUAGE_PREFERENCE: '0002', // Language Preference(00) + Length(02)
        MERCHANT_NAME_LANG: '01',
        MERCHANT_CITY_LANG: '02',
        CRC: '63', //Cyclic Redundancy Check (CRC)
    },
    METHOD_QR: {
        STATIC: 'static',
        DYNAMIC: 'dynamic'
    },
    QR_EXPIRY_TIME: 3,
    ACTION_HISTORY: {
        UPDATE: 'update',
        CHANGE_STATUS: 'changeStatus',
        INIT: 'init',
        DELETE: 'delete'
    },

    REQUEST_TIMEOUT: 130000,
    ROLES: {
        OWNER: 'owner',
        ADMIN: 'admin',
        SALES: 'sales'
    },
    CHANNEL_APPLICATION: {
        MOBILE: 'mobile',
        WEB: 'web',
        ADMIN: 'admin'
    },
    OTP: {
        TRY_COUNT_MAX: 3
    },
    TOKEN_EXPIRY: {
        CUSTOMER: 30,
        CUSTOMER_MOBILE: 30,
        CUSTOMER_WEB: 30,
        MERCHANT: 30,
        MERCHANT_MOBILE: 30,
        MERCHANT_WEB: 60,
        AGENT: 30,
        AGENT_MOBILE: 30,
        AGENT_WEB: 60,
        OFFICER_ADMIN: 240,
        OFFICER_WEB: 240,
        OFFICER_MOBILE: 240,
        DEFAULT: 30,
        UNIT: "minutes"
    },

    CORPORATE: {
        DIFF_TIME: 10,
        UNIT: 'minutes',
        EXPIRE_TIME: 1440
    },

    WORKFLOW: {
        CHECKER: 'checker',
        MAKER: 'maker',
        SINGLE_TYPE: 'single',
        MULTIPLE_TYPE: 'multiple',
        ACCOUNT_TYPE: {
            "approved": "Approved",
            "rejected": "Rejected",
            "cancelled": "Cancelled"
        }

    },
    METHOD: {
        "2FA": "2FA",
        "PIN": "PIN",
        "OTP": "OTP",
    },
    GLOABLE_STATUS: {
        "LIVE": "live"
    },
    CONFIG_FORMAT_CODE: {
        LEN_CUSTOMER: 18,
        PREFIX_CUSTOMER: "1",
        FEE: 10,
        LEN_DISCOUNT: 10,
        LEN_SERVICE: 10,
        LEN_TRANSACTION: 10

    },
    REGEX_RULE: {
        MAX_AGE: 100,
        MIN_AGE: 1,
        REGEX_HOUR: '^(1[0-2]|0?[1-9]):[0-5][0-9] (AM|PM)$',
        APIKEY: '^.{40,255}$'
    },
    MAX_ROWS_EXPORT: 10000,
    DIR_EXPORT: "./upload/export/",
    EXPORT_LIMIT: 500,
    IMPORT_LIMIT: 500,
    METHOD_EXPORT: {
        XLSX: "xlsx",
        CSV: "csv"
    },
    TYPE_REGISTER: {
        MANUAL: "manual",
        UPLOAD: "upload"
    },
    LIMIT_SAME_KYC: {
        CUSTOMER: 1,
        AGENT: 1,
        MERCHANT: 1,
        CORPORATE: 1,
        MAX_FIND: 100,
        SUBMERCHANT: 1
    },

    FIND_UNIQUE_KYC: {
        AGENT: false,
        MERCHANT: false,
        CUSTOMER: false,
        SUBMERCHANT: false
    },
    VALIDATE_UNIQUE_KYC: {
        AGENT: false,
        MERCHANT: false,
        CUSTOMER: false,
        SUBMERCHANT: false

    },
    BANK_CONFIGURATION: {
        CUSTOMER_MAX_BANK_ACCOUNT_LEVEL1: 0
    },
    KYC_VALUE: { 'passport': 'Passport', 'idCard': 'Citizen Card', 'electoral': 'Election' },
    CUSTOMER_HOUR: { 'customHour': 'customHour', '247': '24/7' },

    DATA_TYPE: {
        'STRING': 'string',
        'DATE': 'date',
        'DATETIME': 'datetime',
        'NUMBER': 'number',
        'BOOLEAN': 'boolean',
        'OBJECT': 'object',
        'ARRAY': 'array'
    },
    OPEN_HOURS_DEFAULT: [
        {
            "day": "Monday",
            "status": true,
            "openHours": {
                "timeFrom": "09:00 AM",
                "timeTo": "09:00 PM"
            }
        },
        {
            "day": "Tuesday",
            "status": true,
            "openHours": {
                "timeFrom": "09:00 AM",
                "timeTo": "09:00 PM"
            }
        },
        {
            "day": "Wednesday",
            "status": true,
            "openHours": {
                "timeFrom": "09:00 AM",
                "timeTo": "09:00 PM"
            }
        },
        {
            "day": "Thursday",
            "status": true,
            "openHours": {
                "timeFrom": "09:00 AM",
                "timeTo": "09:00 PM"
            }
        },
        {
            "day": "Friday",
            "status": true,
            "openHours": {
                "timeFrom": "09:00 AM",
                "timeTo": "09:00 PM"
            }
        },
        {
            "day": "Saturday",
            "status": false,
            "openHours": {
                "timeFrom": "-",
                "timeTo": "-"
            }
        },
        {
            "day": "Sunday",
            "status": false,
            "openHours": {
                "timeFrom": "-",
                "timeTo": "-"
            }
        }
    ]






};
