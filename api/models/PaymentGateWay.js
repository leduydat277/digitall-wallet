/**
 * PaymentGateWay.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

const ObjectId = require('mongodb').ObjectId;
module.exports = {
   PUBLIC_FIELDS: ['invoiceNo', 'gateway', 'status', 'requestTransRefId', 'executeTransRefId', 'respCode', 'errorCode', 'respStatus', 'errorMsg', 'payload', 'callback', 'amount', 'externalAmount'],
   TRANSACTION_FIELDS: ['id', 'invoiceNo', 'status', 'gateway', 'requestTransRefId', 'executeTransRefId', 'amount', 'respCode', 'respStatus'],

   attributes: {
      billerId: { type: 'string' },
      billerPhone: { type: 'string' },
      invoiceNo: { type: 'string' },
      gateway: { type: 'string' }, //mpu, visa
      requestTransRefId: { type: 'string', required: true }, // transRefId of service request
      executeTransRefId: { type: 'string' }, // transRefId of service execute trans
      currency: { type: 'string', defaultsTo: 'USD' },
      amount: { type: 'number', columnType: 'integer', required: true }, //total transaction amount
      externalAmount: { type: 'string', allowNull: true }, // amount will send to payment gateway
      payload: { type: 'json' }, //store request data object
      // result: { type: 'json' }, //store callback from payment gateway
      callback: { type: 'json', defaultsTo: {} }, //store callback from payment gateway
      status: { type: 'string', isIn: ['pending', 'cancelled', 'done', 'failed', 'reversed'], defaultsTo: 'pending' },
      respCode: { type: 'string', allowNull: true, defaultsTo: '' }, // map with response code from payment gateway
      respStatus: { type: 'string', allowNull: true, defaultsTo: '' }, // map with response status from payment gateway
      errorCode: { type: 'number', columnType: 'integer' },
      errorMsg: { type: 'string' },
      serviceId: { type: 'string' },
      // serviceName: { type: 'string' },
      user: { type: 'json' }

   },

   /**
    * @date 10/19/2021
    * @param {*} opts 
    * @returns 
    */
   updatePaymentGateWay: async (opts) => {
      const { RESPSTATUS, INVOICENO, GATEWAY, CALLBACKVALUE, TRANSREFID, REQUEST_TRANSRREFID, RESPCODE } = opts;
      let resultLog = RESPSTATUS == 'SUCCESS' ? { status: 0, err: 0, message: '' } : { status: 1, err: 1, message: 'The transaction is failed.' };
      try {
         let objectData = await PaymentGateWay.findOne({ where: { requestTransRefId: REQUEST_TRANSRREFID, gateway: GATEWAY }, select: PaymentGateWay.PUBLIC_FIELDS });
         if (!objectData || objectData.status !== 'pending') {
            return { status: 1, err: 1, paymentGateway: common.filterPublicFields('paymentgateway', objectData, false, 'PUBLIC_FIELDS'), message: "Bill Payment paid" }
         }

         let callback = JSON.parse(CALLBACKVALUE);
         let errorMsg = RESPSTATUS == 'SUCCESS' ? 'The transaction is done.' : 'The transaction is failed.';
         let status = RESPSTATUS == 'SUCCESS' ? 'done' : 'failed';

         const dbSession = mongoConnector.getSession();
         await dbSession.withTransaction(async function () {
            const collection = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection('paymentgateway');
            let updated = await collection.updateOne({ _id: ObjectId(objectData.id), status: 'pending' }, {
               $set: {
                  status, respCode: RESPCODE,
                  callback, errorMsg,
                  executeTransRefId: TRANSREFID,
                  errorCode: RESPCODE,
                  respStatus: RESPSTATUS
               }
            }, { session: dbSession });

            if (updated.result.nModified == 0)
               throw new Error('Update paymentgateway failed.');
         });

         resultLog.paymentGateway = common.filterPublicFields('paymentgateway',
            Object.assign({}, objectData, {
               status, respCode: RESPCODE,
               callback, errorMsg,
               executeTransRefId: TRANSREFID,
               errorCode: RESPCODE,
               respStatus: RESPSTATUS
            }), false, 'TRANSACTION_FIELDS');

         return resultLog;
      } catch (e) {
         sails.log(e);
         log.logFile('PaymentGateWay', 'updatePaymentGateWay', 'ERROR', { err: e.stack });
         return { status: 1, err: 1, message: e.message }
      }
   },

}
