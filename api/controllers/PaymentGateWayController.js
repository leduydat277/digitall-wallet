/**
 * PaymentGateWayController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */


let self = module.exports = {

   /**** For API Callback
     * @author  Dev02
     * @function: MPU CallBack
     * @creator  : Dev02: init function (4/1/2021)
   */
   // mpuCallback: async (req, res) => {
   //    try {
   // log.logFile('PaymentGateWayController', 'mpuCallback', 'data callback ', req.body);
   // let dataResp = req.body;
   // let code = Config.data.MPU.subConfigs.BILLER_CODE.value;
   // let userInfo = await Biller.findOne({ where: { billerCode: code }, select: ['id', 'name', 'phone', 'billerCode'] })
   // let parameters = {
   //    SERVICEID: Config.data.MPU.subConfigs.MPU_EXECUTE_TRANS ? Config.data.MPU.subConfigs.MPU_EXECUTE_TRANS.value : "",
   //    // CALLBACKVALUE: dataResp,
   //    // SENDERPHONE: userInfo.phone,
   //    // SENDERCLIENT: 'biller'
   // }
   // let parameters = req.body;
   // let result = await self.callback(parameters, {}, '');
   // return res.ok(result)
   // return res.redirect(307, 'http://dev11-mpu-int-lb-326139967.ap-southeast-1.elb.amazonaws.com/mpu/callback')
   //    } catch (err) {
   //       log.logFile('PaymentGateWayController', 'mpuCallback', 'ERROR', { callback: parameters, err: err.stack });
   //       return res.serverError();

   //    }
   // },

   callback: async (parameters, userInfo, client) => {
      const { DEVICEID, REQUEST_TRANSRREFID } = parameters;
      if (!DEVICEID || !REQUEST_TRANSRREFID) return respCode.INVALID_PARAMS;

      let orignalTrans = await Transaction.findOne({ transRefId: REQUEST_TRANSRREFID }).select(['service']);
      if (!orignalTrans) {
         log.logFile('PaymentGateWayController', 'callback', 'Original transaction not found.', JSON.stringify(parameters));
         return respCode.BAD_REQUEST;
      }
      let requestService = await Service.findOne({ id: orignalTrans.service }).select(['code']);
      if (!requestService) {
         log.logFile('PaymentGateWayController', 'callback', 'Request service not found.', JSON.stringify(parameters));
         return respCode.BAD_REQUEST;
      }
      let executeService = await Service.findOne({ code: Config.data.SERVICE.subConfigs.EXECUTE_PGW_SERVICE_MAPPING.value[requestService.code] }).select(['id']);
      if (!executeService) {
         log.logFile('PaymentGateWayController', 'callback', 'Execute service not found.', JSON.stringify(parameters));
         return respCode.BAD_REQUEST;
      }

      parameters.SERVICEID = executeService.id;
      let result = await Transaction.engineRequestTransaction({}, parameters, userInfo, { code: client });
      if (!result || result.err != 200) {
         return result
      }
      parameters = { MessageType: 'FO', TRANSREFID: result.data.transRefId, TRANSTEP: 2, DEVICEID }
      result = await Transaction.engineConfirmTransaction({}, parameters, userInfo, { code: client });
      if (!result || result.err != 200) {
         return result
      }
      parameters = { MessageType: 'FO', TRANSREFID: result.data.transRefId, TRANSTEP: 3, DEVICEID }
      result = await Transaction.engineVerifyTransaction({}, parameters, userInfo, { code: client });
      if (!result || result.err != 200) {
         return result
      }
   },

   /**
    * @author Dev02
    * @function paymentGateway_callback
    * @created 22/01/2021
    * @param {*} req 
    * @param {*} res 
    */
   pgwCallback: async (req, res) => {
      try {
         let result = await self.callback(req.body, {}, '');
         return res.ok(result)
      } catch (error) {
         log.logFile('PaymentGateWayController', 'pgwCallback', 'ERROR', { callback: req.body, error: error.stack });
         return res.serverError();
      }
   },

   /**
    * @author Dev02
    * @function inquiryTransForMPU
    * @created 27/01/2021
    * @param {*} req 
    * @param {*} res 
    */
   inquiryTransForMPU: async (req, res) => {
      try {
         let { invoiceNo } = req.body;
         if (!invoiceNo) return res.invalidParams();

         let data = await PaymentGateWay.find({ invoiceNo, gateway: 'mpu' }).limit(1);
         if (!data.length) return res.notFound();

         let url = Config.data.PAYMENT_GATEWAY_INT.value + Config.data.PAYMENT_GATEWAY_INT.subConfigs.MPU_TRANS_INQUIRY_REQUEST.value;

         let result = await restApi.request(url, null, { invoiceNo });
         if (!result) return res.badRequest();
         if (result.err != 0) {
            return res.badRequest({ message: result.message })
         }

         return res.ok();
      } catch (error) {
         log.logFile('PaymentGateWayController', 'inquiryTransForMPU', 'ERROR', { error: error.stack });
         return res.serverError();
      }
   },

   /**
    * @author Dev02
    * @function voidTransForMPU
    * @created 27/01/2021
    * @param {*} req 
    * @param {*} res 
    */
   voidTransForMPU: async (req, res) => {
      try {
         let { invoiceNo, amount, reason, password } = req.body;
         if (!invoiceNo || !amount || !reason || !password) return res.invalidParams();

         let auth = await Auth.find({ user: req.info.user.id, client: 'officer' }).limit(1);
         if (!auth.length) return res.error(respCode.get(res, respCode.ERR_WRONG_LOGIN));

         if (!sails.services.auth.comparePassword(password, auth[0].password)) {
            return res.error(respCode.get(res, respCode.ERR_WRONG_LOGIN));
         }

         let info = await PaymentGateWay.find({ invoiceNo, gateway: 'mpu' }).limit(1);
         if (!info.length) return res.notFound();

         let url = Config.data.PAYMENT_GATEWAY_INT.value + Config.data.PAYMENT_GATEWAY_INT.subConfigs.MPU_TRANS_VOID_REQUEST.value;

         let result = await restApi.request(url, null, { invoiceNo, amount });
         if (!result) return res.badRequest();
         if (result.err != 0) {
            return res.badRequest({ message: result.message })
         }

         await PaymentGateWay.updateOne({ id: info[0].id }).set({ status: 'reversed', errorMsg: reason })

         return res.ok();
      } catch (error) {
         log.logFile('PaymentGateWayController', 'inquiryTransForMPU', 'ERROR', { error: error.stack });
         return res.serverError();
      }
   },

   // /**
   //  * @author Dev02
   //  * @created 03/03/2021
   //  * @param {*} req 
   //  * @param {*} res 
   //  */
   // cybersourceInquiry: async (req, res) => {
   //    try {
   //       let { xid } = req.body;
   //       if (!xid) return res.invalidParams();

   //       let result = await PaymentGateWay.find({ invoiceNo: xid, gateway: 'cybersource' }).limit(1);
   //       if (!result.length) return res.notFound();

   //       let dataDecrypt = crypto.decrypt(result[0].payload);
   //       dataDecrypt = dataDecrypt && JSON.parse(dataDecrypt) || ''
   //       if (!dataDecrypt || typeof dataDecrypt != 'object') {
   //          log.logFile('PaymentGateWayController', 'inquiryPaymentGateway', 'ERROR', 'decrypt data fail.');
   //          return res.serverError({ message: 'decrypt data fail.' });
   //       }

   //       return res.ok({
   //          accountNumber: dataDecrypt.accountNumber,
   //          expirationMonth: dataDecrypt.expirationMonth,
   //          expirationYear: dataDecrypt.expirationYear,
   //          amount: dataDecrypt.amount,
   //          merchantReferenceCode: dataDecrypt.transRefId,
   //          cardType: dataDecrypt.cardType
   //       })
   //    } catch (error) {
   //       log.logFile('PaymentGateWayController', 'inquiryPaymentGateway', 'ERROR', { error: error.stack });
   //       return res.serverError();
   //    }
   // },

   reverseTxnPaymentGateway: async (req, res) => {
      try {
         let { invoiceNo, reason, gateway, callback, respCode, status } = req.body;
         if (!invoiceNo || !reason || !gateway || !callback || !status || ['reversed', 'failed'].indexOf(status) == -1) return res.invalidParams();


         let paymentGateway = await PaymentGateWay.findOne({ invoiceNo, gateway });
         if (!paymentGateway) return res.notFound();

         await PaymentGateWay.updateOne({ id: paymentGateway.id }).set({ status, errorMsg: reason, callback, respCode: respCode || '', errorCode: -1 })

         return res.ok();
      } catch (error) {
         log.logFile('PaymentGateWayController', 'reverseTxnPaymentGateway', 'ERROR', { error: error.stack });
         return res.serverError();
      }
   },

   phCallback: async (req, res) => {
      console.log('Callback::', JSON.stringify(req.body));
      let inquiryRs = null;
      try {
         let serviceCode = Config.data.SERVICE.subConfigs.RECEIVE_MONEY_FROM_OTHER_WALLET.value;
         let service = await Service.findOne({ code: serviceCode });
         if (!service || service.status != constant.STATUS_INT.ACTIVE) {
            return res.notFound();
         }


         let parameters = req.body;
         parameters.SERVICEID = service.id;
         parameters.MessageType = 'FO';
         inquiryRs = await Transaction.engineRequestTransaction(req.headers, parameters, {}, {});
         if (inquiryRs.err != 200) return res.error(inquiryRs);
      } catch (e) {
         return res.notFound();
      }

      let rs = await Transaction.engineVerifyTransaction({}, { TRANSREFID: inquiryRs.data.transRefId, MessageType: 'FO', DEVICEID: 'EXTERNAL' }, {}, { code: 'bank' });//leave client is bank to avoid field USERID will be reset
      res.ok(rs);
   }
}

