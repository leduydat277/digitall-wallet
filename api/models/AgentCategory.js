/**
 * AgentCategory.js
 *
 *https://www.dm.usda.gov/procurement/card/card_x/mcc.pdf
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

module.exports = {
  cache: {},

  attributes: {
    code: { type: 'string', required: true },
    name: { type: 'string', required: true },
    name_pt: { type: 'string', required: false },
    name_tet: { type: 'string', required: false },
    status: { type: 'number', defaultsTo: 1, columnType: 'integer' },//0,1
    desc: { type: 'string', defaultsTo: '', allowNull: true },
    createdBy: { type: 'json' },
    updatedBy: { type: 'json' }
  },
  bootstrap: () => {
    pubsub.subscribe('CATEGORY_CREATED', refreshCategory);
    pubsub.subscribe('CATEGORY_UPDATED', refreshCategory);
    pubsub.subscribe('CATEGORY_DELETED', refreshCategory);
    pubsub.subscribe('CATEGORY_ACTIVATED', refreshCategory);
    pubsub.subscribe('CATEGORY_LOCKED', refreshCategory);

    refreshCategory();
  }
};

let refreshCategory = (msg, data) => {
  AgentCategory.find().then(ca => {
    AgentCategory.cache = {};
    ca.forEach(f => {
      AgentCategory.cache[f.code] = f;
    });
  })
}
