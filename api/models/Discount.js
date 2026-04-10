/**
 * Discount.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

module.exports = {
  PUBLIC_FIELDS: ['code', 'name', 'currency', 'type', 'tires', 'desc'],
  TYPE: {
    FIXED: 'fixed',
    PERCENT: 'percent',
    STANDARD: 'standard',
    ADVANCE: 'advance',
    EXTERNAL: 'external'
  },
  cache: {},
  attributes: {

    code: { type: 'string', required: true },
    name: { type: 'string', required: true },
    desc: { type: 'string', defaultsTo: '' }, // description of fee

    glTarget: { type: 'string', defaultsTo: '', allowNull: true },//{glid, glcode, name}
    currency: { type: 'string', required: true }, // code of currency, e.g. MMD, USD...

    // new - each condition of transaction/user will be applied a different level of fee,  e.g amount < 100k will be applied value 1st of fee, amount < 1000k will be applied value 2nd of fee
    //
    // [{condition, type, debit: {value, max, fixed, percentage}, credit: {value, max, fixed, percentage}}]
    //
    // type: standard/advance,
    //      type = standard: value is fixed expression (percentage * amount + fixed), percentage & fixed value are required
    //      type = advance: value is custom expression of amount, (percentage & fixed input field) are hidden on frontend
    //      type = external: [{condition, type, debit: {url, params}, credit: {url, params}}] - params = string json
    tiers: { type: 'json', columnType: 'array', required: true },

    //ctg: {type: 'string', enum: ['system', '3rd'], defaultsTo: 'system'},//fee tra cho he thong hay ben thu 3 (NAPAS)

    status: { type: 'number', defaultsTo: 0, columnType: 'integer' },//active/deactive
    note: { type: 'string', defaultsTo: '' }, // note for active or lock
    lockedBy: { type: 'json', defaultsTo: {} }, // {id, name, roles, client} - admin user who locks the fee
    activatedBy: { type: 'json', defaultsTo: {} }, // {id, name, roles, client} - admin user who activates the fee
    statusChangedAt: { type: 'ref', columnType: 'datetime' }, // time admin user change status of the fee

    createdBy: { type: 'json', defaultsTo: {} }, // admin user who creates the fee
    updatedBy: { type: 'json', defaultsTo: {} }, // admin user who updates the fee
  },

  calculate: async function (ids, transTrail) {
    if (ids.length == 0)
      return transTrail;

    let discountResult = await Discount.calculateWithAmount(ids, {
      amount: transTrail.outputMessage.AMOUNT, totalAmount: transTrail.outputMessage.TOTALAMOUNT, currency: transTrail.outputMessage.CURRENCY,
      ...transTrail.outputMessage.TRANSBODY,
      ...transTrail.outputMessage.USERSTATISTIC,
      TRANSTEP: transTrail.transStep
    });

    if (discountResult.status == 1) {
      transTrail = await TransactionTrail.updateOne({ id: transTrail.id }, {
        status: Transaction.STATUS.FAILED,
        errorCode: discountResult.errorCode, errorMsg: discountResult.errorMsg
      });
      return transTrail;
    }
    //log to amountCalculating
    let decimalDigits = 5;
    try {
      decimalDigits = Config.data.MONEY_SETTING.subConfigs[`${currency}_DECIMAL_DIGITS`].value;
    } catch (e) {
    }
    transTrail.amountCalculating.endAmount = common.roundMoneyUp(transTrail.amountCalculating.endAmount - discountResult.endAmount, decimalDigits); //-= discountResult.endAmount;
    transTrail.amountCalculating.totalDebitDiscount = discountResult.totalDebitDiscount;
    transTrail.amountCalculating.totalCreditDiscount = discountResult.totalCreditDiscount;

    transTrail.amountCalculating.discountCalculating = discountResult.discountCalculating;
    transTrail.transStepLog[`${transTrail.transStep}`].discountCalculating = discountResult.discountCalculating;
    transTrail.outputMessage.DISCOUNTCALCULATING = [];
    discountResult.discountCalculating.forEach(log => {
      transTrail.outputMessage.DISCOUNTCALCULATING.push({
        id: log.discount.id, name: log.discount.name, title: log.discount.title, glTarget: log.discount.glTarget, debit: log.discountValue.debit, credit: log.discountValue.credit
      })
    });

    //save to output message
    transTrail.outputMessage.DEBITDISCOUNT = discountResult.totalDebitDiscount;
    transTrail.outputMessage.CREDITDISCOUNT = discountResult.totalCreditDiscount;

  

    return transTrail;
  },

  /**
   * @description calculate fee with feeInputs = {amount, discountAmount}
   * @param ids
   * @param distributions
   * @param feeInputs
   * @returns {Promise<{feeCalculating: Array, distributionCalculating: {}, status: number}>}
   */
  calculateWithAmount: async function (ids, discountInputs) {
    let discounts = await Discount.find({ where: { id: ids }, select: ['code', 'name', 'desc', 'glTarget', 'currency', 'tiers', 'status', 'updatedAt'] });

    let result = { discountCalculating: [], status: 0, endAmount: 0, totalDebitDiscount: 0, totalCreditDiscount: 0 };

    for (let k = 0; k < discounts.length; k++) {
      let discount = discounts[k];
      //fee error, fee inactive
      if (discount.status === constant.STATUS_INT.INACTIVE) {
        result.discountCalculating.push({ discount: { id: discount.id, status: discount.status }, status: 1 });
        result = Object.assign(result, { status: 1, errorCode: 9044, errorMsg: 'Discount calculating fail' });
        return result;
      }

      let tierApplied = null; //default
      for (let i = 0; i < discount.tiers.length; i++) {
        let tierCondition = discount.tiers[i].condition;
        let isMatchCondition = !tierCondition ? true : expression.parse(tierCondition).evaluate(discountInputs);
        //console.log('check fee: ', isMatchCondition + ', ' + tierCondition + ', ' + transTrail.outputMessage.AMOUNT)
        if (isMatchCondition) {
          tierApplied = discount.tiers[i];
          let tierCalculated = null;
          if (tierApplied.type !== Discount.TYPE.EXTERNAL)
            tierCalculated = calculateDiscount(discountInputs, discount.tiers[i]);
          else tierCalculated = await calculateExternalDiscount(discountInputs, discount.tiers[i]);
          result.discountCalculating.push({
            discount: { id: discount.id, name: discount.name, title: tierCalculated.title, tiers: discount.tiers, glTarget: discount.glTarget, currency: discount.currency, status: discount.status },
            discountValue: tierCalculated, discountInputs, status: 0
          });

          if (tierCalculated.status == 1) {
            result = Object.assign(result, { status: 1, errorCode: tierCalculated.errorCode || 9044, errorMsg: tierCalculated.errorMsg || 'Discount calculating failed' });
            return result;
          }

          result.endAmount += tierCalculated.debit;
          result.totalDebitDiscount += tierCalculated.debit;
          result.totalCreditDiscount += tierCalculated.credit;

          break;
        }
      }

      if (!tierApplied) { // truong hop ko match voi tier nao tra ve error
        result.discountCalculating.push({
          discount: { id: discount.id, name: discount.name, tiers: discount.tiers, currency: discount.currency, status: discount.status },
          discountInputs, status: 1
        });
        result = Object.assign(result, { status: 1, errorCode: 9044, errorMsg: 'Calculating Discount got failed' });
        break;
      }
    }

    return result;
  },

  applyVoucher: async function (transBody) {
    if (!transBody.VOUCHER) return { err: 0, message: 'No voucher applied', status: 0 };
    try {
      let url = Config.data['LOYALTY_CONFIG'].subConfigs['URL'].value + Config.data['LOYALTY_CONFIG'].subConfigs['URL_APPLY_VOUCHERCODE'].value;
      let headers = {
        'accept-language': 'mm',
        apikey: Config.data['LOYALTY_CONFIG'].subConfigs['APIKEY'].value,
        appid: Config.data['LOYALTY_CONFIG'].subConfigs['APPID'].value,
      };
      let params = {
        voucherId: transBody.VOUCHER,
        partnerTransRefId: transBody.TRANSREFID,
        partnerTransactionAmount: transBody.AMOUNT,
        partnerCustomerId: transBody.SENDERUSERID,
        partnerMerchantId: transBody.RECEIVERUSERID,
        partnerShopId: transBody.SHOP_ID || transBody.SHOPID
      };

      let result = await restApi.request(url, headers, params);
      return { voucherApplication: result, err: result.errorCode, message: result.errorMsg, status: result.errorCode == 0 ? 0 : 1 }
    } catch (e) {
      if (!transBody.tryCount || transBody.tryCount < 3) {
        let event = {
          className: 'discount',
          funcName: 'applyVoucher',
          metadata: {
            VOUCHER: transBody.VOUCHER,
            TRANSREFID: transBody.TRANSREFID,
            AMOUNT: transBody.AMOUNT,
            SENDERUSERID: transBody.SENDERUSERID,
            RECEIVERUSERID: transBody.RECEIVERUSERID,
            SHOPID: transBody.SHOP_ID || transBody.SHOPID,
            tryCount: (transBody.tryCount || 0) + 1
          }
        }
        eventStream.scheduleEvent(eventStream.EVENT_TYPE.PARALLEL, event, 10000);
      }
      return { err: 8034, message: e.message || e.stack, status: 1 }
    }
  },

  retryApplyVoucher: async (meta) => {
    let {transRefId} = meta;

    let ObjectId = require('mongodb').ObjectId;
    let transTrail = await TransactionTrail.getDatastore().manager.collection(TransactionTrail.tableName).findOne({_id: ObjectId(transRefId)}, {status: 1, outputMessage: 1});
    if(!transTrail){
      return respCode.NOT_FOUND
    }

    return Discount.applyVoucher(transTrail.outputMessage.TRANSBODY);
  },

  bootstrap: () => {
  }
};

