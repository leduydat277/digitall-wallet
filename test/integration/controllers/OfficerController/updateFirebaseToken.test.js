const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const ObjectId = require('mongodb').ObjectId;
const {
  updateFirebaseToken
} = require('../../../../api/controllers/OfficerController')

describe('OfficerController', () => {
    let deviceCollection;
    before(async () => {
        deviceCollection = Device.getDatastore().manager.collection(Device.tableName);
    });
    describe('updateFirebaseToken', () => {
        let req, res, deviceId
        const newFirebaseToken = 'new firebase token';
        beforeEach(async () => {
            try {
                const deviceResult = await deviceCollection.insertOne({ firebaseToken: 'old firebase token' });
                deviceId = deviceResult.insertedId.toString();
            } catch (error) {
                console.error('Error in suite updateFirebaseToken beforeEach:', error);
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
                    firebaseToken: newFirebaseToken,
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
                    },
                    device: {
                        id: deviceId
                    }
                },
            }
            res = {
                ok: sinon.spy(),
                serverError: sinon.spy()
            }
        })

        afterEach(async () => {
            try {
                if (deviceId) {
                    await deviceCollection.deleteOne({ _id: ObjectId(deviceId) });
                }
            } catch (error) {
                console.error('Error in suite updateFirebaseToken afterEach:', error);
            }
        })

        it('should update firebase token successfully', async () => {
            await updateFirebaseToken(req, res);

            expect(res.ok.calledOnce).to.be.true;
            const device = await deviceCollection.findOne({ _id: ObjectId(deviceId) });
            expect(device.firebaseToken).to.be.equal(newFirebaseToken);
        })
    })
});