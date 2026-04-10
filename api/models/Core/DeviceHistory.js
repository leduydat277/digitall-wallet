module.exports = {

    attributes: {
        action: { type: 'string', required: true },
        refId: { type: 'string', required: true },
        data: { type: 'json' },
        valueSet: { type: 'json', defaultsTo: {} },
        note: { type: 'string', defaultsTo: '' }, //this field is only for officer
        createdBy: { type: 'json', defaultsTo: {} }
    }
}