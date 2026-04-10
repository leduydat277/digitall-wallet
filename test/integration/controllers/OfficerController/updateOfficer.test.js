const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const {
  updateOfficer
} = require('../../../../api/controllers/OfficerController')
const { generateValidateFieldCases, generateUniqueFieldCases } = require('../../../helper/generateFieldCases');

describe('OfficerController', () => {
    let officerCollection, authCollection
    before(async () => {
        officerCollection = Officer.getDatastore().manager.collection(Officer.tableName);
        authCollection = Auth.getDatastore().manager.collection(Auth.tableName);
    });

    describe('updateOfficer', () => {
        let req, res, officerId, authId;
        const beforeEachHook = async () => {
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
                    code: "9429572135467431241561451353",
                    name: "Test Update Officer",
                    phone: "04776005",
                    email: "unitTestUpdateOfficer@unittest.com",
                    roles: ["root"],
                    orgStruct: "Test Org Struct",
                    department: "Test Department",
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
                error: sinon.spy(),
                serverError: sinon.spy(),
                invalidParams: sinon.spy(),
                notFound: sinon.spy(),
                badRequest: sinon.spy(),
                json: sinon.spy()
            }
            try {
                const officerResult = await officerCollection.insertOne({ ...req.body });
                // get the result of insert operation by native mongodb query
                officerId = officerResult.insertedId.toString();
                req.body.id = officerId;
                const authResult = await authCollection.insertOne({
                    user: officerId,
                })
                authId = authResult.insertedId.toString();
            } catch (error) {
                console.error('Error in suite updateOfficer beforeEachHook:', error);
            }
        }

        const afterEachHook = async () => {
            try {
                if (officerId) {
                    await Officer.delete({ id: officerId });
                }
                if (authId) {
                    await Auth.delete({ id: authId });
                }
            }
            catch (error) {
                console.error('Error in suite updateOfficer afterEachHook:', error);
            }
        }

        before(async function() {
            validateFieldCases = generateValidateFieldCases(Officer.validateFields);
            validateUniqueCases = generateUniqueFieldCases(Officer.validateUniqueFields);

            describe('OfficerController - updateOfficer - Field Validation', () => {
                beforeEach(beforeEachHook);
                afterEach(afterEachHook);
                for (const testCase of validateFieldCases) {
                    it(testCase.description, async () => {
                        req.body = testCase.genInvalidData(req.body);
            
                        await updateOfficer(req, res);
            
                        expect(res.error.calledOnce).to.be.true;
                        expect(res.error.firstCall.args[0].message).to.contains(testCase.message);
                    });
                }
            })

            describe('OfficerController - updateOfficer - Unique Field Validation', () => {
                let uniqueOfficerId = '';
                const uniqueData = {
                    code: "9429572135467431241561451352",
                    name: "UNIQUE OFFICER NAME",
                    phone: "04776004",
                    email: "uniqueTestOfficer@unittest.com",
                    roles: ["root"],
                }
                before(async () => {
                    try {
                        const uniqueOfficer = await Officer.create(uniqueData);
                        uniqueOfficerId = uniqueOfficer.id;
                    } catch (error) {
                        console.error('Error in Unique Field Validation before:', error);
                    }
                })
                after(async () => {
                    try {
                        if (uniqueOfficerId) {
                            await Officer.delete({ id: uniqueOfficerId });
                        }
                    } catch (error) {
                        console.error('Error in Unique Field Validation after:', error);
                    }
                })
                beforeEach(beforeEachHook);
                afterEach(afterEachHook);
                for (const testCase of validateUniqueCases) {
                    it(testCase.description, async () => {
                        req.body = testCase.genInvalidData(req.body, uniqueData);

                        await updateOfficer(req, res);

                        expect(res.error.calledOnce).to.be.true;
                        expect(res.error.firstCall.args[0].message).to.contains(testCase.message);
                    })
                }
            })
        });

        beforeEach(beforeEachHook);
        afterEach(afterEachHook);

        it('should successfully update officer', async () => {

            await updateOfficer(req, res);
            //
            expect(res.ok.calledOnce).to.be.true;
        })
        it('should return invalid params error if request body have no id', async () => {
            req.body.id = '';
            await updateOfficer(req, res);

            expect(res.invalidParams.calledOnce).to.be.true;
        })
        it('should return error if officer not found', async () => {
            req.body.id = '123';
            await updateOfficer(req, res);

            expect(res.notFound.calledOnce).to.be.true;
        })
        it('should return error bad request if request body roles is not an array', async () => {
            req.body.roles = 123;
            await updateOfficer(req, res);

            expect(res.badRequest.calledOnce).to.be.true;
        })
        it('should return error if roles is not a valid JSON string', async () => {
            req.body.roles = '["root"';
            await updateOfficer(req, res);

            expect(res.badRequest.calledOnce).to.be.true;
        })
    })
});