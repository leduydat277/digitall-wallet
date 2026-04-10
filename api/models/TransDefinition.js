
/**
 * @description :: Config GL posting flow for each service
 */


const moment = require('moment');
const ObjectId = require('mongodb').ObjectId;
const expr = require('expression-eval');

/**
 * @description :: input of an step
 */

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

  performTransaction: async function (transTrail, input) {
    let { ServiceId } = input;
    console.log('check input: ', input);
    if (!ServiceId)
      return { errorCode: 1, errorMsg: 'Missing serviceId' }

    let definition = await TransDefinition.findOne({ code: ServiceId });
    if (!definition) { //link bank account
      definition = { code: ServiceId, glSteps: [] };
    }

    if (input.transType == 'adjustment') {
      definition = input.DYNAMICDEFINITION;
    }

    let journalEntry = {
      transaction: {
        id: input.TransRefId,
        code: input.TransCode,
        service: input.ServiceId,
        name: input.ServiceName,
        amount: input.TransOrigAmount,
        currency: input.Currency,
        transType: input.TransType || 'normal',
        originTransRefId: input.OriginTransRefId,
      },
      refGLs: [],
      glSteps: [],
      status: 'done'
    };

    let lengthSteps = definition.glSteps.length, errorCode = 0, stepOrder = 0;
    for (let i = 0; i < lengthSteps; i++) {
      let glStep = definition.glSteps[i];
      if (glStep.isMultiComponents) {
        let componentType = glStep.componentType;
        let componentsCalculating = input[`${componentType}Calculating`];//transTrail.amountCalculating[`${componentType}Calculating`];
        for (let j = 0; j < componentsCalculating.length && errorCode == 0; j++) {
          let component = componentsCalculating[j];
          component.type = componentType;

          let glStepInValue = await executeTransactionStep(input, glStep, component);
          errorCode = glStepInValue.errorCode;
          if (glStepInValue.amount != 0) {
            glStepInValue.stepOrder = stepOrder++;
            journalEntry.glSteps.push(glStepInValue);
            journalEntry.refGLs.push(glStepInValue.debit.target, glStepInValue.credit.target);
          }
        }
      } else {
        let glStepInValue = await executeTransactionStep(input, glStep, { type: 'none' });
        errorCode = glStepInValue.errorCode;
        if (glStepInValue.amount != 0) {
          glStepInValue.stepOrder = stepOrder++;
          journalEntry.glSteps.push(glStepInValue);
          journalEntry.refGLs.push(glStepInValue.debit.target, glStepInValue.credit.target)
        }
      }

      if (errorCode != 0)
        break;
    }

    console.log('create journal entry: ', errorCode, journalEntry)

    if (errorCode == 0) {
      let transaction = null;

      const dbSession = mongoConnector.getSession();
      try {
        await dbSession.withTransaction(async function () {
          let stepCount = journalEntry.glSteps.length;
          for (let i = 0; i < stepCount; i++) {
            let glStepInValue = journalEntry.glSteps[i];
            glStepInValue = await makeStepPosting(glStepInValue, { Currency: journalEntry.transaction.currency }, dbSession)
          }

          const actors = []
          journalEntry.glSteps.forEach(step => {
            if (step.debit?.actor) {
              actors.push(step.debit.actor.charAt(0).toUpperCase() + step.debit.actor.slice(1));
            }
            if (step.credit?.actor) {
              actors.push(step.credit.actor.charAt(0).toUpperCase() + step.credit.actor.slice(1));
            }
          })
          let validatedBalance = await Pocket.validateLimitBalance(input, actors, dbSession);
          if (validatedBalance.errorCode !== 0) {
            journalEntry.validateBalanceResult = validatedBalance.detail
            throw new Error(validatedBalance.errorMsg);
          }
          
          await JournalEntryNew.createJournalEntries(journalEntry, dbSession);
          await PocketEntry.createPocketEntries(journalEntry, dbSession);

          transaction = await Transaction.recordTransactionACID(transTrail, dbSession);

          let rs = await mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection(TransactionTrail.tableName).updateOne({ _id: ObjectId(transTrail.id), status: Transaction.STATUS.PENDING }, {
            $set: {
              statusChangedAt: new Date(),
              status: Transaction.STATUS.PROCESSING,
              updatedAt: new Date()
            }
          });

          if (rs.result.nModified == 0) {
            throw new Error('Transaction not found or was processed');
          }
        });

        return { data: { journalEntry: journalEntry, transaction: transaction }, errorCode: 0, };
      } catch (e) {
        errorCode = 9101;
        sails.log(e);
        log.logFile('TransDefinition', 'makeGLStepPosting', e.message, { err: e, journalEntry });
      }
    }

    return { data: { journalEntry: journalEntry }, errorCode: errorCode };

  },

  reverseTransaction: async function (input) {
    let { transRefId } = input;
    if (!transRefId) {
      return { errorCode: 1, errorMsg: 'Mising transRefId: ' + transRefId };
    }

    let reversedGL = await TransDefinition.generateReversalGLFlow(transRefId);
    let dbSession = mongoConnector.getSession();
    try {
      await dbSession.withTransaction(async function (session) {
        //update origin transaction to reversed
        let transColl = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection(Transaction.tableName);
        await transColl.remove({ transRefId: transRefId }, { session: dbSession, justOne: 1 });

        //do posting
        await TransDefinition.doSettlement(reversedGL, dbSession);
      });
    } catch (e) {
      sails.log(e);
      return { errorMsg: 'Reversal GL get failed: ' + e.message, errorCode: 1 }
    }

    return { data: { journalEntry: reversedGL }, errorCode: 0 }
  },

  generateReversalGLFlow: async function (transRefId, reversalTransRefId) {
    // console.log('reverse: ', transRefId)
    let journalEntries = await JournalEntryNew.find({ 'transRefId': transRefId });
    if (!journalEntries || journalEntries.length == 0)
      return null;
    journalEntries.sort((a, b) => a.stepOrder < b.stepOrder ? -1 : 1);

    let pocketEntries = await PocketEntry.find({ 'transRefId': transRefId });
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
    for (let i = 0, j = 0, len = journalEntries.length; i < len; i++) {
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

  doSettlement: async function (journalEntry, dbSession) {
    for (let i = 0; i < journalEntry.glSteps.length; i++) {
      let stepEntry = Object.assign({}, journalEntry.glSteps[i]);

      stepEntry = await makeStepReversing(stepEntry, { Currency: journalEntry.transaction.currency }, dbSession);
    }

    await JournalEntryNew.createJournalEntries(journalEntry, dbSession);
    await PocketEntry.createPocketEntries(journalEntry, dbSession);
  }

};


/**
 *
 * @param input
 * @param transTrail
 * @param glStep {amount, desc, debit: {type, rule, target}, credit: {type, rule, target}, isMultiComponents: boolean, componentType: fee/discount}
 * @param component
 */
let executeTransactionStep = async function (input, glStep, component, dbSession) {
  let glStepInput = mappingStepInput(input, component);

  let glStepInValue = Object.assign({ errorCode: 0 }, glStep);

  let glStepAmount = calculateStepAmount(glStep, glStepInput);
  glStepInValue.amount = glStepAmount;
  if (isNaN(glStepAmount)) {
    glStepInValue.errorCode = -1;//status nothing needed to reverse
    glStepInValue.errorMsg = 'Parse amount failed';
    log.logFile('doTransaction', 'calculateGLStepAmount', 'Parse amount failed', { glStepAmount, glStep, glStepInput });
    return glStepInValue;
  }

  let glStepAccounts = await mappingStepAccount(glStep, glStepInput);//return {debit: account, credit: account}
  glStepInValue.debit = glStepAccounts.debit;
  glStepInValue.credit = glStepAccounts.credit;
  if (!glStepInValue.debit || !glStepInValue.credit) {
    glStepInValue.errorCode = -1;
    glStepInValue.errorMsg = 'Mapping gl account failed';
    log.logFile('doTransaction', 'mappingGLStepAccount', 'mapping gl account failed', { glStepAccounts, glStep, glStepInput });
    return glStepInValue;
  }


  glStepInValue.timestamp = new Date();
  return glStepInValue;

};

let mappingStepInput = function (input, component) {
  let stepInput = JSON.parse(JSON.stringify(input));

  if (component) {
    stepInput.FeeGlTarget = component.glTarget;
    let compMap = { fee: 'Fee', discount: 'Discount', tax: 'Tax' };
    stepInput[`${compMap[component.type]}DebitValue`] = component.debit;
    stepInput[`${compMap[component.type]}CreditValue`] = component.credit;

    if (component.type == constant.PRICING_TYPE.FEE) {
      let feeDistribution = input.distributionCalculating[component.id];
      if (feeDistribution) {
        let parties = ['OnBoardAgent', 'Agent', 'RedeemAgent', 'System', 'Merchant', 'Aggregator', 'Distributor', 'OnBoardRedeemAgent'];
        let distMap = {
          'OnBoardAgent': 'onBoardAgent', 'Agent': 'transAgent', 'RedeemAgent': 'redeemAgent', 'System': 'system', 'Merchant': 'merchant', 'Aggregator': 'aggregator', 'Distributor': 'distributor', 'OnBoardRedeemAgent': 'onBoardRedeemAgent'
        }
        for (let p of parties) {
          let distribution = feeDistribution[distMap[p]];
          stepInput[p + 'Distribution'] = distribution.debit + distribution.credit;
        }
      }
    }
  }
  return stepInput;
}

let calculateStepAmount = function (glStep, glStepInput) {
  try {
    let amount = 0;
    try {
      let calculator = expression.parse(glStep.amount);
      amount = calculator.evaluate(glStepInput);
    } catch (error) {
      amount = expr.eval(expr.parse(glStep.amount), glStepInput);
    }

    let decimalDigits = 5;
    try {
      decimalDigits = Config.data.MONEY_SETTING.subConfigs[`${glStepInput.Currency}_DECIMAL_DIGITS`].value;
    } catch (e) {
    }
    amount = common.roundMoneyUp(Number(amount), decimalDigits);

    return amount;
  } catch (e) {
    sails.log(e);
    log.logFile('TransDefinition', 'calculateGLStepAmount', e.stack);
    return NaN;
  }
};

let mappingStepAccount = async function (glStep, glStepInput) {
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
  } else if (glAccountValue.type === 'productLevel') {
    //console.log('mapping: ', glAccountValue, glStepInput)
    let targetPrefix = { sender: 'Sender', receiver: 'Receiver', onBoardAgent: 'OnBoardAgent', aggregator: 'Aggregator' };
    glAccountValue.pocketId = glStepInput[`${targetPrefix[glAccountValue.target]}Id`];
    glAccountValue.actor = glAccountValue.target;

    if (glAccountValue.target !== 'sender' && glAccountValue.target !== 'receiver' && !glStepInput[`${targetPrefix[glAccountValue.target]}Id`]) {
      glAccountValue.type = 'glLevel';
      glAccountValue.rule = 'manual';
      glAccountValue.target = 'I100000101'; //or to gltarget ???
    } else {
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
let makeStepPosting = async function (glStepInValue, glStepInput, dbSession) {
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
let makeStepReversing = async function (glStepInValue, glStepInput, dbSession) {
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
