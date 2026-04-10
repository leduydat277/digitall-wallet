
/**
 * @description :: Config GL posting flow for each service
 */

let moment = require('moment');
let ObjectId = require('mongodb').ObjectId;

/**
 * @description :: input of an step
 */
let INPUT = {
  TransAmount: 0,
  TransOrigAmount: 0,
  Currency: '',

  SenderId: '',
  ReceiverId: '',
  OnBoardAgentId: '',
  AggregatorId: '',

  GLExtendedCode: '',

  //distribution of a fee
  OnBoardAgentDistribution: 0,
  AgentDistribution: 0,
  RedeemAgentDistribution: 0,
  SystemDistribution: 100,
  MerchantDistribution: 0,
  AggregatorDistribution: 0,
  DistributorDistribution: 0,
  SubscriberCashback: 0,
  BeneficiaryCashback: 0,
  //baseOn: null,

  //fee
  FeeGlTarget: null,
  FeeValue: 0,
  FeeDebitValue: 0, // debit value of a fee
  FeeCreditValue: 0, // credit value of a fee
  TotalDebitFee: 0, //
  TotalCreditFee: 0,

  TaxGlTarget: null,
  TaxDebitValue: 0, // debit value of a tax
  TaxCreditValue: 0, // credit value of a tax
  TotalDebitTax: 0, //
  TotalCreditTax: 0,

  DiscountDebitValue: 0, //debit discount amount of each discount item
  DiscountCreditValue: 0, // credit discount amount of each discount item
  TotalDebitDiscount: 0, // total debit discount amount of whole transaction
  TotalCreditDiscount: 0, // total credit discount amount of whole transaction

  //discount

  BillerDiscountAmount: 0, //biller, telco discount
};

