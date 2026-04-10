/**
 * BankAccount luu tai khoan bank duocj link boi user
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

let moment = require('moment');
let ObjectId = require('mongodb').ObjectId;

module.exports = {
    // triggerAction: ['history'],//history',
    STATUS: {
        PENDING: 'pending',
        LINKED: 'linked',
        DELETED: 'deleted',
        TIMEOUT: 'timeout',
        EXPIRED: 'expired',
        INIT: 'init'

    },
    STATE: {
        ACTIVE: 'active',
        INACTIVE: 'inactive'
    },
    PUBLIC_FIELDS: ['id', 'user', 'accountName', 'client', 'accountNoShowed', 'refBank', 'status', 'transRef', 'status'],
    attributes: {
        user: { type: 'string', required: true }, //id of user
        client: { type: 'string', required: true },

        accountName: { type: 'string', defaultsTo: '', allowNull: true },
        /**
         * encrypted
         */
        accountNo: { type: 'string', required: true },// encrypt
        accountRefId: { type: 'string', required: false },// encrypt
        accountNoShowed: { type: 'string', allowNull: true },// xxxxxxx1234
        refBank: { type: 'string', required: false },//id of bank

        transRef: { type: 'string', allowNull: true },//id of transtrail

        amount: { type: 'number', defaultsTo: 0, columnType: 'integer' },// so tien random bank gui toi tai khoan, user can xac minh so tien nay de hoan tat link bank account
        bankaccount: { type: 'string' },
        fromDate: { type: 'ref', columnType: 'datetime' },
        toDate: { type: 'ref', columnType: 'datetime' },
        state: { type: 'string', isIn: ['active', 'inactive'], defaultsTo: 'inactive' },
        expiredOTP: { type: 'ref', columnType: 'datetime' },
        status: { type: 'string', isIn: ['pending', 'linked', 'deleted', 'timeout', 'expired', 'init'], defaultsTo: 'pending' },
        statusChangedAt: { type: 'ref', columnType: 'datetime' },
        statusChangedBy: { type: 'json' },
        linkedDate: { type: 'ref', columnType: 'datetime' },

        checksum: { type: 'string', required: true },
      
    },


    taskCheckLinkingTimeout: () => {
        return new Promise((resolve, reject) => {
            BankAccount.update({
                status: 'pending',
                createdAt: { '<=': moment().startOf('date').diff(Config.data.BANK.subConfigs.LINKING_EXPIRY.value, 'date').toDate() }
            }, { status: 'timeout', statusChangedAt: new Date(), statusChangedBy: { id: 'system' } }).then(rs => {
                resolve()
            }, err => {
                reject(err);
            })
        })
    },
    /**
           * @author  Dev03
           * @function: update status of bank account expired.  (12/12/2019)
           *
       */

    updateBankAccountExpired: async () => {
        console.log('updateBankAccountExpired')
        try {
            await BankAccount.update({
                where: {
                    expiredOTP: { '<': new Date() },
                    status: BankAccount.STATUS.PENDING
                }
            }, {
                status: BankAccount.STATUS.EXPIRED
            })
            return true;
        } catch (err) {
            log.logFile('BankAccount', 'updateBankAccountExpired', err.stack);
            return false;

        }

    },

    /**
     * @dubang 02032021
     * subcriber event cronjob with message queue
     */
    updateBankAccountExpiredImpl: async () => {
        console.log('updateBankAccountExpired')
        try {
            await BankAccount.update({
                where: {
                    expiredOTP: { '<': new Date() },
                    status: BankAccount.STATUS.PENDING
                }
            }, {
                status: BankAccount.STATUS.EXPIRED
            })
            return true;
        } catch (err) {
            log.logFile('BankAccount', 'updateBankAccountExpired', err.stack);
            return false;

        }

    },
    handleUserCreated: async function (user, client) {
        try {
            if (user && user.accountName && user.accountNumber && user.refBank) {
                // let lastFourAccNo = await user.accountNumber.substring(user.accountNumber.length - 4, merchant.accountNumber.length);
                let checkConfig = Config.data.BANK_CONFIGURATION && Config.data.BANK_CONFIGURATION.subConfigs[`${client.toUpperCase()}_HAVE_LINK_BANK_ACCOUNT`] ? Config.data.BANK_CONFIGURATION.subConfigs[`${client.toUpperCase()}_HAVE_LINK_BANK_ACCOUNT`].value : false;

                let bankAccount = {
                    user: user.id, //id user
                    client: client,
                    accountName: user.accountName,
                    accountNo: crypto.encrypt(user.accountNumber),// encrypt
                    accountNoShowed: bank.simplifyBankAccountNo(user.accountNumber),
                    refBank: user.refBank,//id of bank
                    status: checkConfig ? BankAccount.STATUS.INIT : BankAccount.STATUS.LINKED,
                    state: checkConfig ? BankAccount.STATE.INACTIVE : BankAccount.STATE.ACTIVE
                }
                bankAccount.checksum = crypto.GenerateSignature({ input: BankAccount.getChecksumData(bankAccount), key: configEnv.RSA_CHECKSUM_KEY });
                await BankAccount.create(bankAccount);
            }
            return true;
        } catch (err) {
            log.logFile('BankAccount', 'handleUserCreated', err.stack);
            return false;

        }

    },

    handleLinkedSuccessful: async (opts) => {
        try {
            let { bankAccountId, accountName, refBank } = opts;
            if (!bankAccountId) return respCode.INVALID_PARAMS;

            let bankAccount = BankAccount.findOne({ id: bankAccountId, status: 'pending' });
            if (!bankAccount) return respCode.NOT_FOUND;

            let valueToSet = { status: 'linked', state: 'active', refBank, accountName }
            valueToSet.checksum = crypto.GenerateSignature({ input: BankAccount.getChecksumData({ ...bankAccount, ...valueToSet }), key: configEnv.RSA_CHECKSUM_KEY });

            await BankAccount.updateOne({ id: bankAccountId }).set(valueToSet);

            return { err: 0, message: 'Success' }
        } catch (e) {
            log.logFile('BankAccount', 'handleLinkedSuccessful', 'error', { stack: e.stack, message: e.message });
            return respCode.INTERNAL_SERVER_ERROR;
        }
    },

    getChecksumData: (bankAccount = {}) => {
        return bankAccount.user + '-' +
            bankAccount.client + '-' +
            bankAccount.accountNo + '-' +
            bankAccount.refBank + '-' +
            (bankAccount.status || 'pending') + '-' +
            (bankAccount.state || 'inactive');

    },
    isValidBankAccount: (bankAccount = {}) => {
        let checksum = crypto.GenerateSignature({ input: BankAccount.getChecksumData(bankAccount), key: configEnv.RSA_CHECKSUM_KEY });
        return checksum == bankAccount.checksum;
    },
    initChecksumForExisted: async () => {
        try {
            const limitRecord = 500;
            let skip = 0;

            while (true) {
                const bankaccounts = await BankAccount.find({ where: { or: [{ checksum: '' }, { checksum: null }] } }).skip(skip).limit(limitRecord);

                bankaccounts.forEach(bankaccount => {
                    eventStream.publishEvent(eventStream.EVENT_TYPE.PARALLEL, {
                        className: 'bankaccount',
                        funcName: 'initChecksum',
                        metadata: { bankaccount: bankaccount }
                    });
                })

                skip += bankaccounts.length;
                if (bankaccounts.length < limitRecord) break;
            }

            console.log('bankaccount-initChecksumForExisted finished')
        } catch (e) { }
    },
    initChecksum: async (meta) => {
        try {
            let { bankaccount } = meta;
            if (!bankaccount) return;

            let checksum = crypto.GenerateSignature({ input: BankAccount.getChecksumData(bankaccount), key: configEnv.RSA_CHECKSUM_KEY });
            return await BankAccount.getDatastore().manager.collection(BankAccount.tableName).updateOne({ _id: ObjectId(bankaccount.id) }, { $set: { checksum, updatedAt: new Date() } });
        } catch (e) {
            console.log('bankaccount - initChecksum error ', e.message);
        }
    },

    bootstrap: () => {
        pubsub.subscribe('TRANSACTION_INITIATED', handleTransactionInit);
        pubsub.subscribe('TRANSACTION_SUCCESS', handleTransactionSuccess);
        // pubsub.subscribe('AGENT_CREATED', handleAgentCreated);
        // pubsub.subscribe('MERCHANT_CREATED', handleMerchantCreated);

        addMappingFunctions();
    },
    linkBankAccount: async opts => {
        opts = common.convertToNestedFromFlat(opts);
        try {
            let { SENDERCLIENT, USERID, SENDERPHONE, ACCOUNTNO, processedBy, SERVICEID } = opts;
            const USERDATA = await sails.models[SENDERCLIENT].findOne({ phone: SENDERPHONE, status: { '!=': [constant.STATUS.CLOSED, constant.STATUS.LOCKED, constant.STATUS.INIT] } });
            if (!USERDATA) return { status: 9090, err: 9090, message: '' };
            opts.USERDATA = USERDATA;
            if (opts.enquiry) return initBank(opts);
            else {
                let fieldConfig = await TransField.findOne({ service: SERVICEID, fieldName: 'ACCOUNTNO' });
                let updated = await BankAccount.update({
                    user: USERDATA.id, //id user
                    client: SENDERCLIENT

                }, {
                    state: BankAccount.STATE.INACTIVE
                })
                let bankAccountLinked = await BankAccount.update({
                    user: USERDATA.id, //id user
                    client: SENDERCLIENT,
                    accountNo: fieldConfig.needSecured ? ACCOUNTNO : crypto.encrypt(ACCOUNTNO),
                    status: BankAccount.STATUS.PENDING
                }, {
                    status: BankAccount.STATUS.LINKED,
                    state: BankAccount.STATE.ACTIVE,
                    statusChangedBy: processedBy,
                    linkedDate: new Date()
                });
                await BankAccount.updateOne({ id: bankAccountLinked[0].id }).set({ checksum: crypto.GenerateSignature({ input: BankAccount.getChecksumData(bankAccountLinked[0]), key: configEnv.RSA_CHECKSUM_KEY }) })
                pubsub.publish('BANK_ACCOUNT_LINK', { bankAccount: bankAccountLinked[0] })
                return { ...bankAccountLinked, status: 0, err: 0, message: '' };
            }
        } catch (error) {
            return { status: 9087, err: 9087 };
        }
    },
    moveMoneyToBank: async opts => {
        try {
            let { BANKACCOUNTID, URL_TRANSFER } = opts;
            let userBankAccount = await BankAccount.findOne({ id: BANKACCOUNTID });
            if (!userBankAccount) return { err: 8080 };
            let bankAccount = await Bank.findOne({ id: userBankAccount.refBank, status: 'active' });
            if (!bankAccount) return { err: 8081 };
            let param = {
                ...opts,
                USERBANKACCNO: crypto.decrypt(userBankAccount.accountNo),
                BANKACCNO: crypto.decrypt(bankAccount.trustAccountNumber)
            }
            return await restApi.request(URL_TRANSFER, null, param);

        } catch (error) {
            return { err: 9001, message: 'internal error' }
        }
    },
    moveMoneyFromBank: async opts => {
        try {
            let { BANKACCOUNTID, URL_TRANSFER } = opts;
            let userBankAccount = await BankAccount.findOne({ id: BANKACCOUNTID });
            if (!userBankAccount) return { err: 8080 };
            let bankAccount = await Bank.findOne({ id: userBankAccount.refBank, status: 'active' });
            if (!bankAccount) return { err: 8081 };
            let param = {
                ...opts,
                USERBANKACCNO: crypto.decrypt(userBankAccount.accountNo),
                BANKACCNO: crypto.decrypt(bankAccount.trustAccountNumber)
            }
            return await restApi.request(URL_TRANSFER, null, param);

        } catch (error) {
            return { err: 9001, message: 'internal error' }
        }
    }
};

