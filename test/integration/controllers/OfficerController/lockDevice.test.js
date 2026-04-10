const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const ObjectId = require('mongodb').ObjectId;
const {
  lockDevice
} = require('../../../../api/controllers/OfficerController')

describe('OfficerController', () => {
    let deviceCollection;
    before(async () => {
        deviceCollection = Device.getDatastore().manager.collection(Device.tableName);
    });
    describe('lockDevice', () => {
        let req, res, deviceId

        beforeEach(async () => {
            try {
                const deviceResult = await deviceCollection.insertOne({ status: constant.STATUS.ACTIVE });
                deviceId = deviceResult.insertedId.toString();
            } catch (error) {
                console.error('Error in suite lockDevice beforeEach:', error);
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
                    id: deviceId,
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
                console.error('Error in suite lockDevice afterEach:', error);
            }
        })

        it('should lock device successfully', async () => {
            await lockDevice(req, res);

            expect(res.ok.calledOnce).to.be.true;
            const device = await deviceCollection.findOne({ _id: ObjectId(deviceId) });
            expect(device.status).to.be.equal(constant.STATUS.LOCKED);
            expect(device).to.have.property('lockedAt');
        })
    })
});