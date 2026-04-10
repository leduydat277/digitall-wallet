/**
 * ErrorMessage.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

module.exports = {

  attributes: {
    message: { type: 'string', required: true, unique: true },
    language: { type: 'json', defaultsTo: {} }, // {en: '', th: ''}
    createdBy: { type: 'json', defaultsTo: {} },
    updatedBy: { type: 'json', defaultsTo: {} },
  },

  cache: {},

  bootstrap: () => {
    refreshCache();

    pubsub.subscribe('REFRESH_ERROR_MESSAGE', refreshCache);
  }
};

const refreshCache = async (msg, data) => {
  ErrorMessage.cache = {}
  const limit = 5000;
  let skip = 0;

  while (true) {
    let result = await ErrorMessage.find().select(['message', 'language']).skip(skip).limit(limit);

    for (const item of result) {
      ErrorMessage.cache[item.message.replace(/ /g, '')] = item
    }

    if (result.length < limit) break;
    skip += result.length
  }
}