module.exports = {

  attributes: {
    /**
     * @description :: refer to service code, unchangeable
     */
    code: { type: 'string', required: true }, //refer to service code, unchangeable
    /**
     * @description :: refer to service name, changeable
     */
    name: { type: 'string', required: true }, //refer to service name, changeable
    /**
     * @description :: refer to service description, changeable
     */
    desc: { type: 'string', defaultsTo: '' }, //refer to service description, changeable

    /**
     * @description :: define all step of a GL posting
     * @format :: [{amount, desc, debit: {type, rule, target}, credit: {type, rule, target}, isMultiComponents: boolean, componentType: fee/discount}]
     type: productLevel/glLevel
     rule: productLevel: id of Pocket Balance of client - refer to PocketType model
     glLevel: manual/mapping
     target: productLevel - sender/receiver. do 2 step: debit/credit on pocket + debit/credit on gl account corresponding
     glLevel: manual - select gl account in list
     mapping - gl account set in fee
     */
    glSteps: { type: 'json', required: true, columnType: 'array' },

    /**
     * @description :: admin user who create this definition
     * @format :: {id: userId, name: nameOfUser, roles: userRoles, client: userClient}
     */
    createdBy: { type: 'json' },
    /**
     * @description :: admin user who edit this definition. Need to approve ???
     * @format :: {id: userId, name: nameOfUser, roles: userRoles, client: userClient}
     */
    updatedBy: { type: 'json' }
  },

  ExecuteTransaction: async function (code, transTrail) {
    //db
    let transDef = await TransDefinition.findOne({ code });
    //cache
    // let transDef = TransDefinition.cache[code];
    if (!transDef) {
      log.logFile('TransDefinition', 'executeTransaction', 'FAIL - definition not found !!!', { code });
      transDef = {
        code: code, name: transTrail.serviceName, desc: transTrail.serviceDesc,
        glSteps: []
      }
    }

    if(transTrail.transType == 'adjustment'){
      transDef = transTrail.outputMessage.DYNAMICDEFINITION;
    }

    let journalEntry = {
      transaction: {
        id: transTrail.id,
        code: transTrail.code,
        service: transTrail.outputMessage.SERVICEID,
        name: transTrail.serviceName,
        amount: transTrail.outputMessage.AMOUNT,
        currency: transTrail.outputMessage.CURRENCY,
        desc: transTrail.serviceDesc,
        transType: 'normal',
        originTransRefId: transTrail.outputMessage.TRANSBODY.ORIGINTRANSREFID,
      },
      refGLs: [],
      glSteps: [],
      status: 'done'
    };

    let lengthSteps = transDef.glSteps.length, status = 0, stepOrder = 0;
    for (let i = 0; i < lengthSteps; i++) {
      let glStep = transDef.glSteps[i];
      if (glStep.isMultiComponents) {
        let componentType = glStep.componentType;
        let componentsCalculating = transTrail.outputMessage[`${componentType}Calculating`.toUpperCase()];//transTrail.amountCalculating[`${componentType}Calculating`];
        for (let j = 0; j < componentsCalculating.length && status == 0; j++) {
          let component = componentsCalculating[j];
          component.type = componentType;

          let glStepInValue = await executeTransactionStep(transTrail, glStep, component);
          status = glStepInValue.status;
          if (glStepInValue.amount != 0) {
            glStepInValue.stepOrder = stepOrder++;
            journalEntry.glSteps.push(glStepInValue);
            journalEntry.refGLs.push(glStepInValue.debit.target, glStepInValue.credit.target);
          }
        }
      } else {
        let glStepInValue = await executeTransactionStep(transTrail, glStep, { type: 'none' });
        status = glStepInValue.status;
        if(glStepInValue.amount != 0) {
          glStepInValue.stepOrder = stepOrder++;
          journalEntry.glSteps.push(glStepInValue);
          journalEntry.refGLs.push(glStepInValue.debit.target, glStepInValue.credit.target)
        }
      }

      if (status != 0)
        break;
    }


    if (!status) {
      status = 0;
      let transaction = null;

      const dbSession = mongoConnector.getSession();
      try {
        await dbSession.withTransaction(async function () {
          let stepCount = journalEntry.glSteps.length;
          for (let i = 0; i < stepCount; i++) {
            let glStepInValue = journalEntry.glSteps[i];
            glStepInValue = await makeGLStepPosting(glStepInValue, { Currency: journalEntry.transaction.currency }, dbSession)
          }

          await JournalEntryNew.createJournalEntries(journalEntry, dbSession);
          await PocketEntry.createPocketEntries(journalEntry, dbSession);

          transaction = await Transaction.recordTransactionACID(transTrail, dbSession);

          let rs = await mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection(TransactionTrail.tableName).updateOne({ _id: ObjectId(transTrail.id), status: Transaction.STATUS.PENDING }, { $set: {
              statusChangedAt: new Date(),
              status: transTrail.outputMessage.SERVICEACTIONPRIORITY == 'before' ? Transaction.STATUS.DONE : Transaction.STATUS.PROCESSING,
              updatedAt: new Date()
            }});

          if(rs.result.nModified == 0){
            throw new Error('Transaction not found or was processed');
          }

        });



        return { journalEntry: journalEntry, status: 0, transaction: transaction };
      } catch (e) {
        status = 1;
        sails.log(e);
        log.logFile('TransDefinition', 'makeGLStepPosting', e.message, { err: e, journalEntry });

      }
    }

    return { journalEntry: journalEntry, status: status == 0 ? 0 : 1 };
  },

  reverseGLFlow_deprecated: async function (transRefId, reversalTransRefId) {
    // console.log('reverse: ', transRefId)
    let journalEntries = await JournalEntryNew.find({ 'transRefId': transRefId});
    if (!journalEntries || journalEntries.length == 0)
      return { err: respCode.ERR_TRANS_CANNOT_REVERSED.err, message: respCode.ERR_TRANS_CANNOT_REVERSED.message, status: 1};
    journalEntries.sort((a, b) => a.stepOrder < b.stepOrder ? -1 : 1);

    let pocketEntries = await PocketEntry.find({ 'transRefId': transRefId});
    pocketEntries.sort((a, b) => a.stepOrder < b.stepOrder ? -1 : 1);

    //merge journal entry and pocket entry
    let journalEntry = {
      transaction: {
        id: reversalTransRefId,
        transType: 'reversal',
        currency: journalEntries[0].currency,
        originTransRefId: transRefId,
        service: journalEntries[0].service,
        name: journalEntries[0].serviceName,
      },
      glSteps: [],

      status: 'reversed'
    }
    for(let i = 0, j = 0, len = journalEntries.length; i < len; i++) {
      let jstep = journalEntries[i], pstep = pocketEntries[j];
      let isProductLevel = pstep && jstep.stepOrder == pstep.stepOrder;
      journalEntry.glSteps.push({
        amount: jstep.amount,
        desc: jstep.desc,
        debit: {
          type: isProductLevel && pstep.debit ? 'productLevel' : 'glLevel',
          target: jstep.debit,
          pocketId: isProductLevel ? pstep.debit : null,
          settlement: isProductLevel ? pstep.debitSettlement : null,
          n: isProductLevel ? pstep.debitN : null,
        },
        credit: {
          type: isProductLevel && pstep.credit ? 'productLevel' : 'glLevel',
          target: jstep.credit,
          pocketId: isProductLevel ? pstep.credit : null,
          settlement: isProductLevel ? pstep.creditSettlement : null,
          n: isProductLevel ? pstep.creditN : null,
        },

        stepOrder: jstep.stepOrder
      });

      j += isProductLevel ? 1 : 0;
    }

    for (let i = 0; i < journalEntry.glSteps.length; i++) {
      let stepEntry = journalEntry.glSteps[i];

      let temp = stepEntry.debit;
      stepEntry.debit = stepEntry.credit;
      stepEntry.credit = temp;
    }


    const dbSession = mongoConnector.getSession();
    try {
      await dbSession.withTransaction(async function () {
        for (let i = 0; i < journalEntry.glSteps.length; i++) {
          let stepEntry = Object.assign({}, journalEntry.glSteps[i]);

          stepEntry = await makeGLStepReversing(stepEntry, { Currency: journalEntry.transaction.currency }, dbSession);
        }

        await JournalEntryNew.createJournalEntries(journalEntry, dbSession);
        await PocketEntry.createPocketEntries(journalEntry, dbSession);
      });

      return { status: 0, err: 0, message: '', journalEntry: journalEntry }
    } catch (e) {
      sails.log(e);
      return {
        status: 1, err: respCode.ERR_TRANS_INTERRUPTED.err, message: respCode.ERR_TRANS_INTERRUPTED.message
      }
    }
  },

  /**
   * version 1.0.0
   * */
  reverseGLFlow: async function (transRefId, reversalTransRefId) {
    // console.log('reverse: ', transRefId)
    let journalEntry = await TransDefinition.generateReversalGLFlow(transRefId, reversalTransRefId);
    if (!journalEntry)
      return { err: respCode.ERR_TRANS_CANNOT_REVERSED.err, message: respCode.ERR_TRANS_CANNOT_REVERSED.message, status: 1};

    const dbSession = mongoConnector.getSession();
    try {
      await dbSession.withTransaction(async function () {
        await TransDefinition.doSettlement(journalEntry, dbSession);
      });

      return { status: 0, err: 0, message: '', journalEntry: journalEntry }
    } catch (e) {
      sails.log(e);
      return {
        status: 1, err: respCode.ERR_TRANS_INTERRUPTED.err, message: respCode.ERR_TRANS_INTERRUPTED.message
      }
    }
  },

  generateReversalGLFlow: async function(transRefId, reversalTransRefId){
    // console.log('reverse: ', transRefId)
    let journalEntries = await JournalEntryNew.find({ 'transRefId': transRefId});
    if (!journalEntries || journalEntries.length == 0)
      return null;
    journalEntries.sort((a, b) => a.stepOrder < b.stepOrder ? -1 : 1);

    let pocketEntries = await PocketEntry.find({ 'transRefId': transRefId});
    pocketEntries.sort((a, b) => a.stepOrder < b.stepOrder ? -1 : 1);

    //merge journal entry and pocket entry
    let journalEntry = {
      transaction: {
        id: reversalTransRefId,
        transType: 'reversal',
        currency: journalEntries[0].currency,
        originTransRefId: transRefId,
        service: journalEntries[0].service,
        name: journalEntries[0].serviceName,
      },
      glSteps: [],

      status: 'reversed'
    }
    for(let i = 0, j = 0, len = journalEntries.length; i < len; i++) {
      let jstep = journalEntries[i], pstep = pocketEntries[j];
      let isProductLevel = pstep && jstep.stepOrder == pstep.stepOrder;
      journalEntry.glSteps.push({
        amount: jstep.amount,
        desc: jstep.desc,
        debit: {
          type: isProductLevel && pstep.debit ? 'productLevel' : 'glLevel',
          target: jstep.debit,
          pocketId: isProductLevel ? pstep.debit : null,
          settlement: isProductLevel ? pstep.debitSettlement : null,
          n: isProductLevel ? pstep.debitN : null,
        },
        credit: {
          type: isProductLevel && pstep.credit ? 'productLevel' : 'glLevel',
          target: jstep.credit,
          pocketId: isProductLevel ? pstep.credit : null,
          settlement: isProductLevel ? pstep.creditSettlement : null,
          n: isProductLevel ? pstep.creditN : null,
        },

        stepOrder: jstep.stepOrder
      });

      j += isProductLevel ? 1 : 0;
    }

    for (let i = 0; i < journalEntry.glSteps.length; i++) {
      let stepEntry = journalEntry.glSteps[i];

      let temp = stepEntry.debit;
      stepEntry.debit = stepEntry.credit;
      stepEntry.credit = temp;
    }

    return journalEntry;
  },

  doSettlement: async function(journalEntry, dbSession) {
    for (let i = 0; i < journalEntry.glSteps.length; i++) {
      let stepEntry = Object.assign({}, journalEntry.glSteps[i]);

      stepEntry = await makeGLStepReversing(stepEntry, {Currency: journalEntry.transaction.currency}, dbSession);
    }

    await JournalEntryNew.createJournalEntries(journalEntry, dbSession);
    await PocketEntry.createPocketEntries(journalEntry, dbSession);
  }

};


