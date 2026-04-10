const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const ObjectId = require('mongodb').ObjectId;
const {
  setPassword,
} = require('../../../../api/controllers/OfficerController')

describe('OfficerController', () => {
    let officerCollection, authCollection
    before(async () => {
        officerCollection = Officer.getDatastore().manager.collection(Officer.tableName);
        authCollection = Auth.getDatastore().manager.collection(Auth.tableName);
    });
    describe('setPassword', () => {
        let req, res, officerId, authId;

        beforeEach(async () => {
            try {
                const officerResult = await officerCollection
                    .insertOne({ 
                        status: constant.STATUS.ACTIVE,
                        code: 'TEST SET PASSWORD',
                        phone: 'TEST SET PASSWORD'
                    });
                officerId = officerResult.insertedId.toString();
                const authResult = await authCollection.insertOne({
                    user: officerId,
                    code: 'TEST SET PASSWORD',
                    status: constant.STATUS.ACTIVE,
                    client: 'officer'
                })
                authId = authResult.insertedId.toString();
            } catch (error) {
                console.error('Error in suite setPassword beforeEach:', error);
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
                    password: 'Test Set Password'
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
                console.error('Error in suite setPassword afterEach:', error);
            }
        })

        it('should set password for officer successfully', async () => {
            await setPassword(req, res);

            expect(res.ok.calledOnce).to.be.true;
            
            const auth = await authCollection.findOne({ user: officerId });
            expect(auth).to.have.property('password');
            expect(auth).to.have.property('checksum');
        })

        it('should return bad request if request body have no oid', async () => {
            req.body.oid = '';
            await setPassword(req, res);

            expect(res.badRequest.calledOnce).to.be.true;
        })

        it('should return bad request if request body have no password', async () => {
            req.body.password = '';
            await setPassword(req, res);

            expect(res.badRequest.calledOnce).to.be.true;
        })

        it('should return not found if officer not found', async () => {
            req.body.oid = 'TEST SET PASSWORD NOT FOUND';
            await setPassword(req, res);

            expect(res.notFound.calledOnce).to.be.true;
        })


    })
});