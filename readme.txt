a [Sails](http://sailsjs.org) application

have to convert ISODate to string on mongodb
unsupported previous data type: datetime, float, integer, enum ->
conversation: type: 'datetime' => type: 'string', columnType: 'datetime'
type: 'float/integer/ => type: 'number', columnType: 'float/integer'
type: 'string', enum: [] => type: 'string', isIn: []
unsupported old version of these methods: save, create(array)
conversation: save => update/updateOne
create(array) => createEach(array)

findOne, updateOne: make sure query will return only one result matches with
find with date: date must be converted to string, otherwise can not query and return empty
query (find, update) nested object: have to include option .meta({enableExperimentalDeepTargets:true})

schema: have to declare field in model to be able to store data as well as fetch data from db. d

##

fix error git does not ignore file/forder: git rm -r --cached <folder> or <file>