/**
 *
 * @param transTrail
 * @param glStep {amount, desc, debit: {type, rule, target}, credit: {type, rule, target}, isMultiComponents: boolean, componentType: fee/discount}
 * @param component
 * @returns {Promise<Promise<void>|any>}
 */
let executeTransactionStep = async function (transTrail, glStep, component, dbSession) {
  let glStepInput = mappingGLStepInput(transTrail, component);

  let glStepInValue = Object.assign({ status: 0 }, glStep);

  let glStepAmount = calculateGLStepAmount(glStep, glStepInput);
  glStepInValue.amount = glStepAmount;
  if (isNaN(glStepAmount)) {
    glStepInValue.status = -1;//status nothing needed to reverse
    glStepInValue.errorMsg = 'Parse amount failed';
    log.logFile('doTransaction', 'calculateGLStepAmount', 'Parse amount failed', { glStepAmount, glStep, glStepInput });
    return glStepInValue;
  }

  let glStepAccounts = await mappingGLStepAccount(glStep, glStepInput);//return {debit: account, credit: account}
  glStepInValue.debit = glStepAccounts.debit;
  glStepInValue.credit = glStepAccounts.credit;
  if (!glStepInValue.debit || !glStepInValue.credit) {
    glStepInValue.status = -1;
    glStepInValue.errorMsg = 'mapping gl account failed';
    log.logFile('doTransaction', 'mappingGLStepAccount', 'mapping gl account failed', { glStepAccounts, glStep, glStepInput });
    return glStepInValue;
  }


  glStepInValue.timestamp = new Date();
  return glStepInValue;

};

