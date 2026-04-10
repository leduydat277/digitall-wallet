/**
 * Fee - when set fee for service of a offer, need to select currency
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */
const moment = require('moment');

module.exports = {

  PUBLIC_FIELDS: ['code', 'name', 'currency', 'type', 'tiers', 'desc'],
  TYPE: {
    FIXED: 'fixed',
    PERCENT: 'percent',
    STANDARD: 'standard',
    ADVANCE: 'advance'
  },
  cache: {},
  triggerAction: ['history'],//history',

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

  calculate: async function (ids, distributions, transTrail) {
    if (ids.length == 0)
      return transTrail;

    let feeResult = await Fee.calculateWithAmount(ids, distributions, {
      amount: transTrail.outputMessage.AMOUNT, discountAmount: transTrail.outputMessage.DISCOUNTAMOUNT,
      billIdLength: (transTrail.outputMessage.TRANSBODY.BILLID || '').length, currency: transTrail.outputMessage.CURRENCY,
      ...transTrail.outputMessage.TRANSBODY,
      ...transTrail.outputMessage.USERSTATISTIC
    })

    if (feeResult.status == 1) {
      transTrail = await TransactionTrail.updateOne({ id: transTrail.id }, {
        status: Transaction.STATUS.FAILED,
        errorCode: feeResult.errorCode, errorMsg: feeResult.errorMsg
      })
      return transTrail;
    }
    //log to amountCalculating
    let decimalDigits = 5;
    try {
      decimalDigits = Config.data.MONEY_SETTING.subConfigs[`${currency}_DECIMAL_DIGITS`].value;
    } catch (e) {
    }
    transTrail.amountCalculating.endAmount = common.roundMoneyUp(transTrail.amountCalculating.endAmount + feeResult.endAmount, decimalDigits); //+= feeResult.endAmount;
    transTrail.amountCalculating.totalDebitFee = common.roundMoneyUp(transTrail.amountCalculating.totalDebitFee + feeResult.totalDebitFee, decimalDigits); //+= feeResult.totalDebitFee;
    transTrail.amountCalculating.totalCreditFee = common.roundMoneyUp(transTrail.amountCalculating.totalCreditFee + feeResult.totalCreditFee, decimalDigits); //+= feeResult.totalCreditFee;

    transTrail.amountCalculating.feeCalculating = feeResult.feeCalculating;
    transTrail.transStepLog[`${transTrail.transStep}`].feeCalculating = feeResult.feeCalculating;
    transTrail.outputMessage.FEECALCULATING = [];
    transTrail.transStepLog[`${transTrail.transStep}`].distributionCalculating = {};
    feeResult.feeCalculating.forEach(log => {
      transTrail.outputMessage.FEECALCULATING.push({
        id: log.fee.id, name: log.fee.name, glTarget: log.fee.glTarget, debit: log.feeValue.debit, credit: log.feeValue.credit
      })

      transTrail.amountCalculating.distributionCalculating[log.fee.id] = feeResult.distributionCalculating[log.fee.id];
      transTrail.transStepLog[`${transTrail.transStep}`].distributionCalculating[log.fee.id] = feeResult.distributionCalculating[log.fee.id];
      transTrail.outputMessage.DISTRIBUTIONCALCULATING[log.fee.id] = feeResult.distributionCalculating[log.fee.id].distributionValue;
    })

    //save to output message
    transTrail.outputMessage.TOTALAMOUNT = transTrail.amountCalculating.endAmount;
    transTrail.outputMessage.DEBITFEE = transTrail.amountCalculating.totalDebitFee;
    transTrail.outputMessage.CREDITFEE = transTrail.amountCalculating.totalCreditFee;

    // no need to update on db at this time
    // transTrail = await TransactionTrail.updateOne({id: transTrail.id}, {
    //   amountCalculating: transTrail.amountCalculating, transStepLog: transTrail.transStepLog,
    //   outputMessage: transTrail.outputMessage
    // })

    return transTrail;
  },

  /**
   * @description calculate fee with feeInputs = {amount, discountAmount}
   * @param ids
   * @param distributions
   * @param feeInputs
   * @returns {Promise<{feeCalculating: Array, distributionCalculating: {}, status: number}>}
   */
  calculateWithAmount: async function (ids, distributions, feeInputs) {
    let fees = await Fee.find({ where: { id: ids }, select: ['code', 'name', 'desc', 'glTarget', 'currency', 'tiers', 'status', 'updatedAt'] });

    let result = { feeCalculating: [], distributionCalculating: {}, status: 0, endAmount: 0, totalDebitFee: 0, totalCreditFee: 0 };

    for (let k = 0; k < fees.length; k++) {
      let fee = fees[k];
      //fee error, fee inactive
      if (fee.status === constant.STATUS_INT.INACTIVE) {
        result.feeCalculating.push({ fee: { id: fee.id, status: fee.status }, status: 1 });
        result = Object.assign(result, { status: 1, errorCode: 9041, errorMsg: 'Fee calculating fail' })
        return result;
      }

      let tierApplied = null; //default
      for (let i = 0; i < fee.tiers.length; i++) {
        let tierCondition = fee.tiers[i].condition;
        let isMatchCondition = !tierCondition ? true : expression.parse(tierCondition).evaluate(feeInputs);
        //console.log('check fee: ', isMatchCondition + ', ' + tierCondition + ', ' + transTrail.outputMessage.AMOUNT)
        if (isMatchCondition) {
          tierApplied = fee.tiers[i];
          let tierCalculated = await Fee.calculateFee(feeInputs, fee.tiers[i]);
          result.feeCalculating.push({
            fee: { id: fee.id, name: fee.name, tiers: fee.tiers, glTarget: fee.glTarget, currency: fee.currency, status: fee.status },
            feeValue: tierCalculated, feeInputs, status: 0
          });

          result.endAmount += tierCalculated.debit;
          result.totalDebitFee += tierCalculated.debit;
          result.totalCreditFee += tierCalculated.credit;

          //distribution
          let distribution = await Distribution.calculateWithFee(fee.id, distributions[fee.id], tierCalculated, feeInputs.currency);
          result.distributionCalculating[fee.id] = distribution;
          if (distribution.status == 1) {
            result = Object.assign(result, { status: 1, errorCode: 9042, errorMsg: 'Distribution calculating fail' })
            return result;
          }
          break;

        }
      }

      if (!tierApplied) { // truong hop ko match voi tier nao tra ve error
        result.feeCalculating.push({
          fee: { id: fee.id, name: fee.name, tiers: fee.tiers, currency: fee.currency, status: fee.status },
          feeInputs, status: 1
        });
        result = Object.assign(result, { status: 1, errorCode: 9041, errorMsg: 'Fee calculating fail' })
        break;
      }
    }

    return result;
  },

  bootstrap: () => {
   
    addMappingFunctions();
  },

  /**
        * @author  Dev01
        * @function: calculateFee(use to calculate fee for engine)
        * @creator  : Dev01: init function
        * @editor1 : Dev02:add origindebitFee, orginCreditFee

     */

  calculateFee: async (feeInput, tier, currency) => {
    let tierCloned = { debit: 0, credit: 0, status: 0 };
    currency = currency || Config.data.LOCAL_CURRENCY.value;
    try {
      //calc debit
      if (tier.type === Fee.TYPE.STANDARD) {
        //some transaction bill payment are not passed amount param, so amount is NaN
        tierCloned.debit = !tier.debit.value ? 0 : expression.parse(tier.debit.value).evaluate({
          amount: feeInput.amount || 0,
          fixed: Number(tier.debit.fixed),
          percentage: Number(tier.debit.percentage)
        })


        tierCloned.credit = !tier.credit.value ? 0 : expression.parse(tier.credit.value).evaluate({
          amount: feeInput.amount || 0,
          fixed: Number(tier.credit.fixed),
          percentage: Number(tier.credit.percentage)
        })

      } else if (tier.type === Fee.TYPE.ADVANCE) {
        let feeInputs = { ...feeInput, feeInputs: feeInput }
        tierCloned.debit = !tier.debit.value ? 0 : expression.parse(tier.debit.value).evaluate(feeInputs)
        if (!!tierCloned.debit && tierCloned.debit.constructor.name == 'Promise') {
          tierCloned.debit = !!tierCloned.debit && tierCloned.debit.constructor.name == 'Promise' ? (await tierCloned.debit) : tierCloned.debit;
          if (tierCloned.debit == false) {
            tierCloned.debit = typeof tierCloned.debit == 'boolean' && tierCloned.debit == false && tier.debit.defaultValue ? expression.parse(tier.debit.defaultValue).evaluate({
              amount: feeInput.amount || 0,
              discountAmount: feeInput.discountAmount || 0
            }) : 0
          }
        }


        tierCloned.credit = !tier.credit.value ? 0 : expression.parse(tier.credit.value).evaluate(feeInputs)
        if (!!tierCloned.credit && tierCloned.credit.constructor.name == 'Promise') {
          tierCloned.credit = !!tierCloned.credit && tierCloned.credit.constructor.name == 'Promise' ? (await tierCloned.credit) : tierCloned.credit;
          if (tierCloned.credit == false) {
            tierCloned.credit = typeof tierCloned.credit == 'boolean' && tierCloned.credit == false && tier.credit.defaultValue ? expression.parse(tier.credit.defaultValue).evaluate({
              amount: feeInput.amount || 0,
              discountAmount: feeInput.discountAmount || 0
            }) : 0
          }
        }
      }

      tierCloned.debit = Math.abs(tierCloned.debit) < (!tier.debit.max ? Number.MAX_SAFE_INTEGER : Math.abs(tier.debit.max)) ? tierCloned.debit : tier.debit.max;
      tierCloned.credit = Math.abs(tierCloned.credit) < (!tier.credit.max ? Number.MAX_SAFE_INTEGER : Math.abs(tier.credit.max)) ? tierCloned.credit : tier.credit.max;
    } catch (e) {
      tierCloned.status = 1;
      return tierCloned;
    }

    try {
      let roundingFunc = common.roundMoneyUp;
      try {
        let roundingRule = Config.data.MONEY_SETTING.subConfigs[`FEE_ROUNDING_RULE`].value;
        roundingFunc = roundingRule == 'up' ? common.roundMoneyUp : common.roundMoneyDown;
      } catch (e) {
      }
      let decimalDigits = 5;
      try {
        decimalDigits = Config.data.MONEY_SETTING.subConfigs[`${currency}_DECIMAL_DIGITS`].value;
      } catch (e) {
      }

      tierCloned.debit = roundingFunc(tierCloned.debit, decimalDigits)
      tierCloned.credit = roundingFunc(tierCloned.credit, decimalDigits)
    } catch (e) {
    }

    return tierCloned;
  }
};

