let moment = require('moment');
let request = require('request');

let bank = {};


bank.verifyDeposit = (accountNo, name, amount) => {
    return new Promise((resolve, reject) => {
        restApi.request('', {}, {}).then(rs => {
            resolve(rs);
        }, err => {
            reject(err);
        })

    })
}

bank.fundTransfer = (opts) => {
    return new Promise((resolve, reject) => {
        let { FACCTNO, TACCTNO, CCYCD, amount, TRANREF, desc } = opts;

        if (!FACCTNO || !TACCTNO || !CCYCD || !amount || !TRANREF || !desc) {
            reject();
        } else {

            let option = {
                method: 'POST',
                url: Config.data.BANK_CONFIGURATION.subConfigs.URL.value + Config.data.BANK_CONFIGURATION.subConfigs.LINK_FUND_TRANSFER.value,
                form: opts,
                timeout: constant.REQUEST_TIMEOUT
            }
            request(option, (err, response, body) => {
                if (err) return reject(err)
                body = JSON.parse(body.trim());
                if (body.err == 0) {
                    resolve(body);
                } else {
                    reject();
                }
            })
        }
    })

},
    bank.refundTransfer = (opts) => {
        return new Promise((resolve, reject) => {
            let { FACCTNO, TACCTNO, CCYCD, amount, TRANREF, desc } = opts;

            if (!FACCTNO || !TACCTNO || !CCYCD || !amount || !TRANREF || !desc) {
                reject();
            } else {
                let option = {
                    method: 'POST',
                    url: Config.data.BANK_CONFIGURATION.subConfigs.URL.value + Config.data.BANK_CONFIGURATION.subConfigs.LINK_REFUND_TRANSFER.value,
                    form: opts,
                    timeout: constant.REQUEST_TIMEOUT
                }
                request(option, (err, response, body) => {
                    if (err) return reject(err)
                    if (body.err == 0) {
                        resolve(body.results[0].formatted_address);
                    } else {
                        reject();
                    }
                })
            }
        })

    }

bank.simplifyBankAccountNo = function (accountNo) {
    let mask = Config.data?.BANK?.subConfigs?.ACCOUNTNO_MASK?.value || '000000{x}00';
    let accountNoShowed = '', accountLength = accountNo.length;
    if (!mask.includes('{x}')) {
        let index = 0;
        do {
            accountNoShowed += mask.charAt(index) == 'x' ? 'x' : accountNo.charAt(index);
            index++;
        } while (index < accountLength)
    }
    else {
        let [NumberFirst, NumberLast] = mask.split('{x}');
        for (let i = 0; i < accountLength; i++) {
            if (i < NumberFirst.length) {
                accountNoShowed += accountNo.charAt(i);
            } else if (i >= accountLength - NumberLast.length && (accountLength > NumberLast.length + NumberFirst.length)) {
                accountNoShowed += accountNo.charAt(i);
            } else {
                accountNoShowed += 'x';
            }
        }
    }
    return accountNoShowed;
}

module.exports = bank;
