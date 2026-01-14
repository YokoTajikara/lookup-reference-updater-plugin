(function (PLUGIN_ID) {
	'use strict';

	// 保存された設定を取得
	const CONFIG = kintone.plugin.app.getConfig(PLUGIN_ID);

	// DOM要素の参照を取得
	const lookupFieldSelect = document.getElementById('lookup-field-select');
	const referenceAppIdInput = document.getElementById('reference-app-id');
	const lookupKeyFieldSelect = document.getElementById('lookup-key-field-select');
	const copyFieldsContainer = document.getElementById('copy-fields-container');
	const settingsForm = document.getElementById('settings-form');
	const cancelButton = document.getElementById('cancel-button');
	const messageElement = document.getElementById('message');

	// メッセージを表示する関数
	function showMessage(message, isError = false) {
		if (messageElement) {
			messageElement.textContent = message;
			messageElement.style.display = 'block';
			messageElement.className = isError ? 'error-message' : 'success-message';
		}
	}

	// メッセージを非表示にする関数
	function hideMessage() {
		if (messageElement) {
			messageElement.style.display = 'none';
		}
	}

	// アプリのフィールド情報を取得
	function fetchFields() {
		return kintone.api(kintone.api.url('/k/v1/app/form/fields', true), 'GET', {
			app: kintone.app.getId()
		});
	}

	// 参照元アプリのフィールド情報を取得
	function fetchRefAppFields(appId) {
		return kintone.api(kintone.api.url('/k/v1/app/form/fields', true), 'GET', {
			app: appId
		});
	}

	// ルックアップフィールドのセレクトボックスを設定
	function setupLookupFieldSelect(fields) {
		// 既存のオプションをクリア
		lookupFieldSelect.innerHTML = '<option value="">--ルックアップフィールドを選択--</option>';

		// ルックアップフィールドのみをフィルタリング
		Object.keys(fields.properties).forEach((key) => {
			const field = fields.properties[key];
			if (field.lookup) {
				const option = document.createElement('option');
				option.value = field.code;
				option.textContent = `${field.label} (${field.code})`;
				lookupFieldSelect.appendChild(option);
			}
		});

		// 保存された設定があれば選択状態にする
		if (CONFIG.lookupField) {
			lookupFieldSelect.value = CONFIG.lookupField;
		}
	}

	// コピーフィールドのチェックボックスを設定
	function setupCopyFieldsCheckboxes(fields, lookupField) {
		// 既存のチェックボックスをクリア
		copyFieldsContainer.innerHTML = '';

		if (!lookupField) return;

		const lookupSettings = fields.properties[lookupField];
		if (!lookupSettings || !lookupSettings.lookup || !lookupSettings.lookup.fieldMappings) return;

		let savedCopyFields = [];
		if (CONFIG.copyFields) {
			try {
				savedCopyFields = JSON.parse(CONFIG.copyFields);
			} catch (e) {
				console.error('Saved copy fields parsing error', e);
			}
		}

		// コピーフィールドのチェックボックスを作成
		lookupSettings.lookup.fieldMappings.forEach((mapping) => {
			const thisAppField = mapping.field;
			const refAppField = mapping.relatedField;

			if (!thisAppField || !refAppField) return;

			const thisAppFieldInfo = fields.properties[thisAppField];
			if (!thisAppFieldInfo) return;

			const checkboxItem = document.createElement('div');
			checkboxItem.className = 'checkbox-item';

			const checkbox = document.createElement('input');
			checkbox.type = 'checkbox';
			checkbox.id = `copy-field-${thisAppField}`;
			checkbox.dataset.thisField = thisAppField;
			checkbox.dataset.refField = refAppField;
			checkbox.name = 'copyFieldsCheckbox';

			// 保存された設定があればチェック状態にする
			const isSaved = savedCopyFields.some((field) => {
				return field.thisApp === thisAppField && field.refApp === refAppField;
			});

			if (isSaved) {
				checkbox.checked = true;
			}

			const label = document.createElement('label');
			label.htmlFor = `copy-field-${thisAppField}`;
			label.textContent = `${thisAppFieldInfo.label} (${thisAppField}) → ${refAppField}`;

			checkboxItem.appendChild(checkbox);
			checkboxItem.appendChild(label);
			copyFieldsContainer.appendChild(checkboxItem);
		});
	}

	// ルックアップキーフィールドのセレクトボックスを設定
	function setupLookupKeyFieldSelect(fields) {
		// 既存のオプションをクリア
		lookupKeyFieldSelect.innerHTML = '<option value="">--キーフィールドを選択--</option>';

		// すべてのフィールドを追加
		Object.keys(fields.properties).forEach((key) => {
			const field = fields.properties[key];
			const option = document.createElement('option');
			option.value = field.code;
			option.textContent = `${field.label} (${field.code})`;
			lookupKeyFieldSelect.appendChild(option);
		});

		// 保存された設定があれば選択状態にする
		if (CONFIG.lookupKeyField) {
			lookupKeyFieldSelect.value = CONFIG.lookupKeyField;
		}
	}

	// 初期化処理
	async function initialize() {
		// 保存済みの設定を入力欄に反映
		if (CONFIG.refAppId) {
			referenceAppIdInput.value = CONFIG.refAppId;
		}

		try {
			// アプリのフィールド情報を取得
			const resp = await fetchFields();
			setupLookupFieldSelect(resp);

			// 初期表示時にコピーフィールドを設定
			if (CONFIG.lookupField) {
				setupCopyFieldsCheckboxes(resp, CONFIG.lookupField);
			}

			// ルックアップフィールドが変更されたらコピーフィールドを更新
			lookupFieldSelect.addEventListener('change', () => {
				setupCopyFieldsCheckboxes(resp, lookupFieldSelect.value);
			});

			// 初期表示時に参照元アプリのフィールド情報を取得
			if (CONFIG.refAppId) {
				try {
					const refAppResp = await fetchRefAppFields(CONFIG.refAppId);
					setupLookupKeyFieldSelect(refAppResp);
				} catch (err) {
					console.error('Failed to fetch reference app fields', err);
				}
			}
		} catch (err) {
			console.error('Failed to fetch app fields', err);
			alert('アプリのフィールド情報の取得に失敗しました。');
		}

		// 参照元アプリIDが変更されたらキーフィールドを取得
		referenceAppIdInput.addEventListener('change', async () => {
			const appId = referenceAppIdInput.value;
			if (!appId) return;

			try {
				const resp = await fetchRefAppFields(appId);
				setupLookupKeyFieldSelect(resp);
			} catch (err) {
				console.error('Failed to fetch reference app fields', err);
				alert('参照元アプリのフィールド情報の取得に失敗しました。');
			}
		});

		// フォーム送信イベントの処理
		settingsForm.addEventListener('submit', (e) => {
			e.preventDefault();

			// 入力チェック
			if (!lookupFieldSelect.value) {
				alert('ルックアップフィールドを選択してください。');
				return;
			}

			if (!referenceAppIdInput.value) {
				alert('参照元アプリIDを入力してください。');
				return;
			}

			if (!lookupKeyFieldSelect.value) {
				alert('ルックアップキーフィールドを選択してください。');
				return;
			}

			// コピーフィールドの取得
			const copyFields = [];
			const checkedCheckboxes = document.querySelectorAll('input[name="copyFieldsCheckbox"]:checked');

			if (checkedCheckboxes.length === 0) {
				alert('少なくとも1つのコピーフィールドを選択してください。');
				return;
			}

			checkedCheckboxes.forEach((checkbox) => {
				copyFields.push({
					thisApp: checkbox.dataset.thisField,
					refApp: checkbox.dataset.refField
				});
			});

			// 設定を保存
			const config = {
				lookupField: lookupFieldSelect.value,
				refAppId: referenceAppIdInput.value,
				lookupKeyField: lookupKeyFieldSelect.value,
				copyFields: JSON.stringify(copyFields)
			};

			kintone.plugin.app.setConfig(config, () => {
				showMessage('変更した設定をアプリに反映するには、[アプリを更新]ボタンをクリックしてください。');
				setTimeout(() => {
					window.location.href = '/k/admin/app/' + kintone.app.getId() + '/plugin/';
				}, 2000);
			});
		});

		// キャンセルボタンクリック時の処理
		cancelButton.addEventListener('click', () => {
			window.location.href = '/k/admin/app/' + kintone.app.getId() + '/plugin/';
		});
	}

	// 初期化を実行
	initialize();
})(kintone.$PLUGIN_ID);