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

    it('should normalize insertOne result', async () => {
        const doc = { name: 'testInsertOne' };
        const result = await testCollection.insertOne(doc);

        expect(result).to.include({
            acknowledged: true,
            n: 1
        });

        expect(result.result).to.deep.equal({
            n: 1,
            ok: 1
        });

        const mockV6Data = {
            name: 'testInsertOne'
        };

        const insertedDoc = await testCollection.findOne({ name: 'testInsertOne' });
        // Ignore _id in the comparison
        const { _id, ...insertedDocWithoutId } = insertedDoc;
        expect(insertedDocWithoutId).to.deep.equal(mockV6Data);
    });

    it('should normalize insertMany result', async () => {
        const docs = [{ name: 'doc1' }, { name: 'doc2' }];
        const result = await testCollection.insertMany(docs);

        expect(result).to.include({
            acknowledged: true,
            insertedCount: 2,
            n: 2
        });

        expect(result.result).to.deep.equal({
            n: 2,
            ok: 1
        });

        const mockV6Data = [
            { name: 'doc1' },
            { name: 'doc2' }
        ];

        const insertedDocs = await testCollection.find({ name: { $in: ['doc1', 'doc2'] } }).toArray();
        // Ignore _id in the comparison
        const insertedDocsWithoutId = insertedDocs.map(({ _id, ...doc }) => doc);
        expect(insertedDocsWithoutId).to.deep.include.members(mockV6Data);
    });

    it('should normalize updateOne result', async () => {
        await testCollection.insertOne({ name: 'updateMe' });

        const mockV6Data = {
            name: "updated"
        };

        const result = await testCollection.updateOne(
            { name: 'updateMe' },
            { $set: { name: 'updated' } }
        );

        const updatedDoc = await testCollection.findOne({ name: 'updated' });
        // Ignore _id in the comparison
        const { _id, ...updatedDocWithoutId } = updatedDoc;
        expect(updatedDocWithoutId).to.include(mockV6Data);

        expect(result).to.include({
            acknowledged: true,
            matchedCount: 1,
            modifiedCount: 1,
            n: 1,
            nModified: 1
        });

        expect(result.result).to.deep.equal({
            n: 1,
            nModified: 1,
            ok: 1
        });
    });

    it('should normalize updateMany result', async () => {
        await testCollection.insertMany([
            { name: 'updateMe', status: 'pending' },
            { name: 'updateMe', status: 'pending' },
            { name: 'doNotUpdate', status: 'pending' }
        ]);

        const result = await testCollection.updateMany(
            { name: 'updateMe' },
            { $set: { status: 'updated' } }
        );

        expect(result).to.include({
            acknowledged: true,
            matchedCount: 2,
            modifiedCount: 2,
            n: 2,
            nModified: 2
        });

        expect(result.result).to.deep.equal({
            n: 2,
            nModified: 2,
            ok: 1
        });

        const mockV6Data = [
            { name: 'updateMe', status: 'updated' },
            { name: 'updateMe', status: 'updated' }
        ];

        const updatedDocs = await testCollection.find({ status: 'updated' }).toArray();
        // Ignore _id in the comparison
        const updatedDocsWithoutId = updatedDocs.map(({ _id, ...doc }) => doc);
        expect(updatedDocsWithoutId).to.deep.include.members(mockV6Data);
    });

    it('should not modify documents when updateOne does not match any document', async () => {
        const result = await testCollection.updateOne(
            { name: 'nonExisting' },
            { $set: { status: 'updated' } }
        );

        expect(result).to.include({
            acknowledged: true,
            matchedCount: 0,
            modifiedCount: 0,
            n: 0,
            nModified: 0
        });

        expect(result.result).to.deep.equal({
            n: 0,
            nModified: 0,
            ok: 1
        });

        // Verify no document was updated
        const mockV6Data = [];
        const docs = await testCollection.find({ status: 'updated' }).toArray();
        expect(docs).to.deep.equal(mockV6Data);
    });

    it('should not modify documents when updateMany does not match any document', async () => {
        const result = await testCollection.updateMany(
            { name: 'nonExisting' },
            { $set: { status: 'updated' } }
        );

        expect(result).to.include({
            acknowledged: true,
            matchedCount: 0,
            modifiedCount: 0,
            n: 0,
            nModified: 0
        });

        expect(result.result).to.deep.equal({
            n: 0,
            nModified: 0,
            ok: 1
        });

        // Verify no document was updated
        const mockV6Data = [];
        const docs = await testCollection.find({ status: 'updated' }).toArray();
        expect(docs).to.deep.equal(mockV6Data);
    });

    it('should normalize findOne result', async () => {
        await testCollection.insertOne({ name: 'findMe' });

        const mockV6Data = {
            name: 'findMe'
        };

        const doc = await testCollection.findOne({ name: 'findMe' });
        const { _id, ...docWithoutId } = doc;

        expect(docWithoutId).to.deep.equal(mockV6Data);
    });

    it('should handle find with no documents matching criteria', async () => {
        const docs = await testCollection.find({ name: 'nonExisting' }).toArray();
        expect(docs).to.deep.equal([]);
    });

    it('should handle findOne with no matching document', async () => {
        const doc = await testCollection.findOne({ name: 'nonExisting' });
        expect(doc).to.be.null;
    });

    it('should return empty array when find() is called on an empty collection', async () => {
        const emptyCollection = db.collection(`empty_${Date.now()}`);
        const docs = await emptyCollection.find().toArray();
        expect(docs).to.deep.equal([]);
    });
});