let calculateDiscount = (discountInput, tier, currency) => {
  let tierCloned = { debit: 0, credit: 0, status: 0 };
  currency = currency || Config.data.LOCAL_CURRENCY.value;
  try {
    //calc debit
    if (tier.type === Discount.TYPE.STANDARD) {
      //some transaction bill payment are not passed amount param, so amount is NaN
      tierCloned.debit = !tier.debit.value ? 0 : expression.parse(tier.debit.value).evaluate({
        amount: discountInput.amount || 0,
        fixed: Number(tier.debit.fixed),
        percentage: Number(tier.debit.percentage)
      });

      tierCloned.credit = !tier.credit.value ? 0 : expression.parse(tier.credit.value).evaluate({
        amount: discountInput.amount || 0,
        fixed: Number(tier.credit.fixed),
        percentage: Number(tier.credit.percentage)
      })
    } else if (tier.type === Discount.TYPE.ADVANCE) {
      tierCloned.debit = !tier.debit.value ? 0 : expression.parse(tier.debit.value).evaluate(discountInput);
      tierCloned.credit = !tier.credit.value ? 0 : expression.parse(tier.credit.value).evaluate(discountInput)
    }

    tierCloned.debit = Math.abs(tierCloned.debit) < (tier.debit.max !== 0 && !tier.debit.max ? Number.MAX_SAFE_INTEGER : Math.abs(tier.debit.max)) ? tierCloned.debit : tier.debit.max;
    tierCloned.credit = Math.abs(tierCloned.credit) < (tier.credit.max !== 0 && !tier.credit.max ? Number.MAX_SAFE_INTEGER : Math.abs(tier.credit.max)) ? tierCloned.credit : tier.credit.max;
  } catch (e) {
    tierCloned.status = 1;
    return tierCloned;
  }

  try {
    tierCloned.debit = common.roundMoney(tierCloned.debit, Config.data.MONEY_SETTING.subConfigs[`${currency}_DECIMAL_DIGITS`].value);
    tierCloned.credit = common.roundMoney(tierCloned.credit, Config.data.MONEY_SETTING.subConfigs[`${currency}_DECIMAL_DIGITS`].value)
  } catch (e) {
  }

  return tierCloned;
};

