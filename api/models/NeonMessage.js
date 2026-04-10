/**
 * NeonMessage.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

const moment = require('moment');
let apm = require('../../apmHelper');
const { ObjectId } = require("mongodb");

module.exports = {
    attributes: {
        USERID: { type: 'string' }, //user gui token len thuc hien giao dich ???
        CLIENT: { type: 'string' },
        OFFERID: { type: 'string' },
        SERVICEID: { type: 'string' },
        TRANSREFID: { type: 'string' },
        SENDERID: { type: 'string' }, //pocketId
        RECEIVERID: { type: 'string' }, //pocketId
        CURRENCY: { type: 'string' },
        DESC: { type: 'string' },
        STATUS: { type: 'string' }

    },
    /**
          * @author  Dev01
          * @function: BuildMessage
          * @creator  : Dev02: init function
          * @editor1 : Dev02: add IP to TRANSBODY (22/1/2020)
          *  @editor2  : Dev02: check UserId when client=='bank' (26/3/2020)
      */

    BuildMessage: async function (transInput) {
        let transTrail = null;
        if (transInput.TRANSTEP === 1) {
            transTrail = await TransactionTrail.init(transInput);
            if (!transTrail) return null;
        } else {
            try {
                transTrail = await TransactionTrail.findOne({ id: transInput.TRANSREFID, status: 'pending' });
            } catch (e) {
                //transInput.TRANSREFID is not valid ObjectId
                sails.log(e);
            }
            //console.log('check status: ', transTrail);
            if (!transTrail || transTrail.outputMessage.DEVICEID != transInput.DEVICEID) return null;
            //transTrail.inputMessage = Object.assign(transTrail.inputMessage, transInput);
        }

        apm.setLabel('serviceName', transTrail.serviceName);

        transTrail.transStep = transInput.TRANSTEP;
        transTrail.outputMessage.USERID = transInput.dataObject.user.client == 'bank' ? transTrail.outputMessage.USERID : transInput.USERID;
        transTrail.outputMessage.TRANSBODY.USERID = transInput.dataObject.user.client == 'bank' ? transTrail.outputMessage.USERID : transInput.USERID;
        transTrail.outputMessage.TRANSBODY.IP = transInput.ip ? transInput.ip : '';
        transTrail.outputMessage.TRANSBODY.LAT = transInput.LAT ? transInput.LAT : 0;
        transTrail.outputMessage.TRANSBODY.LONG = transInput.LONG ? transInput.LONG : 0;
        transTrail.transStepLog[`${transInput.TRANSTEP}`].timestamp = new Date().toISOString();
        transTrail.processedBy = transInput.dataObject.user;

        return (await TransactionTrail.updateOne({ id: transTrail.id }, {
            outputMessage: transTrail.outputMessage,
            transStep: transInput.TRANSTEP, transStepLog: transTrail.transStepLog,
            processedBy: transInput.dataObject.user
        }));
    },

    /****
       * @author  Dev02
       * @function: BuildFormatTransTrail
       * @creator  :Dev02: init function(03/07/2020)
    */

    BuildFormatTransTrail: async function (transInput) {
        transInput.TRANSTEP = 1;
        let transTrail = await TransactionTrail.initFormatData(transInput);
        transTrail.transStep = transInput.TRANSTEP;
        transTrail.outputMessage.USERID = transInput.dataObject.user.client == 'bank' ? transTrail.outputMessage.USERID : transInput.USERID;
        transTrail.outputMessage.TRANSBODY.USERID = transInput.dataObject.user.client == 'bank' ? transTrail.outputMessage.USERID : transInput.USERID;
        transTrail.outputMessage.TRANSBODY.IP = transInput.ip ? transInput.ip : '';
        transTrail.transStepLog = {
            "1": {}
        };
        transTrail.transStepLog[`${transInput.TRANSTEP}`].timestamp = new Date().toISOString();
        transTrail.processedBy = transInput.dataObject.user;

        return transTrail;
    },



    routeProcess: async function (transInput) {
        switch (transInput.MessageType) {
            case 'FO': //transaction
                switch (transInput.TRANSTEP) {
                    case 1:
                        return processRequestStep(transInput);
                    case 2:
                        return processConfirmStep(transInput);
                    case 3:
                        return processVerifyStep(transInput);
                    default:
                        break;
                }
                break;

            case 'BO': //back office, only query data, no transaction
                return processRequestWithoutConfirmation(transInput);
            // return { errorCode: 7009, errorMsg: 'Message Type have not been implemented yet' };

            default:
                return { errorCode: 7008, errorMsg: 'Wrong Message Type: ' + transInput.MessageType }
        }
    },

    /****
           * @author  Dev02
           * @function: processEnquiryStep (use for enquiry transaction not stored transtrail)
           * @creator  :Dev02: init function(03/07/2020)

        */

    processEnquiryStep: async function (transInput) {
        let span = apm.startSpan('Build Message', 'processRequestStep');
        let transTrail = await NeonMessage.BuildFormatTransTrail(transInput);
        if (span !== null) span.end();
        if (!transTrail)
            return { errorCode: 7001, errorMsg: 'Invalid Parameter' };

        span = apm.startSpan('Validate Transaction Fields', 'processRequestStep');
        transTrail = await TransField.validateFieldsBasic(transTrail);
        if (span !== null) span.end();
        if (transTrail.status === TransactionTrail.STATUS.FAILED) {
            return { errorCode: transTrail.errorCode, errorMsg: transTrail.errorMsg };
        }

        span = apm.startSpan('Validate Service Action', 'processRequestStep');
        // transTrail = await Biller.validateFields(transTrail);
        transTrail = await Service.validateActionBasic(transTrail);
        if (span !== null) span.end();
        if (transTrail.status === TransactionTrail.STATUS.FAILED) {
            return { errorCode: transTrail.errorCode, errorMsg: transTrail.errorMsg };
        }

        span = apm.startSpan('Calculate Fee', 'processRequestStep');
        transTrail = await ServiceConfig.FeeCalculate(transTrail);
        if (span !== null) span.end();
        if (transTrail.status === TransactionTrail.STATUS.FAILED) {
            return { errorCode: transTrail.errorCode, errorMsg: transTrail.errorMsg };
        }

        span = apm.startSpan('Calculate Discount', 'processRequestStep');
        transTrail = await ServiceConfig.DiscountCalculate(transTrail);
        if (span !== null) span.end();
        if (transTrail.status === TransactionTrail.STATUS.FAILED) {
            return { errorCode: transTrail.errorCode, errorMsg: transTrail.errorMsg };
        }

        span = apm.startSpan('Validate Transaction', 'processRequestStep');
        transTrail = await TransValidation.validateTransactionBasic(transTrail);
        if (span !== null) span.end();
        if (transTrail.status === TransactionTrail.STATUS.FAILED) {
            return { errorCode: transTrail.errorCode, errorMsg: transTrail.errorMsg };
        }

        if (span !== null) span.end();
        let fees = [];
        transTrail.outputMessage.FEECALCULATING.forEach(fee => {
            fees.push({ name: fee.name, value: { debit: fee.debit, credit: fee.credit } })
        });

        let discounts = [];
        transTrail.outputMessage.DISCOUNTCALCULATING.forEach(discount => {
            // discounts.push({ name: discount.name, value: discount.discountValue })
            discounts.push({ name: discount.name, title: discount.title, value: { debit: discount.debit, credit: discount.credit } })
        });


        // let serviceActionLog = transTrail.transStepLog[`${transTrail.transStep}`].validateServiceAction;
        // if (!serviceActionLog || serviceActionLog.action !== Service.ACTIONS.GENPAYMENTCODE)
        //     pubsub.publish('TRANSACTION_INITIATED', { transTrail: transTrail });

        let result = {
            errorCode: 0, errorMsg: '',
            amount: transTrail.outputMessage.AMOUNT, totalAmount: transTrail.outputMessage.TOTALAMOUNT,
            transRefId: transTrail.id,
            totalFee: transTrail.outputMessage.DEBITFEE, fees: fees,
            totalDiscount: transTrail.outputMessage.DEBITDISCOUNT, discounts: discounts,
            debitFee: transTrail.outputMessage.DEBITFEE, creditFee: transTrail.outputMessage.CREDITFEE,
            creditDiscount: transTrail.outputMessage.CREDITDISCOUNT, debitDiscount: transTrail.outputMessage.DEBITDISCOUNT
        };
        try {
            if (transTrail.transStepLog['1'].validateServiceAction && transTrail.transStepLog['1'].validateServiceAction.billerEnquiry) {
                result.paymentDetail = transTrail.transStepLog['1'].validateServiceAction.billerEnquiry.detail;
                // result.paymentDetail = Object.assign({}, result.paymentDetail, { TOTALAMOUNT: result.TOTALAMOUNT || 0, TOTALFEE: result.TOTALFEE || 0, TOTALDISCOUNT: result.TOTALDISCOUNT || 0, DISCOUNTS: result.DISCOUNTS || 0, TOTALEND: Number(result.TOTALAMOUNT || 0) + Number(result.TOTALFEE || 0) - Number(result.TOTALDISCOUNT || 0) });
                result.paymentDetail = Object.assign({}, result.paymentDetail, { totalAmount: result.totalAmount || 0, totalFee: result.totalFee || 0, totalDiscount: result.totalDiscount || 0, discounts: result.discounts || 0, totalEnd: Number(result.totalAmount || 0) + Number(result.totalFee || 0) - Number(result.totalDiscount || 0) });
            }

        } catch (e) {
            sails.log(e.stack);
            log.logFile('NeonMessage', 'processRequestStep', err.stack)

        }


        return result;
    }


};

