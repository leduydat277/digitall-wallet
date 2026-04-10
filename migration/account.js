
let glAccounts = [
    {
        code: 'A100000100',
        name: 'Pocket Debit Balances',
        type: 'assets'
    },
    {
        code: 'A100000101',
        name: 'Subscriber Pocket Debit Balance',
        type: 'assets',
        parent: 'A100000100'
    },
    {
        code: 'A100000102',
        name: 'Agent Pocket Debit Balance',
        type: 'assets',
        parent: 'A100000100'
    },
    {
        code: 'A100000103',
        name: 'Corporate Subscriber Pocket Debit Balance',
        type: 'assets',
        parent: 'A100000100'
    },
    {
        code: 'A100000104',
        name: 'Aggregator Pocket Debit Balance',
        type: 'assets',
        parent: 'A100000100'
    },
    {
        code: 'A100000105',
        name: 'Merchant Pocket Debit Balance',
        type: 'assets',
        parent: 'A100000100'
    },
    {
        code: 'A100000106',
        name: 'Biller Pocket Debit Balance',
        type: 'assets',
        parent: 'A100000100'
    },
    {
        code: 'A100000107',
        name: 'Agency Pocket Debit Balance',
        type: 'assets',
        parent: 'A100000100'
    },
    {
        code: 'A100000108',
        name: 'AgentMerchant Pocket Debit Balance',
        type: 'assets',
        parent: 'A100000100'
    },
    {
        code: 'A100000200',
        name: 'Assets',
        type: 'assets'
    },
    {
        code: 'A100000201',
        name: 'Bank Float Balance',
        type: 'assets',
        parent: 'A100000100'
    },
    {
        code: 'A100000202',
        name: 'ATM Float Balance',
        type: 'assets',
        parent: 'A100000100'
    },
    {
        code: 'A100000203',
        name: 'Remittance Float Balance',
        type: 'assets',
        parent: 'A100000100'
    },
    {
        code: 'A100000204',
        name: 'Teller Float Balance',
        type: 'assets',
        parent: 'A100000100'
    },
    {
        code: 'A100000205',
        name: 'Partner Float Balance',
        type: 'assets',
        parent: 'A100000100'
    },
    {
        code: 'A100000206',
        name: 'Visa Float Balance',
        type: 'assets',
        parent: 'A100000100'
    },
    {
        code: 'A100000207',
        name: 'Stock Distribution Float Balance',
        type: 'assets',
        parent: 'A100000100'
    },

    {
        code: 'L100000100',
        name: 'Pocket Credit Balances',
        type: 'liability'
    },
    {
        code: 'L100000101',
        name: 'Subscriber Pocket Credit Balance',
        type: 'liability',
        parent: 'L100000100'
    },
    {
        code: 'L100000102',
        name: 'Agent Pocket Credit Balance',
        type: 'liability',
        parent: 'L100000100'
    },
    {
        code: 'L100000103',
        name: 'Corporate Subscriber Pocket Credit Balance',
        type: 'liability',
        parent: 'L100000100'
    },
    {
        code: 'L100000104',
        name: 'Aggregator Pocket Credit Balance',
        type: 'liability',
        parent: 'L100000100'
    },
    {
        code: 'L100000105',
        name: 'Merchant Pocket Credit Balance',
        type: 'liability',
        parent: 'L100000100'
    },
    {
        code: 'L100000106',
        name: 'Biller Pocket Credit Balance',
        type: 'liability',
        parent: 'L100000100'
    },
    {
        code: 'L100000107',
        name: 'Agency Pocket Credit Balance',
        type: 'liability',
        parent: 'L100000100'
    },
    {
        code: 'L100000108',
        name: 'AgentMerchant Pocket Credit Balance',
        type: 'liability',
        parent: 'L100000100'
    },

    {
        code: 'L100000200',
        name: 'Liabilities',
        type: 'liability'
    },
    {
        code: 'L100000201',
        name: 'Transit Account',
        type: 'liability',
        parent: 'L100000200'
    },
    {
        code: 'L100000202',
        name: 'Merchant Suspense',
        type: 'liability',
        parent: 'L100000200'
    },
    {
        code: 'L100000203',
        name: 'Aggregator Suspense',
        type: 'liability',
        parent: 'L100000200'
    },
    {
        code: 'L100000204',
        name: 'Cashout Suspense',
        type: 'liability',
        parent: 'L100000200'
    },
    {
        code: 'L100000205',
        name: 'Remittance Suspense',
        type: 'liability',
        parent: 'L100000200'
    },
    {
        code: 'L100000206',
        name: 'Fee Pending Distribution',
        type: 'liability',
        parent: 'L100000200'
    },
    {
        code: 'L100000207',
        name: 'Tax Payable',
        type: 'liability',
        parent: 'L100000200'
    },
    {
        code: 'L100000208',
        name: 'Commission Collector',
        type: 'liability',
        parent: 'L100000200'
    },
    {
        code: 'L100000209',
        name: 'Agent Payable',
        type: 'liability',
        parent: 'L100000200'
    },
    {
        code: 'L100000210',
        name: 'Merchant Payable',
        type: 'liability',
        parent: 'L100000200'
    },
    {
        code: 'L100000211',
        name: 'Aggregator Payable',
        type: 'liability',
        parent: 'L100000200'
    },
    {
        code: 'L100000212',
        name: 'Settlement Transit Payable',
        type: 'liability',
        parent: 'L100000200'
    },
    {
        code: 'L100000213',
        name: 'Initiator Payable',
        type: 'liability',
        parent: 'L100000200'
    },
    {
        code: 'L100000214',
        name: 'Merchant Collections',
        type: 'liability',
        parent: 'L100000200'
    },
    {
        code: 'L100000215',
        name: 'Aggregator Collections',
        type: 'liability',
        parent: 'L100000200'
    },
    {
        code: 'L100000216',
        name: 'Profit  GL',
        type: 'liability',
        parent: 'L100000200'
    },
    {
        code: 'L100000217',
        name: 'Suspense GL',
        type: 'liability',
        parent: 'L100000200'
    },
    {
        code: 'L100000218',
        name: 'Cashout Collections',
        type: 'liability',
        parent: 'L100000200'
    },
    {
        code: 'L100000219',
        name: 'Sttl Tax Payable',
        type: 'liability',
        parent: 'L100000200'
    },
    {
        code: 'L100000220',
        name: 'Stock Distribution Suspense',
        type: 'liability',
        parent: 'L100000200'
    },
    {
        code: 'L100000221',
        name: 'CASH back Suspense',
        type: 'liability',
        parent: 'L100000200'
    },
    {
        code: 'L100000222',
        name: 'Agency Payable',
        type: 'liability',
        parent: 'L100000200'
    },
    {
        code: 'L100000223',
        name: 'Partner Settlement GL',
        type: 'liability',
        parent: 'L100000200'
    },
    {
        code: 'L100000224',
        name: 'Refund Intermediary GL',
        type: 'liability',
        parent: 'L100000200'
    },
    {
        code: 'L100000225',
        name: 'Partner Offline Settled GL',
        type: 'liability',
        parent: 'L100000200'
    },
    {
        code: 'L100000226',
        name: 'Partner Cash Settled GL',
        type: 'liability',
        parent: 'L100000200'
    },
    {
        code: 'L100000227',
        name: 'Token Merchant Suspense GL',
        type: 'liability',
        parent: 'L100000200'
    },
    {
        code: 'L100000228',
        name: 'Token Social Suspense GL',
        type: 'liability',
        parent: 'L100000200'
    },

    {
        code: 'I100000100',
        name: 'Incomes',
        type: 'income'
    },
    {
        code: 'I100000101',
        name: 'Fee Income',
        type: 'income',
        parent: 'I100000100'
    },
    {
        code: 'I100000102',
        name: 'BillPayment Discount Income',
        type: 'income',
        parent: 'I100000100'
    },

    {
        code: 'E100000100',
        name: 'Expenses',
        type: 'expense'
    },
    {
        code: 'E100000101',
        name: 'Commission Expense',
        type: 'expense',
        parent: 'E100000100'
    },
    {
        code: 'E100000102',
        name: 'Bonus Expense',
        type: 'expense',
        parent: 'E100000100'
    },
    {
        code: 'E100000103',
        name: 'Misc Expense',
        type: 'expense',
        parent: 'E100000100'
    }
]

let COAMMK = [];
glAccounts.forEach(glaccount => {
    let clone = Object.assign({}, glaccount);
    clone.currency = 'USD';
    clone.currencyGLCode = '104';
    COAMMK.push(clone)
})

glAccounts = glAccounts.concat(COAMMK);

module.exports = {
    model: 'account', initDatas: glAccounts
}