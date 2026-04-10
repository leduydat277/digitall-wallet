const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const ObjectId = require('mongodb').ObjectId;
const moment = require('moment');
const {
  activateOfficer
} = require('../../../../api/controllers/OfficerController')

describe('OfficerController', () => {
    let officerCollection, authCollection
    before(async () => {
        officerCollection = Officer.getDatastore().manager.collection(Officer.tableName);
        authCollection = Auth.getDatastore().manager.collection(Auth.tableName);
    });
		describe('activateOfficer', () => {

        let req, res, officerId, authId;

        beforeEach(async () => {
            try {
                const officerResult = await officerCollection.insertOne({ status: constant.STATUS.LOCKED });
                officerId = officerResult.insertedId.toString();
                const authResult = await authCollection.insertOne({
                    user: officerId,
                    status: constant.STATUS.LOCKED,
                    client: 'officer'
                })
                authId = authResult.insertedId.toString();
            } catch (error) {
                console.error('Error in suite activateOfficer beforeEach:', error);
            }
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
                body: {
                    oid: officerId,
                    note: 'Test Activate Officer'
                },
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
            };
            res = {
                ok: sinon.spy(),
                badRequest: sinon.spy(),
                serverError: sinon.spy()
            };
        })

        afterEach(async () => {
            try {
                if (officerId) {
                    await officerCollection.deleteOne({ _id: ObjectId(officerId) });
                }
                if (authId) {
                    await authCollection.deleteOne({ _id: ObjectId(authId) });
                }
            } catch (error) {
                console.error('Error in suite activateOfficer afterEach:', error);
            }
        })

        it('should active officer successfully', async () => {
            await activateOfficer(req, res);

            expect(res.ok.calledOnce).to.be.true;
            const officer = await officerCollection.findOne({ _id: ObjectId(officerId) });
            expect(officer.status).to.be.equal(constant.STATUS.ACTIVE);
            const auth = await authCollection.findOne({ user: officerId });
            expect(auth.status).to.be.equal(constant.STATUS.ACTIVE);
            expect(auth).to.have.property('unLockedAt');
        })

        it('should return bad request if request body have no oid', async () => {
            req.body.oid = '';
            await activateOfficer(req, res);

            expect(res.badRequest.calledOnce).to.be.true;
        })
    })
});