const XlsxTemplate = require('xlsx-template')
let uuid = require('uuid');
// const rndStr = require("randomstring");
const _ = require('lodash');
const fs = require("fs");
let path = require('path')
const moment = require('moment')
const createCsvWriter = require('csv-writer').createArrayCsvWriter;
const Excel = require('exceljs');


let method = {}
method.genFile = (values, link, name) => {
    return new Promise((resolve, reject) => {

        fs.readFile(path.join(__dirname, '../../templates/export/', link), function (err, data) {
            if (err) {
                resolve(respCode.INTERNAL_SERVER_ERROR);

            }
            else {
                let template = new XlsxTemplate(data);
                let sheetNumber = 1;
                // let arr = [];


                template.substitute(sheetNumber, values);

                let bigdata = template.generate();
                let date = moment(new Date()).format('DDMMYYYY')
                let myUUID = uuid.v4();
                let filename = name + "_" + date + "_" + myUUID + ".xlsx";
                let dir = `./upload/export`;



                fs.writeFile(path.join(dir, filename), bigdata, 'binary', function (err) {
                    if (err) {
                        resolve(respCode.INTERNAL_SERVER_ERROR);
                    } else {
                        fs.readFile(path.join(dir, `${filename}`), function (err, rs) {
                            if (err) {
                                resolve(respCode.INTERNAL_SERVER_ERROR);
                            } else {
                                common.uploadFile('', Config.data.AMAZONE_S3.subConfigs.BUCKET_DOWNLOAD.value, filename, rs, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet').then(s3 => {
                                    //remove local file
                                    fs.unlinkSync(dir + "/" + filename);

                                    resolve({
                                        link: s3.all.Location,
                                        name: filename,
                                    })

                                }, err => {
                                    resolve(respCode.INTERNAL_SERVER_ERROR);

                                })
                            }

                        })
                    }
                })
            }
        })
    })
}

method.saveFile = (values, link, name) => {
    return new Promise((resolve, reject) => {

        fs.readFile(path.join(__dirname, '../../templates/export/', link), function (err, data) {
            if (err) {
                resolve(respCode.INTERNAL_SERVER_ERROR);

            }
            else {
                let template = new XlsxTemplate(data);
                let sheetNumber = 1;
                // let arr = [];


                template.substitute(sheetNumber, values);

                let bigdata = template.generate();
                let date = moment(new Date()).format('DDMMYYYY')
                let myUUID = uuid.v4();
                let filename = name + "_" + date + "_" + myUUID + ".xlsx";
                let dir = `./upload/export`;


                fs.writeFile(path.join(dir, filename), bigdata, 'binary', function (err) {
                    if (err) {
                        resolve(respCode.INTERNAL_SERVER_ERROR);
                    } else {
                        resolve({})
                    }
                })
            }
        })
    })
}


method.moveFile = (method, user, link, name, filename, report, reportType) => {
    return new Promise((resolve, reject) => {
        fs.readFile(link, function (err, rs) {
            if (err) {
                console.log(err)
                pubsub.publish('EXPORT_FILE', {
                    report: report, status: constant.STATUS.FAILED, user, link: "", template: `${reportType}_FAILED`, desc: err
                });
                resolve(respCode.INTERNAL_SERVER_ERROR);

            } else {
                if (method == constant.METHOD_EXPORT.CSV) {
                    rs = "\uFEFF" + rs;
                }
                common.uploadFile('', Config.data.AMAZONE_S3.subConfigs.BUCKET_DOWNLOAD.value, filename, rs, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet').then(s3 => {
                    fs.unlinkSync(link);
                    if (s3 && s3.all) {
                        pubsub.publish('EXPORT_FILE', {
                            report: report, status: constant.STATUS.DONE, user, link: s3.all.Key, linkFile: s3.all.Location, template: `${reportType}_SUCCESS`
                        });
                        resolve({
                            link: s3.all.Location,
                            name: filename,
                        })
                    }

                }, err => {
                    log.logFile('exportFile', 'moveFile', err.stack)
                    pubsub.publish('EXPORT_FILE', {
                        report: report, status: constant.STATUS.FAILED, user, link: "", template: `${reportType}_FAILED`, desc: err.message
                    });
                    resolve(respCode.INTERNAL_SERVER_ERROR);

                })
            }

        })

    })
}

method.buildMethod = (method, reportName, headers, sheetName) => {

    if (method == constant.METHOD_EXPORT.XLSX) {
        let filename = common.buildNameFile(reportName, '.xlsx');
        if (!fs.existsSync(constant.DIR_EXPORT)) {
            fs.mkdirSync(constant.DIR_EXPORT);
            console.log('Create new folder ' + constant.DIR_EXPORT);
        }
        let dir = constant.DIR_EXPORT + filename;
        const options = {
            filename: dir,
            useStyles: false,
            useSharedStrings: false
        };

        const workbook = new Excel.stream.xlsx.WorkbookWriter(options);
        
        const worksheet = workbook.addWorksheet(sheetName || "Sheet 1");
        worksheet.columns = headers
        return {
            workbook: workbook,
            worksheet: worksheet,
            dir: dir,
            filename: filename
        }
    } else if (method == constant.METHOD_EXPORT.CSV) {
        let filename = common.buildNameFile(reportName, '.csv');
        let dir = constant.DIR_EXPORT + filename;
        let csvWriter = createCsvWriter({
            header: headers,
            path: dir,
            alwaysQuote: true,
            fieldDelimiter: ","
        });
        return { csvWriter: csvWriter, dir: dir, filename: filename }

    }
    return respCode.WRONG_METHOD;

}
method.buildFields = (method, exportFields, selectFields) => {
    if (!method) {
        return respCode.WRONG_METHOD;
    }
    let result = {
        headers: [],
        listSelectFields: [],
    }
    if (selectFields && Array.isArray(selectFields)) {
        selectFields.forEach(item => {
            let resultObject = exportFields.filter(item2 => item2.value == item);
            if (resultObject.length > 0) {
                if (method == constant.METHOD_EXPORT.CSV) {
                    result.headers.push(resultObject[0].name || "_");
                }
                else if (method == constant.METHOD_EXPORT.XLSX) {
                    result.headers.push({ header: resultObject[0].name, key: resultObject[0].value, width: resultObject[0].width || 25, style: resultObject[0].style })
                }
                if (resultObject[0].field && result.listSelectFields.indexOf(resultObject[0].field) === -1) {
                    result.listSelectFields.push(resultObject[0].field);
                }
            }
        })
        if (result.listSelectFields.length == 0) {
            return respCode.BAD_SYSTEM_CONFIG_INFO;
        } else {
            return result;
        }
    } else {
        exportFields.forEach(item => {
            if (method == constant.METHOD_EXPORT.CSV) {
                result.headers.push(item.name || "_");
            }
            else if (method == constant.METHOD_EXPORT.XLSX) {
                result.headers.push({ header: item.name, key: item.value, width: item.width || 25, style: item.style })
            }
        })

        return result;

    }


}



module.exports = method;