let mappingGLStepInput = function (transTrail, component) {
  let input = Object.assign({}, INPUT);
  input.TransAmount = transTrail.outputMessage.TOTALAMOUNT;
  input.TransOrigAmount = transTrail.outputMessage.AMOUNT;
  input.Currency = transTrail.outputMessage.CURRENCY;

  input.SenderId = transTrail.outputMessage.SENDERID;
  input.SenderSettlement = transTrail.outputMessage.SENDERSETTLEMENT;
  input.SenderSettlementDates = transTrail.outputMessage.SENDERSETTLEMENTDATES;

  input.ReceiverId = transTrail.outputMessage.RECEIVERID;
  input.ReceiverSettlement = transTrail.outputMessage.RECEIVERSETTLEMENT;
  input.ReceiverSettlementDates = transTrail.outputMessage.RECEIVERSETTLEMENTDATES;

  input.OnBoardAgentId = transTrail.outputMessage.ONBOARDAGENTID;
  input.AggregatorId = transTrail.outputMessage.AGGREGATORID;

  input.GLExtendedCode = transTrail.processedBy.glCode || transTrail.processedBy.swiftCode;

  //fee
  if (component.type === constant.PRICING_TYPE.FEE) {
    input.FeeGlTarget = component.glTarget;
    input.FeeValue = component.value;
    input.FeeDebitValue = component.debit;
    input.FeeCreditValue = component.credit;

    let feeDistribution = transTrail.outputMessage.DISTRIBUTIONCALCULATING[component.id];
    if (feeDistribution) {
      input.OnBoardAgentDistribution = feeDistribution.onBoardAgent.debit + feeDistribution.onBoardAgent.credit;
      input.AgentDistribution = feeDistribution.transAgent.debit + feeDistribution.transAgent.credit;
      input.RedeemAgentDistribution = feeDistribution.redeemAgent.debit + feeDistribution.redeemAgent.credit;
      input.SystemDistribution = feeDistribution.system.debit + feeDistribution.system.credit;
      input.MerchantDistribution = feeDistribution.merchant.debit + feeDistribution.merchant.credit;
      input.AggregatorDistribution = feeDistribution.aggregator.debit + feeDistribution.aggregator.credit;
      input.DistributorDistribution = feeDistribution.distributor.debit + feeDistribution.distributor.credit;
      input.SubscriberCashback = feeDistribution.customer.debit + feeDistribution.customer.credit;
      input.BeneficiaryCashback = feeDistribution.beneficiary.debit + feeDistribution.beneficiary.credit;
    }
  } else if (component.type === constant.PRICING_TYPE.DISCOUNT) {

    input.FeeGlTarget = component.glTarget;
    input.DiscountDebitValue = component.debit;
    input.DiscountCreditValue = component.credit;
  }else if(component.type == constant.PRICING_TYPE.TAX){
    input.FeeGlTarget = component.glTarget;
    input.TaxDebitValue = component.debit;
    input.TaxCreditValue = component.credit;
  }


  input.TotalDebitFee = transTrail.outputMessage.DEBITFEE;
  input.TotalCreditFee = transTrail.outputMessage.CREDITFEE;

  input.TotalDebitTax = transTrail.outputMessage.DEBITTAX;
  input.TotalCreditTax = transTrail.outputMessage.CREDITTAX;

  input.TotalDebitDiscount = transTrail.outputMessage.DEBITDISCOUNT;
  input.TotalCreditDiscount = transTrail.outputMessage.CREDITDISCOUNT;

  input.BillerDiscountAmount = transTrail.outputMessage.DISCOUNTAMOUNT || 0;

  return input;
};