let processRequestWithoutConfirmation = async function (transInput) {
    let span = apm.startSpan('Build Message', 'processRequestStep');
    let transTrail = await NeonMessage.BuildFormatTransTrail(transInput);
    if (span !== null) span.end();
    if (!transTrail)
        return { errorCode: 7001, errorMsg: 'Invalid Parameter' };

    span = apm.startSpan('Validate Transaction Fields', 'processRequestStep');
    transTrail = await TransField.validateFieldsBasic(transTrail);
    if (span !== null) span.end();
    if (transTrail.status === TransactionTrail.STATUS.FAILED) {
        return { errorCode: transInput.err || transTrail.errorCode, errorMsg: transInput.message || transTrail.errorMsg };
    }

    let service = await Service.findOne({ where: { id: transTrail.outputMessage.SERVICEID }, select: ['confirmation', 'actions'] });
    if (!service.confirmation) {
        span = apm.startSpan('Validate Transaction', 'processRequestStep');
        transTrail = await TransValidation.validateTransactionBasic(transTrail);
        if (span !== null) span.end();
        if (transTrail.status === TransactionTrail.STATUS.FAILED) {
            const responseError = { errorCode: transTrail.errorCode, errorMsg: transTrail.errorMsg }
            if ([9074, 9073].indexOf(transTrail.errorCode) != -1) {
                responseError.authenFailureLogs = transTrail.transStepLog['1'].validateTransaction?.find(v => [9074, 9073].indexOf(v.errorCode) != -1)?.authenFailureLogs
            }
            return responseError;
        }

        span = apm.startSpan('Confirm Service Actions', 'processVerifyStep');
        transTrail = await Service.confirmActions(transTrail);
        if (span !== null) span.end();
        if (transTrail.status === TransactionTrail.STATUS.FAILED) {
            return { errorCode: transTrail.errorCode, errorMsg: transTrail.errorMsg };
        }

        return { errorCode: 0, errorMsg: 'Success', ...transTrail.outputMessage.ACTION };
    } else {
        return { errorCode: respCode.ERR_SERVICE_CONFIG.err, errorMsg: respCode.ERR_SERVICE_CONFIG.message };
    }
}

