const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const ObjectId = require('mongodb').ObjectId;
const moment = require('moment');
const {
  findOfficers
} = require('../../../../api/controllers/OfficerController')

describe('OfficerController', () => {
    let officerCollection
    before(async () => {
        officerCollection = Officer.getDatastore().manager.collection(Officer.tableName);
    });

    describe('findOfficers', () => {
        let req, res
        const code = 'Test Find Officers';
        const email = 'Test Find Officers'
        const phone = 'Test Find Officers';
        const name = 'Test Find Officers';
        const status = 'Test Find Officers';
        const roles = ['Test Find Officers'];
        const branch = 'Test Find Officers';
        const createdAt = moment().subtract(10, 'year').toDate();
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
                console.error('Error in suite findOfficers after:', error);
            }
        })

        beforeEach(() => {
            req = {
                body: { skip: 0, limit: 10 },
            }
            res = {
                ok: sinon.spy(),
                serverError: sinon.spy(),
            }
        })

        it('should return all officer data', async () => {
            await findOfficers(req, res);
            const result = res.ok.firstCall.args[0];
            result.data = result.data.map(officer => officer.id);
            const expectedData = await officerCollection
                .find({})
                .skip(req.body.skip)
                .limit(req.body.limit)
                .sort({ _id: -1 })
                .project({ _id: 1 })
                .toArray();

            const expectedCount = await officerCollection.countDocuments();
            const expectedResponse = {
                err: 200,
                data: expectedData.map(officer => officer._id.toString()),
                count: expectedCount
            }
            expect(result).to.be.eql(expectedResponse);
        })

        it('should return error if start date is greater than end date', async () => {
            req.body.startDate = moment().subtract(10, 'year').endOf('day');
            req.body.endDate = moment().subtract(10, 'year').startOf('day');
            await findOfficers(req, res);
            
            expect(res.serverError.calledTwice).to.be.true;
        })

        it('should return error if start date is not less than present time', async () => {
            req.body.startDate = moment().add(10, 'year').toDate();
            await findOfficers(req, res);
            
            expect(res.serverError.calledTwice).to.be.true;
        })

        it('should return error if end date is not less than present time', async () => {
            req.body.endDate = moment().add(10, 'year').toDate();
            await findOfficers(req, res);
            
            expect(res.serverError.calledTwice).to.be.true;
        })

    })
});