let calculateGLStepAmount = function (glStep, glStepInput) {
  try {
    let calculator = expression.parse(glStep.amount);
    let amount = calculator.evaluate(glStepInput);


    return amount;
  } catch (e) {
    sails.log(e);
    log.logFile('TransDefinition', 'calculateGLStepAmount', e.stack);
    return NaN;
  }
};

let mappingGLStepAccount = async function (glStep, glStepInput) {
  let debitAccount = null, creditAccount = null;
  try {
    //debit account
    debitAccount = await mappingAccount(glStep.debit, glStepInput);
    creditAccount = await mappingAccount(glStep.credit, glStepInput);
  } catch (e) {
    log.logFile('TransDefinition', 'mappingGLStepAccount', err.stack);
    sails.log(e);
  }
  return { debit: debitAccount, credit: creditAccount };
};

let mappingAccount = async function (glConfig, glStepInput) {
  let glAccountValue = Object.assign({}, glConfig);

  if (glAccountValue.type === 'glLevel') {
    if (glAccountValue.rule === 'manual') {
      glAccountValue.target = `${glAccountValue.target}`
    } else if (glAccountValue.rule === 'mapping') {
      glAccountValue.target = `${expression.parse(glAccountValue.target).evaluate(glStepInput)}`
    } else if (glAccountValue.rule == 'extended') {
      glAccountValue.target = `${glAccountValue.target}${glStepInput.GLExtendedCode}`;
    } else {
      return null;
    }
    // glAccountValue.glPosting = -1;
  } else if (glAccountValue.type === 'productLevel') {
    //console.log('mapping: ', glAccountValue, glStepInput)
    let targetPrefix = {sender: 'Sender', receiver: 'Receiver', onBoardAgent: 'OnBoardAgent', aggregator: 'Aggregator'};
    glAccountValue.pocketId = glStepInput[`${targetPrefix[glAccountValue.target]}Id`];
    glAccountValue.actor = glAccountValue.target;

    if(glAccountValue.target !== 'sender' && glAccountValue.target !== 'receiver' && !glStepInput[`${targetPrefix[glAccountValue.target]}Id`]){
      glAccountValue.type = 'glLevel';
      glAccountValue.rule = 'manual';
      glAccountValue.target = 'I100000101'; //or to gltarget ???
    }else{
      glAccountValue[`settlement`] = glStepInput[`${targetPrefix[glAccountValue.target]}Settlement`];
      glAccountValue[`n`] = glStepInput[`${targetPrefix[glAccountValue.target]}SettlementDates`];

      let pocketType = await PocketType.findOne({ id: glAccountValue.rule });
      glAccountValue.target = `${pocketType.glAccount}`;
    }
   
  }
  else {
    return null;
  }

  return glAccountValue;
};