// mpuCallback: async (req, res) => {
//    try {
//       let dataResp = req.body, hashValReturn = dataResp.hashValue, valueSort = [];
//       if (!dataResp || !dataResp.invoiceNo) return;
//       delete dataResp.hashValue;

//       let paymentGateway = await PaymentGateWay.findOne({ invoiceNo: dataResp.invoiceNo });
//       if (!paymentGateway) return;

//       //sort fields in ASCII order
//       valueSort = sortValue(dataResp);
//       let hash = crypto.createHmac('sha1', Config.data.MPU.subConfigs.SECRET_KEY.value)
//          .update(serializer(valueSort)).digest('hex').toUpperCase();
//       if (hash !== hashValReturn) {
//          await PaymentGateWay.updateOne({ id: paymentGateway.id }, {
//             status: constant.STATUS.FAILED, result: { ...dataResp, hashValue: hashValReturn },
//             respCode: dataResp.respCode, errorCode: 500, errorMsg: 'Hash value is corrupted.'
//          })
//          return;
//       }

//       if (paymentGateway.status !== constant.STATUS.PENDING) {
//          await PaymentGateWay.updateOne({ id: paymentGateway.id }, {
//             status: constant.STATUS.FAILED, result: { ...dataResp, hashValue: hashValReturn },
//             respCode: dataResp.respCode, errorCode: 500, errorMsg: 'Duplicated transaction.'
//          })
//          return;
//       }

