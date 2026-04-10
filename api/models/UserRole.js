/**
 * mac dinh tao 1 role danh do dev, dev se phan quyen cho admin, admin se phan quyen cho cac role khác
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

module.exports = {
  PUBLIC_FIELDS: ['code', 'name', 'menus', 'permissions'],
  attributes: {
    code: { type: 'string', required: true },
    name: { type: 'string', required: true },
    desc: { type: 'string', defaultsTo: '', allowNull: true },
    menus: { type: 'json', defaultsTo: [], columnType: 'array' },
    permissions: { type: 'json', defaultsTo: [], columnType: 'array' }, //commons permission: [ctrl.acion *]
    ctg: { type: 'string', defaultsTo: 'cli', allowNull: true },//quy dinh permission nao listed cho khach hang (dev/cli)
    priority: { type: 'number', defaultsTo: 0, columnType: 'integer' }, //from weak -> strong: n -> 0

    createdBy: { type: 'json', defaultsTo: {} }, //{id, name, roles}
    updatedBy: { type: 'json', defaultsTo: {} }, //{id, name, roles}
  }
};