let addMappingFunctions = () => {
    expression.addFunction('getLinkBankAmount', BANKFUNC.getLinkBankAmount)
    expression.addFunction('getLinkBankDesc', BANKFUNC.getLinkBankDesc)
    expression.addFunction('mapUserBankAccount', BANKFUNC.mapUserBankAccount)
    expression.addFunction('getUserAccountName', BANKFUNC.getUserAccountName)
    expression.addFunction('getOperationAccountName', BANKFUNC.getOperationAccountName)
    expression.addFunction('getLinkBankOperationAccount', BANKFUNC.getLinkBankOperationAccount)
}
/**
      * @author  Dev01
      * @function: handleTransactionInit
      * @creator  : Dev01: init function
      * @editor1 : Dev02: 1/2/2020 (changed: check Service link bank )
      * @editor1 : Dev03: 14/03/2020 (changed: check with status is init in the case upload agent and require link bank account )

   */

let handleTransactionInit = async function (msg, data) {
    let { transTrail } = data;

    let service = await Service.findOne({ id: transTrail.outputMessage.SERVICEID });
    if (service && (service.action == Service.ACTIONS.LINKBANKACC)) {
        let userData = await sails.models[transTrail.outputMessage.TRANSBODY.SENDERCLIENT].findOne({ phone: transTrail.outputMessage.TRANSBODY.SENDERPHONE, status: { '!=': [constant.STATUS.CLOSED, constant.STATUS.LOCKED, constant.STATUS.INIT] } });
        if (!userData)
            return
        let fieldConfig = await TransField.findOne({ service: transTrail.outputMessage.SERVICEID, fieldName: 'ACCOUNTNO' });
        // if link again  bank account with the account expired. change status is deleted
        let updateBankAccount = await BankAccount.update({
            where: {
                user: userData.id,
                // accountNo: [transTrail.outputMessage.TRANSBODY.ACCOUNTNO, crypto.encrypt(transTrail.outputMessage.TRANSBODY.ACCOUNTNO)],
                accountNo: fieldConfig.needSecured ? transTrail.outputMessage.TRANSBODY.ACCOUNTNO : crypto.encrypt(transTrail.outputMessage.TRANSBODY.ACCOUNTNO),
                or: [{
                    status: BankAccount.STATUS.EXPIRED
                },
                {
                    status: BankAccount.STATUS.PENDING
                }]

            }
        }, { status: BankAccount.STATUS.DELETED });
        // check with the case bankaccount is init
        let updateInitBank = await BankAccount.update({
            where: {
                user: userData.id,
                // accountNo: [transTrail.outputMessage.TRANSBODY.ACCOUNTNO, crypto.encrypt(transTrail.outputMessage.TRANSBODY.ACCOUNTNO)],
                accountNo: fieldConfig.needSecured ? transTrail.outputMessage.TRANSBODY.ACCOUNTNO : crypto.encrypt(transTrail.outputMessage.TRANSBODY.ACCOUNTNO),
                status: BankAccount.STATUS.INIT
            }
        },
            {
                status: BankAccount.STATUS.PENDING, transRef: transTrail.outputMessage.TRANSBODY.TRANSREFID,
                amount: JSON.parse(crypto.decrypt(transTrail.transStepLog['1'].validateServiceAction.billerEnquiry.request.requestParams)).amount,// so tien random bank gui toi tai khoan, user can xac minh so tien nay de hoan tat link bank account
                expiredOTP: moment().add(Config.data.BANK_CONFIGURATION.subConfigs.EXPIRED_TIME.value, 'minutes').toDate()
            })
        if (!updateInitBank.length) {
            let bankAccount = {
                user: userData.id, //id user
                client: transTrail.outputMessage.TRANSBODY.SENDERCLIENT,

                accountName: transTrail.outputMessage.TRANSBODY.ACCOUNTNAME,
                accountNo: fieldConfig.needSecured ? transTrail.outputMessage.TRANSBODY.ACCOUNTNO : crypto.encrypt(transTrail.outputMessage.TRANSBODY.ACCOUNTNO),
                accountNoShowed: bank.simplifyBankAccountNo(fieldConfig.needSecured ? crypto.decrypt(transTrail.outputMessage.TRANSBODY.ACCOUNTNO) : transTrail.outputMessage.TRANSBODY.ACCOUNTNO),
                refBank: transTrail.outputMessage.TRANSBODY.BANKREFID,//id of bank

                transRef: transTrail.outputMessage.TRANSBODY.TRANSREFID,

                amount: JSON.parse(crypto.decrypt(transTrail.transStepLog['1'].validateServiceAction.billerEnquiry.request.requestParams)).amount,// so tien random bank gui toi tai khoan, user can xac minh so tien nay de hoan tat link bank account
                expiredOTP: moment().add(Config.data.BANK_CONFIGURATION.subConfigs.EXPIRED_TIME.value, 'minutes').toDate()
            }
            bankAccount.checksum = crypto.GenerateSignature({ input: BankAccount.getChecksumData(bankAccount), key: configEnv.RSA_CHECKSUM_KEY });
            await BankAccount.create(bankAccount);
        }

    } else {
        return
    }

}

