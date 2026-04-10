const Parser = require('js-expression').Parser;

let parser = new Parser();

parser.addOperator('&&', 0, function (a, b) {
    return a && b;
});

parser.addOperator('.', 10, function (a, b) {
    // console.log('a: ', a, ' - b: ', b)
    return a[b];
});

parser.addFunction('queryFieldValue', async function (model, fieldName, query) {
    try {
        let record = await sails.models[model].findOne(query);
        return record[fieldName];
    } catch (e) {
        sails.log(e);
        return null;
    }
});

parser.addFunction('toObject', function (...pair) {
    let object = {};
    pair.forEach(p => {
        object = Object.assign(object, p);
    })

    return object;
});

parser.addFunction('pair', function (key, value) {
    let obj = {};

    obj[`${key}`] = value;
    return obj;
});

parser.addFunction('compare', async function (value1, value2) {
    return (value1.constructor.name == 'Promise' ? (await value1) : value1) == (value2.constructor.name == 'Promise' ? (await value2) : value2);
});

parser.addFunction('ternary', async function (condition, exprIfTrue, exprIfFalse) {
    return (condition.constructor.name == 'Promise' ? (await condition) : condition) ? exprIfTrue : exprIfFalse;
});

parser.addFunction('execFunc', async function (condition, exprIfTrue, exprIfFalse) {
    return (condition.constructor.name == 'Promise' ? (await condition) : condition) ? exprIfTrue : exprIfFalse;
});


let parse = expr => {
    return parser.parse(expr);
}

let addFunction = (funcName, func) => {
    parser.addFunction(funcName, func);
}

module.exports = { parse, addFunction };
