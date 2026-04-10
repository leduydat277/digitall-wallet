/**
 * PageManagement.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

module.exports = {
  attributes: {
    code: { type: "string", required: true, unique: true },
    name: { type: "string", required: true, maxLength: 255 },
    desc: { type: "string", maxLength: 255 },
    form: { type: "json", columnType: "array" },
    schema: { type: "json", columnType: "array" },
    // viewer: { type: "json", columnType: "array" },
    buttons: { type: "json", columnType: "array" },
    type: { type: "string", maxLength: 255 },
    apiInitiated: { type: "string", maxLength: 255 },
    submit: { type: "string", maxLength: 255 },
    roles: { type: "json", defaultsTo: [] },
    apis: { type: "json", columnType: "array" },
    procedures: { type: "json", defaultsTo: [], columnType: "array" },
    grid: { type: "json", columnType: "array" },
    page: { type: "string" },
    client: { type: "string" },
    group: { type: "json", defaultsTo: [], columnType: "array" },
    viewOrder: { type: "boolean", defaultsTo: false },
    company: { type: "string" },
    category: { type: "string", defaultsTo: "" },
    icon: { type: "string", defaultsTo: "" },
    collectionName: { type: "string" },
  },

  createPage: async (data) => {
    try {
      let { name, collectionName, fields, configViews } = data;
      if (!name || !collectionName) {
        return {
          error: "Error!",
        };
      }
      let schema = [];
      let grid = [];
      let code = common.createCode(20);
      for (let field of configViews) {
        let dbRoot = {
          ...field,
          layout: field.layout || [],
          label: field.label,
        };
        delete dbRoot.layout;
        let dbChange = Object.assign({}, dbRoot);
        schema.push({ ...dbChange });
        grid.push({
          name: field.label,
          field: field.field,
          type: field.type,
          widget: field.widget,
          onTable: field.onTable || false,
          editTable: field.editTable || false,
        });
      }

      let apis = [
        {
          title: "list",
          code: "list",
          type: "find",
          url: `/apiFind/admin/${collectionName}/find`,
          method: "GET",
        },
        {
          title: "create",
          code: "create",
          type: "created",
          url: `/apiv2/admin/${collectionName}/create`,
          method: "POST",
        },
        {
          title: "update",
          code: "update",
          type: "updated",
          url: `/apiv2/admin/${collectionName}/update`,
          method: "PUT",
        },
        {
          title: "delete",
          code: "delete",
          type: "deleted",
          url: `/apiDel/admin/${collectionName}/delete`,
          method: "DELETE",
        },
      ];
      let buttons = [
        {
          mode: "created",
          title: "Create",
          color: "",
          icon: "PlusCircleOutlined",
          api: "create",
          type: "submit",
          onViewScreen: true,
          action: "link",
          position: "card",
          modalQuery: `{\"page\":\"${code}\", \"mode\": \"create\"}`,
        },
        {
          mode: "updated",
          title: "Update",
          color: "",
          icon: "EditOutlined",
          type: "submit",
          action: "link",
          api: "update",
          position: "modal",
          modalQuery: `{\"page\":\"${code}\",\"mode\":\"edit\",\"sid\":#sid#}`,
        },
        {
          mode: "updated",
          title: "Edit",
          color: "",
          icon: "EditOutlined",
          action: "api",
          api: "edit",
          type: "button",
          position: "action",
        },
        {
          mode: "deleted",
          icon: "DeleteOutlined",
          title: "Delete",
          color: "",
          action: "api",
          api: "delete",
          type: "button",
          position: "action",
        },
      ];

      let rsCreate = await PageManagement.create({
        name: name,
        code: code,
        collectionName: collectionName,
        apis: apis,
        buttons: buttons,
        schema: schema,
        grid: grid,
        apiInitiated: "list",
      });

      let arrPermission = await Promise.all(
        apis.map(async (api) => {
          let list = await Permission.create({ name: api.title, ctrl: collectionName, action: api.url });
          return list;
        })
      );
      // create permission for menu
      let permission = [];
      for (let item of arrPermission) {
        permission.push(item.id);
      }
      //check menu exits
      let isMenuExits = await Menu.findOne({ page: rsCreate.code });
      let menu;
      let objMenu = {
        name: name,
        label: { en_US: name },
        code: common.createCode(20),
        page: rsCreate.code,
        path: `viewer/${rsCreate.code}`,
        sltPerms: permission,
        parent: "634536b7f5e52622cb754e66",
        icon: "",
        priority: 1,
      };
      if (!isMenuExits) {
        menu = await Menu.create({ ...objMenu });
      } else {
        menu = await Menu.updateOne({ code: isMenuExits.code }, { ...objMenu });
      }
      await UserRole.getDatastore().manager.collection(UserRole.tableName).updateOne(
        { code: "test" },
        {
          $push: {
            menus: menu.id,
            permissions: { $each: menu.sltPerms },
          },
        }
      );
      return rsCreate;
    } catch (error) {
      console.log(error);
      return;
    }
  },
  updatePage: async (data) => {
    try {
      let { name, fields, collectionName, configViews } = data;
      if (!name || !collectionName) {
        return "Fail!";
      }
      let isPage = await PageManagement.findOne({ collectionName });
      if (!isPage) return "Page not found";
      let schema = [];
      let grid = [];
      for (let field of configViews) {
        let dbRoot = {
          ...field,
          layout: field.layout || [],
          label: field.label,
        };
        delete dbRoot.layout;

        let dbChange = Object.assign({}, dbRoot);
        schema.push({ ...dbChange });
        grid.push({
          name: field.label,
          field: field.field,
          type: field.type,
          widget: field.widget,
          onTable: field.onTable || false,
          editTable: field.editTable || false,
        });
      }
      let rsUpdate = await PageManagement.update({ collectionName }, { name, schema, grid });


      let isMenu = await Menu.findOne({ page: isPage.code });
      if (!isMenu) return "Fail!";
      let objMenuUpdate = {
        name: name,
        label: { en_US: name },
        icon: "",
        parent: "634536b7f5e52622cb754e66",
      };
      let menu;
      if (isMenu.page) {
        menu = await Menu.updateOne({ page: isMenu.page }, { ...objMenuUpdate });
      }
      await UserRole.getDatastore().manager.collection(UserRole.tableName).updateOne(
        { code: "test" },
        {
          $push: {
            menus: menu.id,
            permissions: { $each: menu.sltPerms },
          },
        }
      );
      return rsUpdate;
    } catch (error) {
      console.log(error);
      return;
    }
  },
  destroyPage: async (data) => {
    try {
      const { collectionName } = data;
      let findPage = await PageManagement.findOne({ collectionName });
      if (findPage) {
        await Menu.destroy({ page: findPage.code });
      }
      if (collectionName) {
        await PageManagement.destroy({ collectionName });
        await Permission.destroy({ collectionName });
      }
    } catch (error) {
      console.log(error);
      return;
    }
  },
};