/****
   * @author  Dev01
   * @function: calculateExternalDiscount
   * @creator  : Dev01: init function
   * @editor1 : Dev02: change response return discount (09/06/2020)


  */

let calculateExternalDiscount = async (discountInput, tier, currency) => {
  let calculateSide = async function (discountInput, debitSide) {
    let url = debitSide.url;
    let requestParams = JSON.parse(debitSide.params);

    let keys = Object.keys(requestParams);
    for (let i = 0; i < keys.length; i++) {
      let key = keys[i];
      let valueParsed = expression.parse(requestParams[key]).evaluate(discountInput);
      requestParams[key] = valueParsed;
    }

    requestParams['hasConfirm'] = discountInput.TRANSTEP == 3;

    let headers = { 'accept-language': 'mm' };
    try {
      headers = {
        'accept-language': 'mm',
        apikey: Config.data['LOYALTY_CONFIG'].subConfigs['APIKEY'].value,
        appid: Config.data['LOYALTY_CONFIG'].subConfigs['APPID'].value,
      };

      // console.log('check biller request: ', url + ', ' + JSON.stringify(requestParams) )
      let result = await restApi.request(url, headers, requestParams);
      // return result && result.data && result.data.totalDiscount ? result.data.totalDiscount : 0;
      return result && result.data ? {
        totalDiscount: result.data.totalDiscount || 0, title: (result.data.promotion || {}).title
      } : { totalDiscount: 0, title: '', status: !discountInput.TRANSTEP || discountInput.TRANSTEP == 1 ? 0 : 1, errorCode: result.errorCode, errorMsg: result.errorMsg };
    } catch (e) {
      log.logFile('Discount', 'calculateExternalDiscount', 'Error', { err: e.stack });
      return { totalDiscount: 0, title: '', errorCode: 500, errorMsg: 'Can not connect to Loyalty system at the moment.', status: !discountInput.TRANSTEP || discountInput.TRANSTEP == 1 ? 0 : 1 }
    }
  };

  discountInput.SHOP_ID = discountInput.SHOPID || discountInput.SHOP_ID || '';

  let tierCloned = { debit: 0, credit: 0, status: 0, title: '' };
  if (!discountInput.VOUCHER || discountInput.VOUCHER.length == 0)
    return tierCloned;
  currency = currency || Config.data.LOCAL_CURRENCY.value;
  if (tier.debit.url && tier.debit.params) {
    let discount = await calculateSide(discountInput, tier.debit);
    if (discount.status == 1) { return Object.assign(tierCloned, { status: 1, errorCode: discount.errorCode, errorMsg: discount.errorMsg }); }
    tierCloned.debit = discount.totalDiscount;
    tierCloned.title = discount.title;
  }
  if (tier.credit.url && tier.credit.params) {
    let discount = await calculateSide(discountInput, tier.credit);
    if (discount.status == 1) { return Object.assign(tierCloned, { status: 1, errorCode: discount.errorCode, errorMsg: discount.errorMsg }); }
    tierCloned.credit = discount.totalDiscount;
  }

  try {
    tierCloned.debit = common.roundMoney(tierCloned.debit, Config.data.MONEY_SETTING.subConfigs[`${currency}_DECIMAL_DIGITS`].value);
    tierCloned.credit = common.roundMoney(tierCloned.credit, Config.data.MONEY_SETTING.subConfigs[`${currency}_DECIMAL_DIGITS`].value)
  } catch (e) {
  }

  return tierCloned;
};