/**
 *
 * @param glStepInValue {amount, desc, debit: {type, rule, target, actor, pocket}, credit: {type, rule, target, actor, pocket}, isMultiComponents: boolean, componentType: fee/discount}
 * @returns {Promise<void>}
 */
let makeGLStepPosting = async function (glStepInValue, glStepInput, dbSession) {
  glStepInValue.status = 0;
  //execute debit
  if (glStepInValue.debit.type === 'productLevel' && glStepInValue.debit.settlement == 'immediately') {
    await Pocket.debit(glStepInValue.debit.pocketId, glStepInValue.amount, dbSession);
  }


  //execute credit
  if (glStepInValue.credit.type === 'productLevel' && glStepInValue.credit.settlement == 'immediately') {
    await Pocket.credit(glStepInValue.credit.pocketId, glStepInValue.amount, dbSession);
  }


  return glStepInValue;
};

/**
 * reverse only success step without record
 * check if a step status = 0|null|undefined, it means success status or old record (success but no signed status)
 * @param glStepInValue
 * @param glStepInput
 * @returns {Promise<*>}
 */
let makeGLStepReversing = async function (glStepInValue, glStepInput, dbSession) {
  //eecute debit
  if (glStepInValue.debit.type === 'productLevel' && glStepInValue.debit.settlement == 'immediately') {// && !glStepInValue.debit.pocketPosting) {
    await Pocket.debit(glStepInValue.debit.pocketId, glStepInValue.amount, dbSession);
  }


  //execute credit
  if (glStepInValue.credit.type === 'productLevel' && glStepInValue.credit.settlement == 'immediately') {// && !glStepInValue.credit.pocketPosting) {
    await Pocket.credit(glStepInValue.credit.pocketId, glStepInValue.amount, dbSession);
  }


  return glStepInValue;
};
