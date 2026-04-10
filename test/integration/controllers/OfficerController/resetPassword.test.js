const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const ObjectId = require('mongodb').ObjectId;
const {
  resetPassword
} = require('../../../../api/controllers/OfficerController')

describe('OfficerController', () => {
    let officerCollection, authCollection, notificationCollection, deviceCollection;
    before(async () => {
        officerCollection = Officer.getDatastore().manager.collection(Officer.tableName);
        authCollection = Auth.getDatastore().manager.collection(Auth.tableName);
        notificationCollection = NotificationHistory.getDatastore().manager.collection(NotificationHistory.tableName);
        deviceCollection = Device.getDatastore().manager.collection(Device.tableName);
    });
    describe('resetPassword', () => {
        let req, res, officerId, authId;

        beforeEach(async () => {
            try {
                const officerResult = await officerCollection.insertOne({ status: constant.STATUS.ACTIVE });
                officerId = officerResult.insertedId.toString();
                const authResult = await authCollection.insertOne({
                    user: officerId,
                    status: constant.STATUS.ACTIVE,
                    client: 'officer'
                })
                authId = authResult.insertedId.toString();
            } catch (error) {
                console.error('Error in suite resetPassword beforeEach:', error);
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
                    user: officerId,
                    password: 'TestResetP@ssw0rd',
                    askChangePwd: true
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
                error: sinon.spy(),
                notFound: sinon.spy(),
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
                console.error('Error in suite resetPassword afterEach:', error);
            }
        })

        it('should reset password for officer successfully', async () => {
            await resetPassword(req, res);

            expect(res.ok.calledOnce).to.be.true;
            const auth = await authCollection.findOne({ user: officerId });
            expect(auth).to.have.property('password');
            expect(auth).to.have.property('checksum');
        })

        it('should still reset password if request body have no password', async () => {
            req.body.password = '';
            await resetPassword(req, res);

            expect(res.ok.calledOnce).to.be.true;
            const auth = await authCollection.findOne({ user: officerId });
            expect(auth).to.have.property('password');
            expect(auth).to.have.property('checksum');
        })

        it('should return error if officer password too weak', async () => {
            req.body.password = '123';
            await resetPassword(req, res);

            expect(res.error.calledOnce).to.be.true;
        })
        
        it('should return bad request if request body have no user', async () => {
            req.body.user = '';
            await resetPassword(req, res);

            expect(res.badRequest.calledOnce).to.be.true;
        })

        it('should return not found if officer not exist', async () => {
            req.body.user = 'TEST RESET PASSWORD';
            await resetPassword(req, res);

            expect(res.notFound.calledOnce).to.be.true;
        })

        it('should return not found if auth not exist', async () => {
            await authCollection.deleteOne({ _id: ObjectId(authId) });
            await resetPassword(req, res);

            expect(res.notFound.calledOnce).to.be.true;
        })

        it(`should return error if officer's auth is not valid`, async () => {
            await authCollection.updateOne({ _id: ObjectId(authId) }, { $set: { client: 'not officer' } });
            await resetPassword(req, res);

            expect(res.error.calledOnce).to.be.true;
        })


    })
});