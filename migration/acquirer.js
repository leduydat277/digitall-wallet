
let initDatas = [
    {
        "name": "Yangon",
        "code": "123",
        "type": "bank",
        "Address": "yangon",
        "city": {
            "name": "Mon",
            "type": "state",
            "id": "xxx"
        },
        "logo": "",
        "address": "",
    },
    {
        "code": "8909694753",
        "name": "Bank",
        "city": {
            "name": "Yangon",
            "type": "division",
            "id": "xxx"
        },
        "type": "Central Bank",
        "logo": "",
        "address": "",
    }

]

module.exports = {
    model: 'acquirer', initDatas: initDatas
}
