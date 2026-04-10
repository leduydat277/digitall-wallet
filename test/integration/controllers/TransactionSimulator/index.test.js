const chai = require('chai');
const expect = chai.expect;
const Transaction = require('../../../../api/models/Transaction');

// Helper function to validate successful transaction response
const validateSuccessfulTransaction = (result) => {
    expect(result).to.have.property('err', 200);
    expect(result).to.have.property('data');
    expect(result.data).to.have.property('errorCode', 0);
    expect(result.data).to.have.property('errorMsg', '');
    expect(result.data).to.have.property('transactionSimulator');
    
    const { transactionSimulator } = result.data;
    expect(transactionSimulator).to.have.property('outputMessage');
    expect(transactionSimulator).to.have.property('transStepLog');
    
    // Validate output message structure - check required fields exist
    const { outputMessage } = transactionSimulator;
    ['AMOUNT', 'RECEIVERAMOUNT', 'SENDERAMOUNT', 'TOTALAMOUNT'].forEach(field => {
        expect(outputMessage).to.have.property(field);
    });
    
    // Validate transaction step log structure
    const { transStepLog } = transactionSimulator;
    expect(transStepLog).to.have.property('3');
    const requiredStepLogFields = [
        'discountCalculating',
        'feeCalculating',
        'taxCalculating',
        'confirmActions',
        'validateFields',
        'validateTransaction',
        'glPostingLog',
    ];
    requiredStepLogFields.forEach(field => {
        expect(transStepLog['3']).to.have.property(field);
    });
};

