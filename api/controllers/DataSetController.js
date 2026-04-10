/**
 * DataSetController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */
const ObjectId = require("mongodb").ObjectId;

module.exports = {
  findDataset: async (req, res) => {
    try {
      const { id, skip = 0, text, limit = 20 } = req.body;
      let option = text
        ? {
            or: [{ name: text }, { code: text }],
          }
        : {};
      let total = await DataSet.count({ where: option });
      if (!total) return res.ok({ data: [], total: 0 });
      let finded = await DataSet.find({
        where: option,
        skip,
        limit,
        sort: ["id DESC"],
      });
      if (finded) res.ok({ data: finded, total });
      else res.invalidParams();
    } catch (error) {
      console.log(error);
      res.serverError();
    }
  },
  createDataset: async (req, res) => {
    try {
      let { user } = req.info;
      let data = req.body;
      if (!data || !data.collectionName || !data.name || !data.fields)
        return res.invalidParams();
      // validate
      data.collectionName = data.collectionName.trim();
      if (sails.models[data.collectionName]) {
        return res.invalidParams({ message: "Collection name is exits" });
      }

      const oldCollection = await DataSet.findOne({
        collectionName: data.collectionName,
      });
      if (oldCollection) {
        return res.invalidParams({ message: "Collection name is exits" });
      }
      let dataInput = _.cloneDeep(data.fields);
      let check = validateDataInputObject({
        ...dataInput,
        properties: dataInput,
      });
      if (check.err) {
        return res.error({ message: check.message });
      }
      let valuesToSet = {
        collectionName: data.collectionName,
        name: data.name,
        fields: data.fields,
        createdBy: { id: user.id, name: user.name, roles: user.roles },
        code: common.createCode(20),
      };
      let created = await DataSet.create(valuesToSet);
      res.ok({ data: created });
    } catch (error) {
      console.log(error);
      return res.serverError();
    }
  },
  detailDataset: async (req, res) => {
    try {
      let { id } = req.body;
      if (!id) return res.invalidParams();

      let result = await DataSet.findOne({ id });
      if (!result) return res.notFound();
      return res.ok({ data: result });
    } catch (error) {
      return res.serverError();
    }
  },
  updateDataset: async (req, res) => {
    try {
      let { user } = req.info;
      let data = req.body;
      if (
        !data ||
        !data.collectionName ||
        !data.name ||
        !data.fields ||
        !data.id
      )
        return res.invalidParams();
      // validate
      if (sails.models[data.collectionName]) {
        return res.invalidParams({ message: "Collection name is exits" });
      }
      const oldCollection = await DataSet.findOne({
        collectionName: data.collectionName,
        id: { "!=": data.id },
      });
      if (oldCollection) {
        return res.invalidParams({ message: "Collection name is exits" });
      }

      let dataInput = _.cloneDeep(data.fields);
      let check = validateDataInputObject({
        ...dataInput,
        properties: dataInput,
      });
      if (check.err) {
        return res.error({ message: check.message });
      }
      let valuesToSet = {
        collectionName: data.collectionName,
        name: data.name,
        fields: data.fields,
        updatedBy: { id: user.id, name: user.name, roles: user.roles },
      };

      let record = await DataSet.updateOne({ id: data.id }, valuesToSet);
      return res.ok({ data: record });
    } catch (error) {
      return res.serverError();
    }
  },
  deleteDataset: async (req, res) => {
    try {
      const { id } = req.body;
      if (!id) return res.badRequest();
      let deleted = await DataSet.destroy({ id });
      if (deleted) {
        res.ok({ data: "Delete success" });
      } else res.invalidParams();
    } catch (error) {
      console.log(error);
      res.serverError();
    }
  },

  findRecords: async (req, res) => {
    try {
      let { collectionName, search, searchFields, skip, limit } = req.body;
      if (!collectionName) return res.invalidParams();
      let collection = mongoConnector.getCollection(collectionName);
      skip = skip || 0;
      limit = limit || 10;
      let options = {};

      if (search && searchFields && searchFields.length) {
        options.$or = [];
        searchFields.forEach((item) => {
          options.$or.push({
            [item]: {
              $regex: new RegExp(search, "i"),
            },
          });
        });
      }

      let count = await collection.countDocuments(options);
      let data = await collection
        .find(options, { skip, limit })
        .sort({ _id: -1 })
        .toArray();
      data.forEach((d) => {
        d.id = d._id.toString();
        delete d._id;
      });

      res.ok({ data, count });
    } catch (error) {
      res.serverError({ message: error.message });
    }
  },


  createRecords: async (req, res) => {
    try {
      let { collectionName } = req.body;
      let { user } = req.info;
      if (!collectionName) return res.invalidParams();
      let collection = mongoConnector.getCollection(collectionName);
      let dataset = await DataSet.findOne({ collectionName: collectionName });

      const validate = await DataSet.validateFieldDataset(dataset, req.body);
      if (validate.err) {
        return res.invalidParams({ message: validate.message });
      }
      let valueToSet = {};
      Object.keys(validate.fields).forEach((key) => {
        valueToSet[key] = validate.fields[key].fieldValue;
      });

      let data = await collection.insertOne({
        ...valueToSet,
        createdAt: new Date(),
        createdBy: { id: user.id, name: user.name, roles: user.roles },
      });
      if (data.result.ok !== 1) {
        return res.badRequest();
      }
      return res.ok({ data });
    } catch (error) {
      return res.serverError({ message: error.message });
    }
  },
  updateRecords: async (req, res) => {
    try {
      let { collectionName, id, action, status } = req.body;
      let { user } = req.info;
      if (!collectionName || !id) return res.invalidParams();
      let collection = mongoConnector.getCollection(collectionName);
      let info = await collection.findOne({ _id: ObjectId(id) });
      if (!info) return res.notFound();

      let dataset = await DataSet.findOne({ collectionName: collectionName });

      const validate = await DataSet.validateFieldDataset(
        dataset,
        action ? { ...info, ...req.body } : req.body,
        id
      );
      if (validate.err) {
        return res.invalidParams({ message: validate.message });
      }
      let valueToSet = {
        updatedAt: new Date(),
        updatedBy: { id: user.id, name: user.name, roles: user.roles },
      };
      Object.keys(validate.fields).forEach((key) => {
        valueToSet[key] = validate.fields[key].fieldValue;
      });

      if (action === "lock") {
        valueToSet = {
          ...valueToSet,
          lockedAt: new Date(),
          lockedBy: { id: user.id, name: user.name, roles: user.roles },
        };
      }
      if (action === "active") {
        valueToSet = {
          ...valueToSet,
          activedAt: new Date(),
          activedBy: { id: user.id, name: user.name, roles: user.roles },
        };
      }
      let data = await collection.updateOne(
        { _id: ObjectId(id) },
        {
          $set: valueToSet,
        }
      );
      if (data.result.ok !== 1) {
        return res.badRequest();
      }
      return res.ok({ data });
    } catch (error) {
      return res.serverError({ message: error.message });
    }
  },

  deleteRecords: async (req, res) => {
    try {
      let { collectionName, id } = req.body;
      if (!collectionName || !id) return res.invalidParams();
      let collection = mongoConnector.getCollection(collectionName);
      let info = await collection.findOne({ _id: ObjectId(id) });
      if (!info) return res.notFound();

      let data = await collection.remove({ _id: ObjectId(id) });
      if (data.result.ok !== 1) {
        return res.badRequest();
      }
      return res.ok({ data });
    } catch (error) {
      return res.serverError({ message: error.message });
    }
  },

  getDatasetRecords: async (req, res) => {
    try {
      let { collectionName, skip, limit, query = {} } = req.body;
      if (!collectionName) return res.invalidParams();
      skip = skip || 0;
      limit = limit || 10;

      let data = await mongoConnector
        .getCollection(collectionName)
        .find(query, { skip, limit })
        .toArray();

      res.ok({ data });
    } catch (e) {
      res.serverError();
    }
  },
};

