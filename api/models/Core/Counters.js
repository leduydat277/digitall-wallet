/**
 * Counters.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

module.exports = {

  attributes: {
    client: { type: 'string', required: true },
    type: { type: 'string', defaultsTo: '01', allowNull: true },//01:retails, 02: coporate
    seqValue: { type: 'number', defaultsTo: 0, columnType: 'float' },
    formatValue: { type: 'number', defaultsTo: 0, columnType: 'float' }

  },



  getNextSequenceValue: async (sequenceName) => {
    try {
      let db = await Counters.getDatastore().manager;
      let collection = await db.collection(Counters.tableName);
      let sequenceDocument = await collection.findOneAndUpdate(
        { client: sequenceName },
        { $inc: { seqValue: 1 } },
        {
          returnDocument: 'after',
          upsert: true
        }
      );
      // console.log('Counters', 'getNextSequenceValue', sequenceDocument);
      return sequenceDocument.value.seqValue;
    } catch (err) {
      log.logFile('Counters', 'getNextSequenceValue', err.stack);

    }
  },

  getNextSequenceValueACID: async (sequenceName, dbSession) => {
    try {
      let db = await Counters.getDatastore().manager;
      let collection = await db.collection(Counters.tableName);
      let sequenceDocument = await collection.findOneAndUpdate(
        { client: sequenceName },
        { $inc: { seqValue: 1 } },
        {
          returnDocument: 'after',
          upsert: true,
          session: dbSession
        }
      );
      return sequenceDocument.value.seqValue;
    } catch (err) {
      log.logFile('Counters', 'getNextSequenceValue', err.stack);

    }
  }

};

