let ExcelJS = require('exceljs');
const fs = require("fs");
const moment = require('moment')
let uuid = require('uuid');
let headingFontStyle = { name: 'Cambria', bold: true }

let self = module.exports = {

	getNestedObjectData: async (model, path, def) => {
		path = path || '';
		model = model || {};
		def = typeof def === 'undefined' ? '' : def;
		let parts = path.split('.');
		if (parts.length > 1 && typeof model[parts[0]] === 'object') {
			return await self.getNestedObjectData(model[parts[0]], parts.splice(1).join('.'), def);
		} else {
			return model[parts[0]] || def;
		}
	},

	setTableTitle: (options) => {
		options.ws.mergeCells(options.cellRange);
		let mergeTitleCell = options.ws.getCell(options.titleCell);
		mergeTitleCell.value = options.tableTitle;
		mergeTitleCell.font = headingFontStyle;
		mergeTitleCell.alignment = { horizontal: 'center' }
		options.ws.addRow([""]);
	},

	chunkArray: async (arr, len) => {
		let chunks = [],
			i = 0,
			n = arr.length;

		while (i < n) {
			chunks.push(arr.slice(i, i += len));
		}

		return chunks;
	},

	generateUploadToS3: async (dataParams, user) => {
		let date = moment(new Date()).format('DDMMYYYY')
		let myUUID = uuid.v4();
		let filename = dataParams.fileName + "_" + date + "_" + myUUID;

		let createParams = {
			name: filename,
			link: "",
			user: user || {},
			status: "pending",
			processedAt: new Date()
		}
		let objReportSummary = await ReportSummary.create(createParams);

		let wb = new ExcelJS.Workbook();
		const ws = wb.addWorksheet('Data', {})
		let titleOptions = {
			ws: ws,
			tableTitle: dataParams.tableTitle,
			cellRange: 'A1:J1',
			titleCell: 'A1'
		}
		await self.setTableTitle(titleOptions);

		let rowTitle = ws.addRow(dataParams.title);
		rowTitle.font = headingFontStyle;

		// let chunks = await self.chunkArray(dataParams.data, 1000);
		// console.log("chunks----------------------", chunks);
		let promise1 = dataParams.data.map(async (rowData) => {
			let promise2 = dataParams.dataField.map(async (field) => {
				return await self.getNestedObjectData(rowData, field, '');
			});
			let data = await Promise.all(promise2);
			ws.addRow(data);
		})
		await Promise.all(promise1);

		let exportFilePath = './upload/export/' + filename + '.xlsx';
		const buf = await wb.xlsx.writeBuffer()

		fs.writeFile(exportFilePath, buf, (err) => {
			if (err) throw err;
			console.log('The file has been saved!', exportFilePath);

			fs.readFile(exportFilePath, (err, data) => {
				if (err) {
					return respCode.INTERNAL_SERVER_ERROR;
				} else {
					common.uploadFile('', Config.data.AMAZONE_S3.subConfigs.BUCKET_DOWNLOAD.value, filename, data, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet').then(s3 => {
						// console.log('Have been uploaded to s3.', {link: s3});
						updateParams = {
							link: s3.data,
							status: "done",
							updatedAt: new Date()
						}
						ReportSummary.update({ id: objReportSummary.id }, updateParams).then(created => {
							try {
								fs.unlinkSync(exportFilePath);
							} catch (err) {
							}
							// console.log('Report Summary updated.', created);
						});
					}, err => {
						return respCode.INTERNAL_SERVER_ERROR;
					})

				}

			});

		});
	},



}
