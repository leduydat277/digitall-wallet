const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const ObjectId = require('mongodb').ObjectId;
const moment = require('moment');
const {
  exportOfficers
} = require('../../../../api/controllers/OfficerController')

describe('OfficerController', () => {
    let officerCollection
    before(async () => {
        officerCollection = Officer.getDatastore().manager.collection(Officer.tableName);
    });
    describe('exportOfficers', () => {
        let req, res
        const code = 'Test Export Officers';
        const email = 'Test Export Officers'
        const phone = 'Test Export Officers';
        const name = 'Test Export Officers';
        const status = 'Test Export Officers';
        const roles = ['Test Export Officers'];
        const branch = 'Test Export Officers';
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
                console.error('Error in suite exportOfficers after:', error);
            }
        })

        beforeEach(() => {
            req = {
                id: '',
                headers: {
                    clientip: '127.0.0.1',
                    'accept-language': 'en-US',
                    'content-length': '123',
                    'cloudfront-viewer-country': 'US',
                    'x-forwarded-for': '127.0.0.1',
                },
                ipSource: '127.0.0.1',
                connection: {
                    remoteAddress: '127.0.0.1'
                },
                body: { skip: 0, limit: 10 },
                info: {
                    user: {
                        id: 'user123',
                        name: 'Test User',
                        phone: '1234567890',
                        roles: ['admin']
                    },
                    client: {
                        code: 'officer'
                    }
                },
            }
            res = {
                ok: sinon.spy(),
                serverError: sinon.spy(),
            }
        })

        it('should return file with all officer data', async () => {
            await exportOfficers(req, res);
            const result = res?.ok?.firstCall?.args?.[0]

            expect(result).to.be.an('object');
            expect(result).to.have.property('link');
            expect(result).to.have.property('name');
        })

        it('should return error if start date is greater than end date', async () => {
            req.body.startDate = moment().subtract(10, 'year').endOf('day');
            req.body.endDate = moment().subtract(10, 'year').startOf('day');
            await exportOfficers(req, res);
            
            expect(res.serverError.calledTwice).to.be.true;
        })

        it('should return error if start date is not less than present time', async () => {
            req.body.startDate = moment().add(10, 'year').toDate();
            await exportOfficers(req, res);
            
            expect(res.serverError.calledTwice).to.be.true;
        })

        it('should return error if end date is not less than present time', async () => {
            req.body.endDate = moment().add(10, 'year').toDate();
            await exportOfficers(req, res);
            
            expect(res.serverError.calledTwice).to.be.true;
        })
    })
});