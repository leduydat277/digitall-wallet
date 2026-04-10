// const createCsvWriter = require('csv-writer').createObjectCsvWriter;
const createCsvWriter = require('csv-writer').createArrayCsvWriter;

let method = {};
method.writeFile = async (data, link, name) => {
    const csvWriter = createCsvWriter({
        header: ['NAME', 'LANGUAGE'],
        path: './upload/export/test.csv',
        alwaysQuote: true
    });

    const records = [
        ['Bob', 'French, English'],
        ['Mary', 'English']
    ];
    await csvWriter.writeRecords(records);


}
module.exports = method;

