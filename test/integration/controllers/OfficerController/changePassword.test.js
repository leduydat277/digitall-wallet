const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const ObjectId = require('mongodb').ObjectId;
const {
  changePassword
} = require('../../../../api/controllers/OfficerController')

describe('OfficerController', () => {
    let officerCollection, authCollection
    before(async () => {
        officerCollection = Officer.getDatastore().manager.collection(Officer.tableName);
        authCollection = Auth.getDatastore().manager.collection(Auth.tableName);
    });
    describe('changePassword', () => {
        let req, res, officerId, authId;
        const oldPassword = '0ldP@ssw0rd', newPassword = 'N3wP@ssw0rd';

        beforeEach(async () => {
            try {
                const officerResult = await officerCollection.insertOne({ status: constant.STATUS.ACTIVE });
                officerId = officerResult.insertedId.toString();
                const hashedPassword = auth.hashPassword(oldPassword);
                const authResult = await authCollection.insertOne({
                    user: officerId,
                    phone: 'TEST CHANGE PASSWORD',
                    code: 'TEST CHANGE PASSWORD',
                    status: constant.STATUS.ACTIVE,
                    client: 'officer',
                    password: hashedPassword
                })
                authId = authResult.insertedId.toString();
            } catch (error) {
                console.error('Error in suite changePassword beforeEach:', error);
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
                    oldPassword,
                    newPassword,
                    askChangePwd: true,
                    deviceId: 'TEST CHANGE PASSWORD',
                    ip: 'TEST CHANGE PASSWORD'
                },
                url: '/admin/officer/changePassword',
                info: {
                    user: {
                        id: 'user123',
                        name: 'Test User',
                        phone: 'TEST CHANGE PASSWORD',
                        code: 'TEST CHANGE PASSWORD',
                        roles: ['admin']
                    },
                    client: {
                        code: 'officer'
                    }
                },
            };
            res = {
                ok: sinon.spy(),
                invalidParams: sinon.spy(),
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
                console.error('Error in suite changePassword afterEach:', error);
            }
        })

        it('should change password for officer successfully', async () => {
            await changePassword(req, res);

            expect(res.ok.calledOnce).to.be.true;
            const auth = await authCollection.findOne({ user: officerId });
            expect(auth).to.have.property('checksum');
        })

        it('should return invalid params if request body have no old password', async () => {
            req.body.oldPassword = '';
            await changePassword(req, res);

            expect(res.invalidParams.calledOnce).to.be.true;
        })

        it('should return invalid params if request body have no new password', async () => {
            req.body.newPassword = '';
            await changePassword(req, res);

            expect(res.invalidParams.calledOnce).to.be.true;
        })

        it('should return invalid params if request info have no user', async () => {
            delete req.info.user;
            await changePassword(req, res);

            expect(res.invalidParams.calledOnce).to.be.true;
        })

        it('should return error if new officer password too weak', async () => {
            req.body.newPassword = '123';
            await changePassword(req, res);

            expect(res.error.calledOnce).to.be.true;
        })

        it(`should return bad request if officer's auth not exist`, async () => {
            await authCollection.deleteOne({ _id: ObjectId(authId) });
            await changePassword(req, res);

            expect(res.badRequest.calledOnce).to.be.true;
        })

        it(`should return error if officer's old password is not correct`, async () => {
            req.body.oldPassword = 'wrong password';
            await changePassword(req, res);

            expect(res.error.calledOnce).to.be.true;
        })


    })
});