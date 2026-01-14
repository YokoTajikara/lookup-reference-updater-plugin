(function (PLUGIN_ID) {
	'use strict';

	// プラグインの設定を取得
	const CONFIG = kintone.plugin.app.getConfig(PLUGIN_ID);

	// 設定がなければ何もしない
	if (!CONFIG) {
		return;
	}

	// 設定を変数に格納
	const LOOKUP_FIELD_CODE = CONFIG.lookupField;
	const REFERENCE_APP_ID = CONFIG.refAppId;
	const LOOKUP_KEY_FIELD = CONFIG.lookupKeyField;
	let COPIED_FIELDS = [];

	try {
		COPIED_FIELDS = JSON.parse(CONFIG.copyFields);
	} catch (e) {
		console.error('Failed to parse copyFields', e);
		return;
	}

	// レコード保存成功後イベント（編集内容を参照元アプリに反映）
	kintone.events.on(['app.record.edit.submit.success', 'app.record.create.submit.success'], async (event) => {
		const record = event.record;

		// ルックアップフィールドの値を取得
		if (!record[LOOKUP_FIELD_CODE] || !record[LOOKUP_FIELD_CODE].value) {
			return event;
		}

		try {
			// ルックアップの値を使って参照元レコードを検索
			const key = record[LOOKUP_FIELD_CODE].value;

			// 参照元アプリからレコードを検索
			const resp = await kintone.api(
				kintone.api.url('/k/v1/records', true),
				'GET',
				{
					app: REFERENCE_APP_ID,
					query: LOOKUP_KEY_FIELD + ' = "' + key + '"',
					fields: ['$id']
				}
			);

			if (!resp.records || resp.records.length === 0) {
				window.alert('参照先レコードが見つかりません');
				return event;
			}

			const refRecordId = resp.records[0].$id.value;

			// 参照元アプリに更新するフィールドデータを準備
			const updateData = {};
			COPIED_FIELDS.forEach(field => {
				if (record[field.thisApp]) {
					// このアプリでの値を参照元アプリのフィールドに設定
					updateData[field.refApp] = {
						value: record[field.thisApp].value
					};
				}
			});

			// 参照元アプリのレコードを更新
			await kintone.api(
				kintone.api.url('/k/v1/record', true),
				'PUT',
				{
					app: REFERENCE_APP_ID,
					id: refRecordId,
					record: updateData
				}
			);

			// 成功メッセージを削除
		} catch (error) {
			window.alert('参照元レコードの更新でエラーが発生しました。\n' + error.message);
		}

		return event;
	});

	// 編集画面の表示時にコピーフィールドが編集可能になるようにスタイルを変更
	kintone.events.on(['app.record.edit.show', 'app.record.create.show'], (event) => {
		const record = event.record;

		// コピーフィールドのスタイルを変更して編集可能にする
		COPIED_FIELDS.forEach(field => {
			if (record[field.thisApp]) {
				// disabledプロパティをfalseに設定して編集可能にする
				record[field.thisApp].disabled = false;

				// 見た目も変更
				const fieldElement = kintone.app.record.getFieldElement(field.thisApp);
				if (fieldElement) {
					// 編集可能なスタイルに変更
					fieldElement.classList.add('editable-lookup-field');
				}
			}
		});

		return event;
	});
})(kintone.$PLUGIN_ID);