function validateBasic(obj) {
  try {
    if (!obj.title) {
      return { err: 1, message: "Missing title of field" };
    }
    if (!Object.values(constant.DATA_TYPE).some((x) => x == obj.type)) {
      return { err: 1, message: `Type of field ${obj.title} invalid` };
    }
    return { err: 0, message: "Success" };
  } catch (error) {
    return { err: 1, message: error.message };
  }
}

function validateDataInputObject(field) {
  try {
    let schema = field.properties;
    let fieldNames = Object.keys(schema);
    if (!fieldNames || !fieldNames.length)
      return { err: 1, message: "Please enter properties of object" };
    for (let fn of fieldNames) {
      if (!fn) {
        return { err: 1, message: "Missing field name of field" };
      }
      let obj = schema[fn];
      let rs = validateBasic(obj);
      if (rs.err !== 0) return rs;

      if (obj.type == constant.DATA_TYPE.OBJECT) {
        rs = validateDataInputObject(obj);
        if (rs.err !== 0) return rs;
      } else if (obj.type == constant.DATA_TYPE.ARRAY) {
        if (obj.items.type == "object" || obj.items.type == "array") {
          rs = validateDataInputObject(obj.items);
          if (rs.err !== 0) return rs;
        } else {
          rs = validateBasic(obj);
          if (rs.err !== 0) return rs;
        }
      }
    }
    return { err: 0, message: "Success" };
  } catch (error) {
    return { err: 1, message: error.message };
  }
}