describe('Simulate a Pay Merchant transaction', () => {
    let req;

    beforeEach(() => {
        // Reset request and response objects before each test
        req = {
            headers: {
                'accept-language': 'en'
            },
            body: {
                MessageType: "FO",
                AMOUNT: "100",
                CURRENCY: "USD",
                DEVICEID: "807f9f23f56e9459",
                RECEIVERCLIENT: "merchant",
                RECEIVERPHONE: "70003233",
                SENDERCLIENT: "customer",
                SENDERPHONE: "79123912",
                SERVICEID: "606e6d7ba7ee7310106f1de9",
            }
        };
    });

    it('should successfully simulate a Pay Merchant transaction', async () => {
        const result = await Transaction.engineSimulateTransaction(req.headers, req.body, req.info);
        validateSuccessfulTransaction(result);
    });

    it('should fail when the sender phone is not in the whitelist', async () => {
        req.body.SENDERPHONE = "76655005";

        const result = await Transaction.engineSimulateTransaction(req.headers, req.body, req.info);
        expect(result).to.have.property('err', 400);
        expect(result).to.have.property('message').that.includes('User cannot simulate the transaction');
    });

    it('should fail when the receiver phone is not in the whitelist', async () => {
        req.body.RECEIVERPHONE = "70121724";

        const result = await Transaction.engineSimulateTransaction(req.headers, req.body, req.info);
        expect(result).to.have.property('err', 400);
        expect(result).to.have.property('message').that.includes('To do simulation, you need the receiver phone number in the whitelist');
    });

    it('should fail when currency is invalid', async () => {
        req.body.CURRENCY = "DOLLAR";

        const result = await Transaction.engineSimulateTransaction(req.headers, req.body, req.info);
        expect(result).to.have.property('err').not.equal(200);
        expect(result).to.have.property('message').that.includes('Wrong');
    });

    it('should fail when required fields "DEVICEID" is missing', async () => {
        delete req.body.DEVICEID;

        const result = await Transaction.engineSimulateTransaction(req.headers, req.body, req.info);
        expect(result).to.have.property('err').not.equal(200);
        expect(result).to.have.property('message').that.includes('Wrong');
    });

    it('should fail when required fields "SERVICEID" is missing', async () => {
        delete req.body.SERVICEID;

        const result = await Transaction.engineSimulateTransaction(req.headers, req.body, req.info);
        expect(result).to.have.property('err', 9022);
        expect(result).to.have.property('message').that.includes('Wrong Service Id');
    });

    it('should fail when required field "RECEIVERCLIENT" is missing', async () => {
        delete req.body.RECEIVERCLIENT;
        
        const result = await Transaction.engineSimulateTransaction(req.headers, req.body, req.info);
        expect(result).to.have.property('err', 9009);
        expect(result).to.have.property('message').that.includes('Wrong Receiver Client format');
    });

    it('should fail when the field "RECEIVERCLIENT" is not "merchant"', async () => {
        req.body.RECEIVERCLIENT = "agent";
        
        const result = await Transaction.engineSimulateTransaction(req.headers, req.body, req.info);
        expect(result).to.have.property('err', 9009);
        expect(result).to.have.property('message').that.includes('Wrong Receiver Client format');
    });

    it('should fail when required field "RECEIVERPHONE" is missing', async () => {
        delete req.body.RECEIVERPHONE;
        
        const result = await Transaction.engineSimulateTransaction(req.headers, req.body, req.info);
        expect(result).to.have.property('err', 9008);
        expect(result).to.have.property('message').that.includes('Wrong Receiver Phone format');
    })

    it('should fail when the sender is not offered to the service', async () => {
        req.body.SENDERPHONE = "70001222";
        req.body.DEVICEID = "194ca99dcb7465b1";

        const result = await Transaction.engineSimulateTransaction(req.headers, req.body, req.info);
        expect(result).to.have.property('err').not.equal(200);
    });

    it('should successfully simulate the transaction with TRANSACTORPHONE and TRANSACTORCLIENT', async () => {
        delete req.body.SENDERPHONE;
        delete req.body.SENDERCLIENT;
        req.body.TRANSACTORPHONE = "79123912";
        req.body.TRANSACTORCLIENT = "customer";

        const result = await Transaction.engineSimulateTransaction(req.headers, req.body, req.info);
        validateSuccessfulTransaction(result);
    });

    it("should fail when the receiver's pocket is locked", async () => {
        req.body.RECEIVERPHONE = "70001098";

        const result = await Transaction.engineSimulateTransaction(req.headers, req.body, req.info);
        expect(result).to.have.property('err', 9055);
        expect(result).to.have.property('message').that.includes('Receiver pocket locked');
    });

    it("should fail when the sender's pocket is locked", async () => {
        req.body.SENDERPHONE = "71122008";

        const result = await Transaction.engineSimulateTransaction(req.headers, req.body, req.info);
        expect(result).to.have.property('err', 9061);
        expect(result).to.have.property('message').that.includes('Sender pocket locked');
    });

    it("should fail when the sender's pocket is not sufficient", async () => {
        req.body.SENDERPHONE = "71371304";
        req.body.AMOUNT = 200;

        const result = await Transaction.engineSimulateTransaction(req.headers, req.body, req.info);
        expect(result).to.have.property('err', 9054);
        expect(result).to.have.property('message').that.includes('Sender balance not sufficiency');
    });

    it('should fail when the request is invalid', async () => {
        req.body.REQUESTID = "678a2902b8e278f7ef4a1ea2";
        
        const result = await Transaction.engineSimulateTransaction(req.headers, req.body, req.info);
        expect(result).to.have.property('err', 9087);
        expect(result).to.have.property('message').that.includes('Request is invalid');
    })

    it('should fail when the request is paid', async () => {
        req.body.REQUESTID = "66694fcfc1270a708c81c965";
        
        const result = await Transaction.engineSimulateTransaction(req.headers, req.body, req.info);
        expect(result).to.have.property('err', 9089);
        expect(result).to.have.property('message').that.includes('Request is paid');
    })

    it('should fail when the request is expired', async () => {
        req.body.REQUESTID = "667a2902b8e278f7ef4a1ea1";
        
        const result = await Transaction.engineSimulateTransaction(req.headers, req.body, req.info);
        expect(result).to.have.property('err', 9088);
        expect(result).to.have.property('message').that.includes('Request is expired');
    })

    it('should fail when the receiver is not the shop owner', async () => {
        req.body.SHOPID = "6679319817a9436020f391e8";
        
        const result = await Transaction.engineSimulateTransaction(req.headers, req.body, req.info);
        expect(result).to.have.property('err', 9107);
        expect(result).to.have.property('message').that.includes('Shop is invalid');
    })

});