/**
      * @author  Dev01
      * @function: handleTransactionSuccess
      * @creator  : Dev01: init function
      * @editor1 : Dev02: 1/2/2020 (changed: check Service link bank )

   */
let handleTransactionSuccess = async function (msg, data) {
    let { transaction } = data;

    let service = await Service.findOne({ id: transaction.service });
    // if (service && (service.code === 'UZZ388187' || service.code === 'NZTe72wQB')) {
    if (service && (service.action == Service.ACTIONS.LINKBANKACC)) {
        let transTrail = await TransactionTrail.findOne({ id: transaction.transRefId });
        let userData = await sails.models[transTrail.outputMessage.TRANSBODY.SENDERCLIENT].findOne({ phone: transTrail.outputMessage.TRANSBODY.SENDERPHONE, status: constant.STATUS.ACTIVE });
        let updated = await BankAccount.update({
            user: userData.id, //id user
            client: transTrail.outputMessage.TRANSBODY.SENDERCLIENT,

        }, {
            state: BankAccount.STATE.INACTIVE
        })
        let bankAccountLinked = await BankAccount.update({
            user: userData.id, //id user
            client: transTrail.outputMessage.TRANSBODY.SENDERCLIENT,
            accountNo: transTrail.outputMessage.TRANSBODY.ACCOUNTNO,
            status: BankAccount.STATUS.PENDING
        }, {
            status: BankAccount.STATUS.LINKED,
            state: BankAccount.STATE.ACTIVE,
            statusChangedBy: transaction.processedBy,
            linkedDate: new Date()
        });
        await BankAccount.updateOne({ id: bankAccountLinked[0].id }).set({ checksum: crypto.GenerateSignature({ input: BankAccount.getChecksumData(bankAccountLinked[0]), key: configEnv.RSA_CHECKSUM_KEY }) })
        pubsub.publish('BANK_ACCOUNT_LINK', { bankAccount: bankAccountLinked[0] })
    } else {
        return;
    }
}



