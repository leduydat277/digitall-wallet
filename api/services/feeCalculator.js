let feeCalculator = {};


feeCalculator.calculate = async function (amount, feeId) {
    let fee =  await Fee.findOne({ id: feeId });

    let feeTiers = fee.tiers;

    let tierApplied = null;
    for (let i = 0; i < feeTiers.length; i++) {
        let tierCondition = feeTiers[i].condition; //'amount <= 50000'

        let isMatchCondition = expression.parse(tierCondition).evaluate({ amount: amount });//true/false
        if (isMatchCondition) {
            tierApplied = feeTiers[i];
            break;
        }
    }

    if (tierApplied) {
        //calculate debit fee
        let debitFee = tierApplied.debit;

        let debitFeeValue = expression.parse(debitFee.value).evaluate({ amount: amount, fixed: debitFee.fixed, percentage: debitFee.percentage });

        let creditFee = tierApplied.credit;

        let creditFeeValue = expression.parse(creditFee.value).evaluate({ amount: amount, fixed: creditFee.fixed, percentage: creditFee.percentage })

        return { debitFeeValue, creditFeeValue };
    }

    return { debitFeeValue: 0, creditFeeValue: 0 }
}

module.exports = feeCalculator;