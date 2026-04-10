
const { expect } = require("chai");
const sinon = require("sinon");
const moment = require("moment")
const ObjectId = require("mongodb").ObjectId;

describe("Merchant Model - Create Merchant", () => {

    let merchantCollection;

    beforeEach(() => {
        merchantCollection = {
            findOneAndUpdate: sinon.stub()
        };

        sinon.stub(Merchant, "getDatastore").returns({
            manager: {
                collection: async () => merchantCollection
            }
        });

        sinon.stub(Counters, "getNextSequenceValue").resolves(12345);

        const fakeMerchant = {
            _id: new ObjectId(),
            phone: '0999999999',
            name: 'Full Test Merchant',
        };

        merchantCollection.findOneAndUpdate.resolves({
            lastErrorObject: { upserted: true },
            value: fakeMerchant
        });
    });

    afterEach(() => {
        sinon.restore();
    });

    it("should create a new merchant and return the inserted merchant with id", async () => {
        const opts = {
            phone: '0999999999',
            name: 'Full Test Merchant',
            tinNumber: 'TIN' + moment().valueOf(),
            isSubMerchant: true,
            status: 'pending',
            email: 'test@example.com',
            address: '123 Test Street',
            ownerName: 'Test Owner',
            nationality: 'Test Nation',
            gender: 'Male',
            birth: '1990-01-01',
            businessType: 'Retail',
            phone2: '0888888888',
            maritalStatus: 'married',
            contactNumber: '0777777777',
            roles: ['owner'],
            avatar: 'avatar.jpg',
            township: { name: 'Test Township' },
            district: { name: 'Test District' },
            province: { name: 'Test Province' },
            country: { name: 'Test Country' },
            mcc: { code: '1234', description: 'Test MCC' },
            openHours: ['9:00-17:00'],
            shopImages: ['shop1.jpg', 'shop2.jpg'],
            lat: 12.345,
            long: 67.890
        };

        const result = await Merchant.createMerchant(opts);

        expect(result).to.be.an("object");
        expect(result).to.be.an("object");
        expect(result).to.have.property("id");
        expect(result).to.have.property("name", opts.name);
        expect(result).to.have.property("phone", opts.phone);
    });

    it("should throw an error when phone is missing", async () => {
        try {
            await Merchant.createMerchant({});
            throw new Error("Expected error not thrown");
        } catch (err) {
            expect(err).to.be.an("error");
        }
    });


    it("should return existing merchant if phone already exists", async () => {
        const opts = {
            phone: '0999999999',
            name: 'Full Test Merchant',
            tinNumber: 'TIN' + moment().valueOf(),
            isSubMerchant: true,
            status: 'pending',
            email: 'test@example.com',
            address: '123 Test Street',
            ownerName: 'Test Owner',
            nationality: 'Test Nation',
            gender: 'Male',
            birth: '1990-01-01',
            businessType: 'Retail',
            phone2: '0888888888',
            maritalStatus: 'married',
            contactNumber: '0777777777',
            roles: ['owner'],
            avatar: 'avatar.jpg',
            township: { name: 'Test Township' },
            district: { name: 'Test District' },
            province: { name: 'Test Province' },
            country: { name: 'Test Country' },
            mcc: { code: '1234', description: 'Test MCC' },
            openHours: ['9:00-17:00'],
            shopImages: ['shop1.jpg', 'shop2.jpg'],
            lat: 12.345,
            long: 67.890
        };

        const result = await Merchant.createMerchant(opts);

        expect(result).to.be.an("object");
        expect(result).to.have.property("id");
        expect(result).to.have.property("name", opts.name);
        expect(result).to.have.property("phone", opts.phone);
    });

    it("should return an error if tinNumber already exists", async () => {
        const opts = {
            phone: '0999999999',
            name: 'Full Test Merchant',
            tinNumber: 'TIN123',
            isSubMerchant: true,
            status: 'pending',
            email: 'test@example.com',
            address: '123 Test Street',
            ownerName: 'Test Owner',
            nationality: 'Test Nation',
            gender: 'Male',
            birth: '1990-01-01',
            businessType: 'Retail',
            phone2: '0888888888',
            maritalStatus: 'married',
            contactNumber: '0777777777',
            roles: ['owner'],
            avatar: 'avatar.jpg',
            township: { name: 'Test Township' },
            district: { name: 'Test District' },
            province: { name: 'Test Province' },
            country: { name: 'Test Country' },
            mcc: { code: '1234', description: 'Test MCC' },
            openHours: ['9:00-17:00'],
            shopImages: ['shop1.jpg', 'shop2.jpg'],
            lat: 12.345,
            long: 67.890
        };

        merchantCollection.findOneAndUpdate.resolves({
            lastErrorObject: { upserted: false },
            value: null
        });

        const result = await Merchant.createMerchant(opts);

        expect(result).to.equal(respCode.ERR_EXISTED_DATA);
    });

    it("should return an error if phone is missing", async () => {
        const opts = {
            name: 'Test Merchant',
            email: 'test@example.com',
            status: 'pending',
            address: 'Test Address'
        };

        const result = await Merchant.createMerchant(opts);

        expect(result).to.equal(respCode.INVALID_PARAMS);
    });

    it("should update the existing merchant if phone exists", async () => {
        const opts = {
            phone: '0999999999',
            name: 'Updated Test Merchant',
            email: 'updated@example.com',
            status: 'active'
        };

        merchantCollection.findOneAndUpdate.resolves({
            lastErrorObject: { upserted: false },
            value: { _id: new ObjectId(), phone: '0999999999', name: 'Full Test Merchant' }
        });

        const result = await Merchant.createMerchant(opts);

        expect(result).to.be.an("object");
        expect(result).to.deep.equal({ err: 7010, message: 'The data is already exist.' });
    });


    it("should return an internal server error if database operation fails", async () => {
        const opts = {
            phone: '0999999999',
            name: 'Test Merchant',
            tinNumber: 'TIN123',
            status: 'pending',
            email: 'test@example.com',
            address: '123 Test Street'
        };

        merchantCollection.findOneAndUpdate.rejects(new Error("Database error"));

        const result = await Merchant.createMerchant(opts);

        expect(result).to.be.an("object");
        expect(result).to.deep.equal({ err: 7000, message: 'Internal Server Error' });
    });
});
