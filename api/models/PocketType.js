/**
 * PocketType.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

module.exports = {

  attributes: {
    name: {type: 'string', required: true},
    glAccount: {type: 'string', required: true}, //glaccount code
    client: {type: 'string', isIn: ['customer', 'agent', 'merchant', 'biller', 'aggregator'], required: true}
  },
  bootstrap: () => {


    if(redis.status == 1) {
      redis.subscribe('POCKET_TYPE_CREATED', refreshPocketType);
      redis.subscribe('POCKET_TYPE_UPDATED', refreshPocketType);
      redis.subscribe('POCKET_TYPE_DELETED', refreshPocketType);
    }

    refreshPocketType();
  }
};

let refreshPocketType= (msg, data) => {
  PocketType.find({where: {}, select: ['id', 'name', 'glAccount', 'client'] }).then(pockets=> {
    PocketType.cache = {};
    pockets.forEach(c => {
      PocketType.cache[c.id] = c;
    })
  })
}