describe('Simulate a Transfer to Wallet transaction', () => {
    let req;

    beforeEach(() => {
        // Reset request and response objects before each test
        req = {
            headers: {
                'accept-language': 'en'
            },
            body: {
                MessageType: "FO",
                AMOUNT: "100",
                CURRENCY: "USD",
                DEVICEID: "22c8ed304087a91b",
                SENDERCLIENT: "customer",
                SENDERPHONE: "78888889",
                RECEIVERCLIENT: "customer",
                RECEIVERPHONE: "70001222",
                SERVICEID: "6826a9a725d61e9de77c0376",
            }
        };
    });

    it('should successfully simulate a Transfer to Wallet transaction', async () => {
        const result = await Transaction.engineSimulateTransaction(req.headers, req.body, req.info);
        validateSuccessfulTransaction(result);
    });

    it('should fail when the sender phone is not in the whitelist', async () => {
        req.body.SENDERPHONE = "76655005";

        const result = await Transaction.engineSimulateTransaction(req.headers, req.body, req.info);
        expect(result).to.have.property('err', 400);
        expect(result).to.have.property('message').that.includes('User cannot simulate the transaction');
    });

    it('should fail when the receiver phone is not in the whitelist', async () => {
        req.body.RECEIVERPHONE = "70001111";

        const result = await Transaction.engineSimulateTransaction(req.headers, req.body, req.info);
        expect(result).to.have.property('err', 400);
        expect(result).to.have.property('message').that.includes('To do simulation, you need the receiver phone number in the whitelist');
    });

    it('should fail when currency is invalid', async () => {
        req.body.CURRENCY = "DOLLAR";

        const result = await Transaction.engineSimulateTransaction(req.headers, req.body, req.info);
        expect(result).to.have.property('err').not.equal(200);
        expect(result).to.have.property('message').that.includes('Wrong');
    });

    it('should fail when required field "DEVICEID" is missing', async () => {
        delete req.body.DEVICEID;

        const result = await Transaction.engineSimulateTransaction(req.headers, req.body, req.info);
        expect(result).to.have.property('err').not.equal(200);
        expect(result).to.have.property('message').that.includes('Wrong');
    });

    it('should fail when required field "SERVICEID" is missing', async () => {
        delete req.body.SERVICEID;

        const result = await Transaction.engineSimulateTransaction(req.headers, req.body, req.info);
        expect(result).to.have.property('err', 9022);
        expect(result).to.have.property('message').that.includes('Can not access to service');
    });

    it('should fail when required field "RECEIVERPHONE" is missing', async () => {
        delete req.body.RECEIVERPHONE;
        
        const result = await Transaction.engineSimulateTransaction(req.headers, req.body, req.info);
        expect(result).to.have.property('err', 9008);
        expect(result).to.have.property('message').that.includes('Invalid account');
    });

    it('should fail when required field "RECEIVERCLIENT" is missing', async () => {
        delete req.body.RECEIVERCLIENT;
        
        const result = await Transaction.engineSimulateTransaction(req.headers, req.body, req.info);
        expect(result).to.have.property('err', 9009);
        expect(result).to.have.property('message').that.includes('check account');
    });

    it('should fail when the sender is not offered to the service', async () => {
        req.body.SENDERPHONE = "70001222";
        req.body.DEVICEID = "194ca99dcb7465b1";

        const result = await Transaction.engineSimulateTransaction(req.headers, req.body, req.info);
        expect(result).to.have.property('err').not.equal(200);
    });

    it('should successfully simulate the transaction with TRANSACTORPHONE and TRANSACTORCLIENT', async () => {
        delete req.body.SENDERPHONE;
        delete req.body.SENDERCLIENT;
        req.body.TRANSACTORPHONE = "78888889";
        req.body.TRANSACTORCLIENT = "customer";

        const result = await Transaction.engineSimulateTransaction(req.headers, req.body, req.info);
        validateSuccessfulTransaction(result);
    });

    it('should fail when the sender is invalid', async () => {
        req.body.SENDERPHONE = "70001234";

        const result = await Transaction.engineSimulateTransaction(req.headers, req.body, req.info);
        expect(result).to.have.property('err', 9001);
        expect(result).to.have.property('message').that.includes('Sender is invalid');
    })

    it("should fail when the sender's pocket is locked", async () => {
        req.body.SENDERPHONE = "71234591";

        const result = await Transaction.engineSimulateTransaction(req.headers, req.body, req.info);
        expect(result).to.have.property('err', 9002);
        expect(result).to.have.property('message').that.includes('Sender pocket locked');
    })

    it("should fail when the sender's pocket is not sufficient", async () => {
        req.body.SENDERPHONE = "71234598";
        req.body.AMOUNT = 500;

        const result = await Transaction.engineSimulateTransaction(req.headers, req.body, req.info);
        expect(result).to.have.property('err', 9003);
        expect(result).to.have.property('message').that.includes('Sender balance not sufficiency');
    })

    it('should fail when the receiver is invalid', async () => {
        req.body.RECEIVERPHONE = "89126122";

        const result = await Transaction.engineSimulateTransaction(req.headers, req.body, req.info);
        expect(result).to.have.property('err', 9004);
        expect(result).to.have.property('message').that.includes('Receiver is invalid');
    })

    it("should fail when the receiver's pocket is locked", async () => {
        req.body.RECEIVERPHONE = "71122004";

        const result = await Transaction.engineSimulateTransaction(req.headers, req.body, req.info);
        expect(result).to.have.property('err', 9005);
        expect(result).to.have.property('message').that.includes('Receiver pocket locked');
    })
    
});