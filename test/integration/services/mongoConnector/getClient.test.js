const { expect } = require('chai');

describe('mongoConnector normalization', () => {
    let client;
    let db;
    let testCollection;
    before(async () => {
        await mongoConnector.connect();
        client = mongoConnector.getClient();
        db = client.db();
    });

    beforeEach(async () => {
        const collectionName = `test_${Date.now()}`;
        testCollection = db.collection(collectionName);
        await testCollection.insertOne({ initialized: true });
    });

    afterEach(async () => {
        if (testCollection) {
            await testCollection.drop().catch(() => { });
        }
    });

    after(async () => {
        if (client) {
            await client.close();
        }
    });

    it('should connect to MongoDB successfully', async () => {
        expect(client).to.not.be.null;
        const serverStatus = await client.db().admin().serverStatus();
        expect(serverStatus).to.have.property('ok', 1);
    });

    it('should return a valid session', async () => {
        const session = mongoConnector.getSession();
        expect(session).to.have.property('id');
    });

    it('should return the MongoDB client instance', () => {
        const testClient = mongoConnector.getClient();
        expect(testClient).to.equal(client);
    });

    it('should return a valid collection', async () => {
        const collection = mongoConnector.getCollection('test');
        expect(collection).to.have.property('insertOne');
        expect(collection).to.have.property('insertMany');
    });

    it('should have aggregateOpts defined', () => {
        expect(mongoConnector.aggregateOpts).to.have.property('allowDiskUse', true);
        expect(mongoConnector.aggregateOpts).to.have.property('readConcern').that.includes({ level: 'available' });
        expect(mongoConnector.aggregateOpts).to.have.property('readPreference', 'secondaryPreferred');
        expect(mongoConnector.aggregateOpts).to.have.property('maxTimeMS', 120 * 1000);
        expect(mongoConnector.aggregateOpts).to.have.property('cursor').that.includes({ batchSize: 0 });
    });
});