let calculateFeeV2 = (feeInput, tier, currency) => {
  let tierCloned = { debit: 0, credit: 0, status: 0 };
  currency = currency || Config.data.LOCAL_CURRENCY.value;
  try {
    //calc debit
    if (tier.type === Fee.TYPE.STANDARD) {
      //some transaction bill payment are not passed amount param, so amount is NaN
      tierCloned.debit = !tier.debit.value ? 0 : expression.parse(tier.debit.value).evaluate({
        amount: feeInput.amount || 0,
        fixed: Number(tier.debit.fixed),
        percentage: Number(tier.debit.percentage)
      })

      tierCloned.credit = !tier.credit.value ? 0 : expression.parse(tier.credit.value).evaluate({
        amount: feeInput.amount || 0,
        fixed: Number(tier.credit.fixed),
        percentage: Number(tier.credit.percentage)
      })
    } else if (tier.type === Fee.TYPE.ADVANCE) {
      tierCloned.debit = !tier.debit.value ? 0 : expression.parse(tier.debit.value).evaluate({
        amount: feeInput.amount || 0,
        discountAmount: feeInput.discountAmount || 0
      })
      tierCloned.credit = !tier.credit.value ? 0 : expression.parse(tier.credit.value).evaluate({
        amount: feeInput.amount || 0,
        discountAmount: feeInput.discountAmount || 0
      })
    }

    tierCloned.debit = Math.abs(tierCloned.debit) < (tier.debit.max !== 0 && !tier.debit.max ? Number.MAX_SAFE_INTEGER : Math.abs(tier.debit.max)) ? tierCloned.debit : tier.debit.max;
    tierCloned.credit = Math.abs(tierCloned.credit) < (tier.credit.max !== 0 && !tier.credit.max ? Number.MAX_SAFE_INTEGER : Math.abs(tier.credit.max)) ? tierCloned.credit : tier.credit.max;
  } catch (e) {
    tierCloned.status = 1;
    return tierCloned;
  }

  try {
    tierCloned.debit = common.roundMoney(tierCloned.debit, Config.data.MONEY_SETTING.subConfigs[`${currency}_DECIMAL_DIGITS`].value)
    tierCloned.credit = common.roundMoney(tierCloned.credit, Config.data.MONEY_SETTING.subConfigs[`${currency}_DECIMAL_DIGITS`].value)
  } catch (e) {
  }

  return tierCloned;
}

