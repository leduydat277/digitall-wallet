let ExcelJS = require('exceljs');
const fs = require("fs");
const moment = require('moment')
let uuid = require('uuid');
let headingFontStyle = { name: 'Cambria', bold: true }
let method = {}

method.readFile = (filePath) => {
    fs.readFile(filePath, (err, data) => {
        if (err) {
            return respCode.INTERNAL_SERVER_ERROR;
        } else {
            file.on('data', function (data) {
                buffers.push(data);
            });
            file.on('end', async function () {
                try {
                    let buffer = Buffer.concat(buffers);
                    let workbook = xlsx.parse(buffer);
                    let worksheet = workbook[0]
                    return worksheet
                } catch (err) {
                    log.logFile('merchantController', ' uploadMerchant', err)
                }
            })

        }

    });



}