let initDatas = []
initDatas.forEach(el => {
    delete el["_id"];
    delete el["createdAt"];
    delete el["updatedAt"];
    delete el["statusChangedAt"]
})

module.exports = {
    model: 'fee', initDatas: initDatas
}
