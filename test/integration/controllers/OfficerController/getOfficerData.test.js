const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const ObjectId = require('mongodb').ObjectId;
const moment = require('moment');
const {
  getOfficerData,
} = require('../../../../api/controllers/OfficerController')

describe('OfficerController', () => {
    let officerCollection
    before(async () => {
        officerCollection = Officer.getDatastore().manager.collection(Officer.tableName);
    });

    describe('getOfficerData', () => {
        let req, res
        const code = 'Test Get Officer Data';
        const email = 'Test Get Officer Data'
        const phone = 'Test Get Officer Data';
        const name = 'Test Get Officer Data';
        const status = 'Test Get Officer Data';
        const roles = ['Test Get Officer Data'];
        const branch = 'Test Get Officer Data';
        const createdAt = moment().subtract(10, 'year').toDate();
        const startDate = moment().subtract(10, 'year').startOf('day')
        const endDate = moment().subtract(10, 'year').endOf('day')
        const allOfficers = []
        const officerByCode = []
        const officerByEmail = []
        const officerByPhone = []
        const officerByName = []
        const officerByStatus = []
        const officerByRoles = []
        const officerByBranch = []

        before(async () => {
            const officerByCodeResult = await officerCollection.insertOne({ code, createdAt });
            officerByCode.push(officerByCodeResult.insertedId.toString());
            const officerByEmailResult = await officerCollection.insertOne({ email, createdAt });
            officerByEmail.push(officerByEmailResult.insertedId.toString());
            const officerByPhoneResult = await officerCollection.insertOne({ phone, createdAt });
            officerByPhone.push(officerByPhoneResult.insertedId.toString());
            const officerByNameResult = await officerCollection.insertOne({ name, createdAt });
            officerByName.push(officerByNameResult.insertedId.toString());
            const officerByStatusResult = await officerCollection.insertOne({ status, createdAt });
            officerByStatus.push(officerByStatusResult.insertedId.toString());
            const officerByRolesResult = await officerCollection.insertOne({ roles, createdAt });
            officerByRoles.push(officerByRolesResult.insertedId.toString());
            const officerByBranchResult = await officerCollection.insertOne({ branch, createdAt });
            officerByBranch.push(officerByBranchResult.insertedId.toString())

            allOfficers.push(officerByBranchResult.insertedId.toString())
            allOfficers.push(officerByRolesResult.insertedId.toString());
            allOfficers.push(officerByStatusResult.insertedId.toString());
            allOfficers.push(officerByNameResult.insertedId.toString());
            allOfficers.push(officerByPhoneResult.insertedId.toString());
            allOfficers.push(officerByEmailResult.insertedId.toString());
            allOfficers.push(officerByCodeResult.insertedId.toString());
        })
        after(async () => {
            try {
                if (allOfficers.length) {
                    await officerCollection.deleteMany({ _id: { $in: allOfficers.map(officerId => ObjectId(officerId)) } });
                }
            } catch (error) {
                console.error('Error in suite getOfficerData after:', error);
            }
        })

        beforeEach(() => {
            req = {
                body: { skip: 0, limit: 10 },
            }
            res = {
                serverError: sinon.spy(),
            }
        })

        it('should return all officer data', async () => {
            let result = await getOfficerData(req, res);
            result.result = result.result.map(officer => officer.id);
            const expectedData = await officerCollection
                .find({})
                .skip(req.body.skip)
                .limit(req.body.limit)
                .sort({ _id: -1 })
                .project({ _id: 1 })
                .toArray();

            const expectedCount = await officerCollection.countDocuments();
            const expectedResponse = {
                result: expectedData.map(officer => officer._id.toString()),
                total: expectedCount
            }
            expect(result).to.be.eql(expectedResponse);
        })

        it('should return officer data by code', async () => {
            req.body.code = code;
            let result = await getOfficerData(req, res);
            result.result = result.result.map(officer => officer.id);
            const expectedResponse = {
                result: officerByCode,
                total: officerByCode.length
            }
            expect(result).to.be.eql(expectedResponse);
        })

        it('should return officer data by email', async () => {
            req.body.email = email;
            let result = await getOfficerData(req, res);
            result.result = result.result.map(officer => officer.id);
            const expectedResponse = {
                result: officerByEmail,
                total: officerByEmail.length
            }
            expect(result).to.be.eql(expectedResponse)
        })

        it('should return officer data by phone', async () => {
            req.body.phone = phone;
            let result = await getOfficerData(req, res);
            result.result = result.result.map(officer => officer.id);
            const expectedResponse = {
                result: officerByPhone,
                total: officerByPhone.length
            }
            expect(result).to.be.eql(expectedResponse)
        })

        it('should return officer data by name', async () => {
            req.body.name = name;
            let result = await getOfficerData(req, res);
            result.result = result.result.map(officer => officer.id);
            const expectedResponse = {
                result: officerByName,
                total: officerByName.length
            }
            expect(result).to.be.eql(expectedResponse)
        })

        it('should return officer data by status', async () => {
            req.body.status = status;
            let result = await getOfficerData(req, res);
            result.result = result.result.map(officer => officer.id);
            const expectedResponse = {
                result: officerByStatus,
                total: officerByStatus.length
            }
            expect(result).to.be.eql(expectedResponse)
        })

        it('should return officer data by roles', async () => {
            req.body.roles = roles;
            let result = await getOfficerData(req, res);
            result.result = result.result.map(officer => officer.id);
            const expectedResponse = {
                result: officerByRoles,
                total: officerByRoles.length
            }
            expect(result).to.be.eql(expectedResponse)
        })

        it('should return officer data by branch', async () => {
            req.body.branch = branch;
            let result = await getOfficerData(req, res);
            result.result = result.result.map(officer => officer.id);
            const expectedResponse = {
                result: officerByBranch,
                total: officerByBranch.length
            }
            expect(result).to.be.eql(expectedResponse)
        })

        it('should return officer data by both start and end date', async () => {
            req.body.startDate = startDate;
            req.body.endDate = endDate;
            let result = await getOfficerData(req, res);
            result.result = result.result.map(officer => officer.id);
            const expectedResponse = {
                result: allOfficers,
                total: allOfficers.length
            }
            expect(result).to.be.eql(expectedResponse)
        })

        it('should return error if start date is greater than end date', async () => {
            req.body.startDate = moment().subtract(10, 'year').endOf('day');
            req.body.endDate = moment().subtract(10, 'year').startOf('day');
            await getOfficerData(req, res);

            expect(res.serverError.calledOnce).to.be.true;
        })

        it('should return error if start date is not less than present time', async () => {
            req.body.startDate = moment().add(10, 'year').toDate();
            await getOfficerData(req, res);

            expect(res.serverError.calledOnce).to.be.true;
        })

        it('should return error if end date is not less than present time', async () => {
            req.body.endDate = moment().add(10, 'year').toDate();
            await getOfficerData(req, res);

            expect(res.serverError.calledOnce).to.be.true;
        })




    })
});