let addMappingFunctions = () => {
  expression.addFunction('getSpecialFeeFromCredit', FEEFUNC.getSpecialFeeFromCredit)
  expression.addFunction('getSpecialFeeFromDebit', FEEFUNC.getSpecialFeeFromDebit)
  expression.addFunction('getCustomDebitFee', FEEFUNC.getCustomDebitFee)
  expression.addFunction('getCustomCreditFee', FEEFUNC.getCustomCreditFee)
  expression.addFunction('getSpecialServiceFee', FEEFUNC.getSpecialServiceFee)
  expression.addFunction('getGlobalConfigByCode', FEEFUNC.getGlobalConfigByCode)
  expression.addFunction('getSpecialCreditFeeByService', FEEFUNC.getSpecialCreditFeeByService)
  expression.addFunction('getSpecialDebitFeeByService', FEEFUNC.getSpecialDebitFeeByService)

}

let getCustomFee = async (phone, client, serviceId, productId, amount, side) => {
  try {
    if (phone && client) {
      let user = await sails.models[client].findOne({ phone: phone, status: constant.STATUS.ACTIVE }).select('services');
      if (!user || !user.services || !user.services[serviceId] || !user.services[serviceId][productId]) return false;

      let feeId = user.services[serviceId][productId].fee;
      if (!feeId) {
        return 0;
      }

      let fee = await Fee.findOne({ where: { id: feeId }, select: ['code', 'name', 'tiers', 'status'] })
      //fee error, fee inactive
      if (!fee || fee.status === constant.STATUS_INT.INACTIVE) {
        return false;
      }

      let tier = null; //default
      for (let i = 0; i < fee.tiers.length; i++) {
        let tierCondition = fee.tiers[i].condition;
        let isMatchCondition = !tierCondition ? true : expression.parse(tierCondition).evaluate({ amount });
        if (isMatchCondition) {
          tier = fee.tiers[i];
          if (tier.type === Fee.TYPE.STANDARD) {
            //some transaction bill payment are not passed amount param, so amount is NaN
            return !tier[side].value ? 0 : expression.parse(tier[side].value).evaluate({
              amount: amount || 0,
              fixed: Number(tier[side].fixed),
              percentage: Number(tier[side].percentage)
            })
          } else if (tier.type === Fee.TYPE.ADVANCE) {
            let feeValue = !tier[side].value ? 0 : expression.parse(tier[side].value).evaluate({ amount: amount || 0 })
            if (feeValue && feeValue.constructor.name == 'Promise') {
              feeValue = !!feeValue && feeValue.constructor.name == 'Promise' ? (await feeValue) : feeValue;
              return feeValue;
            }
          } else {
            return false
          }
        }
      }

      if (!tier) {
        return false;
      }
    } else
      return false;

  } catch (err) {
    return false;
  }
}

