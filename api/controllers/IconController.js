/**
 * IconController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */

module.exports = {

  createIcon: (req, res) => {
    Icon.createIcon(req, res);
  },
  updateIcon: (req, res) => {
    Icon.updateIcon(req, res);
  },
  detailsIcon: (req, res) => {
    Icon.detailsIcon(req, res);
  },

  deleteIcon: (req, res) => {
    Icon.deleteIcon(req, res);
  },
  setStatusIcon: (req, res) => {
    Icon.setStatusIcon(req, res);
  },
  getParams: (req, res) => {
    Icon.getParams(req, res);
  },
  searchIcon: (req, res) => {
    Icon.searchIcon(req, res);
  },
  listAllIcon: (req, res) => {
    Icon.listAllIcon(req, res);
  },

};

