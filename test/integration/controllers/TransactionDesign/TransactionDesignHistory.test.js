const sinon = require('sinon');
const { expect } = require('chai');
const moment = require('moment');
const TransactionDesignHistoryController = require("../../../../api/controllers/TransactionDesignHistoryController");


describe('TransactionDesignHistoryController - findHistory', function () {
    let req, res, logStub;
    let testService, testHistories;

    before(async function () {
        // Stub services
        logStub = sinon.stub(log, 'logFile');

        // Create test service
        testService = await Service.create({
            code: 'SERVICE_001',
            name: 'Test Service 1',
            desc: 'Test Description',
            status: 1,
            createdBy: {
                id: 'admin1',
                name: 'Admin',
                roles: ['admin']
            }
        }).fetch();

        // Create test histories with different dates and types
        testHistories = await TransactionDesignHistory.createEach([
            {
                service: testService.id,
                versionId: 'version1',
                title: 'Version 1',
                version: 1,
                type: 'transField',
                isUsing: true,
                desc: 'History 1',
                transDefinition: [{ step: 1, name: 'Step 1' }],
                transField: [{ name: 'field1', type: 'string' }],
                transValidation: [{ field: 'field1', rules: ['required'] }],
                createdAt: new Date(moment('2024-01-01').format()),
                createdBy: {
                    id: 'admin1',
                    name: 'Admin',
                    roles: ['admin']
                }
            },
            {
                service: testService.id,
                versionId: 'version2',
                title: 'Version 2',
                version: 2,
                type: 'transValidation',
                isUsing: false,
                desc: 'History 2',
                transDefinition: [{ step: 1, name: 'Step 2' }],
                transField: [{ name: 'field2', type: 'string' }],
                transValidation: [{ field: 'field2', rules: ['required'] }],
                createdAt: new Date(moment('2024-01-15').format()),
                createdBy: {
                    id: 'admin1',
                    name: 'Admin',
                    roles: ['admin']
                }
            },
            {
                service: testService.id,
                versionId: 'version3',
                title: 'Version 3',
                version: 3,
                type: 'transDefinition',
                isUsing: false,
                desc: 'History 3',
                transDefinition: [{ step: 1, name: 'Step 3' }],
                transField: [{ name: 'field3', type: 'string' }],
                transValidation: [{ field: 'field3', rules: ['required'] }],
                createdAt: new Date(moment('2024-02-01').format()),
                createdBy: {
                    id: 'admin1',
                    name: 'Admin',
                    roles: ['admin']
                }
            }
        ]).fetch();
    });

    after(async function () {
        try {
            // Clean up test data
            if (testService?.id) {
                const historyExists = await TransactionDesignHistory.findOne({ service: testService.id });
                if (historyExists) {
                    await TransactionDesignHistory.destroy({ service: testService.id });
                }

                const serviceExists = await Service.findOne({ id: testService.id });
                if (serviceExists) {
                    await Service.destroy({ id: testService.id });
                }
            }


            // Restore stubs
            sinon.restore();
        } catch (error) {
            console.error('Error during test cleanup:', error);
        }
    });

    beforeEach(function () {
        // Setup request object
        req = {
            body: {}
        };

        // Setup response object
        res = {
            ok: sinon.stub(),
            serverError: sinon.stub()
        };

        // Reset stubs
        logStub.reset();
    });

    it('should return all histories when no filters applied', async function () {
        // Arrange
        req.body = {
            skip: 0,
            limit: 10
        };

        // Act
        await TransactionDesignHistoryController.findHistory(req, res);

        // Assert
        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.firstCall.args[0];
        expect(response.err).to.equal(200);
        expect(response.data).to.be.an('array');
    });

    it('should filter by service ID', async function () {
        // Arrange
        req.body = {
            serviceId: testService.id,
            skip: 0,
            limit: 10
        };

        // Act
        await TransactionDesignHistoryController.findHistory(req, res);

        // Assert
        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.firstCall.args[0];
        expect(response.data).to.have.lengthOf(3);
        expect(response.data.every(h => h.service === testService.id)).to.be.true;
    });

    it('should filter by type', async function () {
        // Arrange
        req.body = {
            type: 'transField',
            skip: 0,
            limit: 10
        };

        // Act
        await TransactionDesignHistoryController.findHistory(req, res);

        // Assert
        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.firstCall.args[0];
        expect(response.data).to.have.lengthOf(1);
        expect(response.data[0].type).to.equal('transField');
    });

    it('should filter by version', async function () {
        // Arrange
        req.body = {
            version: 2,
            skip: 0,
            limit: 10
        };

        // Act
        await TransactionDesignHistoryController.findHistory(req, res);

        // Assert
        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.firstCall.args[0];
        expect(response.data).to.be.an('array');

    });

    it('should filter by date range', async function () {
        // Arrange
        req.body = {
            startDate: '2024-01-10',
            endDate: '2024-01-20',
            skip: 0,
            limit: 10
        };

        // Act
        await TransactionDesignHistoryController.findHistory(req, res);

        // Assert
        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.firstCall.args[0];
        expect(response.data).to.have.lengthOf(1);
        expect(moment(response.data[0].createdAt).format('YYYY-MM-DD')).to.equal('2024-01-15');
    });

    it('should handle pagination correctly', async function () {
        // Arrange
        req.body = {
            skip: 1,
            limit: 2
        };

        // Act
        await TransactionDesignHistoryController.findHistory(req, res);

        // Assert
        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.firstCall.args[0];
        expect(response.data).to.be.an('array');

    });

    it('should sort by id in descending order', async function () {
        // Arrange
        req.body = {
            skip: 0,
            limit: 10
        };

        // Act
        await TransactionDesignHistoryController.findHistory(req, res);

        // Assert
        expect(res.ok.calledOnce).to.be.true;
    });

    it('should handle empty date range filters', async function () {
        // Arrange
        req.body = {
            startDate: null,
            endDate: null,
            skip: 0,
            limit: 10
        };

        // Act
        await TransactionDesignHistoryController.findHistory(req, res);

        // Assert
        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.firstCall.args[0];
        expect(response.data).to.be.an('array');
    });

    it('should handle server errors gracefully', async function () {
        // Arrange
        req.body = {
            skip: 0,
            limit: 10
        };

        // Force an error
        sinon.stub(TransactionDesignHistory, 'find').throws(new Error('Database error'));

        // Act
        await TransactionDesignHistoryController.findHistory(req, res);

        // Assert
        expect(res.serverError.calledOnce).to.be.true;
        expect(logStub.calledWith(
            'TransactionDesignHistoryController',
            'findHistory',
            sinon.match.any
        )).to.be.true;

        // Restore stub
        TransactionDesignHistory.find.restore();
    });

    it('should handle multiple filters together', async function () {
        // Arrange
        req.body = {
            serviceId: testService.id,
            type: 'transValidation',
            startDate: '2024-01-01',
            endDate: '2024-01-31',
            skip: 0,
            limit: 10
        };

        // Act
        await TransactionDesignHistoryController.findHistory(req, res);

        // Assert
        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.firstCall.args[0];
        expect(response.data).to.have.lengthOf(1);
        expect(response.data[0].type).to.equal('transValidation');
        expect(moment(response.data[0].createdAt).format('YYYY-MM-DD')).to.equal('2024-01-15');
    });
});