let handleTransactionSuccess = (msg, data) => {
  let transaction = data.transaction;
  if (transaction && transaction.voucher && transaction.sender.client == 'customer') {
    try {
      let url = Config.data['LOYALTY_CONFIG'].subConfigs['URL'].value + Config.data['LOYALTY_CONFIG'].subConfigs['URL_APPLY_VOUCHERCODE'].value;
      let headers = {
        'accept-language': 'mm',
        apikey: Config.data['LOYALTY_CONFIG'].subConfigs['APIKEY'].value,
        appid: Config.data['LOYALTY_CONFIG'].subConfigs['APPID'].value,
      };
      let params = {
        voucherId: transaction.voucher,
        partnerTransRefId: transaction.transRefId,
        partnerTransactionAmount: transaction.origAmount,
        partnerCustomerId: transaction.sender.id,
        partnerMerchantId: transaction.refFields.RECEIVERUSERID,
        partnerShopId: transaction.refFields.SHOP_ID || transaction.refFields.SHOPID
      };

      restApi.request(url, headers, params).then(result => {
      }, err => {
        log.logFile('Discount', 'handleTransactionSuccess', err.stack)

      });
    } catch (e) {
      log.logFile('Discount', 'handleTransactionSuccess', e.stack)

    }
  }
};
