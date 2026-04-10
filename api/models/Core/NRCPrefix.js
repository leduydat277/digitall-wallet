/**
 * NRCPrefix.js
 *
 * @description :: A model definition.  Represents a database table/collection/etc.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

module.exports = {

  attributes: {
    code: { type: 'number', columnType: 'integer' },
    name: { type: 'string' }


  },
  bootstrap: () => {
    NRCPrefix.initialize().then(result => { })

  },

  initialize: () => {
    return new Promise((resolve, reject) => {

      let configs = [
        { code: 1, name: 'MAKANA' },
        { code: 1, name: 'WAMANA' },
        { code: 1, name: 'AHGAYA' },
        { code: 1, name: 'MANYANA' },
        { code: 1, name: 'PHAKANA' },
        { code: 1, name: 'TANANA' },
        { code: 1, name: 'KHABANA' },
        { code: 1, name: 'SALANA' },
        { code: 1, name: 'BAMANA' },
        { code: 1, name: 'YAKANA' },
        { code: 1, name: 'MAMANA' },
        { code: 1, name: 'MASANA' },
        { code: 1, name: 'PATAAH' },
        { code: 1, name: 'SAPAYA' },
        { code: 1, name: 'MAKHABA' },
        { code: 1, name: 'KHALAPH' },
        { code: 1, name: 'NAMANA' },
        { code: 2, name: 'NAMANA' },



      ];


      let arr = [];

      let promise1 = new Promise((resolve, reject) => {
        NRCPrefix.find().then(rs => {
          rs.forEach(con => {
            configs.forEach(dt => {

              if (con.name == dt.name) {
                dt.exit = true;
              }


            })
          })
          resolve(configs);
        }, err => {
          console.log('err', err);

          resolve()
        });
      });
      Promise.all([promise1]).then(promise => {
        if (promise[0] && promise[0].length > 0) {
          promise[0].forEach(ls => {
            if (!ls.exit) {
              arr.push(ls);
            }
          })
          NRCPrefix.createEach(arr).then(res => {
            resolve();
          }, err => {
            console.log('err', err);
            resolve()
          })
        }
        else
          resolve()

      })


    })
  },

};