describe('TransactionDesignHistoryController - pushBackVersion', function () {
    let req, res, logStub;
    let testService, testHistory, testVersion;

    before(async function () {
        // Stub services
        logStub = sinon.stub(log, 'logFile');

        // Create test service
        testService = await Service.create({
            code: 'SERVICE_001',
            name: 'Test Service 1',
            desc: 'Test Description',
            status: 1,
            createdBy: {
                id: 'admin1',
                name: 'Admin',
                roles: ['admin']
            }
        }).fetch();

        // Create test version
        testVersion = await TransactionDesignVersion.create({
            service: testService.id,
            version: 1,
            transDefinition: [{ step: 1, name: 'Step 1' }],
            transField: [{ name: 'field1', type: 'string' }],
            transValidation: [{ field: 'field1', rules: ['required'] }],
            isUsing: true,
            desc: 'Version 1',
            createdAt: new Date(),
            createdBy: {
                id: 'admin1',
                name: 'Admin',
                roles: ['admin']
            }
        }).fetch();

        // Create test history with DELETE_VERSION type
        testHistory = await TransactionDesignHistory.create({
            service: testService.id,
            versionId: 'old_version',
            title: 'Deleted Version',
            version: 1,
            type: constant.TRANSACTION_DESIGN.DELETE_VERSION.id,
            isUsing: false,
            desc: 'Deleted History',
            transDefinition: [{ step: 1, name: 'Old Step' }],
            transField: [{ name: 'oldField', type: 'string' }],
            transValidation: [{ field: 'oldField', rules: ['required'] }],
            createdAt: new Date(),
            createdBy: {
                id: 'admin1',
                name: 'Admin',
                roles: ['admin']
            }
        }).fetch();
    });

    after(async function () {
        try {
            // Clean up test data
            if (testService?.id) {
                const historyExists = await TransactionDesignHistory.findOne({ service: testService.id });
                if (historyExists) {
                    await TransactionDesignHistory.destroy({ service: testService.id });
                }

                const versionExists = await TransactionDesignVersion.findOne({ service: testService.id });
                if (versionExists) {
                    await TransactionDesignVersion.destroy({ service: testService.id });
                }

                const serviceExists = await Service.findOne({ id: testService.id });
                if (serviceExists) {
                    await Service.destroy({ id: testService.id });
                }
            }

            // Restore stubs
            sinon.restore();
        } catch (error) {
            console.error('Error during test cleanup:', error);
        }
    });

    beforeEach(function () {
        // Setup request object
        req = {
            body: {},
            info: {
                user: { id: 'admin1', name: 'Admin', roles: ['admin'] },
                client: { id: 1, name: 'testclient' }
            }
        };

        // Setup response object
        res = {
            ok: sinon.stub(),
            serverError: sinon.stub(),
            invalidParams: sinon.stub()
        };

        // Reset stubs
        logStub.reset();
    });

    it('should successfully push back a deleted version', async function () {
        // Arrange
        req.body = {
            id: testHistory.id
        };

        // Act
        await TransactionDesignHistoryController.pushBackVersion(req, res);

        // Assert
        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.firstCall.args[0];
        expect(response.data).to.be.an('object');

        // Verify new version created
        const newVersion = await TransactionDesignVersion.findOne({
            service: testService.id,
            version: testVersion.version + 1
        });
        expect(newVersion).to.not.be.null;
        expect(newVersion.transDefinition).to.deep.equal(testHistory.transDefinition);
        expect(newVersion.transField).to.deep.equal(testHistory.transField);
        expect(newVersion.transValidation).to.deep.equal(testHistory.transValidation);

        // Verify history created
        const newHistory = await TransactionDesignHistory.findOne({
            versionId: newVersion.id,
            type: constant.TRANSACTION_DESIGN.PUSH_BACK.id
        });
        expect(newHistory).to.not.be.null;
        expect(newHistory.version).to.equal(newVersion.version);
    });

    it('should create first version if no versions exist', async function () {
        // Arrange
        if (testService?.id) {
            const historyExists = await TransactionDesignVersion.findOne({ service: testService.id });
            if (historyExists) {
                await TransactionDesignVersion.destroy({ service: testService.id });
            }
        }
        req.body = {
            id: testHistory.id
        };

        // Act
        await TransactionDesignHistoryController.pushBackVersion(req, res);

        // Assert
        expect(res.ok.calledOnce).to.be.true;

        // Verify new version
        const newVersion = await TransactionDesignVersion.findOne({
            service: testService.id
        });
        expect(newVersion).to.not.be.null;
        expect(newVersion.version).to.equal(1);
        expect(newVersion.isUsing).to.equal(true);
    });

    it('should return invalid params when id is missing', async function () {
        // Arrange
        req.body = {};

        // Act
        await TransactionDesignHistoryController.pushBackVersion(req, res);

        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
    });

    it('should return invalid params when history does not exist', async function () {
        // Arrange
        req.body = {
            id: 'non_existent_id'
        };

        // Act
        await TransactionDesignHistoryController.pushBackVersion(req, res);

        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
    });

    it('should return invalid params when history type is not DELETE_VERSION', async function () {
        // Arrange
        const wrongTypeHistory = await TransactionDesignHistory.create({
            service: testService.id,
            versionId: 'wrong_type',
            title: 'Wrong Type',
            version: 1,
            type: 'WRONG_TYPE',
            transDefinition: [],
            transField: [],
            transValidation: [],
            createdBy: {
                id: 'admin1',
                name: 'Admin',
                roles: ['admin']
            }
        }).fetch();

        req.body = {
            id: wrongTypeHistory.id
        };

        // Act
        await TransactionDesignHistoryController.pushBackVersion(req, res);

        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;

        // Cleanup
        if (wrongTypeHistory?.id) {
            const historyExists = await TransactionDesignVersion.findOne({ service: wrongTypeHistory.id });
            if (historyExists) {
                await TransactionDesignVersion.destroy({ service: wrongTypeHistory.id });
            }
        }
    });

    it('should handle server errors gracefully', async function () {
        // Arrange
        req.body = {
            id: testHistory.id
        };

        // Force an error
        sinon.stub(TransactionDesignVersion, 'create').throws(new Error('Database error'));

        // Act
        await TransactionDesignHistoryController.pushBackVersion(req, res);

        // Assert
        expect(res.serverError.calledOnce).to.be.true;
        expect(logStub.calledWith(
            'TransactionDesignVersionController',
            'pushBackVersion',
            sinon.match.any
        )).to.be.true;

        // Restore stub
        TransactionDesignVersion.create.restore();
    });

    it('should set correct version number for new version', async function () {
        // Arrange
        const currentMaxVersion = await TransactionDesignVersion.find({
            service: testService.id
        }).sort('version DESC').limit(1);

        req.body = {
            id: testHistory.id
        };

        // Act
        await TransactionDesignHistoryController.pushBackVersion(req, res);

        // Assert
        expect(res.ok.calledOnce).to.be.true;

        // Verify version number
        const newVersion = await TransactionDesignVersion.find({
            service: testService.id
        }).sort('version DESC').limit(1);
        expect(newVersion[0].version).to.equal(currentMaxVersion[0].version + 1);
    });
}); 