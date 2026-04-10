const insertOrUpdate = async (opts, action) => {
   try {
      let { collectionName } = opts;
      if (!collectionName || !action || !action.valueToSet) {
         return respCode.BAD_REQUEST;
      }

      let dataset = await DataSet.find({ collectionName: collectionName.toLowerCase() });
      if (!dataset.length) {
         return { ...respCode.BAD_REQUEST, message: 'Dataset is not configured.' }
      }
      // validate record
      let validated = await DataSet.validateFieldDataset(dataset[0], opts);
      if (!validated || validated.err !== 0) {
         return { err: 400, message: validated.message }
      }

      let query = {}
      let valueToSet = {}
      let options = { upsert: true };

      if (action.queryCondition) {
         for (let q in action.queryCondition) {
            query[q] = JSON.parse(common.replaceVariable(JSON.stringify(action.queryCondition[q]), { params: opts }))
         }
      }
      for (let item of action.valueToSet) {
         let field = validated.fields.find(f => f.field == item.fieldMapping)
         if (field) {
            if (item.objectName) {
               valueToSet[`${item.objectName}.${item.name}`] = field.fieldValue
            } else
               valueToSet[`${item.name}`] = field.fieldValue
         }
      }

      // insert record
      const collection = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection(collectionName.toLowerCase());
      await collection.updateOne(query, { $set: valueToSet }, options);
      return { err: 0 }
   } catch (e) {
      log.logFile('dataset', 'insertOrUpdate', 'error', { error: e.stack || e.message, options: opts });
      return respCode.INTERNAL_SERVER_ERROR;
   }
}

const insertOne = async (datasetName, params) => {
   try {
      console.log('000000');
      let keys = Object.keys(params);
      if (!datasetName || !params || !keys.length) {
         return respCode.BAD_REQUEST;
      } console.log('11111');

      let dataset = await DataSet.findOne({ collectionName: datasetName.toLowerCase() }); console.log('222222', dataset == null);
      if (!dataset) {
         return { ...respCode.BAD_REQUEST, message: 'Dataset is not configured.' }
      }

      //check if has nested object - convert parent.child format to parent: {child}
      keys.forEach(key => {
         let keyParts = key.split('.');
         if (keyParts.length > 1) {
            let source = params;
            while (keyParts.length > 1) {
               let parentField = keyParts.shift();
               source[parentField] = source[parentField] || {};//assign if existed
               source = source[parentField];
            }
            let leafField = keyParts.shift();
            source[leafField] = params[key];
            delete params[key];
         }
      })

      // validate record
      let validated = await DataSet.validateDataSetFields(dataset.fields, params);
      console.log('333333', validated);
      if (!validated || validated.err !== 0) {
         return { err: 400, message: validated.message }
      }
      console.log('444444');
      // insert record
      params.createdAt = new Date();
      params.updatedAt = new Date();
      const collection = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection(datasetName.toLowerCase());
      await collection.insertOne(params);
      return { err: 0, message: 'success' }
   } catch (e) {
      log.logFile('dataset', 'insertOne', 'error', { error: e.stack || e.message, options: params });
      console.log(e);
      return { ...respCode.INTERNAL_SERVER_ERROR, message: e.message };
   }
}

const updateOne = async (datasetName, query, valueToSet) => {
   try {
      if (!datasetName || !query || !Object.keys(query).length || !valueToSet || typeof valueToSet != 'object') {
         return respCode.BAD_REQUEST;
      }

      let dataset = await DataSet.findOne({ collectionName: datasetName.toLowerCase() });
      if (!dataset) {
         return { ...respCode.BAD_REQUEST, message: 'Dataset is not configured.' }
      }
      // validate value to set
      let validated = await DataSet.validateDataInput(dataset.fields, valueToSet);
      if (!validated || validated.err !== 0) {
         return { err: 400, message: validated.message }
      }

      // update record
      valueToSet.updatedAt = new Date();
      const collection = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection(dataset.toLowerCase());
      await collection.updateOne(query, { $set: valueToSet });
      return { err: 0, message: 'success' }
   } catch (e) {
      log.logFile('dataset', 'updateOne', 'error', { error: e.stack || e.message, options: query });
      console.log(e);
      return { ...respCode.INTERNAL_SERVER_ERROR, message: e.message };
   }
}

/**
 * Be careful to use, if exist record with query, let update, otherwise update
 * @param datasetName
 * @param query
 * @param valueToset
 * @returns {Promise<{err: number, message}|{err: number, message: string}|(*&{message: string})|(*&{message})>}
 */
const upsert = async (datasetName, query, valueToSet) => {
   try {
      if (!datasetName || !query || !Object.keys(query).length || !valueToSet || !Object.keys(valueToSet).length) {
         return respCode.BAD_REQUEST;
      }

      let dataset = await DataSet.findOne({ collectionName: datasetName.toLowerCase() });
      if (!dataset) {
         return { ...respCode.BAD_REQUEST, message: 'Dataset is not configured.' }
      }
      // validate value to set
      let validated = await DataSet.validateDataInput(dataset.fields, valueToSet);
      if (!validated || validated.err !== 0) {
         return { err: 400, message: validated.message }
      }

      // update record
      valueToSet.updatedAt = new Date();
      const collection = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection(datasetName.toLowerCase());
      await collection.updateOne(query, { $set: valueToSet }, { upsert: true });
      return { err: 0, message: 'success' }
   } catch (e) {
      log.logFile('dataset', 'upsert', 'error', { error: e.stack || e.message, options: query });
      console.log(e);
      return { ...respCode.INTERNAL_SERVER_ERROR, message: e.message };
   }
}

const findOne = async (datasetName, query, projection) => {
   try {
      if (!datasetName || !query || !Object.keys(query).length) {
         return respCode.BAD_REQUEST;
      }

      let dataset = await DataSet.findOne({ collectionName: datasetName.toLowerCase() });
      if (!dataset) {
         return { ...respCode.BAD_REQUEST, message: 'Dataset is not configured.' }
      }

      // update record
      const collection = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection(dataset.toLowerCase());
      let hasProjection = projection && Object.keys(projection).length > 0;
      let rs = await (hasProjection ? collection.findOne(query, projection) : collection.findOne(query));
      if (!rs)
         return respCode.NOT_FOUND;
      rs.id = rs._id.toString();
      return { err: 0, message: 'success', ...rs };
   } catch (e) {
      log.logFile('dataset', 'findOne', 'error', { error: e.stack || e.message, options: query });
      return { ...respCode.INTERNAL_SERVER_ERROR, message: e.message };
   }
}

const find = async (datasetName, query, valueToSet, projection) => {
   try {
      if (!datasetName) return respCode.INVALID_PARAMS;
      let dataset = await DataSet.findOne({ collectionName: datasetName.toLowerCase() });
      if (!dataset) {
         return { ...respCode.BAD_REQUEST, message: 'Dataset is not configured.' }
      }

      const collection = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection(datasetName.toLowerCase());
      let hasProjection = projection && Object.keys(projection).length > 0;
      let rs = await (hasProjection ? collection.find(query, projection).toArray() : collection.find(query).toArray());
      rs.forEach(item => {
         item.id = item._id.toString();
         delete item._id
      })

      return { err: 0, message: 'success', data: rs };
   } catch (e) {
      log.logFile('dataset', 'find', 'error', { error: e.stack || e.message, options: query, datasetName });
      return { ...respCode.INTERNAL_SERVER_ERROR, message: e.message };
   }
}

module.exports = { insertOne, updateOne, upsert, findOne, find }