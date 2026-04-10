/**
 * Core/Menu.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

module.exports = {

  cache: {},
  PUBLIC_FIELDS: ['code', 'name', 'state', 'parent', 'sltPerms', 'parent', 'ctg', 'subMenu', 'status', 'priority', 'icon'],

  attributes: {
    code: { type: 'string', required: true },
    name: { type: 'string', required: true },
    state: { type: 'string', required: true },//in angular
    parent: { type: 'string', defaultsTo: '' },
    //permissions: {type: 'array', defaultsTo: []},//danh sach cac ham trong 1 man hinh (1 ham co the xuat hien o nhieu man hinh)
    sltPerms: { type: 'json', defaultsTo: [], columnType: 'array' },//id
    ctg: { type: 'string', defaultsTo: 'cli' },//quy dinh permission nao listed cho khach hang (dev/cli)
    subMenu: { type: 'json', columnType: 'array' },
    createdBy: { type: 'json', defaultsTo: {} }, //{id, name, roles}
    updatedBy: { type: 'json', defaultsTo: {} }, //{id, name, roles},
    status: { type: 'string', defaultsTo: 'active' },// active and inactive
    icon: { type: 'string' },
    priority: { type: 'number', columnType: 'integer' }
  },






  bootstrap: () => {
    if (redis.status == 1) {
      redis.subscribe('MENU_CREATED', refreshMenus);
      redis.subscribe('MENU_DELETED', refreshMenus);
      redis.subscribe('MENU_UPDATED', refreshMenus);
    }

    refreshMenus();
  }
};

let refreshMenus = (msg, data) => {
  Menu.find().then(menus => {
    Menu.cache = {};
    menus.forEach(menu => {
      Menu.cache[menu.state] = menu;
    });
  })
}

