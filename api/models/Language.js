/**
 * Language.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */


module.exports = {
  cache: [],
  attributes: {
    code: { type: 'string', required: true },//en/vi
    name: { type: 'string', required: true },
    icon: { type: 'string', required: true },
    status: { type: 'number', isIn: [0, 1], defaultsTo: 0, columnType: 'integer' },//active, inactive
    isDefault: { type: 'boolean', defaultsTo: false }
  },
  bootstrap: async () => {
    try {
      return refreshLanguage();
    } catch (error) {
      console.log(error);
      return error
    }
  },
  refreshLanguage: () => {
    return refreshLanguage()
  },

  getDefaultLang: async () => {
    try {
      let defaultLangs = await Language.find({isDefault:true});
      if(defaultLangs.length == 0){
        throw respCode.ERR_NULL_LANGUAGE_DEFAULT
      }else if(defaultLangs.length > 1){
        throw respCode.ERR_MORE_THAN_ONE_LANGUAGE_DEFAULT
      }else{
        return defaultLangs[0];
      }
    } catch (error) {
      console.log(error);
      throw error;
    }
  },
};
let refreshLanguage = async (msg, data) => {
  try {
    let temp = { result: [], limit: constant.LIMIT_INIT_CACHE, skip: 0 };
    temp.opfData = {
      where: {},
      skip: temp.skip,
      limit: temp.limit,
    }
    while (true) {
      temp.data = await Language.find(Object.assign({}, temp.opfData));
      if (!temp.data || !temp.data.length) break;
      temp.result = temp.result.concat(temp.data);
      if (temp.data && temp.data.length < temp.limit) break;
      temp.opfData.skip += temp.limit
    }
    return Language.cache = (temp.result || []).sort((a, b) => b.isDefault - a.isDefault);

  } catch (error) {
    console.log(error);
    return error
  }
}