//       if (!dataResp.respCode) {
//          //update transaction to failed with errorCode = user cancel
//          await PaymentGateWay.updateOne({ id: paymentGateway.id }, {
//             status: constant.STATUS.CANCELLED, result: { ...dataResp, hashValue: hashValReturn },
//             respCode: dataResp.respCode, errorCode: 500, errorMsg: 'User Cancel.'
//          })
//          return;
//       } else {
//          // trans success
//          if (dataResp.respCode === '00') {
//             //execute transaction
//             //update trawnssaction to done with errorCode = success
//             //notify transaction result to user

//             let transTrail = await TransactionTrail.findOne({ id: paymentGateway.transRefId });
//             let serviceInfo = await Service.findOne({ id: Config.data.SERVICE.subConfigs.MPU_SETTLEMENT_USER.value });
//             if (!serviceInfo) {
//                await PaymentGateWay.updateOne({ id: paymentGateway.id }, {
//                   status: constant.STATUS.FAILED, result: { ...dataResp, hashValue: hashValReturn },
//                   respCode: dataResp.respCode, errorCode: 500, errorMsg: 'Missing service MPU settlement for user.'
//                })
//                return;
//             }

//             let userInfo = await sails.models[SENDERCLIENT].findOne({ phone: SENDERPHONE, status: constant.STATUS.ACTIVE });
//             if (!userInfo) {
//                await PaymentGateWay.updateOne({ id: paymentGateway.id }, {
//                   status: constant.STATUS.FAILED, result: { ...dataResp, hashValue: hashValReturn },
//                   respCode: dataResp.respCode, errorCode: 500, errorMsg: 'Missing Customer or Customer account is locked.'
//                })
//                return;
//             }
//             // build field
//             let parameters = {
//                SERVICEID: serviceInfo.id, SENDERPHONE: transTrail.inputMessage.SENDERPHONE, SENDERCLIENT: transTrail.inputMessage.SENDERCLIENT,
//                CURRENCY: transTrail.inputMessage.CURRENCY, AMOUNT: transTrail.inputMessage.AMOUNT, MESSAGE: transTrail.inputMessage.MESSAGE,
//                DEVICEID: transTrail.inputMessage.DEVICEID, MessageType: 'FO'
//             };

