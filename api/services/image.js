
let path = require('path');
const _ = require('lodash');

let functions = {};

let IMG_FORMAT = ['jpeg', 'png', 'jpg'];

functions.getImageFolder = () => {
    return path.join(__dirname, `../../upload`);
}

functions.uploadImage = (reqFiles, folder, width) => {
    return new Promise((resolve, reject) => {
        if (!reqFiles || !reqFiles['file'])
            return reject();

        let fname = reqFiles.file.name.replace(/ /g, '_');
        let namePart = fname.split('.');
        fname = namePart[0] + '-' + (Number(new Date()) % 100000000) + '.' + namePart[1];
        sharp(reqFiles.file.data).metadata().then(info => {
            console.log('info: ' + JSON.stringify(info));
            if (!_.includes(IMG_FORMAT, info.format))
                reject();
            width = info.width || 720;
            if (!width || width <= 720) {
                let filename = path.join(functions.getImageFolder(), folder, fname);
                reqFiles.file.mv(filename, err => {
                    if (err) {
                        return reject();
                    }
                    resolve(`${folder}/${fname}`);
                });
            } else {
                width = Math.min(Number(width), 720);
                sharp(reqFiles.file.data)
                    .resize(width, null, {
                        withoutEnlargement: false,
                        kernel: sharp.kernel.lanczos2,
                        //interpolator: sharp.interpolator.nohalo
                    })
                    .png()
                    .toFile(path.join(functions.getImageFolder(), folder, `${fname}`))
                    .then(function () {
                        resolve(`${folder}/${fname}`);
                    }).catch(err => {
                        console.log('111 err: ' + (err.stack || err.message));
                        reject();
                    });
            }
        })
    })
}

functions.resizeImage = (file, folder, width) => {
    return new Promise((resolve, reject) => {
        if (!file)
            return reject();
        sharp(file.data).metadata().then(info => {
            console.log('info: ' + JSON.stringify(info));
            if (!_.includes(IMG_FORMAT, info.format))
                reject();
            width = info.width || 720;
            if (!width || width <= 720) {
                let filename = path.join(functions.getImageFolder(), folder, fname);
                reqFiles.file.mv(filename, err => {
                    if (err) {
                        return reject();
                    }
                    resolve(`${folder}/${fname}`);
                });
            } else {
                width = Math.min(Number(width), 720);
                sharp(file.data)
                    .resize(width, null, {
                        withoutEnlargement: false,
                        kernel: sharp.kernel.lanczos2,
                        //interpolator: sharp.interpolator.nohalo
                    })
                    .png()
                    .then(function (data) {
                        resolve(data)
                    }).catch(err => {
                        console.log('111 err: ' + (err.stack || err.message));
                        reject();
                    });
            }
        })
    })
}

module.exports = functions;