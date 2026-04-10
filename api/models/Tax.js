/**
 * Tax.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

const ObjectId = require('mongodb').ObjectId;
const moment = require('moment')

module.exports = {

  PUBLIC_FIELDS: ['code', 'name', 'currency', 'type', 'tiers', 'desc'],
  TYPE: {
    FIXED: 'fixed',
    PERCENT: 'percent',
    STANDARD: 'standard',
    ADVANCE: 'advance'
  },
  cache: {},

  attributes: {
    code: { type: 'string', required: true },
    name: { type: 'string', required: true },
    desc: { type: 'string', defaultsTo: '' }, // description of fee

    //deprecated
    //payActor: {type: 'string', enum: ['both', 'debit', 'credit'], defaultsTo: 'debit'},

    glTarget: { type: 'string', defaultsTo: '', allowNull: true },//{glid, glcode, name}
    currency: { type: 'string', required: true }, // code of currency, e.g. MMD, USD...

    // new - each condition of transaction/user will be applied a different level of fee,  e.g amount < 100k will be applied value 1st of fee, amount < 1000k will be applied value 2nd of fee
    //
    // [{condition, type, debit: {value, max, fixed, percentage}, credit: {value, max, fixed, percentage}}]
    //
    // type: standard/advance,
    //      type = standard: value is fixed expression (percentage * amount + fixed), percentage & fixed value are required
    //      type = advance: value is custom expression of amount, (percentage & fixed input field) are hidden on frontend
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


  calculate: async function (taxIds, feeMap, transTrail) {
    if (taxIds.length == 0)
      return transTrail;

    let feesById = {};
    let feeLog = transTrail.outputMessage.FEECALCULATING; // [{id, name, debit, credit}]
    feeLog.forEach(el => {
      feesById[el.id] = el;
    })

    let result = { taxCalculating: [], status: 0, endAmount: 0, totalDebitTax: 0, totalCreditTax: 0 };

    let taxes = await Tax.find({ where: { id: taxIds }, select: ['tiers', 'status', 'name', 'code', 'glTarget'] });
    for (let i = 0; i < taxes.length; i++) {
      let tax = taxes[i];
      if (tax.status === constant.STATUS_INT.INACTIVE) {
        result.taxCalculating.push({ tax: { id: tax.id, status: tax.status }, status: 1 });
        result = Object.assign(result, { status: 1, errorCode: 9041, errorMsg: 'Tax calculating fail' })
        return result;
      }
      let taxesInput = {
        amount: transTrail.outputMessage.AMOUNT, currency: transTrail.outputMessage.CURRENCY,
        debitFee: transTrail.outputMessage.DEBITFEE, creditFee: transTrail.outputMessage.CREDITFEE,
        refDebitFee: 0, refCreditFee: 0
      }

      let refFees = feeMap[tax.id];
      refFees.forEach(id => {
        taxesInput.refDebitFee += feesById[id].debit;
        taxesInput.refCreditFee += feesById[id].credit;
      })


      let tierApplied = null; //default
      for (let i = 0; i < tax.tiers.length; i++) {
        let tierCondition = tax.tiers[i].condition;
        let isMatchCondition = !tierCondition ? true : expression.parse(tierCondition).evaluate(taxesInput);
        //console.log('check fee: ', isMatchCondition + ', ' + tierCondition + ', ' + transTrail.outputMessage.AMOUNT)
        if (isMatchCondition) {
          tierApplied = tax.tiers[i];
          let tierCalculated = await Fee.calculateFee(taxesInput, tax.tiers[i]);

          result.taxCalculating.push({
            tax: { id: tax.id, name: tax.name, tiers: tax.tiers, glTarget: tax.glTarget, currency: tax.currency, status: tax.status },
            taxValue: tierCalculated, taxesInput, status: 0
          });

          result.endAmount += tierCalculated.debit;
          result.totalDebitTax += tierCalculated.debit;
          result.totalCreditTax += tierCalculated.credit;
          break;
        } else if (i == tax.tiers.length - 1) {
          result.taxCalculating.push({
            tax: { id: tax.id, name: tax.name, tiers: tax.tiers, currency: tax.currency, status: tax.status },
            taxesInput, status: 1
          });
          result = Object.assign(result, { status: 1, errorCode: 9041, errorMsg: 'Tax calculating fail' });
          return result;
        }
      }
    }

    console.log('check tax calculating: ', result);

    if (result.status == 1) {
      transTrail = await TransactionTrail.updateOne({ id: transTrail.id }, {
        status: Transaction.STATUS.FAILED,
        errorCode: result.errorCode, errorMsg: result.errorMsg
      })
      return transTrail;
    }

    //log to amountCalculating
    let decimalDigits = 5;
    try {
      decimalDigits = Config.data.MONEY_SETTING.subConfigs[`${currency}_DECIMAL_DIGITS`].value;
    } catch (e) {
    }
    transTrail.amountCalculating.endAmount = common.roundMoneyUp(transTrail.amountCalculating.endAmount + result.endAmount, decimalDigits); //+= result.endAmount;
    transTrail.amountCalculating.totalDebitTax = common.roundMoneyUp(transTrail.amountCalculating.totalDebitTax + result.totalDebitTax, decimalDigits); //+= result.totalDebitTax;
    transTrail.amountCalculating.totalCreditTax = common.roundMoneyUp(transTrail.amountCalculating.totalCreditTax + result.totalCreditTax, decimalDigits); //+= result.totalCreditTax;

    transTrail.amountCalculating.taxCalculating = result.taxCalculating;
    transTrail.transStepLog[`${transTrail.transStep}`].taxCalculating = result.taxCalculating;
    transTrail.outputMessage.TAXCALCULATING = [];
    result.taxCalculating.forEach(log => {
      transTrail.outputMessage.TAXCALCULATING.push({
        id: log.tax.id, name: log.tax.name, glTarget: log.tax.glTarget, debit: log.taxValue.debit, credit: log.taxValue.credit
      })
    })

    //save to output message
    transTrail.outputMessage.TOTALAMOUNT = transTrail.amountCalculating.endAmount;
    transTrail.outputMessage.DEBITTAX = transTrail.amountCalculating.totalDebitTax;
    transTrail.outputMessage.CREDITTAX = transTrail.amountCalculating.totalCreditTax;

    console.log('check tax calculating 00: ', transTrail.outputMessage.DEBITTAX);

    return transTrail;
  },

  bootstrap: () => {
    // pubsub.subscribe('TRANSACTION_SUCCESS', handleTransactionSuccess);
  },

  taxInvoice: async (params) => {
    try {
      let { type, dateFormat, transRefId } = params
      if (!type || !dateFormat || !transRefId) return respCode.BAD_REQUEST
      let transtrail = await TransactionTrail.findOne({ id: transRefId })
      let createdAt = transtrail.createdAt
      let taxInvoice = type + moment(createdAt).format(dateFormat) + String(await Counters.getNextSequenceValue(type)).padStart(8, "0")
      await Transaction.updateOne({ transRefId: transRefId }, { taxInvoice: taxInvoice })
      return { err: 0, taxInvoice: taxInvoice }
    } catch (error) {
      return respCode.INTERNAL_SERVER_ERROR
    }
  }
};

const handleTransactionSuccess = async (msg, data) => {
  try {
    const transaction = data.transaction;
    if (!transaction) return

    let service = await Service.findOne({ id: transaction.service }).select(['code']);
    if (!service) return;

    if (!Config.data.SERVICE.subConfigs.TAX_INVOICE_CONFIG?.value?.[service.code]) return;

    const [prefix, dateFormat] = Config.data.SERVICE.subConfigs.TAX_INVOICE_CONFIG?.value[service.code].split(":");
    if (!prefix || !dateFormat) return;

    return Tax.taxInvoice({ type: prefix, dateFormat, transRefId: transaction.transRefId })
  } catch (e) {
    log.logFile('Tax', 'handleTransactionSuccess', 'error', { message: e.message, stack: e.stack });
    return;
  }
}