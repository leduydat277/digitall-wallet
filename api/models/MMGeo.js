/**
 * MMGeo.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

module.exports = {
  attributes: {
    stateRegion: { type: 'string' },
    district: { type: 'string' },
    township: { type: 'string' },
    townVillage_en: { type: 'string' },
    townVillage_mm: { type: 'string' },
  }
};

