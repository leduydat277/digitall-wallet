let MongoClient = require('mongodb').MongoClient
let Collection = require('mongodb').Collection
let client = null;
let session = null;
let sessions = {};

let connect = async function () {
    // console.log('check connection 111: ', sails.config.datastores[sails.config.models.datastore],sails.config.datastores[sails.config.models.datastore].url)
    client = new MongoClient(sails.config.datastores[sails.config.models.datastore].url, {
        useUnifiedTopology: true,
        useNewUrlParser: true,
        writeConcern: { w: 'majority', wtimeout: 5000, numberOfRetries: 5 }
    });
    await client.connect();
}

let getSession = function () {
    session = client.startSession({
        defaultTransactionOptions: {
            causalConsistency: true,
            readConcern: { level: 'snapshot' },
            writeConcern: { w: 'majority' },
            readPreference: 'primary',
            retryWrites: true
        }
    });
    return session;
}

let getClient = function () {
    return client;
}

let getCollection = function (collection) {
    return client.db(client.s.options.dbName).collection(collection);
}

let aggregateOpts = {
    allowDiskUse: true,
    readConcern: { level: 'available' },
    readPreference: 'secondaryPreferred',
    maxTimeMS: 120 * 1000,
    cursor: { batchSize: 0 }
}

/**
 * Overrides MongoDB 6-8 collection methods.
 */
let overrideMongoOperation = function () {
    const originalInsertOne = Collection.prototype.insertOne;
    const originalInsertMany = Collection.prototype.insertMany;
    const originalUpdateOne = Collection.prototype.updateOne;
    const originalUpdateMany = Collection.prototype.updateMany;

    // Helper to enforce MongoDB 6 shard key requirements for upsert
    function enforceShardKeyFilter(filter, options, collection) {
        if (options?.upsert && collection.s.db.serverConfig.isSharded?.()) {
            const shardKey = collection.s.db.s.topology.s.shardKeys?.[collection.collectionName];
            if (shardKey && !Object.keys(filter).some((key) => shardKey[key])) {
                throw new Error('Filter must include full shard key for upsert in sharded collection');
            }
        }
        return filter;
    }

    Collection.prototype.insertOne = async function (doc, options = {}, ...rest) {
        const result = await originalInsertOne.apply(this, [doc, {
            ...options,
            writeConcern: options.writeConcern || { w: 'majority' }
        }, ...rest]);

        const normalized = {
            acknowledged: result.acknowledged,
            insertedId: result.insertedId,
            result: {
                n: result.acknowledged ? 1 : 0,
                ok: result.acknowledged ? 1 : 0
            },
            n: result.acknowledged ? 1 : 0,
            ops: result.acknowledged ? [{ ...doc, _id: result.insertedId }] : []
        };

        return normalized;
    };

    Collection.prototype.insertMany = async function (docs, options = {}, ...rest) {
        const result = await originalInsertMany.apply(this, [docs, {
            ...options,
            writeConcern: options.writeConcern || { w: 'majority' }
        }, ...rest]);

        const ops = result.acknowledged ? docs.map((doc, index) => ({
            ...doc,
            _id: result.insertedIds[index]
        })) : [];


        const normalized = {
            acknowledged: result.acknowledged,
            insertedIds: result.insertedIds,
            insertedCount: result.insertedCount,
            result: {
                n: result.insertedCount || 0,
                ok: result.acknowledged ? 1 : 0
            },
            n: result.insertedCount || 0,
            ops
        };

        return normalized;
    };

    Collection.prototype.updateOne = async function (filter, update, options = {}, ...rest) {
        enforceShardKeyFilter(filter, options, this);
        const result = await originalUpdateOne.apply(this, [filter, update, {
            ...options,
            writeConcern: options.writeConcern || { w: 'majority' }
        }, ...rest]);

        const normalized = {
            acknowledged: result.acknowledged,
            matchedCount: result.matchedCount,
            modifiedCount: result.modifiedCount,
            upsertedId: result.upsertedId || null,
            result: {
                n: result.matchedCount || 0,
                nModified: result.modifiedCount || 0,
                ok: result.acknowledged ? 1 : 0
            },
            n: result.matchedCount || 0,
            nModified: result.modifiedCount || 0
        };

        return normalized;
    };

    Collection.prototype.updateMany = async function (filter, update, options = {}, ...rest) {
        enforceShardKeyFilter(filter, options, this);
        const result = await originalUpdateMany.apply(this, [filter, update, {
            ...options,
            writeConcern: options.writeConcern || { w: 'majority' }
        }, ...rest]);

        const normalized = {
            acknowledged: result.acknowledged,
            matchedCount: result.matchedCount,
            modifiedCount: result.modifiedCount,
            upsertedId: result.upsertedId || null,
            upsertedCount: result.upsertedCount || 0,
            result: {
                n: result.matchedCount || 0,
                nModified: result.modifiedCount || 0,
                ok: result.acknowledged ? 1 : 0
            },
            n: result.matchedCount || 0,
            nModified: result.modifiedCount || 0
        };

        return normalized;
    };
};

module.exports = {
    connect, getSession, getClient, getCollection, aggregateOpts, overrideMongoOperation
}
