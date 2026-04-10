const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const {
  createOfficer,
} = require('../../../../api/controllers/OfficerController')
const { generateValidateFieldCases, generateUniqueFieldCases } = require('../../../helper/generateFieldCases');

describe('OfficerController', () => {
    describe('createOfficer', () => {
        let req, res, validateFieldCases = [];
        const beforeEachHook = () => {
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
                    code: "9429572135467431241561451351",
                    name: "Test Create Officer",
                    phone: "04776005",
                    email: "unitTestCreateOfficer@unittest.com",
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
                serverError: sinon.spy()
            };
        }
        
        const afterEachHook = async () => {
            try {
                const officers = await Officer
                    .find({ 
                        where: {
                            code: req.body.code, 
                            name: req.body.name, 
                            phone: req.body.phone, 
                            email: req.body.email 
                        },
                        select: ['id'],
                    })
                if (officers.length === 0) {
                    return
                }
                await Officer.destroy({ id: officers.map(officer => officer.id) });
                const auths = await Auth.find({ user: officers.map(officer => officer.id) });
                if (auths.length) {
                    await Auth.destroy({ id: auths.map(auth => auth.id) });
                }
                const notificationHistories = await NotificationHistory.find({ user: officers.map(officer => officer.id) });
                if (notificationHistories.length) {
                    await NotificationHistory.destroy({ id: notificationHistories.map(notificationHistory => notificationHistory.id) });
                }
                
            } catch (error) {
                console.error('Error in afterEachHook:', error);
            }
        }

        before(async function() {
            validateFieldCases = generateValidateFieldCases(Officer.validateFields);
            validateUniqueCases = generateUniqueFieldCases(Officer.validateUniqueFields);

            describe('OfficerController - createOfficer - Field Validation', () => {
                beforeEach(beforeEachHook);
                afterEach(afterEachHook);
                for (const testCase of validateFieldCases) {
                    it(testCase.description, async () => {
                        req.body = testCase.genInvalidData(req.body);
            
                        await createOfficer(req, res);
            
                        expect(res.error.calledOnce).to.be.true;
                        expect(res.error.firstCall.args[0].message).to.contains(testCase.message);
                    });
                }
            })

            describe('OfficerController - createOfficer - Unique Field Validation', () => {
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

                        await createOfficer(req, res);

                        expect(res.error.calledOnce).to.be.true;
                        expect(res.error.firstCall.args[0].message).to.contains(testCase.message);
                    })
                }
            })
        });

        beforeEach(beforeEachHook);
        afterEach(afterEachHook);

        it('Should Succesfully create new Officer with Auth and Notification', async () => {
            await createOfficer(req, res);

            expect(res.ok.calledOnce).to.be.true;
            expect(res.ok.firstCall.args[0].data).to.have.property('id');
            const oficerId = res.ok.firstCall.args[0].data.id;

            const officer = await Officer.findOne({ where: { id: oficerId }});
            expect(officer).to.be.an('object');

            const auth = await Auth.findOne({ where: {user: officer.id} });
            expect(auth).to.be.an('object');

            let notification = await Notification
                .findOne({ where: { code: Config.data.NOTIFICATION.subConfigs.OFFICER_CREATION_NTF_CODE.value }})
                .select(['channel']);
            for (const channel of notification.channel) {
                const notificationHistory = await NotificationHistory.findOne({ where: { channel: channel, notificationId: notification.id, user: officer.id }});
                expect(notificationHistory).to.be.an('object');
            }

            expect(officer.code).to.be.equal(req.body.code);
            expect(officer.name).to.be.equal(req.body.name);
            expect(officer.phone).to.be.equal(req.body.phone);
            expect(officer.email).to.be.equal(req.body.email);
            expect(officer.roles).to.be.eql(req.body.roles);
            expect(officer.orgStruct).to.be.equal(req.body.orgStruct);
            expect(officer.department).to.be.equal(req.body.department);

            expect(res.ok.calledOnce).to.be.true;

        });
    });
});