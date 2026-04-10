
/**
 * Distribution.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

module.exports = {

  PUBLIC_FIELDS: ['code', 'name', 'settlement', 'feeTarget', 'onBoardAgent', 'transAgent', 'redeemAgent', 'merchant', 'system', 'aggregator', 'distributor', 'customer', 'beneficiary', 'desc', 'updatedAt', 'onBoardRedeemAgent'],

  attributes: {
    code: { type: 'string', required: true }, // code of distribution, generated automatically by system
    name: { type: 'string', required: true }, // name of distribution, inputted by admin
    currency: { type: 'json', defaultsTo: {} },// currency object
    settlement: { type: 'string', isIn: ['realtime', 'endofday', 'endofweek', 'endofmonth'], required: true }, // time to process distribution, just support realtime for now, not support other yet
    //baseOn: {type: 'string', isIn: ['fee'], required: true}, // indicate which is shared, e.g. base on fee, base on total amount...
    note: { type: 'string', allowNull: true },
    feeTarget: { type: 'string', required: true }, //feeId - which fee may be applied

    onBoardAgent: { type: 'json', defaultsTo: { debit: 0, credit: 0 } },// {debit: number, credit: number} - percentage shared to agent who on board Subscriber
    transAgent: { type: 'json', defaultsTo: { debit: 0, credit: 0 } }, // {debit: number, credit: number} - percentage shared to agent who makes transaction
    redeemAgent: { type: 'json', defaultsTo: { debit: 0, credit: 0 } },// {debit: number, credit: number} - percentage shared to agent who make transaction redeem cashcode
    merchant: { type: 'json', defaultsTo: { debit: 0, credit: 0 } }, // {debit: number, credit: number} - percentage shared to merchant who makes transaction
    system: { type: 'json', defaultsTo: { debit: 100, credit: 100 } }, // {debit: number, credit: number} - percentate shared to system

    onBoardRedeemAgent: { type: 'json', defaultsTo: { debit: 0, credit: 0 } },// {debit: number, credit: number} - percentage shared to agent who on board Subscriber

    aggregator: { type: 'json', defaultsTo: { debit: 0, credit: 0 } }, // {debit: number, credit: number} - percentage shared to aggregator who  on board Merchant
    distributor: { type: 'json', defaultsTo: { debit: 0, credit: 0 } }, // {debit: number, credit: number} - percentage shared to agent who on board agent
    gl: { type: 'json', defaultsTo: [], columnType: 'array' }, //[{id:abc1000, code:'L100001',debit: number, credit: number},{id:abc111, code:'L1000012', debit: number, credit: number}],
    customer: { type: 'json', defaultsTo: { debit: 0, credit: 0 } }, // {debit: number, credit: number} - percentage shared to cashback for customer who  do transaction
    beneficiary: { type: 'json', defaultsTo: { debit: 0, credit: 0 } }, // {debit: number, credit: number} - percentage shared to cashback for customer who  do transaction

    desc: { type: 'string', defaultsTo: '' }, // description of distribution
    status: { type: 'number', defaultsTo: 1, columnType: 'integer' },//active/deactive. 0 is active, 1 is block
    lockedBy: { type: 'json', defaultsTo: {} }, // admin user who lock distribution
    activatedBy: { type: 'json', defaultsTo: {} }, // admin user who activate distribution
    statusChangedAt: { type: 'ref', columnType: 'datetime' },

    createdBy: { type: 'json', defaultsTo: {} },//{id, name, roles}
    updatedBy: { type: 'json', defaultsTo: {} },//{id, name, roles},

  },

  /**
   * 
   * @param feeId
   * @param feeValue
   * @param transTrail
   * @returns {Promise<*>}
   */
  calculate: async function (feeId, feeValue, transTrail) {
    let distribution = await Distribution.findOne({ where: { feeTarget: feeId }, select: Distribution.PUBLIC_FIELDS });
    distribution = common.filterPublicFields('distribution', distribution);
    let distributionValue = {};

    distributionValue.onBoardAgent = { debit: distribution.onBoardAgent.debit * feeValue.debit / 100, credit: distribution.onBoardAgent.credit * feeValue.credit / 100 }
    distributionValue.transAgent = { debit: distribution.transAgent.debit * feeValue.debit / 100, credit: distribution.transAgent.credit * feeValue.credit / 100 }
    distributionValue.redeemAgent = { debit: distribution.redeemAgent.debit * feeValue.debit / 100, credit: distribution.redeemAgent.credit * feeValue.credit / 100 }
    distributionValue.merchant = { debit: distribution.merchant.debit * feeValue.debit / 100, credit: distribution.merchant.credit * feeValue.credit / 100 }
    distributionValue.system = { debit: distribution.system.debit * feeValue.debit / 100, credit: distribution.system.credit * feeValue.credit / 100 }
    distributionValue.aggregator = { debit: distribution.aggregator.debit * feeValue.debit / 100, credit: distribution.aggregator.credit * feeValue.credit / 100 }
    distributionValue.distributor = { debit: distribution.distributor.debit * feeValue.debit / 100, credit: distribution.distributor.credit * feeValue.credit / 100 }

    let logDistribution = { ...distribution, feeValue, distributionValue };
    transTrail.amountCalculating.distributionCalculating[feeId] = logDistribution;
    transTrail.outputMessage.DISTRIBUTIONCALCULATING[feeId] = distributionValue;

    return transTrail;
  },

  /**
   * 
   * @param feeId
   * @param distId
   * @param feeValue
   * @param transTrail
   * @returns {Promise<*>}
   */
  calculate_v2: async function (feeId, distId, feeValue) {
    let distribution = await Distribution.findOne({ where: { id: distId }, select: Distribution.PUBLIC_FIELDS });
    if (!distribution) {
      let logDistribution = { distribution: 'null', feeValue, status: 1, errorCode: 9042, errorMsg: 'Distribution calculating fail' };
      transTrail.status = 'failed';
      transTrail.errorCode = logDistribution.errorCode;
      transTrail.errorMsg = logDistribution.errorMsg;
      return transTrail;
    }
    // console.log('0000 distribution: ', distribution);
    distribution = common.filterPublicFields('distribution', distribution);
    // console.log('1111 filtered distribution: ', distribution);
    let distributionValue = { id: distId, name: distribution.name, feeTarget: distribution.feeTarget };

    distributionValue.onBoardAgent = { debit: distribution.onBoardAgent.debit * feeValue.debit / 100, credit: distribution.onBoardAgent.credit * feeValue.credit / 100 }
    distributionValue.transAgent = { debit: distribution.transAgent.debit * feeValue.debit / 100, credit: distribution.transAgent.credit * feeValue.credit / 100 }
    distributionValue.redeemAgent = { debit: distribution.redeemAgent.debit * feeValue.debit / 100, credit: distribution.redeemAgent.credit * feeValue.credit / 100 }
    distributionValue.merchant = { debit: distribution.merchant.debit * feeValue.debit / 100, credit: distribution.merchant.credit * feeValue.credit / 100 }
    distributionValue.system = { debit: distribution.system.debit * feeValue.debit / 100, credit: distribution.system.credit * feeValue.credit / 100 }
    distributionValue.aggregator = { debit: distribution.aggregator.debit * feeValue.debit / 100, credit: distribution.aggregator.credit * feeValue.credit / 100 }
    distributionValue.distributor = { debit: distribution.distributor.debit * feeValue.debit / 100, credit: distribution.distributor.credit * feeValue.credit / 100 }

    try {
      let decimalDigits = Config.data.MONEY_SETTING.subConfigs[`${transTrail.outputMessage.CURRENCY}_DECIMAL_DIGITS`].value;

      distributionValue.onBoardAgent = { debit: common.roundMoney(distributionValue.onBoardAgent.debit, decimalDigits), credit: common.roundMoney(distributionValue.onBoardAgent.credit, decimalDigits) };
      distributionValue.transAgent = { debit: common.roundMoney(distributionValue.transAgent.debit, decimalDigits), credit: common.roundMoney(distributionValue.transAgent.credit, decimalDigits) };
      distributionValue.redeemAgent = { debit: common.roundMoney(distributionValue.redeemAgent.debit, decimalDigits), credit: common.roundMoney(distributionValue.redeemAgent.credit, decimalDigits) };
      distributionValue.merchant = { debit: common.roundMoney(distributionValue.merchant.debit, decimalDigits), credit: common.roundMoney(distributionValue.merchant.credit, decimalDigits) };
      distributionValue.system = { debit: common.roundMoney(distributionValue.system.debit, decimalDigits), credit: common.roundMoney(distributionValue.system.credit, decimalDigits) };
      distributionValue.aggregator = { debit: common.roundMoney(distributionValue.aggregator.debit, decimalDigits), credit: common.roundMoney(distributionValue.aggregator.credit, decimalDigits) };
      distributionValue.distributor = { debit: common.roundMoney(distributionValue.distributor.debit, decimalDigits), credit: common.roundMoney(distributionValue.distributor.credit, decimalDigits) };
    } catch (e) { }

    let logDistribution = { ...distribution, feeValue, distributionValue };
    transTrail.amountCalculating.distributionCalculating[feeId] = logDistribution;
    transTrail.outputMessage.DISTRIBUTIONCALCULATING[feeId] = distributionValue;

    return transTrail;
  },


  /**** For Engine
        * @author  Dev01
        * @function: calculateWithFee
        * @creator  : Dev01: init function
        * @editor1 : Dev02: add check exits distribution.customer
      * @editor2 : Dev02: fix round 2 decimalDigits (22/3/2020)
      * @editor3 :Dev01: fix distributionValue.system (14/4/2020)

     */
  calculateWithFee: async function (feeId, distId, feeValue, currency) {
    let distribution = await Distribution.findOne({ where: { id: distId }, select: Distribution.PUBLIC_FIELDS });
    if (!distribution) {
      let logDistribution = { distribution: 'null', status: 1, errorCode: 9042, errorMsg: 'Distribution calculating fail' };
      return logDistribution;
    }

    distribution = common.filterPublicFields('distribution', distribution);
    // console.log('1111 filtered distribution: ', distribution);
    let distributionValue = { id: distId, name: distribution.name, feeTarget: distribution.feeTarget };

    distributionValue.onBoardAgent = distribution.onBoardAgent ? { debit: distribution.onBoardAgent.debit * feeValue.debit / 100, credit: distribution.onBoardAgent.credit * feeValue.credit / 100 } : { debit: 0, credit: 0 }
    distributionValue.transAgent = distribution.transAgent ? { debit: distribution.transAgent.debit * feeValue.debit / 100, credit: distribution.transAgent.credit * feeValue.credit / 100 } : { debit: 0, credit: 0 }
    distributionValue.redeemAgent = distribution.redeemAgent ? { debit: distribution.redeemAgent.debit * feeValue.debit / 100, credit: distribution.redeemAgent.credit * feeValue.credit / 100 } : { debit: 0, credit: 0 }
    distributionValue.merchant = distribution.merchant ? { debit: distribution.merchant.debit * feeValue.debit / 100, credit: distribution.merchant.credit * feeValue.credit / 100 } : { debit: 0, credit: 0 }
    distributionValue.system = distribution.system ? { debit: distribution.system.debit * feeValue.debit / 100, credit: distribution.system.credit * feeValue.credit / 100 } : { debit: 0, credit: 0 }
    distributionValue.aggregator = distribution.aggregator ? { debit: distribution.aggregator.debit * feeValue.debit / 100, credit: distribution.aggregator.credit * feeValue.credit / 100 } : { debit: 0, credit: 0 }
    distributionValue.distributor = distribution.distributor ? { debit: distribution.distributor.debit * feeValue.debit / 100, credit: distribution.distributor.credit * feeValue.credit / 100 } : { debit: 0, credit: 0 }
    distributionValue.customer = distribution.customer ? { debit: distribution.customer.debit * feeValue.debit / 100, credit: distribution.customer.credit * feeValue.credit / 100 } : { debit: 0, credit: 0 }
    distributionValue.beneficiary = distribution.beneficiary ? { debit: distribution.beneficiary.debit * feeValue.debit / 100, credit: distribution.beneficiary.credit * feeValue.credit / 100 } : { debit: 0, credit: 0 }

    distributionValue.onBoardRedeemAgent = distribution.onBoardRedeemAgent ? { debit: distribution.onBoardRedeemAgent.debit * feeValue.debit / 100, credit: distribution.onBoardRedeemAgent.credit * feeValue.credit / 100 } : { debit: 0, credit: 0 }

    try {
      // let decimalDigits = Config.data.MONEY_SETTING.subConfigs[`${transTrail.outputMessage.CURRENCY}_DECIMAL_DIGITS`].value;
      let decimalDigits = 5;
      try {
        decimalDigits = Config.data.MONEY_SETTING.subConfigs[`${currency}_DECIMAL_DIGITS`].value;
      } catch (e) {
      }

      let roundingFunc = common.roundMoneyDown;
      try {
        let roundingRule = Config.data.MONEY_SETTING.subConfigs[`DISTRIBUTION_ROUNDING_RULE`].value;
        roundingFunc = roundingRule == 'up' ? common.roundMoneyUp : common.roundMoneyDown;
      } catch (e) {
      }

      distributionValue.onBoardAgent = { debit: roundingFunc(distributionValue.onBoardAgent.debit, decimalDigits), credit: roundingFunc(distributionValue.onBoardAgent.credit, decimalDigits) };
      distributionValue.transAgent = { debit: roundingFunc(distributionValue.transAgent.debit, decimalDigits), credit: roundingFunc(distributionValue.transAgent.credit, decimalDigits) };
      distributionValue.redeemAgent = { debit: roundingFunc(distributionValue.redeemAgent.debit, decimalDigits), credit: roundingFunc(distributionValue.redeemAgent.credit, decimalDigits) };
      distributionValue.merchant = { debit: roundingFunc(distributionValue.merchant.debit, decimalDigits), credit: roundingFunc(distributionValue.merchant.credit, decimalDigits) };
      distributionValue.system = { debit: roundingFunc(distributionValue.system.debit, decimalDigits), credit: roundingFunc(distributionValue.system.credit, decimalDigits) };
      distributionValue.aggregator = { debit: roundingFunc(distributionValue.aggregator.debit, decimalDigits), credit: roundingFunc(distributionValue.aggregator.credit, decimalDigits) };
      distributionValue.distributor = { debit: roundingFunc(distributionValue.distributor.debit, decimalDigits), credit: roundingFunc(distributionValue.distributor.credit, decimalDigits) };
      distributionValue.customer = { debit: roundingFunc(distributionValue.customer.debit, decimalDigits), credit: roundingFunc(distributionValue.customer.credit, decimalDigits) };
      distributionValue.beneficiary = { debit: roundingFunc(distributionValue.beneficiary.debit, decimalDigits), credit: roundingFunc(distributionValue.beneficiary.credit, decimalDigits) };

      distributionValue.onBoardRedeemAgent = { debit: roundingFunc(distributionValue.onBoardRedeemAgent.debit, decimalDigits), credit: roundingFunc(distributionValue.onBoardRedeemAgent.credit, decimalDigits) };

      let actorsSum = {
        debit: distributionValue.onBoardAgent.debit + distributionValue.transAgent.debit + distributionValue.redeemAgent.debit + distributionValue.merchant.debit + distributionValue.aggregator.debit + distributionValue.distributor.debit + distributionValue.customer.debit + distributionValue.beneficiary.debit + distributionValue.onBoardRedeemAgent.debit,
        credit: distributionValue.onBoardAgent.credit + distributionValue.transAgent.credit + distributionValue.redeemAgent.credit + distributionValue.merchant.credit + distributionValue.aggregator.credit + distributionValue.distributor.credit + distributionValue.customer.credit + distributionValue.beneficiary.credit + distributionValue.onBoardRedeemAgent.credit
      }

      distributionValue.system = {
        debit: common.roundMoneyUp((common.multiplyBy10Factor(feeValue.debit, decimalDigits) - common.multiplyBy10Factor(actorsSum.debit, decimalDigits)) / Math.pow(10, decimalDigits), decimalDigits),
        credit: common.roundMoneyUp((common.multiplyBy10Factor(feeValue.credit, decimalDigits) - common.multiplyBy10Factor(actorsSum.credit, decimalDigits)) / Math.pow(10, decimalDigits), decimalDigits)

      };

    } catch (e) {
      log.logFile('Distribution', 'calculateWithFee', e.stack);
    }

    let logDistribution = {
      distribution: distribution, feeValue, distributionValue, status: 0
    };

    return logDistribution;
  },

  bootstrap: () => {
   
  }
};


