const chai = require("chai");
const expect = chai.expect;
const sinon = require("sinon");
const PaymentGateWayController = require("../../../../api/controllers/PaymentGateWayController");

let data = {
    services: {
        serviceRequest: {
            serviceId: "67be996d35f228566f904d33",

        },
        serviceExcute: {
            serviceId: "67bfde3435f2281868904e1e",
        }
    },
    userCustomer: {
        id: "67d1491daaf6fab0ed6b3c98",
        phone: "71597897",
        code: "117115579879809798",
        name: "USER TEST",
        birth: "2007-03-12",
        offer: "64e48c7bea78a5c421904f87",
        channel: "customer",
        client: "customer",
        status: "active",
        state: "released",
        stateChangedAt: "2025-04-02T03:33:08.084+0000",
        lang: "my",
        firebaseToken: "eQZr-f1iR-iAKKMrzKUUiF...",
        deviceId: "807f9f23f56e9459",
        nricType: "newFromat",
        isResident: false,
        kycType: "idCard",
        pocketId: "67c18cf5dec0c0e5898f7f83",
        nric: {
            idNumber: "3242343243",
            type: "idCard",
            issueDate: "03/12/2024",
            expireDate: "03/13/2027"
        }
    },
    pocketCustomer: {
        "id": "6656ebed48e53e11385066f8",
        "user": "67d1491daaf6fab0ed6b3c98",
        "phone": "71597897",
        "client": "customer",
        "name": "Primary Pocket",
        "type": "prim",
        "currency": "USD",
        "isDefault": true,
        "transDate": "2024-07-04T09:20:18.622+0000",
        "balance": 10000,
        "checksum": "fGaL+P7/6GFdUq7tYOuTh3oob2jU1Hy2AOYFmhbDwThbBVFLKrQJQ+rfhsXEU35h5zr",
        "createdAt": "2024-05-29T08:48:45.950+0000",
        "updatedAt": "2024-07-04T09:20:18.624+0000",
        "code": "",
        "citizenId": "",
        "category": "wallet",
        "suspend": 0,
        "recordTradings": {

        },
        "status": "active",
        "devGrp": 0,
        "settlement": "immediately",
        "n": 1
    },
    transactionRq: {
        "id": "67c18cf8dec0c0e5898f7f84",
        "code": "25022817162484584718",
        "name": "Subscriber - Request Cash-In by MPGS",
        "desc": "",
        "transRefId": "67c18cf5dec0c0e5898f7f98",
        "origAmount": 1500,
        "amount": 1500,
        "amountDetail": {
            "senderAmount": 1500,
            "receiverAmount": 1500
        },
        "currency": "USD",
        "requestId": null,
        "redeemedCashcode": "",
        "sender": {
            id: "67d1491daaf6fab0ed6b3c98",
            phone: "71597897",
            code: "117115579879809798",
            name: "USER TEST",
            birth: "2007-03-12",
            offer: "64e48c7bea78a5c421904f87",
            pocket: "6656ebed48e53e11385066f8"
        },
        "receiver": {
            "id": "67bec78935f228a323904d3a",
            "name": "Subscriber - Cash-In by MPGS",
            "phone": "SUBCASHINBYMPGS",
            "pocket": "67bec78935f2283b35904d3b",
            "client": "biller"
        },
        "beneficiary": {
            "phone": null,
            "name": null,
            "nric": null,
            "email": null,
            "address": null,
            "accountName": null,
            "accountNo": null
        },
        "depositor": {
            "phone": null,
            "name": null,
            "nric": null
        },
        "offer": "64e48c7bea78a5c421904f87",
        "service": "67be996d35f228566f904d33",
        "message": "",
        "status": "done",
        "processedBy": {
            id: "67d1491daaf6fab0ed6b3c98",
            phone: "71597897",
            code: "117115579879809798",
            "client": "customer",
            "owner": null
        },
        "processedAt": "2025-02-28T10:16:24.718+0000",
        "requestedAt": "2025-02-28T10:16:21.829+0000",
        "fees": {
            "debitFee": 0,
            "creditFee": 0,
            "feeCalculating": [

            ]
        },
        "distribution": {

        },
        "discounts": {
            "debitDiscount": 0,
            "creditDiscount": 0,
            "discountCalculating": [

            ]
        },
        "taxes": {
            "debitTax": null,
            "creditTax": null,
            "taxCalculating": null
        },
        "voucher": null,
        "deviceId": "0063472e831d8b26",
        "transType": "non-trans",
        "isRefund": false,
        "originTransRefId": "",
        "extTransId": null,
        "extRefNumber": null,
        "extMachId": null,
        "refFields": {
            "DEVICEID": "0063472e831d8b26",
            "SENDERCLIENT": "customer",
            "CURRENCY": "USD",
            "SENDERPHONE": "71122008",
            "MessageType": "FO",
            "SERVICEID": "67be996d35f228566f904d33",
            "EXCUTESERVICEID": "658be7a3a7b1006808073160",
            "AMOUNT": 1500,
            "SENDERID": "668e45e757439a3bdcf97a02",
            "OFFERID": "64e48c7bea78a5c421904f87",
            "MESSAGE": "",
            "TRANSREFID": "67c18cf5dec0c0e5898f7f83",
            "USERID": "668e425857439a3bdcf979f9",
            "IP": "::1",
            "LAT": 0,
            "LONG": 0
        },
        "channel": "",
        "shop": {

        },
        "createdAt": "2025-02-28T10:16:24.718+0000",
        "updatedAt": "2025-02-28T10:16:25.096+0000",
        "state": "released",
        "actionPriority": "before",
        "billerTrans": {
            "transAmount": null,
            "discountAmount": null,
            "billerRefId": null,
            "detail": "7923005b4642524341064411531107737a0f4c4d00536765045a07480756055157165365607f4b30015b6f5767650440716550605f0b6a255315520560400e6e7f035a536c047978040d4742531440514312524507737b544c1c03006630055f07420357055757155235602b4e66050f6b0967650512703751665a0f6d25564b5309614d0b3e7b035b526c577874070f46475340405c4713534007277b59484a0251"
        }
    },
    paymentgatewayData: {
        "id": "67c18cf8dec0c0e5898f7f98",
        "requestTransRefId": "67c18cf5dec0c0e5898f7f98",
        "amount": 1500,
        "payload": "",
        "user": {
            "id": "668e425857439a3bdcf979f9",
            "name": "TUAN",
            "phone": "71122008",
            "client": "customer",
            "glCode": null
        },
        "serviceId": "67be996d35f228566f904d33",
        "billerPhone": "SUBCASHINBYMPGS",
        "billerId": "67bec78935f2283b35904d3b",
        "currency": "USD",
        "gateway": "MPGS",
        "createdAt": "2025-02-28T10:16:24.811+0000",
        "updatedAt": "2025-02-28T10:16:24.811+0000",
        "invoiceNo": "",
        "executeTransRefId": "67c1949bdec0c0e5898f7f93",
        "externalAmount": null,
        "callback": {
            "payment_id": "368069303370928128",
            "merchant_ref_id": "63468cd58b5cd66b634aa7fd",
            "status": "SUCCESS",
            "gateway_type": "MPGS",
            "settlement_amount": "9630.0000",
            "gateway_service_fee": "320.0000",
            "platform_service_fee": "50.0000",
            "transaction_amount": "10000.0000",
            "payment_date": "1665568063917",
            "signature": "99b2d3399c7a0f68451ab0e9b4059e96f76f87b5feb2e969872ae88c7a91ed62"
        },
        "status": "pending",
        "respCode": "",
        "respStatus": "",
        "errorMsg": "The transaction is done."
    }

}
describe("Perform Action payment gateway request", function () {
    let httpStub, transRefId = null;
    beforeEach(function () {
        httpStub = sinon.stub(http, "post");
    });

    afterEach(async function () {
        if (transRefId && transRefId.length == 24) {
            await TransactionTrail.destroy({ id: transRefId });
            await Transaction.destroy({ transRefId: transRefId });
            await PaymentGateWay.destroy({ requestTransRefId: transRefId })
        }
        sinon.restore();
    });
    it("do transaction end to end success", async function () {
        httpStub.resolves({
            err: '0',
            data: { DATATEST: "OK" }
        });
        sinon.stub(sails.models.customer, "findOne").resolves(data.userCustomer);
        sinon.stub(sails.models.pocket, "findOne").resolves(data.pocketCustomer);
        sinon.stub(Pocket, "isValidPocket").returns(true);
        let req = {
            headers: {
                "x-client": data.userCustomer.channel,
                "x-phone": data.userCustomer.phone,
                "x-device-id": data.userCustomer.deviceId,
                "x-lang": data.userCustomer.lang,
                "x-transaction-id": "1234567890",
                "x-transaction-type": "serviceRequest",
                "x-transaction-status": "pending",
                "x-transaction-service-id": data.services.serviceRequest.serviceId,
            },
            body: {
                "DEVICEID": data.userCustomer.deviceId,
                "SENDERCLIENT": data.userCustomer.channel,
                "CURRENCY": "USD",
                "SENDERPHONE": data.userCustomer.phone,
                "MessageType": "FO",
                "SERVICEID": data.services.serviceRequest.serviceId,
                "SENDERNAME": data.userCustomer.name,
                "EXCUTESERVICEID": "658be7a3a7b1006808073160",
                "AMOUNT": 100,
                "OFFERID": "64e48c7bea78a5c421904f87",
                "MESSAGE": "",
                "RECEIVERPHONE": "SUBCASHINBYMPGS",
                "RECEIVERCLIENT": "biller"
            },
            info: {
                user: data.userCustomer,
                client: { code: data.userCustomer.channel }
            }
        }
        const resultRequest = await Transaction.engineRequestTransaction(req.headers, req.body, req.info.user, req.info.client);
        if (resultRequest?.data?.transRefId) transRefId = resultRequest?.data?.transRefId;
        expect(resultRequest.err).to.equal(200);
        if (resultRequest.err != 200) {
            return;
        }
        let options = {
            deviceId: req.headers["x-device-id"]
        }
        req.body = {
            MessageType: "FO",
            TRANSREFID: resultRequest.data.transRefId,
            DEVICEID: data.userCustomer.deviceId,
        }
        const resultConfirm = await Transaction.engineConfirmTransaction(options, req.body, req.info.user, req.info.client);
        expect(resultConfirm.err).to.equal(200);
        if (resultConfirm.err != 200) return;
        req.body = {
            MessageType: "FO",
            TRANSREFID: resultRequest.data.transRefId,
            DEVICEID: data.userCustomer.deviceId,
            // PIN:"001100"
        }
        httpStub.resolves({ "err": 0, "message": "No Error", "transAmount": 100, "discountAmount": 10, "detail": { "url_make_payment": "http://test:1011/go/undefined/make_payment" }, "payload": {} });
        const resultVerify = await Transaction.engineVerifyTransaction(options, req.body, req.info.user, req.info.client);
        expect(resultVerify.err).to.equal(200);
        if (resultVerify.err != 200) return;
        let paymentgateway = await PaymentGateWay.findOne({ requestTransRefId: resultRequest.data.transRefId }) || {};
        expect(paymentgateway?.user?.id).to.equal(data.userCustomer.id);
    })
    it("The transaction failed at the Enquiry step with the biller", async function () {
        httpStub.resolves({ "err": 500, "message": "Service unavailable!" });
        sinon.stub(sails.models.customer, "findOne").resolves(data.userCustomer);
        sinon.stub(sails.models.pocket, "findOne").resolves(data.pocketCustomer);
        sinon.stub(Pocket, "isValidPocket").returns(true);
        let req = {
            headers: {
                "x-client": data.userCustomer.channel,
                "x-phone": data.userCustomer.phone,
                "x-device-id": data.userCustomer.deviceId,
                "x-lang": data.userCustomer.lang,
                "x-transaction-id": "1234567890",
                "x-transaction-type": "serviceRequest",
                "x-transaction-status": "pending",
                "x-transaction-service-id": data.services.serviceRequest.serviceId,
            },
            body: {
                "DEVICEID": data.userCustomer.deviceId,
                "SENDERCLIENT": data.userCustomer.channel,
                "CURRENCY": "USD",
                "SENDERPHONE": data.userCustomer.phone,
                "MessageType": "FO",
                "SERVICEID": data.services.serviceRequest.serviceId,
                "SENDERNAME": data.userCustomer.name,
                "EXCUTESERVICEID": "658be7a3a7b1006808073160",
                "AMOUNT": 100,
                "OFFERID": "64e48c7bea78a5c421904f87",
                "MESSAGE": "",
                "RECEIVERPHONE": "UNITTEST-" + new Date().getTime(),
                "RECEIVERCLIENT": "biller"
            },
            info: {
                user: data.userCustomer,
                client: { code: data.userCustomer.channel }
            }
        }
        const resultRequest = await Transaction.engineRequestTransaction(req.headers, req.body, req.info.user, req.info.client);
        let transaction = await TransactionTrail.find({ 'inputMessage.RECEIVERPHONE': req.body.RECEIVERPHONE, 'inputMessage.SENDERPHONE': data.userCustomer.phone }).meta({ enableExperimentalDeepTargets: true }) || [];
        if (transaction.length > 0) transRefId = transaction[0].id;
        expect(resultRequest.err).to.equal(500);
    })
    it("The transaction failed because pocket of sender locked", async function () {
        httpStub.resolves({
            err: '0',
            data: { DATATEST: "OK" }
        });
        sinon.stub(sails.models.customer, "findOne").resolves(data.userCustomer);
        sinon.stub(sails.models.pocket, "findOne").resolves({ ...data.pocketCustomer, status: "locked" });
        sinon.stub(Pocket, "isValidPocket").returns(true);
        let req = {
            headers: {
                "x-client": data.userCustomer.channel,
                "x-phone": data.userCustomer.phone,
                "x-device-id": data.userCustomer.deviceId,
                "x-lang": data.userCustomer.lang,
                "x-transaction-id": "1234567890",
                "x-transaction-type": "serviceRequest",
                "x-transaction-status": "pending",
                "x-transaction-service-id": data.services.serviceRequest.serviceId,
            },
            body: {
                "DEVICEID": data.userCustomer.deviceId,
                "SENDERCLIENT": data.userCustomer.channel,
                "CURRENCY": "USD",
                "SENDERPHONE": data.userCustomer.phone,
                "MessageType": "FO",
                "SERVICEID": data.services.serviceRequest.serviceId,
                "SENDERNAME": data.userCustomer.name,
                "EXCUTESERVICEID": "658be7a3a7b1006808073160",
                "AMOUNT": 100,
                "OFFERID": "64e48c7bea78a5c421904f87",
                "MESSAGE": "",
                "RECEIVERPHONE": "UNITTEST-" + new Date().getTime(),
                "RECEIVERCLIENT": "biller"
            },
            info: {
                user: data.userCustomer,
                client: { code: data.userCustomer.channel }
            }
        }
        const resultRequest = await Transaction.engineRequestTransaction(req.headers, req.body, req.info.user, req.info.client);
        let transaction = await TransactionTrail.find({ 'inputMessage.RECEIVERPHONE': req.body.RECEIVERPHONE, 'inputMessage.SENDERPHONE': data.userCustomer.phone }).meta({ enableExperimentalDeepTargets: true }) || [];
        if (transaction.length > 0) transRefId = transaction[0].id;
        expect(resultRequest.err).to.equal(9054);
    })
    it("The transaction failed because timeout in biller-int", async function () {
        httpStub.rejects({
            code: 'ECONNABORTED',
            message: 'timeout of 5000ms exceeded',
        });
        sinon.stub(sails.models.customer, "findOne").resolves(data.userCustomer);
        sinon.stub(sails.models.pocket, "findOne").resolves({ ...data.pocketCustomer });
        sinon.stub(Pocket, "isValidPocket").returns(true);
        let req = {
            headers: {
                "x-client": data.userCustomer.channel,
                "x-phone": data.userCustomer.phone,
                "x-device-id": data.userCustomer.deviceId,
                "x-lang": data.userCustomer.lang,
                "x-transaction-id": "1234567890",
                "x-transaction-type": "serviceRequest",
                "x-transaction-status": "pending",
                "x-transaction-service-id": data.services.serviceRequest.serviceId,
            },
            body: {
                "DEVICEID": data.userCustomer.deviceId,
                "SENDERCLIENT": data.userCustomer.channel,
                "CURRENCY": "USD",
                "SENDERPHONE": data.userCustomer.phone,
                "MessageType": "FO",
                "SERVICEID": data.services.serviceRequest.serviceId,
                "SENDERNAME": data.userCustomer.name,
                "EXCUTESERVICEID": "658be7a3a7b1006808073160",
                "AMOUNT": 100,
                "OFFERID": "64e48c7bea78a5c421904f87",
                "MESSAGE": "",
                "RECEIVERPHONE": "UNITTEST-" + new Date().getTime(),
                "RECEIVERCLIENT": "biller"
            },
            info: {
                user: data.userCustomer,
                client: { code: data.userCustomer.channel }
            }
        }
        const resultRequest = await Transaction.engineRequestTransaction(req.headers, req.body, req.info.user, req.info.client);
        let transaction = await TransactionTrail.find({ 'inputMessage.RECEIVERPHONE': req.body.RECEIVERPHONE, 'inputMessage.SENDERPHONE': data.userCustomer.phone }).meta({ enableExperimentalDeepTargets: true }) || [];
        if (transaction.length > 0) transRefId = transaction[0].id;
        expect(resultRequest.err).to.equal(9100);
    })
    it("The transaction failed err Can not access to service", async function () {
        httpStub.resolves({
            err: '0',
            data: { DATATEST: "OK" }
        });
        sinon.stub(sails.models.customer, "findOne").resolves({ ...data.userCustomer, offer: "64e48c5dea78a5c421904f81" });
        sinon.stub(sails.models.pocket, "findOne").resolves({ ...data.pocketCustomer });
        sinon.stub(Pocket, "isValidPocket").returns(true);
        let req = {
            headers: {
                "x-client": data.userCustomer.channel,
                "x-phone": data.userCustomer.phone,
                "x-device-id": data.userCustomer.deviceId,
                "x-lang": data.userCustomer.lang,
                "x-transaction-id": "1234567890",
                "x-transaction-type": "serviceRequest",
                "x-transaction-status": "pending",
                "x-transaction-service-id": data.services.serviceRequest.serviceId,
            },
            body: {
                "DEVICEID": data.userCustomer.deviceId,
                "SENDERCLIENT": data.userCustomer.channel,
                "CURRENCY": "USD",
                "SENDERPHONE": data.userCustomer.phone,
                "MessageType": "FO",
                "SERVICEID": data.services.serviceRequest.serviceId,
                "SENDERNAME": data.userCustomer.name,
                "EXCUTESERVICEID": "658be7a3a7b1006808073160",
                "AMOUNT": 100,
                "OFFERID": "64e48c5dea78a5c421904f81",
                "MESSAGE": "",
                "RECEIVERPHONE": "UNITTEST-" + new Date().getTime(),
                "RECEIVERCLIENT": "biller"
            },
            info: {
                user: { ...data.userCustomer, offer: "64e48c5dea78a5c421904f81" },
                client: { code: data.userCustomer.channel }
            }
        }
        const resultRequest = await Transaction.engineRequestTransaction(req.headers, req.body, req.info.user, req.info.client);
        let transaction = await TransactionTrail.find({ 'inputMessage.RECEIVERPHONE': req.body.RECEIVERPHONE, 'inputMessage.SENDERPHONE': data.userCustomer.phone }).meta({ enableExperimentalDeepTargets: true }) || [];
        if (transaction.length > 0) transRefId = transaction[0].id;
        console.log("resultRequest", resultRequest);
        expect(resultRequest.err).to.equal(9053);
    })
});
describe("Perform Action Execute payment Gateway", function () {
    let httpStub, transRefId = null;
    beforeEach(async function () {
        httpStub = sinon.stub(http, "post");
    });

    afterEach(async function () {
        if (transRefId && transRefId.length == 24) {
            await TransactionTrail.destroy({ id: transRefId });
            await Transaction.destroy({ transRefId: transRefId });
            await PaymentGateWay.destroy({ requestTransRefId: transRefId })
        }
        sinon.restore();
    });
    it("Execute transaction end to end", async function () {
        sinon.stub(sails.models.customer, "findOne").resolves(data.userCustomer);
        sinon.stub(sails.models.paymentgateway, "findOne").resolves(data.paymentgatewayData);
        sinon.stub(sails.models.pocket, "findOne").resolves(data.pocketCustomer);
        sinon.stub(Pocket, "isValidPocket").returns(true);
        sinon.stub(sails.models.transaction, "findOne").returns({
            select: sinon.stub().returns({ service: data.transactionRq.service })
        });

        let req = {
            headers: {
                "x-client": data.userCustomer.channel,
            },
            body: {
                "DEVICEID": data.userCustomer.deviceId,
                "REQUEST_TRANSRREFID": data.transactionRq.transRefId,
                "AMOUNT": 1500,
                "RECEIVERCLIENT": "customer",
                "SERVICEID": "67bfde3435f2281868904e1e",
                "RESPSTATUS": "SUCCESS",
                "RECEIVERID": data.pocketCustomer.id,
                "RECEIVERPHONE": data.userCustomer.phone,
                "BILLERFEE": 1,
                "CALLBACKVALUE": "{\n        \"payment_id\": \"368069303370928128\",\n        \"merchant_ref_id\": \"63468cd58b5cd66b634aa7fd\",\n        \"status\": \"SUCCESS\",\n        \"gateway_type\": \"MPGS\",\n        \"settlement_amount\": \"9630.0000\",\n        \"gateway_service_fee\": \"320.0000\",\n        \"platform_service_fee\": \"50.0000\",\n        \"transaction_amount\": \"10000.0000\",\n        \"payment_date\": \"1665568063917\",\n        \"signature\": \"99b2d3399c7a0f68451ab0e9b4059e96f76f87b5feb2e969872ae88c7a91ed62\"\n    }",
                "RECEIVERUSERID": "668e425857439a3bdcf979f9",
                "OFFERID": "64e48c7bea78a5c421904f87",
                "GATEWAY": "MPGS",
                "TRANSREFID": "67c1949bdec0c0e5898f7f93",
                "USERID": "668e425857439a3bdcf979f9",
                "IP": "::1",
                "LAT": 0,
                "LONG": 0
            }
        }
        let rs = await PaymentGateWayController.callback(req.body, {}, '');
        let transaction = await TransactionTrail.find({ 'inputMessage.REQUEST_TRANSRREFID': data.transactionRq.transRefId, 'inputMessage.RECEIVERID': data.pocketCustomer.id }).meta({ enableExperimentalDeepTargets: true }) || [];
        if (transaction.length > 0) transRefId = transaction[0].id;
        console.log("transaction", transRefId);
        expect(rs.err).to.equal('9100');
        expect(rs.message).to.equal('GL Posting get failed');
    })
    it("The transaction was processed but there is no valid payment gateway record", async function () {
        sinon.stub(sails.models.customer, "findOne").resolves(data.userCustomer);
        sinon.stub(sails.models.paymentgateway, "findOne").resolves(null);
        sinon.stub(sails.models.pocket, "findOne").resolves(data.pocketCustomer);
        sinon.stub(Pocket, "isValidPocket").returns(true);
        sinon.stub(sails.models.transaction, "findOne").returns({
            select: sinon.stub().returns({ service: data.transactionRq.service })
        });

        let req = {
            headers: {
                "x-client": data.userCustomer.channel,
            },
            body: {
                "DEVICEID": data.userCustomer.deviceId,
                "REQUEST_TRANSRREFID": data.transactionRq.transRefId,
                "AMOUNT": 1500,
                "RECEIVERCLIENT": "customer",
                "SERVICEID": "67bfde3435f2281868904e1e",
                "RESPSTATUS": "SUCCESS",
                "RECEIVERID": data.pocketCustomer.id,
                "RECEIVERPHONE": data.userCustomer.phone,
                "BILLERFEE": 1,
                "CALLBACKVALUE": "{\n        \"payment_id\": \"368069303370928128\",\n        \"merchant_ref_id\": \"63468cd58b5cd66b634aa7fd\",\n        \"status\": \"SUCCESS\",\n        \"gateway_type\": \"MPGS\",\n        \"settlement_amount\": \"9630.0000\",\n        \"gateway_service_fee\": \"320.0000\",\n        \"platform_service_fee\": \"50.0000\",\n        \"transaction_amount\": \"10000.0000\",\n        \"payment_date\": \"1665568063917\",\n        \"signature\": \"99b2d3399c7a0f68451ab0e9b4059e96f76f87b5feb2e969872ae88c7a91ed62\"\n    }",
                "RECEIVERUSERID": "668e425857439a3bdcf979f9",
                "OFFERID": "64e48c7bea78a5c421904f87",
                "GATEWAY": "MPGS",
                "TRANSREFID": "67c1949bdec0c0e5898f7f93",
                "USERID": "668e425857439a3bdcf979f9",
                "IP": "::1",
                "LAT": 0,
                "LONG": 0
            }
        }
        let rs = await PaymentGateWayController.callback(req.body, {}, '');
        let transaction = await TransactionTrail.find({ 'inputMessage.REQUEST_TRANSRREFID': data.transactionRq.transRefId, 'inputMessage.RECEIVERID': data.pocketCustomer.id }).meta({ enableExperimentalDeepTargets: true }) || [];
        if (transaction.length > 0) transRefId = transaction[0].id;
        console.log("transaction", rs, transRefId);
        expect(rs.err).to.equal(7001);
        expect(rs.message).to.equal('Invalid Parameter');
    })
    it("The transaction was executed with an incorrect GATEWAY value", async function () {
        sinon.stub(sails.models.customer, "findOne").resolves(data.userCustomer);
        sinon.stub(sails.models.pocket, "findOne").resolves(data.pocketCustomer);
        sinon.stub(Pocket, "isValidPocket").returns(true);
        sinon.stub(sails.models.transaction, "findOne").returns({
            select: sinon.stub().returns({ service: data.transactionRq.service })
        });
        const fakePG = sinon.stub(sails.models.paymentgateway, 'findOne');

        fakePG.withArgs({ requestTransRefId: data.transactionRq.transRefId, gateway: "FALSE_DATA" })
            .resolves(data.paymentgatewayData);

        fakePG.withArgs({ requestTransRefId: data.transactionRq.transRefId, gateway: 'MPGS' })
            .resolves(null);

        let req = {
            headers: {
                "x-client": data.userCustomer.channel,
            },
            body: {
                "DEVICEID": data.userCustomer.deviceId,
                "REQUEST_TRANSRREFID": data.transactionRq.transRefId,
                "AMOUNT": 1500,
                "RECEIVERCLIENT": "customer",
                "SERVICEID": "67bfde3435f2281868904e1e",
                "RESPSTATUS": "SUCCESS",
                "RECEIVERID": data.pocketCustomer.id,
                "RECEIVERPHONE": data.userCustomer.phone,
                "BILLERFEE": 1,
                "CALLBACKVALUE": "{\n        \"payment_id\": \"368069303370928128\",\n        \"merchant_ref_id\": \"63468cd58b5cd66b634aa7fd\",\n        \"status\": \"SUCCESS\",\n        \"gateway_type\": \"MPGS\",\n        \"settlement_amount\": \"9630.0000\",\n        \"gateway_service_fee\": \"320.0000\",\n        \"platform_service_fee\": \"50.0000\",\n        \"transaction_amount\": \"10000.0000\",\n        \"payment_date\": \"1665568063917\",\n        \"signature\": \"99b2d3399c7a0f68451ab0e9b4059e96f76f87b5feb2e969872ae88c7a91ed62\"\n    }",
                "RECEIVERUSERID": "668e425857439a3bdcf979f9",
                "OFFERID": "64e48c7bea78a5c421904f87",
                "GATEWAY": "FALSE_DATA",
                "TRANSREFID": "67c1949bdec0c0e5898f7f93",
                "USERID": "668e425857439a3bdcf979f9",
                "IP": "::1",
                "LAT": 0,
                "LONG": 0
            }
        }
        let rs = await PaymentGateWayController.callback(req.body, {}, '');
        let transaction = await TransactionTrail.find({ 'inputMessage.REQUEST_TRANSRREFID': data.transactionRq.transRefId, 'inputMessage.RECEIVERID': data.pocketCustomer.id }).meta({ enableExperimentalDeepTargets: true }) || [];
        if (transaction.length > 0) transRefId = transaction[0].id;
        console.log("transaction", rs, transRefId);
        expect(rs.err).to.equal(9091);
    })
    it("The transaction was executed with a payment that was already marked as DONE", async function () {
        sinon.stub(sails.models.customer, "findOne").resolves(data.userCustomer);
        sinon.stub(sails.models.paymentgateway, "findOne").resolves({ ...data.paymentgatewayData, status: "done" });
        sinon.stub(sails.models.pocket, "findOne").resolves(data.pocketCustomer);
        sinon.stub(Pocket, "isValidPocket").returns(true);
        sinon.stub(sails.models.transaction, "findOne").returns({
            select: sinon.stub().returns({ service: data.transactionRq.service })
        });

        let req = {
            headers: {
                "x-client": data.userCustomer.channel,
            },
            body: {
                "DEVICEID": data.userCustomer.deviceId,
                "REQUEST_TRANSRREFID": data.transactionRq.transRefId,
                "AMOUNT": 1500,
                "RECEIVERCLIENT": "customer",
                "SERVICEID": "67bfde3435f2281868904e1e",
                "RESPSTATUS": "SUCCESS",
                "RECEIVERID": data.pocketCustomer.id,
                "RECEIVERPHONE": data.userCustomer.phone,
                "BILLERFEE": 1,
                "CALLBACKVALUE": "{\n        \"payment_id\": \"368069303370928128\",\n        \"merchant_ref_id\": \"63468cd58b5cd66b634aa7fd\",\n        \"status\": \"SUCCESS\",\n        \"gateway_type\": \"MPGS\",\n        \"settlement_amount\": \"9630.0000\",\n        \"gateway_service_fee\": \"320.0000\",\n        \"platform_service_fee\": \"50.0000\",\n        \"transaction_amount\": \"10000.0000\",\n        \"payment_date\": \"1665568063917\",\n        \"signature\": \"99b2d3399c7a0f68451ab0e9b4059e96f76f87b5feb2e969872ae88c7a91ed62\"\n    }",
                "RECEIVERUSERID": "668e425857439a3bdcf979f9",
                "OFFERID": "64e48c7bea78a5c421904f87",
                "GATEWAY": "FALSE_DATA",
                "TRANSREFID": "67c1949bdec0c0e5898f7f93",
                "USERID": "668e425857439a3bdcf979f9",
                "IP": "::1",
                "LAT": 0,
                "LONG": 0
            }
        }
        let rs = await PaymentGateWayController.callback(req.body, {}, '');
        let transaction = await TransactionTrail.find({ 'inputMessage.REQUEST_TRANSRREFID': data.transactionRq.transRefId, 'inputMessage.RECEIVERID': data.pocketCustomer.id }).meta({ enableExperimentalDeepTargets: true }) || [];
        if (transaction.length > 0) transRefId = transaction[0].id;
        console.log("transaction", rs, transRefId);
        expect(rs.err).to.equal(9098);
    })
    it("The transaction was executed with a payment that was already marked as DONE", async function () {
        sinon.stub(sails.models.customer, "findOne").resolves(data.userCustomer);
        sinon.stub(sails.models.paymentgateway, "findOne").resolves({ ...data.paymentgatewayData, status: "done" });
        sinon.stub(sails.models.pocket, "findOne").resolves(data.pocketCustomer);
        sinon.stub(Pocket, "isValidPocket").returns(true);
        sinon.stub(sails.models.transaction, "findOne").returns({
            select: sinon.stub().returns({ service: data.transactionRq.service })
        });

        let req = {
            headers: {
                "x-client": data.userCustomer.channel,
            },
            body: {
                "DEVICEID": data.userCustomer.deviceId,
                "REQUEST_TRANSRREFID": data.transactionRq.transRefId,
                "AMOUNT": 1500,
                "RECEIVERCLIENT": "customer",
                "SERVICEID": "67bfde3435f2281868904e1e",
                "RESPSTATUS": "SUCCESS",
                "RECEIVERID": data.pocketCustomer.id,
                "RECEIVERPHONE": data.userCustomer.phone,
                "BILLERFEE": 1,
                "CALLBACKVALUE": "{\n        \"payment_id\": \"368069303370928128\",\n        \"merchant_ref_id\": \"63468cd58b5cd66b634aa7fd\",\n        \"status\": \"SUCCESS\",\n        \"gateway_type\": \"MPGS\",\n        \"settlement_amount\": \"9630.0000\",\n        \"gateway_service_fee\": \"320.0000\",\n        \"platform_service_fee\": \"50.0000\",\n        \"transaction_amount\": \"10000.0000\",\n        \"payment_date\": \"1665568063917\",\n        \"signature\": \"99b2d3399c7a0f68451ab0e9b4059e96f76f87b5feb2e969872ae88c7a91ed62\"\n    }",
                "RECEIVERUSERID": "668e425857439a3bdcf979f9",
                "OFFERID": "64e48c7bea78a5c421904f87",
                "GATEWAY": "FALSE_DATA",
                "TRANSREFID": "67c1949bdec0c0e5898f7f93",
                "USERID": "668e425857439a3bdcf979f9",
                "IP": "::1",
                "LAT": 0,
                "LONG": 0
            }
        }
        let rs = await PaymentGateWayController.callback(req.body, {}, '');
        let transaction = await TransactionTrail.find({ 'inputMessage.REQUEST_TRANSRREFID': data.transactionRq.transRefId, 'inputMessage.RECEIVERID': data.pocketCustomer.id }).meta({ enableExperimentalDeepTargets: true }) || [];
        if (transaction.length > 0) transRefId = transaction[0].id;
        console.log("transaction", rs, transRefId);
        expect(rs.err).to.equal(9098);
    })
    it('should return success if payment is updated successfully', async () => {
        sinon.stub(PaymentGateWay, 'findOne').resolves({
            id: '123456789012',
            status: 'pending'
        });
        let updateOneStub = sinon.stub().resolves({ result: { nModified: 1 } });
        let collectionStub = { updateOne: updateOneStub };

        let sessionStub = {
            withTransaction: async (fn) => await fn(),
        };

        sinon.stub(mongoConnector, 'getSession').returns(sessionStub);
        sinon.stub(mongoConnector, 'getClient').returns({
            db: () => ({
                collection: () => collectionStub
            }),
            s: { options: { dbName: 'test' } }
        });
        const result = await PaymentGateWay.updatePaymentGateWay({
            RESPSTATUS: 'SUCCESS',
            INVOICENO: 'INV001',
            GATEWAY: 'mpu',
            CALLBACKVALUE: JSON.stringify({ some: 'callback' }),
            TRANSREFID: 'TRANS123',
            REQUEST_TRANSRREFID: 'REQ456',
            RESPCODE: '00'
        });

        expect(result.status).to.equal(0);
        expect(result.err).to.equal(0);
    });
});
