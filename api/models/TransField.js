/**
 * TransField.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

module.exports = {
    FIELD_FORMAT: ['number', 'boolean', 'integer', 'float', 'double', 'string', 'json', 'array', 'datetime'],

    PUBLIC_FIELDS: ['service', 'fieldName', 'order', 'fieldFormat', 'minLength', 'maxLength', 'regex', 'needSecured', 'status', 'isRequired', 'errorCode', 'errorMsg'],

    attributes: {
        service: { type: 'string', required: true }, // serviceid: topup, transfer...
        fieldName: { type: 'string', required: true },
        order: { type: 'number', columnType: 'integer', defaultsTo: 0 }, //order to validate, smaller is sooner
        fieldFormat: { type: 'string', isIn: ['number', 'boolean', 'integer', 'float', 'double', 'string', 'json', 'array', 'datetime'], defaultsTo: 'string' },

        minLength: { type: 'number', defaultsTo: 0, columnType: 'integer' },
        maxLength: { type: 'number', defaultsTo: 0, columnType: 'integer' },

        regex: { type: 'string', defaultsTo: '' },

        needSecured: { type: 'boolean', defaultsTo: false },

        /**
         * indicates this field is contained in transaction body or not
         */



        isRequired: { type: 'boolean', defaultsTo: true },

        status: { type: 'number', defaultsTo: 1, columnType: 'integer' },

        // isRequired: { type: 'boolean', defaultsTo: true },

        errorCode: { type: 'number', columnType: 'integer', allowNull: true },
        errorMsg: { type: 'string', defaultsTo: '', allowNull: true }
    },

    validateFields: async function (transTrail) {
        let serviceId = transTrail.outputMessage.SERVICEID;
        //db
        let fieldConfigs = await TransField.find({ where: { service: serviceId, status: 1 }, select: TransField.PUBLIC_FIELDS });
        //cache
        fieldConfigs.sort(function (a, b) { return a.order - b.order })

        transTrail.transStepLog[`${transTrail.transStep}`].validateFields = [];
     

        for (let i = 0; i < fieldConfigs.length; i++) {
            let fieldValue = transTrail.outputMessage.TRANSBODY[fieldConfigs[i].fieldName];

            let log = { ...fieldConfigs[i], fieldValue }

            if (fieldConfigs[i].needSecured == true)
                fieldValue = crypto.decrypt(fieldValue);
            let fieldLength = `${fieldValue}`.length

            if (fieldConfigs[i].isRequired && (!common.validateDatatype(fieldValue, fieldConfigs[i].fieldFormat) ||
                (fieldLength < fieldConfigs[i].minLength || fieldLength > fieldConfigs[i].maxLength) ||
                (fieldConfigs[i].regex && !common.validateInput(fieldValue, fieldConfigs[i].regex)))
            ) {
                log = { ...log, status: 1 }
                transTrail.transStepLog[`${transTrail.transStep}`].validateFields.push(log);

                transTrail = await TransactionTrail.updateOne({ id: transTrail.id }, {
                    transStepLog: transTrail.transStepLog,
                    status: Transaction.STATUS.FAILED,
                    errorCode: fieldConfigs[i].errorCode,
                    errorMsg: fieldConfigs[i].errorMsg
                }) //add for sails 1.0
                return transTrail;
            }

            log = { ...log, status: 0, errorMsg: '' }
            transTrail.transStepLog[`${transTrail.transStep}`].validateFields.push(log);
        }


        return transTrail;
    },

    validateFields1: async function (transFields) {
        let serviceId = transFields.SERVICEID;
        let fieldConfigs = await TransField.findOne({ service: serviceId });

        for (let i = 0; i < fieldConfigs.length; i++) {
            let fieldValue = transFields[fieldConfigs[i].fieldName];

            let log = { ...fieldConfigs[i], fieldValue }
            if (!isValidFormat(fieldValue, fieldConfigs[i].fieldFormat)) {
                return { ...log, status: 1, errorMsg: `Invalid data type field ${fieldConfigs[i].fieldName}` };
            }

            let dataLength = `${fieldValue}`.length;
            if (dataLength < fieldConfigs[i].minLength || dataLength > fieldConfigs[i].maxLength) {
                return { ...log, status: 1, errorMsg: `Invalid data length field ${fieldConfigs[i].fieldName}` };
            }


            if (!common.validateInput(fieldValue, fieldConfigs[i].regex)) {
                return { ...log, status: 1, errorMsg: `Invalid format field ${fieldConfigs[i].fieldName}` };
            }

            return log = { ...log, status: 0, errorMsg: '' }
        }
    },

    /**** 
         * @author  Dev02
         * @function: validateFieldsBasic
         * @creator  :Dev02: init function(03/07/2020)
      */

    validateFieldsBasic: async function (transTrail) {
        let serviceId = transTrail.outputMessage.SERVICEID;
        //db
        let fieldConfigs = await TransField.find({ where: { service: serviceId, status: 1 }, select: TransField.PUBLIC_FIELDS });
        //cache
        fieldConfigs.sort(function (a, b) { return a.order - b.order })

        transTrail.transStepLog[`${transTrail.transStep}`].validateFields = [];


        for (let i = 0; i < fieldConfigs.length; i++) {
            let fieldValue = transTrail.outputMessage.TRANSBODY[fieldConfigs[i].fieldName];

            let log = { ...fieldConfigs[i], fieldValue }

            if (fieldConfigs[i].needSecured == true)
                fieldValue = crypto.decrypt(fieldValue);
            let fieldLength = `${fieldValue}`.length

            if (fieldConfigs[i].isRequired && (!common.validateDatatype(fieldValue, fieldConfigs[i].fieldFormat) ||
                (fieldLength < fieldConfigs[i].minLength || fieldLength > fieldConfigs[i].maxLength) ||
                (fieldConfigs[i].regex && !common.validateInput(fieldValue, fieldConfigs[i].regex)))
            ) {
                log = { ...log, status: 1 }
                transTrail.transStepLog[`${transTrail.transStep}`].validateFields.push(log);
                transTrail.transStepLog = transTrail.transStepLog;
                transTrail.status = Transaction.STATUS.FAILED;
                transTrail.errorCode = fieldConfigs[i].errorCode;
                transTrail.errorMsg = fieldConfigs[i].errorMsg;
                return transTrail;
            }

            log = { ...log, status: 0, errorMsg: '' }
            transTrail.transStepLog[`${transTrail.transStep}`].validateFields.push(log);
        }


        return transTrail;
    },


};


let isValidFormat = (field, type) => {
    switch (type) {
        case 'number':
            return Number(field) !== NaN;
        case 'integer':
            return parseInt(field) !== NaN;
        case 'float':
        case 'double':
            return parseFloat(field) !== NaN;
        case 'boolean':
            return field === 'true' || field === 'false' || typeof field === 'boolean';
        case 'string':
            return typeof field === 'string'
        case 'array':
            return Array.isArray(field)
        case 'json':
            return typeof field === 'object'

    }
}


