const carbone = require('carbone');
const { PDFWStreamForBuffer, PDFRStreamForBuffer, recrypt } = require('muhammara')
const moment = require('moment')

module.exports = {
    generate: function (params, valueToSet, select) {
        let { userPassword, ownerPassword, userProtectionFlag, fileName } = params
        const template = './templates/export/' + fileName + '.xlsx'

        const options = {
            convertTo: 'pdf', //can be docx, txt, ...
        };

        return new Promise((resolve, reject) => {
            carbone.render(template, valueToSet.transactions, options, function (err, result) {
                if (err) {
                    log.logFile('exportPdf', ' generate', 'error', err);
                    reject(err)
                }
                if (userPassword || ownerPassword) {
                    result = setPasswordForBuffer(result, userPassword, ownerPassword, userProtectionFlag)
                }

                resolve({
                    err: 0,
                    buffer: result
                })
            });
        })
    },
};

function setPasswordForBuffer(buffer, userPassword, ownerPassword, userProtectionFlag) {
    let input = new PDFRStreamForBuffer(buffer)
    let output = new PDFWStreamForBuffer()
    recrypt(input, output, {
        password: userPassword,
        userPassword: userPassword,
        ownerPassword: ownerPassword,
        userProtectionFlag: userProtectionFlag || 4,
    })
    return output.buffer
}