let getSpecialFeeByService = async (phone, client, serviceId, feeInputs, side) => {
  try {
    if (phone && client && serviceId) {
      let user = await sails.models[client].findOne({ phone: phone, status: constant.STATUS.ACTIVE }).select('fee');
      if (!user || !user.fee || !user.fee[serviceId] || !user.fee[serviceId]) return false;

      let feeId = user.fee[serviceId];
      if (!feeId) {
        return 0;
      }

      let fee = await Fee.findOne({ where: { id: feeId }, select: ['code', 'name', 'tiers', 'status'] })
      //fee error, fee inactive
      if (!fee || fee.status === constant.STATUS_INT.INACTIVE) {
        return false;
      }

      let tier = null; //default
      for (let i = 0; i < fee.tiers.length; i++) {
        let tierCondition = fee.tiers[i].condition;
        let isMatchCondition = !tierCondition ? true : expression.parse(tierCondition).evaluate(feeInputs);

        if (isMatchCondition) {
          tier = fee.tiers[i];
          if (tier.type === Fee.TYPE.STANDARD) {
            //some transaction bill payment are not passed amount param, so amount is NaN
            return !tier[side].value ? 0 : expression.parse(tier[side].value).evaluate({
              amount: feeInputs.amount || 0,
              fixed: Number(tier[side].fixed),
              percentage: Number(tier[side].percentage)
            })
          } else if (tier.type === Fee.TYPE.ADVANCE) {
            let feeValue = !tier[side].value ? 0 : expression.parse(tier[side].value).evaluate(feeInputs)
            if (feeValue && feeValue.constructor.name == 'Promise') {
              feeValue = !!feeValue && feeValue.constructor.name == 'Promise' ? (await feeValue) : feeValue;
              return feeValue;
            }
          } else {
            return false
          }
        }
      }

      if (!tier) {
        return false;
      }
    } else
      return false;

  } catch (err) {
    return false;
  }
}


