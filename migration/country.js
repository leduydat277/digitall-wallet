let initDatas = [
    {
        "name": "Myanmar",
        "code": 1.0
    }
]

initDatas.forEach(el => {
    delete el["_id"];
    delete el["createdAt"];
    delete el["updatedAt"];
})

module.exports = {
    model: 'country', initDatas: initDatas
}