//             let result = await Transaction.engineRequestTransaction({}, parameters, userInfo, { code: SENDERCLIENT });
//             if (!result || result.err != 200) {
//                await PaymentGateWay.updateOne({ id: paymentGateway.id }, {
//                   status: constant.STATUS.FAILED, result: { ...dataResp, hashValue: hashValReturn },
//                   respCode: dataResp.respCode, errorCode: result.err, errorMsg: result.message
//                })
//                return;
//             }

//             parameters = { MessageType: 'FO', TRANSREFID: result.TRANSREFID, TRANSTEP: 2 }
//             result = await Transaction.engineConfirmTransaction({}, parameters, userInfo, { code: SENDERCLIENT });
//             if (!result || result.err != 200) {
//                await PaymentGateWay.updateOne({ id: paymentGateway.id }, {
//                   status: constant.STATUS.FAILED, result: { ...dataResp, hashValue: hashValReturn },
//                   respCode: dataResp.respCode, errorCode: result.err, errorMsg: result.message
//                })
//                return;
//             }

//             parameters = { MessageType: 'FO', TRANSREFID: result.TRANSREFID, TRANSTEP: 3 }
//             result = await Transaction.engineVerifyTransaction({}, parameters, userInfo, { code: SENDERCLIENT });
//             if (!result || result.err != 200) {
//                await PaymentGateWay.updateOne({ id: paymentGateway.id }, {
//                   status: constant.STATUS.FAILED, result: { ...dataResp, hashValue: hashValReturn },
//                   respCode: dataResp.respCode, errorCode: result.err, errorMsg: result.message
//                })
//                return;
//             }

//             await PaymentGateWay.updateOne({ id: paymentGateway.id }, {
//                status: constant.STATUS.SUCCESS, result: { ...dataResp, hashValue: hashValReturn },
//                respCode: dataResp.respCode, errorCode: 0, errorMsg: 'Transaction Success.'
//             })
//          } else {
//             // trans error
//             await PaymentGateWay.updateOne({ id: paymentGateway.id }, {
//                status: constant.STATUS.FAILED, result: { ...dataResp, hashValue: hashValReturn },
//                respCode: dataResp.respCode, errorCode: 500, errorMsg: 'Transaction failed.'
//             })
//             return;
//          }
//       }

//       return res.ok();
//    } catch (err) {
//       log.logFile('PaymentGateWayController', 'mpuCallback', err.stack);
//       sails.log('err', err.stack);
//       // update error
//       await PaymentGateWay.updateOne({ invoiceNo: req.body.invoiceNo }, {
//          status: constant.STATUS.FAILED, result: { ...dataResp, hashValue: hashValReturn },
//          respCode: dataResp.respCode, errorCode: 500, errorMsg: err.message
//       })
//    }
// }
//};

// const sortValue = (data) => {
//    return _.values(data).sort((x, y) => {
//       if (x < y) {
//          return -1;
//       }
//       if (x > y) {
//          return 1;
//       }
//       return 0;
//    })
// }
// const serializer = arr => arr.reduce((x, s) => x + s, '');