let BANKFUNC = {
    mapUserBankAccount: async function (SERVICEID, ACCOUNTNO) {
        let transField = await TransField.findOne({ service: SERVICEID, fieldName: 'ACCOUNTNO' });
        if (!!transField && transField.needSecured == true)
            ACCOUNTNO = crypto.decrypt(ACCOUNTNO);
        return ACCOUNTNO;
    },
    /**
     * step 1 reu
     * @param ACCOUNTNO
     * @returns {Promise<number|*>}
     */
    getUserAccountName: async function (SERVICEID, ACCOUNTNO, ACCOUNTNAME) {
        let transField = await TransField.findOne({ service: SERVICEID, fieldName: 'ACCOUNTNO' });
        if (!!transField && transField.needSecured == true)
            return ACCOUNTNAME;
    },

    // Edit by Dev03 20/10/2019 
    getLinkBankAmount: async function (ACCOUNTNO, USERID) {
        if (!ACCOUNTNO || !USERID) {
            return 1;
        }
        let bankAccount = await BankAccount.find({ accountNo: ACCOUNTNO, user: USERID, status: { "!=": [BankAccount.STATUS.DELETED, BankAccount.STATUS.TIMEOUT] } }).sort('id desc').limit(1);
        if (!bankAccount || bankAccount.length == 0) {
            //case request link bank account, system generate amount to transfer to user bank account
            try {
                return Config.data.BANK_CONFIGURATION.subConfigs.AMOUNT.value
            } catch (e) {
                return 1;
            }
        } else {
            //bank account is verified, need to perform refund
            return bankAccount[0].amount;
        }
    },

    getLinkBankDesc: async function (TRANSREFID) {
        let otps = auth.generateOtp();

        let transTrail = await TransactionTrail.findOne({ id: TRANSREFID });
        let opts = {
            otp: crypto.encrypt(otps),
            phone: transTrail.outputMessage.TRANSBODY.SENDERPHONE,
            client: { code: transTrail.outputMessage.TRANSBODY.SENDERCLIENT },
            expired: moment().add(Config.data.BANK_CONFIGURATION.subConfigs.EXPIRED_TIME.value, 'minutes').toDate(),
            deviceId: transTrail.outputMessage.TRANSBODY.DEVICEID,
            type: OTP.TYPE.BANK_CONFIGURATION,
            meta: TRANSREFID
        }

        let otp = await OTP.createOtp(opts);

        let desc = Config.data.BANK_CONFIGURATION.subConfigs.DESC.value;
        desc = common.replaceVariable(desc, { value: otps });

        return desc;
    },

    getLinkBankOperationAccount: async function (BANKREFID) {
        let bank = await Bank.findOne({ id: BANKREFID, status: 'active', isDeleted: { '!=': true } });
        if (!bank)
            return null;
        return crypto.decrypt(bank.operationAccountNumber);
    },

    getOperationAccountName: async function (BANKREFID) {
        let bank = await Bank.findOne({ id: BANKREFID, status: 'active', isDeleted: { '!=': true } });
        if (!bank)
            return null;
        return bank.operationAccountName;
    },

}
const initBank = async (param) => {
    let { SENDERCLIENT, SERVICEID, ACCOUNTNO, USERID, TRANSREFID, BANKREFID, BANKINFO, ACCOUNTNAME, USERDATA } = param;
    BANKINFO = BANKINFO ? crypto.decrypt(BANKINFO) : {};
    try {
        BANKINFO = JSON.parse(BANKINFO);
    } catch (error) {
        BANKINFO = BANKINFO;
    }
    let fieldConfig = await TransField.findOne({ service: SERVICEID, fieldName: 'ACCOUNTNO' });
    // if link again  bank account with the account expired. change status is deleted
    let updateBankAccount = await BankAccount.update({
        where: {
            user: USERDATA.id,
            accountNo: fieldConfig.needSecured ? ACCOUNTNO : crypto.encrypt(ACCOUNTNO),
            or: [{
                status: BankAccount.STATUS.EXPIRED
            },
            {
                status: BankAccount.STATUS.PENDING
            }]
        }
    }, { status: BankAccount.STATUS.DELETED });
    // check with the case bankaccount is init
    let updateInitBank = await BankAccount.update({
        where: {
            user: USERDATA.id,
            accountNo: fieldConfig.needSecured ? ACCOUNTNO : crypto.encrypt(ACCOUNTNO),
            status: BankAccount.STATUS.INIT
        }
    },
        {
            status: BankAccount.STATUS.PENDING, transRef: TRANSREFID,
            amount: BANKINFO.CurrentBalance,// so tien random bank gui toi tai khoan, user can xac minh so tien nay de hoan tat link bank account
            expiredOTP: moment().add(Config.data.BANK_CONFIGURATION.subConfigs.EXPIRED_TIME.value, 'minutes').toDate()
        })
    if (!updateInitBank.length) {
        let bankAccount = {
            user: USERDATA.id, //id user
            client: SENDERCLIENT,

            accountName: ACCOUNTNAME,
            accountNo: fieldConfig.needSecured ? ACCOUNTNO : crypto.encrypt(ACCOUNTNO),
            accountNoShowed: bank.simplifyBankAccountNo(fieldConfig.needSecured ? crypto.decrypt(ACCOUNTNO) : ACCOUNTNO),
            refBank: BANKREFID,//id of bank

            transRef: TRANSREFID,

            amount: BANKINFO?.bankDetail?.CurrentBalance,// so tien random bank gui toi tai khoan, user can xac minh so tien nay de hoan tat link bank account
            expiredOTP: moment().add(Config.data.BANK_CONFIGURATION.subConfigs.EXPIRED_TIME.value, 'minutes').toDate()
        }
        bankAccount.checksum = crypto.GenerateSignature({ input: BankAccount.getChecksumData(bankAccount), key: configEnv.RSA_CHECKSUM_KEY });
        await BankAccount.create(bankAccount);
        return { ...bankAccount, status: 0, err: 0, message: '' };

    }
    return { ...updateInitBank, status: 0, err: 0, message: '' };
}


