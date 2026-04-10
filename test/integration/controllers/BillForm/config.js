const { generateRandomPhoneNumber, generateRandomNric } = require("../../../func");

let createBillerForm = {
    info: { user: { id: "123", name: "John Doe", roles: ["admin"] } },
    body :{
        "code": "ABC123",
        "name": {
            "en": "DEV-02",
            "my": "DEV-02"
        },
        "shortName": {
            "en": "Test",
            "my": "Test"
        },
        "description": {
    
        },
        "logo": "Uploads/49484245-6326-4cc3-8cc0-56a7fb61fdfe",
        "client": "customer",
        "status": true,
        "serviceId": "61d65c99e0666d4520277009",
        "fetchFieldForm": "",
        "type": "dynamic",
        "fieldList": [
            {
                "fieldName": "AMOUNT",
                "label": {
                    "en": "Amount",
                    "my": "Amount"
                },
                "dataType": "number",
                "inputType": "currency",
                "minLength": null,
                "maxLength": null,
                "isRequired": true,
                "regex": "",
                "value": "keyin",
                "viewDisplay": "input",
                "valueRange": "none",
                "keyName": "",
                "placeholder": {
                    "en": "",
                    "my": ""
                },
                "fieldMapping": "",
                "parent": "",
                "minBy": "",
                "mask": "",
                "err": 3,
                "message": {
                    "en": "Amount",
                    "my": "Amount"
                },
                "isMapping": false,
                "valueMask": "rawText",
                "isIncludedInMIS": true
            },
            {
                "fieldName": "SERVICEID",
                "label": {
                    "en": "SERVICEID",
                    "my": "SERVICEID"
                },
                "dataType": "string",
                "inputType": "",
                "minLength": null,
                "maxLength": null,
                "isRequired": true,
                "regex": "",
                "value": "product.service",
                "viewDisplay": "none",
                "valueRange": "corpInfo",
                "keyName": "",
                "placeholder": {
                    "en": "",
                    "my": ""
                },
                "fieldMapping": "",
                "parent": "",
                "minBy": "",
                "mask": "",
                "err": 3,
                "message": {
                    "en": "SERVICEID",
                    "my": "SERVICEID"
                },
                "isMapping": false,
                "valueMask": "rawText"
            },
            {
                "fieldName": "PRODUCTID",
                "label": {
                    "en": "Product ID",
                    "my": "Product ID"
                },
                "dataType": "string",
                "inputType": "",
                "minLength": null,
                "maxLength": null,
                "isRequired": true,
                "regex": "",
                "value": "product.id",
                "viewDisplay": "none",
                "valueRange": "corpInfo",
                "keyName": "",
                "placeholder": {
                    "en": "",
                    "my": ""
                },
                "fieldMapping": "",
                "parent": "",
                "minBy": "",
                "mask": "",
                "err": 3,
                "message": {
                    "en": "PRODUCTID",
                    "my": "PRODUCTID"
                },
                "isMapping": false,
                "valueMask": "rawText"
            },
            {
                "fieldName": "DEVICEID",
                "label": {
                    "en": "DEVICEID",
                    "my": "DEVICEID"
                },
                "dataType": "string",
                "inputType": "",
                "minLength": null,
                "maxLength": null,
                "isRequired": true,
                "regex": "",
                "value": "deviceId",
                "viewDisplay": "none",
                "valueRange": "hardware",
                "keyName": "",
                "placeholder": {
                    "en": "",
                    "my": ""
                },
                "fieldMapping": "",
                "parent": "",
                "minBy": "",
                "mask": "",
                "err": 3,
                "message": {
                    "en": "DEVICEID",
                    "my": "DEVICEID"
                },
                "isMapping": false,
                "valueMask": "rawText"
            },
            {
                "fieldName": "MessageType",
                "label": {
                    "en": "MessageType",
                    "my": "MessageType"
                },
                "dataType": "string",
                "inputType": "",
                "minLength": null,
                "maxLength": null,
                "isRequired": true,
                "regex": "",
                "value": "FO",
                "viewDisplay": "none",
                "valueRange": "fixed",
                "keyName": "",
                "placeholder": {
                    "en": "",
                    "my": ""
                },
                "fieldMapping": "",
                "parent": "",
                "minBy": "",
                "mask": "",
                "err": 3,
                "message": {
                    "en": "MessageType",
                    "my": "MessageType"
                },
                "isMapping": false,
                "valueMask": "rawText"
            },
            {
                "fieldName": "CURRENCY",
                "label": {
                    "en": "CURRENCY",
                    "my": "CURRENCY"
                },
                "dataType": "string",
                "inputType": "",
                "minLength": null,
                "maxLength": null,
                "isRequired": true,
                "regex": "",
                "value": "MMK",
                "viewDisplay": "none",
                "valueRange": "fixed",
                "keyName": "",
                "placeholder": {
                    "en": "",
                    "my": ""
                },
                "fieldMapping": "",
                "parent": "",
                "minBy": "",
                "mask": "",
                "err": 3,
                "message": {
                    "en": "CURRENCY",
                    "my": "CURRENCY"
                },
                "isMapping": false,
                "valueMask": "rawText"
            },
            {
                "fieldName": "SENDERPHONE",
                "label": {
                    "en": "Sender Phone",
                    "my": "Sender Phone"
                },
                "dataType": "string",
                "inputType": "",
                "minLength": null,
                "maxLength": null,
                "isRequired": true,
                "regex": "",
                "value": "phone",
                "viewDisplay": "none",
                "valueRange": "profile",
                "keyName": "",
                "placeholder": {
                    "en": "",
                    "my": ""
                },
                "fieldMapping": "",
                "parent": "",
                "minBy": "",
                "mask": "",
                "err": 3,
                "message": {
                    "en": "Missing Sender Phone",
                    "my": "Missing Sender Phone"
                },
                "isMapping": false,
                "valueMask": "rawText",
                "isIncludedInMIS": true
            },
            {
                "fieldName": "SENDERCLIENT",
                "label": {
                    "en": "SENDERCLIENT",
                    "my": "SENDERCLIENT"
                },
                "dataType": "string",
                "inputType": "",
                "minLength": null,
                "maxLength": null,
                "isRequired": true,
                "regex": "",
                "value": "customer",
                "viewDisplay": "none",
                "valueRange": "fixed",
                "keyName": "",
                "placeholder": {
                    "en": "",
                    "my": ""
                },
                "fieldMapping": "",
                "parent": "",
                "minBy": "",
                "mask": "",
                "err": 3,
                "message": {
                    "en": "sender client",
                    "my": "sender client"
                },
                "isMapping": false,
                "valueMask": "rawText"
            },
            {
                "fieldName": "RECEIVERPHONE",
                "label": {
                    "en": "Corporate Phone",
                    "my": "Corporate Phone"
                },
                "dataType": "string",
                "inputType": "",
                "minLength": null,
                "maxLength": null,
                "isRequired": true,
                "regex": "",
                "value": "phone",
                "viewDisplay": "none",
                "valueRange": "corpInfo",
                "keyName": "",
                "placeholder": {
                    "en": "",
                    "my": ""
                },
                "fieldMapping": "",
                "parent": "",
                "minBy": "",
                "mask": "",
                "err": 3,
                "message": {
                    "en": "Missing Corporate Phone",
                    "my": "Missing Corporate Phone"
                },
                "isMapping": false,
                "valueMask": "rawText",
                "isIncludedInMIS": true
            },
            {
                "fieldName": "ORGANIZATIONNAME",
                "label": {
                    "en": "Organization Name",
                    "my": "Organization Name"
                },
                "dataType": "string",
                "inputType": "",
                "minLength": null,
                "maxLength": null,
                "isRequired": true,
                "regex": "",
                "value": "organizationName",
                "viewDisplay": "none",
                "valueRange": "corpInfo",
                "keyName": "",
                "placeholder": {
                    "en": "",
                    "my": ""
                },
                "fieldMapping": "",
                "parent": "",
                "minBy": "",
                "mask": "",
                "err": 3,
                "message": {
                    "en": "Missing Organization Name",
                    "my": "Missing Organization Name"
                },
                "isMapping": false,
                "valueMask": "rawText",
                "isIncludedInMIS": true
            },
            {
                "fieldName": "RECEIVERCLIENT",
                "label": {
                    "en": "RECEIVERCLIENT",
                    "my": "RECEIVERCLIENT"
                },
                "dataType": "string",
                "inputType": "",
                "minLength": null,
                "maxLength": null,
                "isRequired": true,
                "regex": "",
                "value": "customer",
                "viewDisplay": "none",
                "valueRange": "fixed",
                "keyName": "",
                "placeholder": {
                    "en": "",
                    "my": ""
                },
                "fieldMapping": "",
                "parent": "",
                "minBy": "",
                "mask": "",
                "err": 3,
                "message": {
                    "en": "Missing Receiver Client",
                    "my": "Missing Receiver Client"
                },
                "isMapping": false,
                "valueMask": "rawText"
            },
            {
                "fieldName": "MESSAGE",
                "label": {
                    "en": "Remark",
                    "my": "Remark"
                },
                "dataType": "string",
                "inputType": "",
                "minLength": null,
                "maxLength": null,
                "isRequired": true,
                "regex": "",
                "value": "keyin",
                "viewDisplay": "textarea",
                "valueRange": "none",
                "keyName": "",
                "placeholder": {
                    "en": "",
                    "my": ""
                },
                "fieldMapping": "",
                "parent": "",
                "minBy": "",
                "mask": "",
                "err": 3,
                "message": {
                    "en": "Remark",
                    "my": "Remark"
                },
                "isMapping": false,
                "valueMask": "rawText",
                "isIncludedInMIS": true
            }
        ],
        "paymentDetail": [
            {
                "name": {
                    "en": "Corporate Product",
                    "my": "Corporate Product"
                },
                "value": "previewAdditionalData.product.name",
                "dataType": "label",
                "priority": 1,
                "inputType": "string",
                "action": "none"
            },
            {
                "name": {
                    "en": "Amount",
                    "my": "Amount"
                },
                "value": "amount",
                "dataType": "label",
                "priority": 1,
                "inputType": "currency",
                "action": "none"
            },
            {
                "name": {
                    "en": "Fee",
                    "my": "Fee"
                },
                "value": "debitFee",
                "dataType": "label",
                "priority": 1,
                "inputType": "currency",
                "action": "none"
            },
            {
                "name": {
                    "en": "Discount",
                    "my": "Discount"
                },
                "value": "debitDiscount",
                "dataType": "label",
                "priority": 1,
                "inputType": "currency",
                "action": "none"
            },
            {
                "name": {
                    "en": "Total Amount",
                    "my": "Total Amount"
                },
                "value": "amount + debitFee - debitDiscount",
                "dataType": "label",
                "priority": 1,
                "inputType": "currency",
                "action": "none"
            }
        ],
        "paymentResult": "[]",
        "endPointUrl": "",
        "biller": "",
        "requestParams": "",
        "responsePartner": "",
        "createdBy": {
            "id": "612ef275db232d4a15e30ae1",
            "name": "Hoant",
            "roles": ["root"]
        },
        "userId": "618b8063ac7805668d7237a7",
        "productId": "61f109435a2c590c76a2ca02",
        "version": 2,
        "oldId": null
    },
    headers: { clientip: "127.0.0.1", "accept-language": "en"},
    connection:{remoteAddress: ""},
    ipSource: "127.0.0.1",
};

let dataBillerForm = {
    code: "BILL002",
    name: { en: "Water Bill", vi: "Hóa đơn nước" },
    shortName: { en: "Water", vi: "Nước" },
    description: { en: "Monthly water bill", vi: "Hóa đơn nước hàng tháng" },
    logo: "water_logo.png",
    client: "agent",
    status: true,
    fetchFieldForm: { isRequired: 1, fields: ["meter_number", "address"] },
    paymentDetail: { method: "online", fee: 1000 },
    paymentResult: { success: true, transactionId: "TXN123" },
    requestParams: { customerId: "CUST123" },
    version: 2,
    userId: "user456",
}

let dataBillerFormSearch= {
    code: "BILL001",
    name: { en: "Electricity Bill", vi: "Hóa đơn điện" },
    shortName: { en: "Electricity", vi: "Điện" },
    description: {
      en: "Monthly electricity bill",
      vi: "Hóa đơn điện hàng tháng",
    },
    client: "agent",
    serviceId: "SVC001",
    biller: "BILLER001",
    type: "dynamic",
    userId: "user123",
  }


module.exports = {
    createBillerForm,
    dataBillerForm,
    dataBillerFormSearch
};