/****
   * @author Dev01
   * @function: processRequestStep
   * @creator  : Dev01: init function
    * @editor1 : Dev02: add DEBITFEE, CREDITFEE for result (06/08/2020)


   */

let processRequestStep = async function (transInput) {
    let span = apm.startSpan('Build Message', 'processRequestStep');
    let transTrail = await NeonMessage.BuildMessage(transInput);
    if (span !== null) span.end();
    if (!transTrail){
        pubsub.publish('TRANSACTION_FAILED', { transTrail: transTrail });
        return { errorCode: 7001, errorMsg: 'Invalid Parameter' };
    }

    span = apm.startSpan('Validate Transaction Fields', 'processRequestStep');
    transTrail = await TransField.validateFields(transTrail);
    if (span !== null) span.end();
    if (transTrail.status === TransactionTrail.STATUS.FAILED) {
        return { errorCode: transInput.err || transTrail.errorCode, errorMsg: transInput.message || transTrail.errorMsg };
    }
    if (transInput.dataObject.service.confirmation === false) return { errorCode: respCode.ERR_SERVICE_CONFIG.err, errorMsg: respCode.ERR_SERVICE_CONFIG.message };

    span = apm.startSpan('Inquiry Service Action', 'processRequestStep');
    // transTrail = await Biller.validateFields(transTrail);
    // transTrail = await Service.validateAction(transTrail);
    transTrail = await Service.inquiryActions(transTrail);
    if (span !== null) span.end();
    if (transTrail.status === TransactionTrail.STATUS.FAILED) {
        pubsub.publish('TRANSACTION_FAILED', { transTrail: transTrail });
        return { errorCode: transTrail.errorCode, errorMsg: transTrail.errorMsg };
    }

    span = apm.startSpan('Calculate Fee', 'processRequestStep');
    transTrail = await ServiceConfig.FeeCalculate(transTrail);
    if (span !== null) span.end();
    if (transTrail.status === TransactionTrail.STATUS.FAILED) {
        pubsub.publish('TRANSACTION_FAILED', { transTrail: transTrail });
        return { errorCode: transTrail.errorCode, errorMsg: transTrail.errorMsg };
    }

    span = apm.startSpan('Calculate Tax', 'processRequestStep');
    transTrail = await ServiceConfig.TaxCalculate(transTrail);
    if (span !== null) span.end();
    if (transTrail.status === TransactionTrail.STATUS.FAILED) {
        pubsub.publish('TRANSACTION_FAILED', { transTrail: transTrail });
        return { errorCode: transTrail.errorCode, errorMsg: transTrail.errorMsg };
    }

    span = apm.startSpan('Calculate Discount', 'processRequestStep');
    transTrail = await ServiceConfig.DiscountCalculate(transTrail);
    if (span !== null) span.end();
    if (transTrail.status === TransactionTrail.STATUS.FAILED) {
        pubsub.publish('TRANSACTION_FAILED', { transTrail: transTrail });
        return { errorCode: transTrail.errorCode, errorMsg: transTrail.errorMsg };
    }

    transTrail = Service.calculateTransTotalAmount(transTrail);

    span = apm.startSpan('Validate Transaction', 'processRequestStep');
    transTrail = await TransValidation.validateTransaction(transTrail);
    if (span !== null) span.end();
    if (transTrail.status === TransactionTrail.STATUS.FAILED) {
        const responseError = { errorCode: transTrail.errorCode, errorMsg: transTrail.errorMsg }
        if ([9074, 9073].indexOf(transTrail.errorCode) != -1) {
            responseError.authenFailureLogs = transTrail.transStepLog['1'].validateTransaction?.find(v => [9074, 9073].indexOf(v.errorCode) != -1)?.authenFailureLogs
        }
        pubsub.publish('TRANSACTION_FAILED', { transTrail: transTrail });
        return responseError;
        // return { errorCode: transTrail.errorCode, errorMsg: transTrail.errorMsg };
    }

    span = apm.startSpan('Commit Transaction', 'processRequestStep');
    await TransactionTrail.updateOne({ id: transTrail.id }, {
        outputMessage: transTrail.outputMessage,
        transStepLog: transTrail.transStepLog,
        //amountCalculating: transTrail.amountCalculating,
        status: Transaction.STATUS.PENDING
    });
    if (span !== null) span.end();

    let fees = [];
    transTrail.outputMessage.FEECALCULATING.forEach(fee => {
        fees.push({ name: fee.name, value: { debit: fee.debit, credit: fee.credit } })
    });

    let discounts = [];
    transTrail.outputMessage.DISCOUNTCALCULATING.forEach(discount => {
        // discounts.push({ name: discount.name, value: discount.discountValue })
        discounts.push({ name: discount.name, title: discount.title, value: { debit: discount.debit, credit: discount.credit } })
    });

    let serviceActionLog = transTrail.transStepLog[`${transTrail.transStep}`].validateServiceAction;
    if (!serviceActionLog || (serviceActionLog.action !== Service.ACTIONS.GENPAYMENTCODE && serviceActionLog.action !== Service.ACTIONS.GENPAYMENTPUSH))
        pubsub.publish('TRANSACTION_INITIATED', { transTrail: transTrail });

    let result = {
        errorCode: 0, errorMsg: '',
        amount: transTrail.outputMessage.AMOUNT, totalAmount: transTrail.outputMessage.TOTALAMOUNT,
        transRefId: transTrail.id,
        totalFee: transTrail.outputMessage.DEBITFEE, fees: fees,
        totalDiscount: transTrail.outputMessage.DEBITDISCOUNT, discounts: discounts,
        debitFee: transTrail.outputMessage.DEBITFEE, creditFee: transTrail.outputMessage.CREDITFEE,
        creditDiscount: transTrail.outputMessage.CREDITDISCOUNT, debitDiscount: transTrail.outputMessage.DEBITDISCOUNT,
        discountCalculating: transTrail.outputMessage.DISCOUNTCALCULATING,
        totalTax: transTrail.outputMessage.DEBITTAX

    };
    try {
        if (transTrail.transStepLog['1'].inquiryActions && Object.keys(transTrail.transStepLog['1'].inquiryActions).length) {
            try {
                let inquiryActionResult = Object.values(transTrail.transStepLog['1'].inquiryActions).find(i => i.input.actionType === 'directional_integration');
                if (inquiryActionResult) {
                    let paymentDetail = inquiryActionResult.output.data.detail ? (crypto.decrypt(inquiryActionResult.output.data.detail) || inquiryActionResult.output.data.detail) : {}
                    paymentDetail = typeof paymentDetail === 'string' ? JSON.parse(paymentDetail) : paymentDetail;
                    result.paymentDetail = Object.assign({}, paymentDetail, { totalAmount: result.totalAmount || 0, totalFee: result.totalFee || 0, totalDiscount: result.totalDiscount || 0, discounts: result.discounts || 0, totalEnd: Number(result.totalAmount || 0) + Number(result.totalFee || 0) - Number(result.totalDiscount || 0) });
                }
            } catch (e) {
                pubsub.publish('TRANSACTION_FAILED', { transTrail: transTrail });
                sails.log(e.stack);
                log.logFile('NeonMessage', 'mappingdataInquiryActions', e.stack)
            }
        }
    } catch (e) {
        pubsub.publish('TRANSACTION_FAILED', { transTrail: transTrail });
        sails.log(e.stack);
        log.logFile('NeonMessage', 'processRequestStep', e.stack)

    }
    //
    // try {
    //     if (transTrail.outputMessage.CASHBACK)
    //         result.cashback = transTrail.outputMessage.CASHBACK;
    //     if (transTrail.outputMessage.BENEFICIARYCASHBACK)
    //         result.beneficiaryCashback = transTrail.outputMessage.BENEFICIARYCASHBACK;
    // } catch (e) { }

    return result;
};