let FEEFUNC = {
  getSpecialFeeFromDebit: async (SENDERPHONE, SENDERCLIENT, amount, discountAmount) => {
    try {
      if (SENDERPHONE && SENDERCLIENT) {
        let user = await sails.models[SENDERCLIENT].findOne({ phone: SENDERPHONE, status: constant.STATUS.ACTIVE }).select('fee');
        if (!user || !user.fee || !user.fee.type) return false;
        if (user.fee.type === Fee.TYPE.STANDARD) {
          user.fee.value = !user.fee.value ? 0 : expression.parse(user.fee.value).evaluate({
            amount: amount || 0,
            fixed: Number(user.fee.fixed),
            percentage: Number(user.fee.percentage)
          })
          return user.fee.value;

        } else if (user.fee.type === Fee.TYPE.ADVANCE) {
          user.fee.value = !user.fee.value ? 0 : expression.parse(user.fee.value).evaluate({
            amount: amount || 0,
            discountAmount: discountAmount || 0
          })
          return user.fee.value;
        }
        else {
          return false;
        }
      }
      else
        return false;

    } catch (err) {
      return false;
    }
  },
  getSpecialFeeFromCredit: async (RECEIVERPHONE, RECEIVERCLIENT, amount, discountAmount) => {
    try {
      if (RECEIVERPHONE && RECEIVERCLIENT) {
        let user = await sails.models[RECEIVERCLIENT].findOne({ phone: RECEIVERPHONE, status: constant.STATUS.ACTIVE }).select('fee');
        if (!user || !user.fee || !user.fee.type) return false;
        if (user.fee.type === Fee.TYPE.STANDARD) {
          user.fee.value = !user.fee.value ? 0 : expression.parse(user.fee.value).evaluate({
            amount: amount || 0,
            fixed: Number(user.fee.fixed),
            percentage: Number(user.fee.percentage)
          })
          return user.fee.value;

        } else if (user.fee.type === Fee.TYPE.ADVANCE) {
          user.fee.value = !user.fee.value ? 0 : expression.parse(user.fee.value).evaluate({
            amount: amount || 0,
            discountAmount: discountAmount || 0
          })
          return user.fee.value;
        }
        else {
          return false;
        }
      }
      else
        return false;

    } catch (err) {
      return false;
    }
  },

  getCustomDebitFee: async (phone, client, serviceId, productId, amount) => {
    return getCustomFee(phone, client, serviceId, productId, amount, 'debit')
  },

  getCustomCreditFee: async (phone, client, serviceId, productId, amount) => {
    return getCustomFee(phone, client, serviceId, productId, amount, 'credit')
  },

  getSpecialServiceFee: async (phone, client, serviceId, amount, discountAmount) => {
    if (!phone || !client || !serviceId) return false;

    try {
      let user = await sails.models[client].findOne({ phone, status: constant.STATUS.ACTIVE }).select('fee');
      if (!user || !user.fee || !user.fee[serviceId] || !user.fee[serviceId].type) return false;

      if (user.fee[serviceId].type === Fee.TYPE.STANDARD) {
        user.fee[serviceId].value = !user.fee[serviceId].value ? 0 : expression.parse(user.fee[serviceId].value).evaluate({
          amount: amount || 0,
          fixed: Number(user.fee[serviceId].fixed || 0),
          percentage: Number(user.fee[serviceId].percentage || 0)
        })
        user.fee[serviceId].value = user.fee[serviceId].value !== 0 && user.fee[serviceId].max &&
          user.fee[serviceId].value > user.fee[serviceId].max ? user.fee[serviceId].max : user.fee[serviceId].value
        return user.fee[serviceId].value;
      } else if (user.fee[serviceId].type === Fee.TYPE.ADVANCE) {
        user.fee[serviceId].value = !user.fee[serviceId].value ? 0 : expression.parse(user.fee[serviceId].value).evaluate({
          amount: amount || 0,
          discountAmount: discountAmount || 0
        })
        user.fee[serviceId].value = user.fee[serviceId].value !== 0 && user.fee[serviceId].max &&
          user.fee[serviceId].value > user.fee[serviceId].max ? user.fee[serviceId].max : user.fee[serviceId].value
        return user.fee[serviceId].value;
      } else {
        return false;
      }
    } catch (e) {
      log.logFile('Fee', 'getSpecialServiceFee', 'error', e.stack);
      return false;
    }
  },
  getGlobalConfigByCode: function (code) {
    try {
      if (!code) return null
      function castData(dataIn, dataType = 'number') {
        try {
          if (!dataIn) return null
          switch (dataType) {
            case 'number':
              return Number(expression.parse(dataIn).evaluate())
            case 'boolean':
              return Boolean(dataIn)
            default:
              return dataIn
          }
        } catch (error) {
          log.logFile('GlobalConfig', 'getConfigValue', error.stack);
          return null;
        }
      }
      let data = Config.data[GlobalConfig.CODE_CONFIG]?.subConfigs[code]?.value
      if (!data || data?.status !== GlobalConfig.STATUS.ACTIVE || moment(data.startAt).isAfter()) return null
      if (!data?.endAt || data?.endAt && moment(data.endAt).isAfter()) {
        return castData(data.formula, data.dataType)
      }
      return null

    } catch (error) {
      log.logFile('GlobalConfig', 'getConfigValue', error.stack);
      return null
    }
  },

  getSpecialDebitFeeByService: async (phone, client, serviceId, feeInputs) => {
    return getSpecialFeeByService(phone, client, serviceId, feeInputs, 'debit')
  },

  getSpecialCreditFeeByService: async (phone, client, serviceId, feeInputs) => {
    return getSpecialFeeByService(phone, client, serviceId, feeInputs, 'credit')
  },

}

