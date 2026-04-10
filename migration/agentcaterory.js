let initDatas = [];
initDatas.forEach(el => {
    delete el["_id"];
    delete el["createdAt"];
    delete el["updatedAt"];
})

module.exports = {
    model: 'agentcategory', initDatas: initDatas
}