let processConfirmStep = async function (transInput) {
    let span = apm.startSpan('Build Message', 'processConfirmStep');
    let transTrail = await NeonMessage.BuildMessage(transInput);
    if (span !== null) span.end();
    if (!transTrail)
        return { errorCode: 9001, errorMsg: 'Transaction not found' };

    span = apm.startSpan('Find ServiceConfig', 'processConfirmStep');
    let serviceConfig = await ServiceConfig.findOne({
        offer: transTrail.outputMessage.TRANSBODY.OFFERID,
        service: transTrail.outputMessage.TRANSBODY.SERVICEID
    });
    if (span !== null) span.end();

    transTrail.transStepLog['2'].transAuth = { method: serviceConfig.authentication.method };

    //let otpDebug = null;
    if (serviceConfig.authentication.method === ServiceConfig.TRANS_AUTH_METHODS.OTP || serviceConfig.authentication.method === ServiceConfig.TRANS_AUTH_METHODS["2FA"]) {
        transTrail.transStepLog['2'].transAuth.otpReceiver = serviceConfig.authentication.otpReceiver;
        //disable old otp
        span = apm.startSpan('Disable Old OTP', 'processConfirmStep');
        await OTP.getDatastore().manager.collection(OTP.tableName).updateMany({ meta: transTrail.id }, { $set: { status: -1, updatedAt: new Date() } });
        if (span !== null) span.end();

        let otpReceiverPhone = transTrail.outputMessage.TRANSBODY[`${(serviceConfig.authentication.otpReceiver || '').toUpperCase()}PHONE`];//transTrail.outputMessage.TRANSBODY.SENDERPHONE; // default is send to sender
        let otpReceiverClient = transTrail.outputMessage.TRANSBODY[`${(serviceConfig.authentication.otpReceiver || '').toUpperCase()}CLIENT`];

        //create new otp
        span = apm.startSpan('Create New OTP', 'processConfirmStep');
        let otp = await OTP.createOtpAsync({
            otp: auth.generateOtp(),
            type: OTP.TYPE.TRANSACTION,
            phone: otpReceiverPhone,
            client: otpReceiverClient,
            expired: moment().add(serviceConfig.authentication.OTPExpiry, 'seconds').toDate(),
            deviceId: transTrail.outputMessage.DEVICEID,
            meta: transTrail.outputMessage.TRANSBODY.TRANSREFID
        });
        if (span !== null) span.end();
        //** 01/8/2019 Edit by Dev03. change value is otp not encrypt
        //otpDebug = otp;
        if (!otp) {
            transTrail.transStepLog['2'].sendOTP = { phone: otpReceiverPhone, client: otpReceiverClient };
        } else {
            otp.value = crypto.decrypt(otp.value);
            transTrail.transStepLog['2'].sendOTP = { phone: otp.phone, client: otp.client };
            let notifySpan = apm.startSpan('Send OTP', 'processConfirmStep');
            Notification.pushTemplateToSingleUser({
                templateId: serviceConfig.authentication.otpTemplate,
                data: otp,
                clientTargets: [otp.client],
                userTargets: [otp.phone],
                user: { phone: otpReceiverPhone, client: otpReceiverClient }
            }).then(result => {
                if (notifySpan !== null) notifySpan.end();
                // console.log('push notification !!!: ', result)
                // TransactionTrail.updateOne({ id: transTrail.id }, { 'transStepLog.2.sendOTP.result': result }).then(rs => {
                // }, err => {
                // });
            });
        }
    } else if (serviceConfig.authentication.method === ServiceConfig.TRANS_AUTH_METHODS.SOTP) {
        let accountRefId = transTrail.outputMessage.TRANSBODY.ACCOUNTREFID;
        accountRefId = crypto.decrypt(accountRefId) || accountRefId;
        let result = await OTP.RequestSOTP({ accountRefId, transRefId: transTrail.id, transDate: transTrail.createdAt, transRefCode: transTrail.code });

        transTrail.transStepLog['2'].sendOTP = { phone: result.phone, client: transTrail.outputMessage.TRANSBODY.SENDERCLIENT }
        if (!transTrail.outputMessage.SOTPLOG) transTrail.outputMessage.SOTPLOG = {}
        transTrail.outputMessage.SOTPLOG.requestResult = result
    }
    // await transTrail.save();
    span = apm.startSpan('Commit Transaction', 'processConfirmStep');
    // await TransactionTrail.updateOne({ id: transTrail.id }, { transStepLog: transTrail.transStepLog });
    await TransactionTrail.getDatastore().manager.collection(TransactionTrail.tableName)
        .updateOne({ _id: ObjectId(transTrail.id) }, { $set: { 'transStepLog.2': transTrail.transStepLog['2'], updatedAt: new Date(), outputMessage: transTrail.outputMessage } });
    if (span !== null) span.end();

    //  return message if OTP froms bank error
    if (serviceConfig.authentication.method === ServiceConfig.TRANS_AUTH_METHODS.SOTP && transTrail.outputMessage.SOTPLOG.requestResult.errorCode !== 0) {
        return {
            errorCode: 400, errorMsg: transTrail.outputMessage.SOTPLOG.requestResult.errorMsg || 'Cannot connect to Core Bank!'
        }
    }
    return {
        errorCode: 0, errorMsg: '',
        authMethod: serviceConfig.authentication.method,
        transRefId: transTrail.id
    };//, OTP: crypto.decrypt(otpDebug ?  otpDebug.value: 'none')};
};


//Dev01 edit in 28/10 with PIN, OTP securiy : 2 subfunction:OTP.VerifyOTPAsync,Auth.VerifyPINAsync

/**** For Engine
      * @author  Dev01
      * @function: processVerifyStep
      * @creator  : Dev01: init function
      * @editor1  : Dev02:edit in 28/10 with PIN, OTP securiy : 2 subfunction:OTP.VerifyOTPAsync,Auth.VerifyPINAsync
      * @editor2  : Dev02: Add  publicsub TRANSACTION_FAILED(30/12/2019)
      * @editor3  : Dev02: Add  logfile (05/2/2020)
      * @editor4  : Dev02: Filter data (22/05/2020)
      * @editor5  : Dev06: Add Transaction-signing function. 2025-03-06

   */
let processVerifyStep = async function (transInput) {
    let span = apm.startSpan('Build Message', 'processVerifyStep');
    let transTrail = await NeonMessage.BuildMessage(transInput);
    if (span !== null) span.end();
    if (!transTrail)
        return { errorCode: 9001, errorMsg: 'Transaction not found' };

    try {
        //     lock account
        if (!!transTrail.outputMessage.TRANSBODY.SENDERCLIENT) {
            span = apm.startSpan('Lock Sender Account', 'processVerifyStep');
            let stateResult = await sails.models[transTrail.outputMessage.TRANSBODY.SENDERCLIENT].validateStateAndLock(transTrail.outputMessage.TRANSBODY.SENDERPHONE);
            if (span !== null) span.end();
            if (stateResult.status !== 0)
                return { errorCode: stateResult.errorCode, errorMsg: stateResult.errorMsg };
        }

        span = apm.startSpan('Find ServiceConfig', 'processVerifyStep');
        let serviceConfig = await ServiceConfig.findOne({
            offer: transTrail.outputMessage.TRANSBODY.OFFERID,
            service: transTrail.outputMessage.TRANSBODY.SERVICEID
        });
        if (span !== null) span.end();

        let verifyTransLog = {};
        if (serviceConfig.authentication.method === ServiceConfig.TRANS_AUTH_METHODS.OTP) {
            // verifyTransLog = await OTP.VerifyOTPAsync(transInput.OTP, transTrail.outputMessage.TRANSBODY.TRANSREFID);
            span = apm.startSpan('Verify OTP', 'processVerifyStep');
            verifyTransLog = await OTP.VerifyOTPAsync({ user: transInput.dataObject.user, otp: transInput.OTP, transRefId: transInput.TRANSREFID, url: transInput.URL, deviceId: transInput.DEVICEID, ip: transInput.IP });
            if (span !== null) span.end();
        } else if (serviceConfig.authentication.method === ServiceConfig.TRANS_AUTH_METHODS.PIN) {
            span = apm.startSpan('Verify PIN', 'processVerifyStep');
            verifyTransLog = await Auth.VerifyPINAsync({ user: transInput.dataObject.user, PIN: transInput.PIN, transRefId: transInput.TRANSREFID, url: transInput.URL, deviceId: transInput.DEVICEID, ip: transInput.IP });
            if (span !== null) span.end();
        } else if (serviceConfig.authentication.method === ServiceConfig.TRANS_AUTH_METHODS["2FA"]) {
            //2FA
            span = apm.startSpan('Verify PIN', 'processVerifyStep');
            let verifyPIN = await Auth.VerifyPINAsync({ user: transInput.dataObject.user, PIN: transInput.PIN, transRefId: transInput.TRANSREFID, url: transInput.URL, deviceId: transInput.DEVICEID, ip: transInput.IP });
            if (span !== null) span.end();

            if (verifyPIN.errorCode == 0) {
                span = apm.startSpan('Verify OTP', 'processVerifyStep');
                let verifyOTP = await OTP.VerifyOTPAsync({ user: transInput.dataObject.user, otp: transInput.OTP, transRefId: transInput.TRANSREFID, url: transInput.URL, deviceId: transInput.DEVICEID, ip: transInput.IP });
                if (span !== null) span.end();
                verifyTransLog = { ...verifyPIN, ...verifyOTP };
            } else
                verifyTransLog = { ...verifyPIN };

        } else if (serviceConfig.authentication.method === ServiceConfig.TRANS_AUTH_METHODS.EOTP) {
            span = apm.startSpan('Verify OTP', 'processVerifyStep');
            verifyTransLog = await OTP.VerifyOTPAsync({ user: transInput.dataObject.user, otp: transInput.OTP, transRefId: transInput.TRANSREFID, url: transInput.URL, deviceId: transInput.DEVICEID, ip: transInput.IP });
            if (span !== null) span.end();
        } else if (serviceConfig.authentication.method === ServiceConfig.TRANS_AUTH_METHODS.SOTP) {
            let accountRefId = transTrail.outputMessage.TRANSBODY.ACCOUNTREFID;
            accountRefId = crypto.decrypt(accountRefId) || accountRefId;
            verifyTransLog = await OTP.VerifySOTP({
                accountRefId,
                transRefId: transTrail.id,
                transDate: transTrail.createdAt,
                transRefCode: transTrail.code,
                otp: transInput.OTP,
                pacCode: transTrail.outputMessage.SOTPLOG.requestResult.pacCode,
                user: transInput.dataObject.user,
                url: transInput.URL,
                deviceId: transInput.DEVICEID,
                ip: transInput.IP
            });

            if (!transTrail.outputMessage.SOTPLOG) transTrail.outputMessage.SOTPLOG = {}
            transTrail.outputMessage.SOTPLOG.verifyResult = verifyTransLog
        }else if (serviceConfig.authentication.method === ServiceConfig.TRANS_AUTH_METHODS.SIG) {
            span = apm.startSpan('Verify SIG', 'processVerifyStep');
            verifyTransLog = await ServiceConfig.validateTxtSig({ 
                user: transInput.dataObject.user, 
                signature: transInput.signature, 
                transaction: transTrail, 
                transRefId: transInput.TRANSREFID, 
                url: transInput.URL, 
                deviceId: transInput.DEVICEID, 
                ip: transInput.IP, 
                acceptedClockSkew: serviceConfig.authentication.acceptedClockSkew });
            if (span !== null) span.end();
        } else if (serviceConfig.authentication.method === ServiceConfig.TRANS_AUTH_METHODS.NONE) {
            verifyTransLog = { errorCode: 0, status: 0 }
        } else {
            verifyTransLog = { errorCode: 9077, errorMsg: 'Authentication method not supported', status: 1 };
        }//need case no auth for atm cashout

        verifyTransLog.authMethod = serviceConfig.authentication.method;
        transTrail.transStepLog['3'].verifyTPINOTP = verifyTransLog;

        if (verifyTransLog.errorCode != 0) {
            if (!!transTrail.outputMessage.TRANSBODY.SENDERCLIENT) {
                await sails.models[transTrail.outputMessage.TRANSBODY.SENDERCLIENT].releaseAccount(transTrail.outputMessage.TRANSBODY.SENDERPHONE);
            }
            return { errorCode: verifyTransLog.errorCode, errorMsg: verifyTransLog.errorMsg, authenFailureLogs: verifyTransLog.authenFailureLogs };
        }

        span = apm.startSpan('Verify Transaction Fields', 'processVerifyStep');
        transTrail = await TransField.validateFields(transTrail);
        if (span !== null) span.end();
        if (transTrail.status === TransactionTrail.STATUS.FAILED) {
            // await transTrail.save();
            if (!!transTrail.outputMessage.TRANSBODY.SENDERCLIENT) {
                await sails.models[transTrail.outputMessage.TRANSBODY.SENDERCLIENT].releaseAccount(transTrail.outputMessage.TRANSBODY.SENDERPHONE);
            }
            pubsub.publish('TRANSACTION_FAILED', { transTrail: transTrail });
            return { errorCode: transTrail.errorCode, errorMsg: transTrail.errorMsg };
        }


        transTrail.amountCalculating = null;//reset calculate
        span = apm.startSpan('Calculate Fee', 'processVerifyStep');
        transTrail = await ServiceConfig.FeeCalculate(transTrail);
        if (span !== null) span.end();
        if (transTrail.status === TransactionTrail.STATUS.FAILED) {
            // await transTrail.save();
            if (!!transTrail.outputMessage.TRANSBODY.SENDERCLIENT) {
                await sails.models[transTrail.outputMessage.TRANSBODY.SENDERCLIENT].releaseAccount(transTrail.outputMessage.TRANSBODY.SENDERPHONE);
            }
            pubsub.publish('TRANSACTION_FAILED', { transTrail: transTrail });
            return { errorCode: transTrail.errorCode, errorMsg: transTrail.errorMsg };
        }

        span = apm.startSpan('Calculate Tax', 'processRequestStep');
        transTrail = await ServiceConfig.TaxCalculate(transTrail);
        if (span !== null) span.end();
        if (transTrail.status === TransactionTrail.STATUS.FAILED) {
            // await transTrail.save();
            if (!!transTrail.outputMessage.TRANSBODY.SENDERCLIENT) {
                await sails.models[transTrail.outputMessage.TRANSBODY.SENDERCLIENT].releaseAccount(transTrail.outputMessage.TRANSBODY.SENDERPHONE);
            }
            pubsub.publish('TRANSACTION_FAILED', { transTrail: transTrail });
            return { errorCode: transTrail.errorCode, errorMsg: transTrail.errorMsg };
        }


        span = apm.startSpan('Calculate Discount', 'processVerifyStep');
        transTrail = await ServiceConfig.DiscountCalculate(transTrail);
        if (span !== null) span.end();
        if (transTrail.status === TransactionTrail.STATUS.FAILED) {
            // await transTrail.save();
            if (!!transTrail.outputMessage.TRANSBODY.SENDERCLIENT) {
                await sails.models[transTrail.outputMessage.TRANSBODY.SENDERCLIENT].releaseAccount(transTrail.outputMessage.TRANSBODY.SENDERPHONE);
            }
            pubsub.publish('TRANSACTION_FAILED', { transTrail: transTrail });
            return { errorCode: transTrail.errorCode, errorMsg: transTrail.errorMsg };
        }

        transTrail = Service.calculateTransTotalAmount(transTrail);

        span = apm.startSpan('Validate Transaction', 'processVerifyStep');
        transTrail = await TransValidation.validateTransaction(transTrail);
        if (span !== null) span.end();
        if (transTrail.status === TransactionTrail.STATUS.FAILED) {
            // await transTrail.save();
            if (!!transTrail.outputMessage.TRANSBODY.SENDERCLIENT) {
                await sails.models[transTrail.outputMessage.TRANSBODY.SENDERCLIENT].releaseAccount(transTrail.outputMessage.TRANSBODY.SENDERPHONE);
            }
            pubsub.publish('TRANSACTION_FAILED', { transTrail: transTrail });
            return { errorCode: transTrail.errorCode, errorMsg: transTrail.errorMsg };
        }

        span = apm.startSpan('Confirm Service Actions', 'processVerifyStep');
        transTrail = await Service.confirmActions(transTrail);
        if (span !== null) span.end();
        if (transTrail.status == Transaction.STATUS.FAILED && transTrail.errorCode != 500) {
            if (!!transTrail.outputMessage.TRANSBODY.SENDERCLIENT) {
                await sails.models[transTrail.outputMessage.TRANSBODY.SENDERCLIENT].releaseAccount(transTrail.outputMessage.TRANSBODY.SENDERPHONE);
            }
            pubsub.publish('TRANSACTION_FAILED', { transTrail: transTrail });
            return { errorCode: transTrail.errorCode, errorMsg: transTrail.errorMsg }
        }
        else {
            if (transTrail.outputMessage.cashcode && transTrail.outputMessage.cashcode.cashcode) {
                await Transaction.getDatastore().manager.collection(Transaction.tableName).updateOne({ transRefId: transTrail.id }, { $set: { cashcode: transTrail.outputMessage.cashcode } });
            }
            if (transTrail.outputMessage.paymentCode && transTrail.outputMessage.paymentCode.qrdata) {
                await Transaction.getDatastore().manager.collection(Transaction.tableName).updateOne({ transRefId: transTrail.id }, { $set: { paymentCode: transTrail.outputMessage.paymentCode } });
            }
        }
        span = apm.startSpan('Commit Transaction', 'processVerifyStep');


        // transTrail = await TransactionTrail.updateOne({ id: transTrail.id }, {
        //     transStepLog: transTrail.transStepLog, outputMessage: transTrail.outputMessage,
        //     statusChangedAt: new Date(), processedAt: new Date(),
        //     status: transTrail.status == Transaction.STATUS.FAILED ? Transaction.STATUS.PROCESSING : Transaction.STATUS.DONE
        // });
        await TransactionTrail.getDatastore().manager.collection(TransactionTrail.tableName)
            .updateOne({ _id: ObjectId(transTrail.id) }, {
                $set: {
                    'transStepLog.3': transTrail.transStepLog['3'], outputMessage: transTrail.outputMessage,
                    statusChangedAt: new Date(), processedAt: new Date(),
                    status: transTrail.status == Transaction.STATUS.FAILED ? Transaction.STATUS.PROCESSING : Transaction.STATUS.DONE, updatedAt: new Date()
                }
            });
        await Transaction.getDatastore().manager.collection(Transaction.tableName)
            .updateOne({ transRefId: transTrail.id }, {
                $set: {
                    status: transTrail.status == Transaction.STATUS.FAILED ? Transaction.STATUS.PROCESSING : Transaction.STATUS.DONE, updatedAt: new Date()
                }
            });
        if (span !== null) span.end();

        span = apm.startSpan('Record History', 'processVerifyStep');

        //check if success then create transaction
        //let transaction = await Transaction.recordTransaction(transTrail);
        let transaction = await Transaction.findOne({ transRefId: transTrail.id });
        let serviceAction = transTrail.outputMessage.SERVICEACTION;
        if (!serviceAction || serviceAction !== Service.ACTIONS.GENPAYMENTCODE && serviceAction !== Service.ACTIONS.GENPAYMENTPUSH)
            pubsub.publish('TRANSACTION_SUCCESS', { transaction: JSON.parse(JSON.stringify(transaction)) });

        if (span !== null) span.end();

        if (!!transTrail.outputMessage.TRANSBODY.SENDERCLIENT) {
            span = apm.startSpan('Release Sender Account', 'processVerifyStep');
            await sails.models[transTrail.outputMessage.TRANSBODY.SENDERCLIENT].releaseAccount(transTrail.outputMessage.TRANSBODY.SENDERPHONE);
            if (span !== null) span.end();
        }

        transaction = Transaction.decryptEncryptedFields(transaction);
        try {
            let notifySpan = apm.startSpan('Push Notification', 'processVerifyStep');
            ServiceConfig.pushNotification(serviceConfig, transaction).then(rs => { if (notifySpan !== null) notifySpan.end(); }, err => { log.logFile('NeonMessage', 'processVerify.pushNotification', err.stack); });
        } catch (e) {
            log.logFile('NeonMessage', 'processVerify.pushNotification', e.stack);
            sails.log(e);
        }
        // transaction = common.filterDataPublicFields(transaction, false, Transaction.RESPONSE_FIELDS);

        return { errorCode: transTrail.errorCode, errorMsg: transTrail.errorMsg, transaction: transaction };
    } catch (e) {
        log.logFile('NeonMessage', 'processVerifyStep', e.stack);
        sails.log(e);
        if (!!transTrail.outputMessage.TRANSBODY.SENDERCLIENT) {
            await sails.models[transTrail.outputMessage.TRANSBODY.SENDERCLIENT].releaseAccount(transTrail.outputMessage.TRANSBODY.SENDERPHONE);
        }

        if (transTrail.status !== Transaction.STATUS.DONE) {
            transTrail = await TransactionTrail.updateOne({ id: transTrail.id }, {
                transStepLog: transTrail.transStepLog, outputMessage: transTrail.outputMessage,
                //amountCalculating: transTrail.amountCalculating,
                errorCode: respCode.ERR_TRANS_INTERRUPTED.err,
                errorMsg: respCode.ERR_TRANS_INTERRUPTED.message,
                status: Transaction.STATUS.FAILED
            });

            pubsub.publish('TRANSACTION_FAILED', { transTrail: transTrail });
        }

        return { errorCode: transTrail.errorCode, errorMsg: transTrail.errorMsg }
    }
};






