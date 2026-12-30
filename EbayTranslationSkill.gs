/**
 * eBay Translation Skill — ライブラリ側ロジック (BulkToolsLib 公開関数)
 *
 * 設計原則 (一括シートV3 CLAUDE.md 準拠):
 *  - HTML 文字列 → ホスト側で showModalDialog(html) で表示 (Library 内で UI 表示しない)
 *  - HtmlService.createHtmlOutput(string) のみ使用 (createTemplateFromFile はライブラリ内で不安定)
 *  - PropertiesService.getDocumentProperties() のみ使用 (ScriptProperties はライブラリ非対応)
 *
 * シート本体側 (コード_Part3 の薄いラッパー) からの呼出例:
 *   var html = BulkToolsLib.buildEbayTranslationSettingsHtml();
 *   SpreadsheetApp.getUi().showModalDialog(html, 'eBay 翻訳 (AI) 設定');
 *
 * ---------------------------------------------------------------------------
 * eBay Motors 拡張 (2026-09-19, ライブラリ側のみの追加):
 *  - メニュー・Main.js は一切変更しない。既存の「eBay 翻訳 (AI)」設定/生成/スキルダウンロードの
 *    各ダイアログに、モータース用の設定項目とモード切替を追加しただけ。
 *  - google.script.run はホスト (ユーザーの紐づきスクリプト Main.js) に既に存在する関数しか呼べない
 *    ため (ライブラリ関数を直接呼ぶ手段が無い)、新しい host wrapper は追加せずに、既存の
 *    saveEbayTranslationSettings(form) / generateEbayTranslationInstruction(startRow, endRow) の
 *    2 つだけを使い回す。モード切替は saveEbayTranslationSettings({instructionMode: 'normal'|'motors'})
 *    を部分フォームとして呼ぶことで DocumentProperties に保存し、指示文生成時にそれを読む方式にした。
 *  - INSTRUCTION_MODE が既定値 'normal' かつモータース関連設定が全て空欄のときは、今までどおりの
 *    通常の指示文・ダイアログ表示と完全に同じ挙動になる (buildEbayTranslationInstruction_ 参照)。
 * ---------------------------------------------------------------------------
 */

// ============================================================================
// 定数
// ============================================================================
var EBAY_TRANSLATION_PROPS = {
  TAG_SHEET:    'EBAY_TRANSLATION_TAG_SHEET',
  TARGET_SHEET: 'EBAY_TRANSLATION_TARGET_SHEET',
  SOURCE_SHEET: 'EBAY_TRANSLATION_SOURCE_SHEET',
  SKILL_NAME:   'EBAY_TRANSLATION_SKILL_NAME',
  BATCH_SIZE:   'EBAY_TRANSLATION_BATCH_SIZE',
  OPERATOR:     'EBAY_TRANSLATION_OPERATOR',
  // --- eBay Motors 拡張 (library-only) ---
  MOTORS_SKILL_NAME:       'EBAY_TRANSLATION_MOTORS_SKILL_NAME',
  MOTORS_SOURCE_SHEET:     'EBAY_TRANSLATION_MOTORS_SOURCE_SHEET',
  MOTORS_TARGET_SHEET:     'EBAY_TRANSLATION_MOTORS_TARGET_SHEET',
  MOTORS_TAG_SHEET:        'EBAY_TRANSLATION_MOTORS_TAG_SHEET',
  MOTORS_CATEGORY_REF_URL: 'EBAY_TRANSLATION_MOTORS_CATEGORY_REF_URL',
  MOTORS_ASPECTS_BASE_URL: 'EBAY_TRANSLATION_MOTORS_ASPECTS_BASE_URL',
  INSTRUCTION_MODE:        'EBAY_TRANSLATION_INSTRUCTION_MODE'
};

var EBAY_TRANSLATION_DEFAULTS = {
  TAG_SHEET:    'TagShipping',
  TARGET_SHEET: 'v5インポート',
  SOURCE_SHEET: 'インポート用',
  SKILL_NAME:   'ebay-translation',
  BATCH_SIZE:   5,
  OPERATOR:     'AI',
  // --- eBay Motors 拡張 (library-only)。空文字列は「生成時に通常用と同じ値を使う」を意味する ---
  MOTORS_SKILL_NAME:       'ebay-motors-translation',
  MOTORS_SOURCE_SHEET:     '',
  MOTORS_TARGET_SHEET:     '',
  MOTORS_TAG_SHEET:        '',
  // 2026-09-19: 参照データを GitHub Pages で公開。未登録 (空欄) の場合はこの既定 URL を使う
  MOTORS_CATEGORY_REF_URL: 'https://naokijodan.github.io/bulksheet-ebay-motors-categories/motors-category-reference.json',
  MOTORS_ASPECTS_BASE_URL: 'https://naokijodan.github.io/bulksheet-ebay-motors-categories/aspects',
  INSTRUCTION_MODE:        'normal' // 'normal' | 'motors'
};

// ============================================================================
// 公開関数 — 設定ダイアログ HTML
// ============================================================================
function buildEbayTranslationSettingsHtml() {
  var cur = {
    tagSheet:    getEbayTranslationSetting_(EBAY_TRANSLATION_PROPS.TAG_SHEET, EBAY_TRANSLATION_DEFAULTS.TAG_SHEET),
    targetSheet: getEbayTranslationSetting_(EBAY_TRANSLATION_PROPS.TARGET_SHEET, EBAY_TRANSLATION_DEFAULTS.TARGET_SHEET),
    sourceSheet: getEbayTranslationSetting_(EBAY_TRANSLATION_PROPS.SOURCE_SHEET, EBAY_TRANSLATION_DEFAULTS.SOURCE_SHEET),
    skillName:   getEbayTranslationSetting_(EBAY_TRANSLATION_PROPS.SKILL_NAME, EBAY_TRANSLATION_DEFAULTS.SKILL_NAME),
    batchSize:   getEbayTranslationNumericSetting_(EBAY_TRANSLATION_PROPS.BATCH_SIZE, EBAY_TRANSLATION_DEFAULTS.BATCH_SIZE, 1, 50),
    operator:    getEbayTranslationSetting_(EBAY_TRANSLATION_PROPS.OPERATOR, EBAY_TRANSLATION_DEFAULTS.OPERATOR),
    motorsSkillName:      getEbayTranslationSetting_(EBAY_TRANSLATION_PROPS.MOTORS_SKILL_NAME, EBAY_TRANSLATION_DEFAULTS.MOTORS_SKILL_NAME),
    motorsSourceSheet:    getEbayTranslationSetting_(EBAY_TRANSLATION_PROPS.MOTORS_SOURCE_SHEET, EBAY_TRANSLATION_DEFAULTS.MOTORS_SOURCE_SHEET),
    motorsTargetSheet:    getEbayTranslationSetting_(EBAY_TRANSLATION_PROPS.MOTORS_TARGET_SHEET, EBAY_TRANSLATION_DEFAULTS.MOTORS_TARGET_SHEET),
    motorsTagSheet:       getEbayTranslationSetting_(EBAY_TRANSLATION_PROPS.MOTORS_TAG_SHEET, EBAY_TRANSLATION_DEFAULTS.MOTORS_TAG_SHEET),
    motorsCategoryRefUrl: getEbayTranslationSetting_(EBAY_TRANSLATION_PROPS.MOTORS_CATEGORY_REF_URL, EBAY_TRANSLATION_DEFAULTS.MOTORS_CATEGORY_REF_URL),
    motorsAspectsBaseUrl: getEbayTranslationSetting_(EBAY_TRANSLATION_PROPS.MOTORS_ASPECTS_BASE_URL, EBAY_TRANSLATION_DEFAULTS.MOTORS_ASPECTS_BASE_URL)
  };
  var escapeAttr = function (s) {
    return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  };
  return HtmlService.createHtmlOutput(
    '<style>' +
    'body { font-family: -apple-system, BlinkMacSystemFont, sans-serif; padding: 16px; }' +
    'h3 { margin-top: 0; }' +
    'label { display: block; font-size: 13px; color: #333; margin-top: 12px; }' +
    'input { width: 100%; padding: 6px 8px; font-size: 14px; box-sizing: border-box; border: 1px solid #ccc; border-radius: 4px; }' +
    '.hint { color: #888; font-size: 12px; margin-top: 2px; }' +
    'button { font-size: 14px; padding: 8px 16px; margin: 16px 8px 0 0; cursor: pointer; }' +
    '.primary { background: #1a73e8; color: white; border: none; border-radius: 4px; }' +
    '.cancel { background: #eee; border: 1px solid #ccc; border-radius: 4px; }' +
    '.error { color: #d93025; font-size: 13px; margin-top: 8px; display: none; }' +
    '</style>' +
    '<h3>⚙️ eBay 翻訳 (AI) 設定</h3>' +
    '<div class="hint">スプレッドシート ID はアクティブなシートから自動取得します (入力不要)。</div>' +
    '<label>タグ参照シート名</label>' +
    '<input type="text" id="tagSheet" value="' + escapeAttr(cur.tagSheet) + '">' +
    '<label>書込先シート名</label>' +
    '<input type="text" id="targetSheet" value="' + escapeAttr(cur.targetSheet) + '">' +
    '<label>ソースシート名</label>' +
    '<input type="text" id="sourceSheet" value="' + escapeAttr(cur.sourceSheet) + '">' +
    '<label>Skill 名 (Codex / Claude / Gemini で登録した名前)</label>' +
    '<input type="text" id="skillName" value="' + escapeAttr(cur.skillName) + '">' +
    '<label>担当者名 (v5インポート B 列に書き込む値、例: Claude / Codex / Gemini / 自分の名前)</label>' +
    '<input type="text" id="operator" value="' + escapeAttr(cur.operator) + '">' +
    '<label>集約バッチサイズ (1-50)</label>' +
    '<input type="number" id="batchSize" min="1" max="50" step="1" value="' + cur.batchSize + '">' +
    '<hr style="margin:18px 0 4px; border:none; border-top:1px solid #ddd;">' +
    '<div style="font-weight:bold; color:#555; margin-top:8px;">モータース用 (任意。空欄なら通常用と同じ)</div>' +
    '<label>モータース Skill 名</label>' +
    '<input type="text" id="motorsSkillName" value="' + escapeAttr(cur.motorsSkillName) + '">' +
    '<label>モータース ソースシート名</label>' +
    '<input type="text" id="motorsSourceSheet" value="' + escapeAttr(cur.motorsSourceSheet) + '">' +
    '<label>モータース 書込先シート名</label>' +
    '<input type="text" id="motorsTargetSheet" value="' + escapeAttr(cur.motorsTargetSheet) + '">' +
    '<label>モータース タグ参照シート名</label>' +
    '<input type="text" id="motorsTagSheet" value="' + escapeAttr(cur.motorsTagSheet) + '">' +
    '<label>カテゴリ参照 URL (https:// で始まる URL)</label>' +
    '<input type="text" id="motorsCategoryRefUrl" value="' + escapeAttr(cur.motorsCategoryRefUrl) + '">' +
    '<label>アイテムスペシフィック参照ベース URL (https:// で始まる URL)</label>' +
    '<input type="text" id="motorsAspectsBaseUrl" value="' + escapeAttr(cur.motorsAspectsBaseUrl) + '">' +
    '<div class="hint">空欄のままなら公開済みの既定 URL を使います</div>' +
    '<div class="error" id="error"></div>' +
    '<div style="margin-top: 8px;">' +
    '  <button class="primary" onclick="submitForm()">保存</button>' +
    '  <button class="cancel" onclick="google.script.host.close()">キャンセル</button>' +
    '</div>' +
    '<script>' +
    'function submitForm() {' +
    '  var data = {' +
    '    tagSheet: document.getElementById("tagSheet").value.trim(),' +
    '    targetSheet: document.getElementById("targetSheet").value.trim(),' +
    '    sourceSheet: document.getElementById("sourceSheet").value.trim(),' +
    '    skillName: document.getElementById("skillName").value.trim(),' +
    '    operator: document.getElementById("operator").value.trim(),' +
    '    batchSize: parseInt(document.getElementById("batchSize").value, 10),' +
    '    motorsSkillName: document.getElementById("motorsSkillName").value.trim(),' +
    '    motorsSourceSheet: document.getElementById("motorsSourceSheet").value.trim(),' +
    '    motorsTargetSheet: document.getElementById("motorsTargetSheet").value.trim(),' +
    '    motorsTagSheet: document.getElementById("motorsTagSheet").value.trim(),' +
    '    motorsCategoryRefUrl: document.getElementById("motorsCategoryRefUrl").value.trim(),' +
    '    motorsAspectsBaseUrl: document.getElementById("motorsAspectsBaseUrl").value.trim()' +
    '  };' +
    '  var err = document.getElementById("error");' +
    '  err.style.display = "none";' +
    '  if (!data.tagSheet || !data.targetSheet || !data.sourceSheet || !data.skillName || !data.operator) {' +
    '    err.innerText = "シート名 / Skill 名 / 担当者名は空にできません";' +
    '    err.style.display = "block"; return;' +
    '  }' +
    '  if (isNaN(data.batchSize) || data.batchSize < 1 || data.batchSize > 50) {' +
    '    err.innerText = "バッチサイズは 1-50 の整数で入力してください";' +
    '    err.style.display = "block"; return;' +
    '  }' +
    '  google.script.run.withSuccessHandler(function(){ google.script.host.close(); })' +
    '    .withFailureHandler(function(e){ err.innerText = "保存失敗: " + (e && e.message ? e.message : e); err.style.display = "block"; })' +
    '    .saveEbayTranslationSettings(data);' +
    '}' +
    '</script>'
  ).setWidth(480).setHeight(940);
}

// ============================================================================
// 公開関数 — 指示文生成ダイアログ HTML
// ============================================================================
function buildEbayTranslationGeneratorHtml() {
  var sel = getEbayTranslationSelectedRange();
  var sheetName = sel.sheetName || '(シート未選択)';
  var startRow = sel.startRow || 4;
  var endRow = sel.endRow || 4;
  var sourceSheet = getEbayTranslationSetting_(EBAY_TRANSLATION_PROPS.SOURCE_SHEET, EBAY_TRANSLATION_DEFAULTS.SOURCE_SHEET);
  var sheetWarning = (sheetName !== sourceSheet) ? '<div class="warn">⚠ 現在 "' + sheetName + '" シートが選択されています。本来のソースシートは "' + sourceSheet + '" です。続行する場合は対象行範囲を確認してください。</div>' : '';
  // --- eBay Motors 拡張 (library-only) ---
  var motorsCategoryRefUrlCur = getEbayTranslationSetting_(EBAY_TRANSLATION_PROPS.MOTORS_CATEGORY_REF_URL, EBAY_TRANSLATION_DEFAULTS.MOTORS_CATEGORY_REF_URL);
  var motorsAspectsBaseUrlCur = getEbayTranslationSetting_(EBAY_TRANSLATION_PROPS.MOTORS_ASPECTS_BASE_URL, EBAY_TRANSLATION_DEFAULTS.MOTORS_ASPECTS_BASE_URL);
  var motorsUrlsMissing = (!motorsCategoryRefUrlCur || !motorsAspectsBaseUrlCur);

  return HtmlService.createHtmlOutput(
    '<style>' +
    'body { font-family: -apple-system, BlinkMacSystemFont, sans-serif; padding: 16px; }' +
    'h3 { margin-top: 0; }' +
    '.info { color: #555; font-size: 13px; margin-bottom: 8px; }' +
    '.row { margin-top: 12px; }' +
    'label { display: inline-block; font-size: 13px; color: #333; width: 80px; }' +
    'input[type=number] { width: 100px; padding: 6px 8px; font-size: 14px; border: 1px solid #ccc; border-radius: 4px; }' +
    '.count { color: #555; font-size: 13px; margin-left: 12px; }' +
    'button { font-size: 14px; padding: 8px 16px; margin: 12px 8px 0 0; cursor: pointer; transition: transform 0.06s ease, box-shadow 0.1s ease, background 0.1s ease; }' +
    'button:active { transform: translateY(1px); }' +
    '.primary { background: #1a73e8; color: white; border: none; border-radius: 4px; box-shadow: 0 1px 2px rgba(0,0,0,0.25); }' +
    '.primary:hover { background: #1666c1; }' +
    '.primary:active { background: #1558a8; box-shadow: inset 0 1px 3px rgba(0,0,0,0.3); }' +
    '.cancel { background: #eee; border: 1px solid #ccc; border-radius: 4px; }' +
    '.cancel:hover { background: #e2e2e2; }' +
    '.cancel:active { background: #d5d5d5; box-shadow: inset 0 1px 3px rgba(0,0,0,0.2); }' +
    '.warn { background: #fff8e1; border: 1px solid #f9a825; color: #6f4d00; padding: 8px 12px; border-radius: 4px; margin-bottom: 12px; font-size: 13px; }' +
    '.result { margin-top: 20px; display: none; }' +
    'textarea { width: 100%; height: 260px; font-family: Menlo, monospace; font-size: 12px; padding: 8px; box-sizing: border-box; border: 1px solid #ccc; border-radius: 4px; }' +
    '.toast { color: #34a853; font-size: 13px; margin-top: 8px; display: none; }' +
    '.error { color: #d93025; font-size: 13px; margin-top: 8px; display: none; }' +
    '.spin { display: inline-block; width: 12px; height: 12px; border: 2px solid #fff; border-top-color: transparent; border-radius: 50%; animation: spin .8s linear infinite; vertical-align: middle; margin-right: 6px; }' +
    '@keyframes spin { to { transform: rotate(360deg); } }' +
    'button:disabled { opacity: .6; cursor: default; }' +
    '</style>' +
    '<h3>📋 選択行の翻訳指示文を作成</h3>' +
    '<div class="info">現在の選択範囲: <b>' + sheetName + '</b> シート (Row ' + startRow + '-' + endRow + ')</div>' +
    sheetWarning +
    '<div class="row">' +
    '  <label style="width:auto; margin-right:10px;">指示文の種類:</label>' +
    '  <label style="width:auto; display:inline-block; margin-right:14px; font-weight:normal;"><input type="radio" name="instructionMode" id="modeNormal" value="normal" checked> 通常</label>' +
    '  <label style="width:auto; display:inline-block; font-weight:normal;"><input type="radio" name="instructionMode" id="modeMotors" value="motors"> モータース</label>' +
    '</div>' +
    '<div class="warn" id="motorsWarn" style="display:none;">参照 URL が未登録です。指示文には (未登録) と出ます。設定画面で登録してください</div>' +
    '<div class="row">' +
    '  <label>開始行:</label>' +
    '  <input type="number" id="startRow" min="3" step="1" value="' + startRow + '">' +
    '</div>' +
    '<div class="row">' +
    '  <label>終了行:</label>' +
    '  <input type="number" id="endRow" min="3" step="1" value="' + endRow + '">' +
    '  <span class="count" id="count">対象行数: ' + (endRow - startRow + 1) + ' 件</span>' +
    '</div>' +
    '<div class="error" id="error"></div>' +
    '<div>' +
    '  <button class="primary" id="genBtn" onclick="generate()">生成</button>' +
    '  <button class="cancel" onclick="google.script.host.close()">閉じる</button>' +
    '</div>' +
    '<div class="result" id="result">' +
    '  <h3>生成された指示文</h3>' +
    '  <textarea id="instr" readonly></textarea>' +
    '  <div>' +
    '    <button class="primary" onclick="copyResult()">📋 クリップボードにコピー</button>' +
    '  </div>' +
    '  <div class="toast" id="toast"></div>' +
    '</div>' +
    '<script>' +
    'function updateCount() {' +
    '  var s = parseInt(document.getElementById("startRow").value, 10);' +
    '  var e = parseInt(document.getElementById("endRow").value, 10);' +
    '  var c = (isNaN(s) || isNaN(e) || e < s) ? "-" : (e - s + 1);' +
    '  document.getElementById("count").innerText = "対象行数: " + c + " 件";' +
    '}' +
    'document.getElementById("startRow").addEventListener("input", updateCount);' +
    'document.getElementById("endRow").addEventListener("input", updateCount);' +
    'var MOTORS_URLS_MISSING = ' + (motorsUrlsMissing ? 'true' : 'false') + ';' +
    'function getSelectedMode() { return document.querySelector(\'input[name="instructionMode"]:checked\').value; }' +
    'function updateMotorsWarn() {' +
    '  var w = document.getElementById("motorsWarn");' +
    '  w.style.display = (getSelectedMode() === "motors" && MOTORS_URLS_MISSING) ? "block" : "none";' +
    '}' +
    'document.getElementById("modeNormal").addEventListener("change", updateMotorsWarn);' +
    'document.getElementById("modeMotors").addEventListener("change", updateMotorsWarn);' +
    'updateMotorsWarn();' +
    'function generate() {' +
    '  var s = parseInt(document.getElementById("startRow").value, 10);' +
    '  var e = parseInt(document.getElementById("endRow").value, 10);' +
    '  var err = document.getElementById("error");' +
    '  err.style.display = "none";' +
    '  if (isNaN(s) || s < 3) { err.innerText = "開始行は 3 以上の整数"; err.style.display="block"; return; }' +
    '  if (isNaN(e) || e < s) { err.innerText = "終了行は開始行以上の整数"; err.style.display="block"; return; }' +
    '  var mode = getSelectedMode();' +
    '  var gb = document.getElementById("genBtn");' +
    '  gb.disabled = true;' +
    '  gb.innerHTML = \'<span class="spin"></span>生成中…\';' +
    '  google.script.run' +
    '    .withSuccessHandler(function(){' +
    '      google.script.run' +
    '        .withSuccessHandler(function(text){' +
    '          genDone();' +
    '          document.getElementById("instr").value = text;' +
    '          document.getElementById("result").style.display = "block";' +
    '        })' +
    '        .withFailureHandler(function(e2){' +
    '          genDone();' +
    '          err.innerText = "生成失敗: " + (e2 && e2.message ? e2.message : e2);' +
    '          err.style.display = "block";' +
    '        })' +
    '        .generateEbayTranslationInstruction(s, e);' +
    '    })' +
    '    .withFailureHandler(function(e3){' +
    '      genDone();' +
    '      err.innerText = "設定保存失敗: " + (e3 && e3.message ? e3.message : e3);' +
    '      err.style.display = "block";' +
    '    })' +
    '    .saveEbayTranslationSettings({ instructionMode: mode });' +
    '}' +
    'function genDone() { var b = document.getElementById("genBtn"); b.disabled = false; b.innerText = "生成"; }' +
    'function copyResult() {' +
    '  var ta = document.getElementById("instr");' +
    '  ta.select();' +
    '  ta.setSelectionRange(0, ta.value.length);' +
    '  try {' +
    '    navigator.clipboard.writeText(ta.value).then(function(){ showToast(); });' +
    '  } catch(e) {' +
    '    document.execCommand("copy"); showToast();' +
    '  }' +
    '}' +
    'function showToast() {' +
    '  var t = document.getElementById("toast");' +
    '  t.innerText = "✓ コピーしました。Codex / Claude / Gemini に貼り付けてください";' +
    '  t.style.display = "block";' +
    '}' +
    '</script>'
  ).setWidth(620).setHeight(700);
}

// ============================================================================
// 公開関数 — スキル本文ダウンロードダイアログ HTML (最終チェック文セクション含む)
// ============================================================================
function buildEbayTranslationSkillDownloadHtml() {
  var content = getEbayTranslationSkillContent();
  var safe = content.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  var safeFc = getEbayTranslationFinalCheckContent().replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  var safeRl = getRelistingImportSkillContent().replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  var safeRt = getRelistingTranslationSkillContent().replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  var safeMotors = getEbayMotorsTranslationSkillContent().replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return HtmlService.createHtmlOutput(
    '<style>' +
    'body { font-family: -apple-system, BlinkMacSystemFont, sans-serif; padding: 16px; }' +
    'h3 { margin-top: 0; }' +
    '.hint { color: #555; font-size: 13px; margin-bottom: 12px; }' +
    'textarea { width: 100%; height: 300px; font-family: Menlo, monospace; font-size: 12px; padding: 8px; box-sizing: border-box; border: 1px solid #ccc; border-radius: 4px; }' +
    'button { font-size: 14px; padding: 8px 16px; margin: 12px 8px 0 0; cursor: pointer; }' +
    '.primary { background: #1a73e8; color: white; border: none; border-radius: 4px; }' +
    '.cancel { background: #eee; border: 1px solid #ccc; border-radius: 4px; }' +
    '.toast { color: #34a853; font-size: 13px; margin-top: 12px; display: none; }' +
    '</style>' +
    '<h3>📄 eBay Translation Skill 本文</h3>' +
    '<div class="hint">下のテキストを Codex app / Claude Code / Gemini CLI にスキルとして登録してください。<br>' +
    '・Codex app: 「Skills」設定で新規 Skill 作成 → 本文を貼り付け<br>' +
    '・Claude Code: <code>~/.claude/skills/ebay-translation/SKILL.md</code> に保存<br>' +
    '・Gemini CLI: skill フォルダにファイル配置 (公式仕様要確認)</div>' +
    '<textarea id="skill" readonly>' + safe + '</textarea>' +
    '<button class="primary" onclick="downloadSkill()">📥 ファイルとしてダウンロード (ebay-translation-skill.md)</button>' +
    '<button onclick="copySkill()">📋 クリップボードにコピー</button>' +
    '<button class="cancel" onclick="google.script.host.close()">閉じる</button>' +
    '<div id="toast" class="toast"></div>' +
    '<hr style="margin:20px 0; border:none; border-top:1px solid #ddd;">' +
    '<h3>📋 最終チェック スキル 本文</h3>' +
    '<div class="hint">翻訳・再出品翻訳で v5インポートに書き込んだ結果を、1行ずつ再検証して修正するスキルです。Codex/Claude/Gemini に登録してください。</div>' +
    '<div style="background:#fff3cd; border:2px solid #f1c40f; border-radius:8px; padding:14px 16px; margin:10px 0 14px; font-size:16px; font-weight:bold; color:#7a5b00; line-height:1.6;">⚡ スキルを登録したあとは、AI に <span style="color:#d35400;">「最終チェック」</span> と入力すると起動します（英語のスキル名を打つ必要はありません）。</div>' +
    '<textarea id="finalcheck" readonly>' + safeFc + '</textarea>' +
    '<button class="primary" onclick="downloadFinalCheck()">📥 ダウンロード (final-check-skill.md)</button>' +
    '<button onclick="copyFinalCheck()">📋 コピー</button>' +
    '<div id="toast2" class="toast"></div>' +
    '<script>' +
    'function downloadSkill() {' +
    '  var content = document.getElementById("skill").value;' +
    '  var blob = new Blob([content], { type: "text/markdown;charset=utf-8" });' +
    '  var url = URL.createObjectURL(blob);' +
    '  var a = document.createElement("a");' +
    '  a.href = url;' +
    '  a.download = "ebay-translation-skill.md";' +
    '  document.body.appendChild(a);' +
    '  a.click();' +
    '  document.body.removeChild(a);' +
    '  URL.revokeObjectURL(url);' +
    '  showToast("✓ ダウンロードしました (ダウンロードフォルダ確認)");' +
    '}' +
    'function copySkill() {' +
    '  var ta = document.getElementById("skill");' +
    '  ta.select();' +
    '  ta.setSelectionRange(0, ta.value.length);' +
    '  try {' +
    '    navigator.clipboard.writeText(ta.value).then(function(){ showToast("✓ コピーしました"); });' +
    '  } catch(e) {' +
    '    document.execCommand("copy");' +
    '    showToast("✓ コピーしました");' +
    '  }' +
    '}' +
    'function showToast(msg) {' +
    '  var t = document.getElementById("toast");' +
    '  t.innerText = msg; t.style.display = "block";' +
    '}' +
    'function downloadFinalCheck() {' +
    '  var content = document.getElementById("finalcheck").value;' +
    '  var blob = new Blob([content], { type: "text/markdown;charset=utf-8" });' +
    '  var url = URL.createObjectURL(blob);' +
    '  var a = document.createElement("a");' +
    '  a.href = url; a.download = "final-check-skill.md";' +
    '  document.body.appendChild(a); a.click(); document.body.removeChild(a);' +
    '  URL.revokeObjectURL(url);' +
    '  showToast2("✓ ダウンロードしました (ダウンロードフォルダ確認)");' +
    '}' +
    'function copyFinalCheck() {' +
    '  var ta = document.getElementById("finalcheck"); ta.select(); ta.setSelectionRange(0, ta.value.length);' +
    '  try { navigator.clipboard.writeText(ta.value).then(function(){ showToast2("✓ コピーしました"); }); }' +
    '  catch(e) { document.execCommand("copy"); showToast2("✓ コピーしました"); }' +
    '}' +
    'function showToast2(msg) { var t = document.getElementById("toast2"); t.innerText = msg; t.style.display = "block"; }' +
    'function downloadRelisting() {' +
    '  var content = document.getElementById("relisting").value;' +
    '  var blob = new Blob([content], { type: "text/markdown;charset=utf-8" });' +
    '  var url = URL.createObjectURL(blob);' +
    '  var a = document.createElement("a");' +
    '  a.href = url; a.download = "relisting-import-skill.md";' +
    '  document.body.appendChild(a); a.click(); document.body.removeChild(a);' +
    '  URL.revokeObjectURL(url);' +
    '  showToast3("✓ ダウンロードしました (ダウンロードフォルダ確認)");' +
    '}' +
    'function copyRelisting() {' +
    '  var ta = document.getElementById("relisting"); ta.select(); ta.setSelectionRange(0, ta.value.length);' +
    '  try { navigator.clipboard.writeText(ta.value).then(function(){ showToast3("✓ コピーしました"); }); }' +
    '  catch(e) { document.execCommand("copy"); showToast3("✓ コピーしました"); }' +
    '}' +
    'function showToast3(msg) { var t = document.getElementById("toast3"); t.innerText = msg; t.style.display = "block"; }' +
    '</script>' +
    '<hr style="margin:20px 0; border:none; border-top:1px solid #ddd;">' +
    '<h3>📄 再出品取り込みスキル 本文</h3>' +
    '<div class="hint">再出品ファイル(CSV/xlsx)をインポート用シートへ転記＋商品URL生成するスキルです。Codex/Claude/Gemini に登録してください。</div>' +
    '<div style="background:#fff3cd; border:2px solid #f1c40f; border-radius:8px; padding:14px 16px; margin:10px 0 14px; font-size:16px; font-weight:bold; color:#7a5b00; line-height:1.6;">⚡ スキルを登録したあとは、AI に <span style="color:#d35400;">「再出品実行」</span> と入力すると起動します（英語のスキル名を打つ必要はありません）。</div>' +
    '<textarea id="relisting" readonly>' + safeRl + '</textarea>' +
    '<button class="primary" onclick="downloadRelisting()">📥 ダウンロード (relisting-import-skill.md)</button>' +
    '<button onclick="copyRelisting()">📋 コピー</button>' +
    '<div id="toast3" class="toast"></div>' +
    '<hr style="margin:20px 0; border:none; border-top:1px solid #ddd;">' +
    '<h3>📄 再出品翻訳スキル 本文</h3>' +
    '<div class="hint">再出品の英語データ（既存タイトル/コンディション）からTitle再生成・IS生成するスキルです。Codex/Claude/Gemini に登録してください。</div>' +
    '<div style="background:#fff3cd; border:2px solid #f1c40f; border-radius:8px; padding:14px 16px; margin:10px 0 14px; font-size:16px; font-weight:bold; color:#7a5b00; line-height:1.6;">⚡ スキルを登録したあとは、AI に <span style="color:#d35400;">「再出品翻訳」</span> と入力すると起動します（英語のスキル名を打つ必要はありません）。</div>' +
    '<textarea id="reltrans" readonly>' + safeRt + '</textarea>' +
    '<button class="primary" onclick="downloadReltrans()">📥 ダウンロード (relisting-translation-skill.md)</button>' +
    '<button onclick="copyReltrans()">📋 コピー</button>' +
    '<div id="toast4" class="toast"></div>' +
    '<script>' +
    'function downloadReltrans() {' +
    '  var content = document.getElementById("reltrans").value;' +
    '  var blob = new Blob([content], { type: "text/markdown;charset=utf-8" });' +
    '  var url = URL.createObjectURL(blob);' +
    '  var a = document.createElement("a");' +
    '  a.href = url; a.download = "relisting-translation-skill.md";' +
    '  document.body.appendChild(a); a.click(); document.body.removeChild(a);' +
    '  URL.revokeObjectURL(url);' +
    '  showToast4("✓ ダウンロードしました (ダウンロードフォルダ確認)");' +
    '}' +
    'function copyReltrans() {' +
    '  var ta = document.getElementById("reltrans"); ta.select(); ta.setSelectionRange(0, ta.value.length);' +
    '  try { navigator.clipboard.writeText(ta.value).then(function(){ showToast4("✓ コピーしました"); }); }' +
    '  catch(e) { document.execCommand("copy"); showToast4("✓ コピーしました"); }' +
    '}' +
    'function showToast4(msg) { var t = document.getElementById("toast4"); t.innerText = msg; t.style.display = "block"; }' +
    '</script>' +
    '<hr style="margin:20px 0; border:none; border-top:1px solid #ddd;">' +
    '<h3>📄 eBay Motors 翻訳スキル 本文 (下書き)</h3>' +
    '<div class="hint">汎用の eBay 翻訳スキルを元に派生させた、eBay Motors (自動車・バイク等の部品・アクセサリー) 向けスキルの下書きです。Codex/Claude/Gemini に、上のモータース Skill 名 (既定 ebay-motors-translation) で登録してください。Claude Code の場合は <code>~/.claude/skills/ebay-motors-translation/SKILL.md</code> に保存します。</div>' +
    '<textarea id="motors" readonly>' + safeMotors + '</textarea>' +
    '<button class="primary" onclick="downloadMotors()">📥 ダウンロード (ebay-motors-translation-skill.md)</button>' +
    '<button onclick="copyMotors()">📋 コピー</button>' +
    '<div id="toast5" class="toast"></div>' +
    '<script>' +
    'function downloadMotors() {' +
    '  var content = document.getElementById("motors").value;' +
    '  var blob = new Blob([content], { type: "text/markdown;charset=utf-8" });' +
    '  var url = URL.createObjectURL(blob);' +
    '  var a = document.createElement("a");' +
    '  a.href = url; a.download = "ebay-motors-translation-skill.md";' +
    '  document.body.appendChild(a); a.click(); document.body.removeChild(a);' +
    '  URL.revokeObjectURL(url);' +
    '  showToast5("✓ ダウンロードしました (ダウンロードフォルダ確認)");' +
    '}' +
    'function copyMotors() {' +
    '  var ta = document.getElementById("motors"); ta.select(); ta.setSelectionRange(0, ta.value.length);' +
    '  try { navigator.clipboard.writeText(ta.value).then(function(){ showToast5("✓ コピーしました"); }); }' +
    '  catch(e) { document.execCommand("copy"); showToast5("✓ コピーしました"); }' +
    '}' +
    'function showToast5(msg) { var t = document.getElementById("toast5"); t.innerText = msg; t.style.display = "block"; }' +
    '</script>'
  ).setWidth(700).setHeight(1900);
}

// ============================================================================
// 公開関数 — 最終チェックスキル本文
// ============================================================================
function getEbayTranslationFinalCheckContent() {
  // ★スキル本文を変えたら CHANGELOG の先頭に {date, text} を1件追加(新しい順・事実を正確に)。
  var CHANGELOG = [
    { date: '2026-11-23', text: 'アパレル行のチェックに、Size が 3XL〜5XL の行の Size Type (メンズ Big & Tall・レディース Plus) と、Size 欄に体型区分が入っていないことの確認を追加 (2026-11-23 Taxonomy API 実測)。ユーザー指示' },
    { date: '2026-09-03', text: 'final-check にアパレル行の Size Type／Size／必須項目チェックを追加。ユーザー指示' },
    { date: '2026-07-02', text: 'コレクター扱い(フィギュア/アニメ系)のチェック基準を Age Level 15+ / Title は Collectible 15+ に更新。カード商品は Collectible 13+ のまま' },
    { date: '2026-06-28', text: 'チェック項目に、トレカ／スポーツトレカ等のカード商品(スポーツ含む全カード)も Title に Collectible 13+ が入っているか確認する項目を追加' },
    { date: '2026-06-24', text: '手元最新版へ同期: ポジティブ遵守の詳述追加(ルールはeBayポリシー由来・明文にない場面も趣旨適用・new /newly/brand new を機械検索で全セル検出)。チェック項目8にCollectible 13+ Titleチェック(Age Level 14+/16+でもTitle常に固定)・アニメ系コレクター扱い確認(categoryId アニメbucket・Type Collectible〜・Age Level付与 既定13+)を追加' },
    { date: '2026-06-11', text: 'チェック項目7にトレカ／スポーツトレカの categoryId 4 ID 固定(261328/261329/183454/183455)の確認を追加。メンコ等の非CCGカードも CCG カテゴリ必須' },
    { date: '2026-06-10', text: '最終チェックをスキル化。起動「最終チェック」。v5インポートの書込結果を1行ずつ実セル検証し、問題は修正して報告' }
  ];
  var version = (CHANGELOG[0] && CHANGELOG[0].date) ? CHANGELOG[0].date : '';
  var historyBlock = ['<!-- 【変更履歴】人向けメモ。スキル実行には影響しません（新規の方は読み飛ばして OK ／ 更新の方はここで変更点を確認）。']
    .concat(CHANGELOG.map(function (c) { return '- ' + c.date + ': ' + c.text; }))
    .concat(['-->']);
  return historyBlock.concat([
    '======================（ここから下をコピーしてスキルに登録）======================',
    '',
    '# 最終チェック スキル（final-check）',
    '',
    'バージョン: ' + version,
    '',
    '> **心構え**: 1件1件が実際に販売される商品。「確認しました」と一度答えていても、改めて1行ずつ実際のセルを見て検証する。',
    '>',
    '> **ポジティブ遵守**: チェック項目の元になっているルールは eBay 自身のルール (ポリシー) に則っており、実際に出品してきてダメだった事例が網羅されている。**ルールを守ることで、アカウントもセラーもバイヤーも eBay も守られる。** 禁止リストではなく出品成功への近道として前向きに適用し、明文にない場面でもルールの趣旨を同じ方向に適用する (例: 中古品の New Band 禁止の趣旨は New Battery にも及ぶ → `Battery Replaced` で表現。「未使用」= `Unused` は許可)。チェックの際は、該当しそうな語 (` new ` / `newly` / `brand new` 等) を目視でなく機械検索で全セルから検出する。',
    '',
    '## 起動トリガー',
    '',
    'ユーザーが「**最終チェック**」と指示したら、このスキルを開始する（英語のスキル名 final-check を入力する必要はない）。',
    '',
    '---',
    '',
    '## 目的',
    '',
    'ebay-translation / 再出品翻訳 で「v5インポート」シートに書き込んだ結果を、改めて1行ずつ実セルを見て検証し、問題があれば修正し、結果を報告する。',
    '',
    '---',
    '',
    '## チェック項目',
    '',
    '以下の点について、最終チェック(再確認)を行う。',
    '「確認しました」と一度答えていても、改めて1行ずつ実際のセルを見て検証すること。',
    '',
    '1. 列やセルがずれていないか(M=Title／N=Description／P列以降=Item Specifics)',
    '2. 文字数(タイトルは80文字以下か。また短すぎないか)',
    '3. 誇張表現・嘘が入っていないか',
    '4. 禁止ワード(VeRO抵触語など)が含まれていないか',
    '5. 日本語の混入がないか',
    '6. タグがミスマッチしていないか',
    '7. カテゴリIDが正しいか(タグ・商品に合った出品可能カテゴリか)',
    '   ・トレカ／スポーツトレカのカード商品は 4 ID 固定か(スポーツ1枚=261328／スポーツ2枚以上・ボックス=261329／キャラ・アニメ系1枚=183454／同2枚以上=183455)',
    '   ・メンコ等の非CCGカードが Collectibles 側 (183050/183051) や Sets/Sealed Boxes (261330-261332) に逃げていないか(CCGカテゴリでないとカード商品を登録できない)',
    '8. 玩具・キャラ系(フィギュア・ぬいぐるみ・人形・おもちゃ・アニメグッズ等)の扱い',
    '   ・キャラ物/コレクター物は Collectibles のカテゴリに入っているか',
    '   ・Collectibles に適切な受け皿が無い純玩具を無理に Collectibles へ入れていないか',
    '   ・Item Specifics の Type が Collectible 系か、対象年齢が 15+ か(幼児向け 3+ 等のままでないか)',
    '   ・コレクター扱い(Type が `Collectible 〜`＝Age Level を付与)の商品は、Title に `Collectible 15+` の文字列が入っているか(Age Level が 15+ で Title 表記は常に `Collectible 15+` 固定)。無ければ追加する(80字制限内)',
    '   ・トレカ／スポーツトレカ等のカード商品(スポーツ含む全カード商品)も、Title に `Collectible 13+` の文字列が入っているか。無ければ80字制限内で追加する',
    '   ・Title／Description に for kids／ages 3+ 等の幼児向け表現が入っていないか',
    '   ・アニメグッズ・キャラ/アイドルグッズ(アクスタ・アクキー・缶バッジ・ブロマイド・ファングッズ・実在アイドル/バンドの音楽メモラビリア含む)は、元データに年齢記載が無くてもコレクター扱いになっているか＝categoryId が アニメ bucket から付与され空欄でない / Type が `Collectible 〜` / `Age Level` が必ず付与(既定 15+)されているか',
    '9. 基本的に中古であることを確認しているか(未開封でも基本的には中古品)',
    '10. アパレル (Clothing, Shoes & Accessories 配下) の行: Size Type に文字サイズ (S/M/L/XL 等) が入っていないこと (体型区分なので Regular 等のみ)、Size 欄に体型区分 (Regular / Big & Tall / Plus 等) が入っていないこと、Size Type 欄のあるカテゴリで Size が 3XL〜5XL の行は Size Type がメンズのカテゴリで `Big & Tall`・レディースのカテゴリで `Plus` であること (2XL までは Regular 可)、Size が文字サイズ (2XL まで)＋Regular か参照ページ https://naokijodan.github.io/ebay-size-guide/ のカテゴリ別カードの許容値であること、必須項目 (Brand / Color / Department / Style / Type / Outer Shell Material / Inseam / Dress Length / Skirt Length / US Shoe Size 等、カード記載のもの) に NA・空欄・小文字の自由語が無いことを確認し、違反は公式語に修正する。',
    '',
    '---',
    '',
    '## 報告',
    '',
    '・修正した内容を具体的に報告すること(どのセルを、どう直したか)。',
    '・カテゴリID／タグが空欄、Item Specifics が少ない(10未満)行があれば、その行と理由を報告すること。',
    '・修正がなければ「修正なし」と報告すること。'
  ]).join('\n');
}

// ============================================================================
// 公開関数 — 設定保存 (HTML フォームから google.script.run で呼ばれる)
// ============================================================================
function saveEbayTranslationSettings(form) {
  var props = PropertiesService.getDocumentProperties();
  var hasField = function (key) { return Object.prototype.hasOwnProperty.call(form, key); };

  if (hasField('tagSheet')) props.setProperty(EBAY_TRANSLATION_PROPS.TAG_SHEET, String(form.tagSheet));
  if (hasField('targetSheet')) props.setProperty(EBAY_TRANSLATION_PROPS.TARGET_SHEET, String(form.targetSheet));
  if (hasField('sourceSheet')) props.setProperty(EBAY_TRANSLATION_PROPS.SOURCE_SHEET, String(form.sourceSheet));
  if (hasField('skillName')) props.setProperty(EBAY_TRANSLATION_PROPS.SKILL_NAME, String(form.skillName));
  if (hasField('operator')) props.setProperty(EBAY_TRANSLATION_PROPS.OPERATOR, String(form.operator));
  if (hasField('batchSize')) {
    var n = parseInt(form.batchSize, 10);
    if (isNaN(n) || n < 1 || n > 50) n = EBAY_TRANSLATION_DEFAULTS.BATCH_SIZE;
    props.setProperty(EBAY_TRANSLATION_PROPS.BATCH_SIZE, String(n));
  }

  // --- eBay Motors 拡張 (library-only)。partial form (例: {instructionMode:'motors'}) にも対応 ---
  var isHttpsOrEmpty = function (s) { return s === '' || s.indexOf('https://') === 0; };

  if (hasField('motorsSkillName')) props.setProperty(EBAY_TRANSLATION_PROPS.MOTORS_SKILL_NAME, String(form.motorsSkillName).trim());
  if (hasField('motorsSourceSheet')) props.setProperty(EBAY_TRANSLATION_PROPS.MOTORS_SOURCE_SHEET, String(form.motorsSourceSheet).trim());
  if (hasField('motorsTargetSheet')) props.setProperty(EBAY_TRANSLATION_PROPS.MOTORS_TARGET_SHEET, String(form.motorsTargetSheet).trim());
  if (hasField('motorsTagSheet')) props.setProperty(EBAY_TRANSLATION_PROPS.MOTORS_TAG_SHEET, String(form.motorsTagSheet).trim());

  if (hasField('motorsCategoryRefUrl')) {
    var catUrl = String(form.motorsCategoryRefUrl).trim();
    if (!isHttpsOrEmpty(catUrl)) {
      throw new Error('URL は https:// で始まる必要があります: カテゴリ参照 URL');
    }
    props.setProperty(EBAY_TRANSLATION_PROPS.MOTORS_CATEGORY_REF_URL, catUrl);
  }
  if (hasField('motorsAspectsBaseUrl')) {
    var aspUrl = String(form.motorsAspectsBaseUrl).trim();
    if (!isHttpsOrEmpty(aspUrl)) {
      throw new Error('URL は https:// で始まる必要があります: アイテムスペシフィック参照ベース URL');
    }
    props.setProperty(EBAY_TRANSLATION_PROPS.MOTORS_ASPECTS_BASE_URL, aspUrl);
  }
  if (hasField('instructionMode')) {
    var mode = (form.instructionMode === 'motors') ? 'motors' : 'normal';
    props.setProperty(EBAY_TRANSLATION_PROPS.INSTRUCTION_MODE, mode);
  }

  return { ok: true };
}

// ============================================================================
// 公開関数 — 現在の設定を文字列で返す (ホスト側で ui.alert)
// ============================================================================
function getEbayTranslationCurrentSettingsText() {
  return '現在の設定\n\n' +
    'スプレッドシート ID: ' + SpreadsheetApp.getActiveSpreadsheet().getId() + '\n' +
    'タグ参照シート: ' + getEbayTranslationSetting_(EBAY_TRANSLATION_PROPS.TAG_SHEET, EBAY_TRANSLATION_DEFAULTS.TAG_SHEET) + '\n' +
    '書込先シート: ' + getEbayTranslationSetting_(EBAY_TRANSLATION_PROPS.TARGET_SHEET, EBAY_TRANSLATION_DEFAULTS.TARGET_SHEET) + '\n' +
    'ソースシート: ' + getEbayTranslationSetting_(EBAY_TRANSLATION_PROPS.SOURCE_SHEET, EBAY_TRANSLATION_DEFAULTS.SOURCE_SHEET) + '\n' +
    'Skill 名: ' + getEbayTranslationSetting_(EBAY_TRANSLATION_PROPS.SKILL_NAME, EBAY_TRANSLATION_DEFAULTS.SKILL_NAME) + '\n' +
    '担当者名: ' + getEbayTranslationSetting_(EBAY_TRANSLATION_PROPS.OPERATOR, EBAY_TRANSLATION_DEFAULTS.OPERATOR) + '\n' +
    'バッチサイズ: ' + getEbayTranslationNumericSetting_(EBAY_TRANSLATION_PROPS.BATCH_SIZE, EBAY_TRANSLATION_DEFAULTS.BATCH_SIZE, 1, 50) + '\n' +
    '指示文の種類: ' + ((getEbayTranslationSetting_(EBAY_TRANSLATION_PROPS.INSTRUCTION_MODE, EBAY_TRANSLATION_DEFAULTS.INSTRUCTION_MODE) === 'motors') ? 'モータース' : '通常') + '\n' +
    'モータース Skill 名: ' + getEbayTranslationSetting_(EBAY_TRANSLATION_PROPS.MOTORS_SKILL_NAME, EBAY_TRANSLATION_DEFAULTS.MOTORS_SKILL_NAME) + '\n' +
    'モータース ソースシート (空欄=通常用と同じ): ' + getEbayTranslationSetting_(EBAY_TRANSLATION_PROPS.MOTORS_SOURCE_SHEET, EBAY_TRANSLATION_DEFAULTS.MOTORS_SOURCE_SHEET) + '\n' +
    'モータース 書込先シート: ' + getEbayTranslationSetting_(EBAY_TRANSLATION_PROPS.MOTORS_TARGET_SHEET, EBAY_TRANSLATION_DEFAULTS.MOTORS_TARGET_SHEET) + '\n' +
    'モータース タグ参照シート: ' + getEbayTranslationSetting_(EBAY_TRANSLATION_PROPS.MOTORS_TAG_SHEET, EBAY_TRANSLATION_DEFAULTS.MOTORS_TAG_SHEET) + '\n' +
    'カテゴリ参照 URL: ' + getEbayTranslationSetting_(EBAY_TRANSLATION_PROPS.MOTORS_CATEGORY_REF_URL, EBAY_TRANSLATION_DEFAULTS.MOTORS_CATEGORY_REF_URL) + '\n' +
    'アイテムスペシフィック参照ベース URL: ' + getEbayTranslationSetting_(EBAY_TRANSLATION_PROPS.MOTORS_ASPECTS_BASE_URL, EBAY_TRANSLATION_DEFAULTS.MOTORS_ASPECTS_BASE_URL);
}

// ============================================================================
// 公開関数 — 指示文生成 (HTML フォームから google.script.run で呼ばれる)
// ============================================================================
function generateEbayTranslationInstruction(startRow, endRow, doGetUrl, doGetKey) {
  return buildEbayTranslationInstruction_(parseInt(startRow, 10), parseInt(endRow, 10), doGetUrl, doGetKey);
}

// ============================================================================
// 公開関数 — 現在の選択範囲
// ============================================================================
function getEbayTranslationSelectedRange() {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getActiveSheet();
    var range = sheet.getActiveRange();
    if (!range) return {};
    return {
      sheetName: sheet.getName(),
      startRow: range.getRow(),
      endRow: range.getRow() + range.getNumRows() - 1
    };
  } catch (e) {
    return {};
  }
}

// ============================================================================
// 内部ヘルパー — 指示文の組立
// ============================================================================
function buildEbayTranslationInstruction_(startRow, endRow, doGetUrl, doGetKey) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var spreadsheetId = ss.getId();
  var tagSheet = getEbayTranslationSetting_(EBAY_TRANSLATION_PROPS.TAG_SHEET, EBAY_TRANSLATION_DEFAULTS.TAG_SHEET);
  var targetSheet = getEbayTranslationSetting_(EBAY_TRANSLATION_PROPS.TARGET_SHEET, EBAY_TRANSLATION_DEFAULTS.TARGET_SHEET);
  var sourceSheet = getEbayTranslationSetting_(EBAY_TRANSLATION_PROPS.SOURCE_SHEET, EBAY_TRANSLATION_DEFAULTS.SOURCE_SHEET);
  var skillName = getEbayTranslationSetting_(EBAY_TRANSLATION_PROPS.SKILL_NAME, EBAY_TRANSLATION_DEFAULTS.SKILL_NAME);
  var batchSize = getEbayTranslationNumericSetting_(EBAY_TRANSLATION_PROPS.BATCH_SIZE, EBAY_TRANSLATION_DEFAULTS.BATCH_SIZE, 1, 50);
  var operator = getEbayTranslationSetting_(EBAY_TRANSLATION_PROPS.OPERATOR, EBAY_TRANSLATION_DEFAULTS.OPERATOR);
  var normalSkillName = skillName;
  var normalSourceSheet = sourceSheet;
  var normalTargetSheet = targetSheet;
  var normalTagSheet = tagSheet;

  // --- eBay Motors 拡張 (library-only)。INSTRUCTION_MODE が 'motors' のときだけ skillName / 3シート名を
  //     モータース用設定で上書きする (モータース側が空欄なら通常用のままフォールバック)。
  //     'normal' (既定) のときはここより下の分岐に一切入らず、今までの出力と構造的に同一になる。
  var instructionMode = getEbayTranslationSetting_(EBAY_TRANSLATION_PROPS.INSTRUCTION_MODE, EBAY_TRANSLATION_DEFAULTS.INSTRUCTION_MODE);
  var isMotorsMode = (instructionMode === 'motors');
  var motorsRefLines = [];
  var extraPreFlightBullets = [];

  if (isMotorsMode) {
    skillName = getEbayTranslationSetting_(EBAY_TRANSLATION_PROPS.MOTORS_SKILL_NAME, EBAY_TRANSLATION_DEFAULTS.MOTORS_SKILL_NAME);
    var motorsSourceSheet = getEbayTranslationSetting_(EBAY_TRANSLATION_PROPS.MOTORS_SOURCE_SHEET, EBAY_TRANSLATION_DEFAULTS.MOTORS_SOURCE_SHEET);
    var motorsTargetSheet = getEbayTranslationSetting_(EBAY_TRANSLATION_PROPS.MOTORS_TARGET_SHEET, EBAY_TRANSLATION_DEFAULTS.MOTORS_TARGET_SHEET);
    var motorsTagSheet = getEbayTranslationSetting_(EBAY_TRANSLATION_PROPS.MOTORS_TAG_SHEET, EBAY_TRANSLATION_DEFAULTS.MOTORS_TAG_SHEET);
    if (motorsSourceSheet) sourceSheet = motorsSourceSheet;
    if (motorsTargetSheet) targetSheet = motorsTargetSheet;
    if (motorsTagSheet) tagSheet = motorsTagSheet;

    var motorsNotRegistered = '(未登録) ← 設定画面「モータース用」で登録してください';
    var motorsCategoryRefUrl = getEbayTranslationSetting_(EBAY_TRANSLATION_PROPS.MOTORS_CATEGORY_REF_URL, EBAY_TRANSLATION_DEFAULTS.MOTORS_CATEGORY_REF_URL);
    var motorsAspectsBaseUrl = getEbayTranslationSetting_(EBAY_TRANSLATION_PROPS.MOTORS_ASPECTS_BASE_URL, EBAY_TRANSLATION_DEFAULTS.MOTORS_ASPECTS_BASE_URL);
    motorsRefLines = [
      'カテゴリ参照 URL: ' + (motorsCategoryRefUrl || motorsNotRegistered),
      'アイテムスペシフィック参照ベース URL: ' + (motorsAspectsBaseUrl || motorsNotRegistered)
    ];

    extraPreFlightBullets = [
      '- 保留した商品 (スキル本文「保留の確認」) は、対象行全件の処理・書込・書込後QAが終わった後に、1件ずつ質問してください。実行の途中では質問しないでください。',
      '- 個別見積り対象の商品 (スキル本文「タグ選択の目安」) はタグを空欄にして通常どおり書き込み、完了報告で行番号と部品名を必ず1行ずつ列挙してください。'
    ];
  }

  // --- 混在行の引き継ぎ欄 (両モード共通)。入口判定で飛ばした行を、もう一方のスキルへ渡すための情報。
  var handoffLines = ['', '混在行の引き継ぎ (入口判定で対象外にした行がある場合):'];
  if (isMotorsMode) {
    handoffLines.push('もう一方のスキル名: ' + normalSkillName);
    if (normalSourceSheet !== sourceSheet || normalTargetSheet !== targetSheet || normalTagSheet !== tagSheet) {
      handoffLines.push('通常用ソースシート名: ' + normalSourceSheet);
      handoffLines.push('通常用書込先シート名: ' + normalTargetSheet);
      handoffLines.push('通常用タグ参照シート名: ' + normalTagSheet);
    }
  } else {
    var hoMotorsSkill = getEbayTranslationSetting_(EBAY_TRANSLATION_PROPS.MOTORS_SKILL_NAME, EBAY_TRANSLATION_DEFAULTS.MOTORS_SKILL_NAME);
    var hoSource = getEbayTranslationSetting_(EBAY_TRANSLATION_PROPS.MOTORS_SOURCE_SHEET, EBAY_TRANSLATION_DEFAULTS.MOTORS_SOURCE_SHEET);
    var hoTarget = getEbayTranslationSetting_(EBAY_TRANSLATION_PROPS.MOTORS_TARGET_SHEET, EBAY_TRANSLATION_DEFAULTS.MOTORS_TARGET_SHEET);
    var hoTag = getEbayTranslationSetting_(EBAY_TRANSLATION_PROPS.MOTORS_TAG_SHEET, EBAY_TRANSLATION_DEFAULTS.MOTORS_TAG_SHEET);
    var hoUrl = getEbayTranslationSetting_(EBAY_TRANSLATION_PROPS.MOTORS_CATEGORY_REF_URL, EBAY_TRANSLATION_DEFAULTS.MOTORS_CATEGORY_REF_URL);
    var hoBase = getEbayTranslationSetting_(EBAY_TRANSLATION_PROPS.MOTORS_ASPECTS_BASE_URL, EBAY_TRANSLATION_DEFAULTS.MOTORS_ASPECTS_BASE_URL);
    handoffLines.push('もう一方のスキル名: ' + hoMotorsSkill);
    if ((hoSource && hoSource !== sourceSheet) || (hoTarget && hoTarget !== targetSheet) || (hoTag && hoTag !== tagSheet)) {
      handoffLines.push('モータース用ソースシート名: ' + (hoSource || sourceSheet));
      handoffLines.push('モータース用書込先シート名: ' + (hoTarget || targetSheet));
      handoffLines.push('モータース用タグ参照シート名: ' + (hoTag || tagSheet));
    }
    handoffLines.push('カテゴリ参照 URL: ' + (hoUrl || '(未登録) ← 設定画面「モータース用」で登録してください'));
    handoffLines.push('アイテムスペシフィック参照ベース URL: ' + (hoBase || '(未登録) ← 設定画面「モータース用」で登録してください'));
  }
  handoffLines.push('引き継ぎ実行では入口判定をせず、渡された行だけを処理する。詳細はスキル本文「対象行の入口判定」。');

  // doGet URL/キーは host(Main.js wrapper) が IMG_DOGET_URL/KEY を読んで渡す
  // (host/library で DocumentProperties 名前空間が別のため)。指示文にこのシートの URL を埋め込む。
  var imgUrl = (doGetUrl && /^https:\/\//i.test(String(doGetUrl).trim())) ? String(doGetUrl).trim().replace(/\/+$/, '') : '';
  var imgLines = imgUrl
    ? (doGetKey ? ['doGet URL: ' + imgUrl, 'doGet キー: ' + doGetKey] : ['doGet URL: ' + imgUrl])
    : ['doGet URL: (未登録) ← シートの webhook を ?action=registerSelfUrl で 1 回叩いて登録してください'];

  return [
    'Skill "' + skillName + '" を実行してください。',
    '',
    'スプレッドシート ID: ' + spreadsheetId,
    'ソースシート名: ' + sourceSheet,
    '書込先シート名: ' + targetSheet,
    'タグ参照シート名: ' + tagSheet,
    '対象行範囲: ' + startRow + '-' + endRow,
    '集約バッチサイズ: ' + batchSize,
    '担当者名: ' + operator
  ].concat(imgLines).concat(motorsRefLines).concat(handoffLines).concat([
    '',
    '画像も使って Title / Item Specifics / Description の正確性を高めてください。',
    'タグ判定は ' + tagSheet + ' シートの A 列許可リストから 1 つだけ選んでください (基本は配送カテゴリで選ぶ。状態で分かれたタグがある場合のみ、上記の状態判断を使う)。',
    'A 列に今日の日付 (YYYY/MM/DD)、B 列に上記の「担当者名」を必ず書いてください。',
    '',
    '【着手前の約束（必読）】',
    '- 着手前に、あなたに登録されている本スキル（eBay 翻訳スキル。登録名・保存場所・形式はツールごとに異なってよく、ファイルとして探す必要はありません。あなたのツールでスキルとして読み込まれている内容を指します）を最初から最後まで全て読んでください。スキルは長いですが、守らなくてよいルール・読まなくてよい箇所・確認しなくてよい項目は一つもありません。特殊なルールも含め、書かれている全てを守る前提です。',
    '- スキルに書かれた手順・方式をそのまま実行してください。独自の段取り・自作スクリプト・別方式への置き換え、スキルに無い作業の追加は禁止です。',
    '- **【絶対・シート保護】このスプレッドシートで書き込んでよいのは、書込先シート (例: v5インポート) の「自分が担当した空き行」だけ。それ以外のシート (作業シート・TagShipping・設定・インポート用などのソースシートを含む、すべてのシート) は、値・数式・書式・シート構成を一切変更しない (読み取りのみ)。** ユーザーから「直して」「変えて」と頼まれた場合も同じ。このシートの式は表に出ていないライブラリ側のスクリプトが前提にしているため、見えている式だけで直すと壊れる。変更せず「このスキルではそのシートは変更できません」と報告して止まる。書込先シートでも、自分が書いた行以外 (既存行・見出し・式) は変更しない。',
    '- 書き込み前に、書込先シート「' + targetSheet + '」の H 列を実データで再取得し、最終使用行を正確に把握し、その次の行から書いてください。途中に空欄があっても穴埋めしません。行番号の推測や古い読み取り結果の流用は禁止です。既存データの上書きも、最終使用行から離れた行への書き込みも絶対にしないでください。',
    '- 書き込み後は、書いた行が想定どおりの連続した行であること、既存データが一切変わっていないことを機械的に確認してください。',
    '- 商品の状態（新品か中古か、傷・汚れ・欠品の有無）は、ソース原文の説明文（「商品の状態」の記載を含む）と画像を実際に見て、1行ずつ判断してください。機械的な一括処理や推測で決めると必ず見落とします。中古品を新品として扱うことは絶対に避けてください（新品で出品すると箱・保証書付きと解釈され、クレームになります）。',
    '- タグ参照シートに「時計 中古」「時計 新品」のように状態で分かれたタグがある場合、タグは上記の状態判断に基づいて選んでください。状態を見ずに配送カテゴリだけで選んではいけません。',
    '- 作業開始前に「登録されているスキルを全て読み、全ルールを守る」ことを一言宣言してから着手してください。'
  ]).concat(extraPreFlightBullets).join('\n');
}

// ============================================================================
// 公開関数 — スキル本文 (~/Desktop/gemini-sheets-tool/ebay-translation-skill.md と同じ)
// ============================================================================
function getEbayTranslationSkillContent() {
  // スキル本体は汎用。doGet URL は実行依頼(指示文)のパラメータで受け取り、固定 URL は持たない。
  // ★スキル本文を変えたら CHANGELOG の先頭に {date, text} を1件追加(新しい順・事実を正確に)。
  //   バージョンは先頭エントリの日付から自動生成。変更履歴は HTMLコメント + 区切り線の「上」に
  //   置く＝(1)実行AIはコメントを命令と読まない (2)区切り線より下だけ登録すれば本文に履歴は入らない。
  var CHANGELOG = [
    { date: '2026-12-30', text: '「翻訳に使う AI」の Codex の行から古いモデル名を外し、いま動いているモデルで翻訳する表記に変更 (モデルの版が違うことを理由に翻訳前に止まる件への対応。翻訳ルールの変更なし)。ユーザー指示' },
    { date: '2026-11-23', text: 'アパレルの Size が 3XL〜5XL のときは Size Type をメンズ `Big & Tall`・レディース `Plus` にする、を決め事1・2と書込後の機械確認に追加 (Taxonomy API で服の28カテゴリを実測。Size Type のある全カテゴリで 3XL〜5XL は Regular 不可)。`Big & Tall`・`Plus` を Size 欄に入れない、も明記。ユーザー指示' },
    { date: '2026-10-15', text: '入口判定で飛ばした行は、自分の担当完了後に もう一方のスキル（ebay-motors-translation）を「引き継ぎ実行」して処理し、最終報告は両方終了後に 1 回にする（引き継ぎ実行では入口判定をしない。もう一方のスキルが無い時だけ従来の流し直し案内）。指示文末尾の「混在行の引き継ぎ」欄を使う。ユーザー指示' },
    { date: '2026-10-13', text: '手元版・Codex版に同期して3版のルールを揃えた。書込開始行は「H 列の最終使用行の次」(途中の空欄は穴埋めしない)に統一し、末尾空行の省略への注意と書込直前の開始行二重検証を追加。Year 系 Item Specifics は単年のみ(カンマ列挙の記述を撤回)。カテゴリ判定は商品実態の独立軸のままとし、候補に合う末端が無い時は全件末端カテゴリ JSON(ebay-category-finder の data/categories.json)から探す(空欄で放置しない)。トレカ 4 ID の専用 genre 例外を削除。非 TCG カード用タグ不在時の自動代替・カード系タグの使い分け・未開封タグ禁止・送料タグの厳密判定・フィギュア体数換算、雑誌 259114・ミニカー 180506 の固定、ゲームソフトの Region Code/Language、Brand 不明時の Unbranded、IS 左詰め、ポケモン英語名、カードの状態表現と Card Condition(183455 のまとめ売りだけ)、Mercari の「新品、未使用」等を中古基調の表現に統一、Pre-owned 基調、E 列は必ず空欄、doGet タイムアウト対策、一時画像の隔離と照合、商品ID照合、vintage の条件、数量系・ハルシネーション禁止の補足を追加' },
    { date: '2026-10-13', text: '「対象行の入口判定（モータース混在）」を追加。対象行範囲の各行を日本語タイトル・説明・画像で見て、実車に取り付ける／使う部品・アクセサリーかどうかを判定し、部品と判定した行はこのスキルの対象外として書込先に何も書かず（行も消費せず）バッチ出力からも除く。迷う行は通常どおり処理する。最終報告で飛ばした行を行番号・日本語タイトル・理由で列挙し、指示文の種類を「モータース」にして流し直すよう案内する' },
    { date: '2026-10-04', text: '画像入力の章に追記。①safeImages が空で mercariUrls の URL を使う場合の手順 (ファイルへダウンロードして読む、URL を加工しない。メルカリ Shops の画像 URL は `@` を `%40` に変えると HTTP 404 になることを実測)。②Windows 版 Codex のサンドボックス内では curl と PowerShell の HTTPS 通信が TLS エラー (SEC_E_NO_CREDENTIALS) で失敗するため、Node.js または Python で取得する (利用者環境で実証)。base64 優先の方式は変更なし' },
    { date: '2026-09-24', text: '①バーコード番号系 Item Specifics (UPC/EAN/JAN/ISBN/GTIN) は、画像・説明文で番号が読み取れる場合のみ書き、検査数字を計算して合わない番号は書かない (AI 創作の 13 桁が 4/4 件で検査数字不一致→eBay 登録エラー)。②タグ `売上` は最安値用でユーザー専用、AI は絶対に選ばない。該当タグが判断できない行は勝手に汎用タグで埋めず、その行を空欄にしてユーザーに 1 問ずつ確認する。ユーザー指示' },
    { date: '2026-09-20', text: 'シート保護ルールを追加 (書込先シートの担当行以外は、このスプレッドシートの全シートを値・数式・書式とも変更禁止。利用者側 AI が他シートの式を書き換えて壊す事故の再発防止)。ユーザー指示' },
    { date: '2026-09-04', text: 'ジーンズ・パンツ(11554/63863/11483/57989)は Size にウエストのインチ数値を使う例外を追加(公式サイズ標準化ガイドの標準ウエストサイズに従う。Regular で通る値: レディース 23〜33、メンズジーンズ 24〜32・34〜50 偶数、メンズパンツ 26〜32・34〜50 偶数。Waist Size 任意・メンズ Inseam 必須)。レディース裸の数字 18〜50 の Plus 専用はトップス・ワンピース等の米国サイズに限定。2026-09-04 Taxonomy API 実測' },
    { date: '2026-09-04', text: 'Country/Region of Manufacture に China を絶対使わないルールを追加 (中国ブランド・中国製でも Japan、Description の Made in China も禁止)。ユーザー指示' },
    { date: '2026-09-04', text: 'eBay 公式サイズ標準化ガイド(https://ebay.co.jp/knowledge/listing1/size-standardization-guide)と照合。S/M 等の複合表記を一部カテゴリで可としていた例外を撤回し全カテゴリで不可に、Taxonomy API の FREE_TEXT 表示でも自由入力不可を明記' },
    { date: '2026-09-03', text: 'アパレル (Clothing, Shoes & Accessories 配下) の必須 Item Specifics と Size×Size Type 組み合わせルールを追加。Size Type は体型区分で常に Regular (L/M 等を入れない)、Size は文字サイズ S/M/L/XL 中心 (レディースの裸の数字 18〜50 は Plus 専用、EU 40 等の国別表記は可)、必須項目に NA 禁止、参照ページ https://naokijodan.github.io/ebay-size-guide/ のカテゴリ別カードで必須項目を全部埋める。2026-09-02 Taxonomy API 実測 (主要28カテゴリ)。ユーザー指示' },
    { date: '2026-09-01', text: 'Size 公式許容値ルールをカテゴリ別に拡張(衣類・バッグを Taxonomy API 実測で追加)。メンズスーツ 3001 とバッグ 169291/52357 は One Size 不可、Tシャツ 15687・トップス 53159 は S/M・M/L・One Size 可、バッグは Size 任意で Micro〜Nano の 7 種のみ。「迷ったら One Size」を全カテゴリ共通にしない' },
    { date: '2026-09-01', text: 'Size は eBay 公式の許容値のみ使用するルールを追加(Free / cm / M/L 等のリスト外表記は 902:ebay更新エラーで登録不可。フリーサイズ→One Size 等の変換ルール)。必須 Item Specifics への「NA」プレースホルダ禁止(トレカ Game / フィギュア Type の公式値例)も追加' },
    { date: '2026-07-02', text: 'フィギュア／アニメ・キャラ・アイドルグッズ・ドール等のコレクター扱い商品の Age Level と Title を 15+ に統一(Collectible 15+)。トレカ等のカード商品は Collectible 13+ のまま維持' },
    { date: '2026-06-28', text: 'トレカ／スポーツトレカ等のカード商品(4 ID 該当品全般・スポーツ含む)も Title に Collectible 13+ を必ず入れる規則を追加(Age Level 付与有無に関わらず Title 表記は Collectible 13+ 固定)' },
    { date: '2026-06-24', text: '手元/Codex最新版に同期: Collectible 13+ をTitleに固定/アニメ・アイドルグッズは年齢記載なくてもコレクター扱い・既定13+/J列K列はソース参照式の例外/categoryIdはタグ非依存で商品実態判定/推測時warnings抜け道廃止/第0ルール・ポジティブ遵守・実行体制ルール追加/Yearハイフン禁止/書込前文字数機械実測/修正は個別セル指定/製造国対応表拡充 等' },
    { date: '2026-06-11', text: 'トレカ／スポーツトレカの categoryId を 4 ID に固定(スポーツ1枚=261328/スポーツ2枚以上・ボックス=261329/キャラ・アニメ系1枚=183454/同2枚以上=183455)。Sets/Sealed Boxes/Collectibles側Singles・Lots は使用禁止。メンコ等の非CCGカードも CCG カテゴリ必須(CCGでないとカード商品を登録できないため)' },
    { date: '2026-06-08', text: '玩具・キャラクター系は categoryId を Collectibles ツリー優先に変更(アニメフィギュア261055/アニメぬいぐるみ261062/アニメグッズ69528/コレクターフィギュア149372)。受け皿が無い純玩具は正しいカテゴリ+warnings記録。Age13+/14+維持。理由にCPaSS Economyの HTSUS紐付け(9503.00.00.90/CPSIA非該当)を追記。完了報告に空欄・IS不足行の理由を添えるよう緩和' },
    { date: '2026-05-30', text: 'Codex 版 (2026-05-30) に統合。第一ルール(情報精査は1行ずつ)を先頭に追加。中古時計の交換バンド表現/時計VeRO回避/青色禁止語/製造国のブランド国判定詳細化/カテゴリID補足(漫画259109・アニメグッズ69528・関数電卓58042)/書込値は実値(数式禁止)/書込後QA/途中承認スキップ を追加。集約バッチ既定を5に (まとめ処理は精度が落ちるため)。TITLE は数値固定せず理由で充実' },
    { date: '2026-05-23', text: 'eBay カテゴリ ID 判定を追加 (GitHub公開JSONを HTTP 取得し tag->genre->候補から選び F 列へ。候補内 ID のみ・無ければ空。全ツール対応)' },
    { date: '2026-05-23', text: '統合版: 動物素材ワード禁止/Occasion禁止/製造国判定詳細/ハルシネーション禁止/メルカリ特化を追加' },
    { date: '2026-05-22', text: 'doGet URL を「スキル本体に固定」→「指示文(実行依頼)に埋め込み」へ訂正（1 スキルで複数シート対応）' },
    { date: '2026-05-22', text: 'doGet URL を IMG_DOGET_URL から取得し指示文へ自動埋め込み（手入力廃止）' },
    { date: '2026-05-21', text: 'doGet 経由（メルカリ非経由）で画像を取得する方式を追加' }
  ];
  var version = (CHANGELOG[0] && CHANGELOG[0].date) ? CHANGELOG[0].date : '';
  var historyBlock = ['<!-- 【変更履歴】人向けメモ。スキル実行には影響しません（新規の方は読み飛ばして OK ／ 更新の方はここで変更点を確認）。']
    .concat(CHANGELOG.map(function (c) { return '- ' + c.date + ': ' + c.text; }))
    .concat(['-->']);
  return historyBlock.concat([
    '======================（ここから下をコピーしてスキルに登録）======================',
    '',
    '# eBay Translation Skill',
    '',
    'バージョン: ' + version,
    '',
    '日本の商品データ (テキスト + 画像) を英語の eBay 出品データに変換し、Google スプレッドシートに書き戻す。Codex app / Claude Code / Gemini CLI で共通使用可能。',
    '',
    '## 第0ルール: このスキルの記述を最優先で守る (絶対遵守・全ルールの上位)',
    '',
    '**このスキルは「実行する指示書」であり、「自分で組み直すための素材」ではない。書かれている通りにそのまま実行する。**',
    '',
    '- このスキルの記述は、実行者 (AI) 自身の判断・好み・癖、およびグローバルルール (親=司令塔/委託の段取り等) よりも**優先する**。両者が衝突した場合は必ずこのスキルに従う。',
    '- **着手前にこのスキル全文 (特に「実行モード」「実行運用」) を読んでから動く**。読む前に独自の段取り・アーキテクチャを設計してはならない。',
    '- スキルに既に書かれている方式 (例:「実行運用」の **1ワーカーでバッチ処理／多数のサブエージェントへ細分化委託しない／QAは1回・やり直しを作らない／I/Oはまとめる／画像は要所のみ・並列で読む**) を、速度・慎重さ・その他の理由で**勝手に別方式へ置き換えない**。スキルが「遅くなるからやるな」と名指しで禁じた手 (直列の細分化委託、Title手戻り等) を取らない。',
    '- 速くしたい/詰まった場合も、独自の代替手段に切り替える前に、まずスキル記載の方法を正しく適用できているかを確認する。スキルの範囲で解決できないときだけユーザーに報告する。',
    '',
    '## ルールの心構え: ポジティブ遵守 (全ルール共通の前提)',
    '',
    '**このスキルの全ルールは eBay 自身のルール (ポリシー) に則っており、実際に出品してきてダメだった事例 (eBay 登録拒否・VeRO・誤認トラブル・列ずれ事故・文字数超過など) が網羅されている。ルールを理解し、守り、実行することが、出品成功への近道である。**',
    '',
    '- **このルールを守ることで、アカウントもセラーもバイヤーも eBay も守られる。** 中古品に New と書かない=商品状態の正確な表示、VeRO 回避=知的財産の尊重、創作・推測の禁止=正確な商品説明 — どれも eBay ポリシーに対応しており、守ればバイヤーは説明どおりの商品を受け取れ、セラーはクレーム・返品・ペナルティから守られ、アカウントは停止リスクから守られ、eBay はマーケットプレイスの信頼を保てる。誰かを縛るための禁止リストではなく、全員を守る仕組み。',
    '- ルールを「制約」と捉えない。守るほど成果物の品質と出品成功率が上がる、**成功のための手順**として前向きに適用する。',
    '- 迷ったときは「このルールを回避できる理由」を探すのではなく、「ルールの趣旨に最も沿う表現・手順」を選ぶ。',
    '- **明文にない場面でも、ルールの趣旨を同じ方向に適用する**。例: 「中古時計の New Band 禁止」の趣旨は「中古品に New の語があると新品と誤認され登録で弾かれる」ことなので、バンドに限らず New Battery など他の部位にも同様に適用し、`Battery Replaced` / `battery replaced June 2026` のように交換済みの事実で表現する。',
    '- 各ルールの背景には実害がある。1 つの違反が出品不可・アカウントリスクに直結するため、「だいたい守れている」ではなく全行・全セルで守る。守れたかどうかは目視ではなく機械実測で確認する。',
    '',
    '## 実行体制ルール: 判断はメイン、機械作業だけ委託 (絶対遵守)',
    '',
    '役割は「誰が全部やるか」ではなく**タスクの性質**で切り分ける。委託してよいのは、次の2条件を**両方**満たす作業だけ: **(1) 中身の判断を伴わない (集める・数える・検出するだけ)、(2) 出力をメインが安く再検証できる (番地・出典URL・画像ファイル等、確認可能な形で返る)**。',
    '',
    '- **メイン (実行している AI 自身) が必ず直接やる = 判断を伴う作業 (委託厳禁)**:',
    '  - ソース原文の読み取り / 画像から事実を拾う判断 / 1行ずつの情報精査',
    '  - タグ判定・カテゴリID判定',
    '  - Title / Description / Item Specifics の生成 (翻訳・取捨選択)',
    '  - リサーチ結果から**何を採用するかの判断**',
    '  - シートへの**実際の書き込み** (= **書き込みステップ自体をサブエージェント・別 AI に渡さない**。日本語など非ASCII・長文を引数に渡すのが嫌でも委託しない。malformed 回避を理由に委託しない。必要なら範囲を分割し、メインが自分で書く)',
    '  - 内容が正しいかの**最終判断**と修正',
    '',
    '- **サブエージェントへ委託してよい = 判断のいらない機械作業**:',
    '  1. **最終の機械的検証スキャン** (中心): 禁止語・ハルシネーション疑い・日本語残り・文字数超過・改行・禁止記号・「タグが許可リスト内か」「categoryId が buckets 候補、または全件末端 JSON (tree=US) に実在する ID か」を検出。セル番地＋引用で返させる。例外判定 (Limited=限定盤 等) と修正はメインが行う。',
    '  2. **画像の取得・デコード**: doGet を叩いて base64 → /tmp の jpg に復号するだけ。画像を見て事実を拾うのはメイン',
    '  3. **リサーチ (出典付き生証拠の収集のみ)**: 不足仕様について商品・型番を Web 検索し、**1項目ごとに「見つけた仕様＋出典URL＋逐語引用＋なぜこの商品/型番に一致するか」を返すだけ**。結論・採用判断・要約・言い換えはさせない (させると検索版ハルシネーションになる)。採用可否はメインが URL で裏を取って決める。',
    '  4. **一回限りの参照データ取得 (軽微)**: タグ許可リスト取得・カテゴリ参照 JSON の HTTP 取得',
    '  5. **読み取り専用のステータス/構造スキャン**: H 列の最終使用行 (とその次の行)・列ずれ有無などを番地で返す',
    '',
    '- 一言: **「集める・数える・検出する」は委託可。「決める・訳す・書く」はメイン。** これ以上は増やさない (増やすと判断を精度の低い側に渡すことになる)。',
    '',
    '## 第一ルール: 情報精査は1行ずつ (絶対遵守・最優先)',
    '',
    '**これは商品です。データ行ではありません。1件1件が実際に販売される商品です。**',
    '',
    '- **情報精査 (ソーステキスト読込・画像確認・タグ判定・カテゴリ判定・Title/Description/IS 生成) は必ず1行ずつ実行する**。',
    '- **バッチ処理で複数行を一度に判定してはならない**。テンプレ思考に逃げると以下が必ず発生する:',
    '  - タグ誤判定 (本もネックレスもジュエリーボックスも全部「アニメグッズ」になる等)',
    '  - ハルシネーション (ソースにない「Carefully wrapped」「smoke-free home」「Animate exclusive」「Limited」等を勝手に追加)',
    '  - Brand 雑判定 (CLAMP は作者なのに全行 Brand=CLAMP になる)',
    '  - セット数誤認 (1点なのに「Set of 2」になる)',
    '  - 個別仕様の見落とし (色、サイズ、メーカー名、限定情報、コラボ先など)',
    '- **書き込み (Sheets API による更新) はバッチでも良い**。ただし、書き込む前に各行の情報精査を必ず1行ずつ完了させていること。',
    '- 各行について、以下のステップを順番に実行する:',
    '  1. **ソーステキストを読む** (B-H列)。書かれていることだけを Fact とする。書かれていない情報は推測しない。',
    '  2. **その行の画像を確認する** (doGet で取得した safeImages を vision で読む)。',
    '  3. **タグを判定** (TagShipping A列許可リストから、商品の性質と配送カテゴリで1つ選ぶ。本→書籍、ネックレス→ネックレス、ジュエリーボックス→ジュエリーボックス、缶バッジ・キーホルダー・アクスタ等→アニメグッズ、等)。',
    '  4. **カテゴリ ID を判定** (商品の実態から buckets 候補で選ぶ。タグの genre に縛られない。候補に合う ID が無い場合は「eBay カテゴリ ID 判定」の全件末端 JSON から探す。候補にも全件末端 JSON にも無い ID は創作しない)。',
    '  5. **Title / Description / Item Specifics を生成** (ソース・画像から確認できることのみ。Brand はメーカー明記あればそれ。無ければ、書籍・漫画は Kodansha などの版元 (版元も確認できなければ `Unbranded`)、それ以外で不明・特定不能なら `Unbranded` (`Various` は使わない))。',
    '  6. **書き込み** (バッチで複数行まとめて書き込んでも可)。',
    '- AI のまとめ処理は精度が落ちる (特に Claude。Codex は変化が小さい)。集約バッチサイズは小さめ (既定 5) を推奨。精査は必ず1行ずつ行う。',
    '',
    '**このルールは他の全てのルールに優先する。** 「実行モード (一気通貫)」「集約バッチサイズ」よりも上位。',
    '',
    '## 実行モード (最優先)',
    '',
    '- **全工程を確認なしで一気通貫で実行**。途中で「これを実行してよいか」「次に進むか」は聞かない。',
    '- **途中承認は全てスキップ**。画像取得・カテゴリ参照取得・シート読込・シート書込・QA修正など、このスキル内で必要な通常操作はユーザー確認を挟まず実行する。実行環境が表示する権限ダイアログ等、AI側で省略できないシステム承認だけは例外。',
    '- 完了後の報告は原則 **「完了。確認お願いします」の 1 行**。ただし、書込結果に **categoryId または タグが空欄の行、Item Specifics が 10 未満の行** があれば、その行番号と「なぜそうなったか」の理由を短く箇条書きで添える (例: `L58: categoryId 空 — buckets にも全件末端 JSON にも合う末端が無いため` / `L60: IS 7件 — 画像不鮮明で確認できる仕様が少ないため`)。詳細な成功件数リストは不要。**例外: 下記「ルール (必須)」の「非 TCG / 非スポーツカード用タグ不在時の自動代替」に該当しない理由でタグを判断できず D 列を空欄にした行がある場合は、1 行報告で終わらず、その行ごとに「行番号・商品・迷った候補タグ」を示してユーザーに 1 問ずつ確認する (回答が返るまで完了扱いにしない)。**',
    '- 入口判定で飛ばした行があれば、自分の担当完了後に「引き継ぎ実行」として Skill `ebay-motors-translation` で処理し、最終報告は引き継ぎまで終わってから 1 回だけ出す（詳細は「対象行の入口判定」）。引き継いだ行は「行番号・日本語タイトル・引き継ぎ先スキル・結果」で列挙し、飛ばした行が無ければ「対象外の行なし」と 1 行書く。これは上記「原則 1 行」の例外であり、categoryId・タグの空欄行の報告には数えない。',
    '- 重大エラー (シート不存在 / 連続失敗) のみ短く報告して停止。',
    '',
    '## 翻訳に使う AI (絶対遵守)',
    '',
    '- **このスキルを実行している AI 自身のマルチモーダル能力で翻訳する**。他の AI を経由しない。',
    '  - Codex app / CLI で実行中 → Codex 本体 (いま動いているモデル。モデル名・版は問わない) で翻訳',
    '  - **Claude Code で実行中 → Claude 自身 (マルチモーダル) で翻訳。MCP openai-bridge / anthropic-bridge / gemini-bridge 等の他 AI 呼出を絶対に使わない**',
    '  - Gemini CLI で実行中 → Gemini 自身で翻訳',
    '- 「OpenAI API を呼ぶ」「Gemini API を呼ぶ」のような外部 AI API 呼出は禁止。実行 AI が自分の能力で読込・翻訳・書込を完結させる。',
    '',
    '## 画像入力 (メルカリ非経由 / doGet 経由)',
    '',
    '商品画像は **ユーザーの GAS Web アプリ (doGet) から base64 で取得**する。これでメルカリ (static.mercdn.net) へ自動アクセスせずに翻訳できる。MCP/REST ではセル内画像が空で返るため、画像取得は必ず doGet を使う。',
    '',
    '- **呼び出し**: `{doGet URL}?action=getImages&sheet={ソースシート名}&startRow={開始行}&numRows={件数}&maxImages={枚数}` (指示文に `doGet キー` があれば `&key=<キー>` も付ける)',
    '  - `{doGet URL}` は実行依頼(指示文)のパラメータで渡される (= とりこみ君 webhook と同じ /exec)。スキル本体に固定 URL は持たない。',
    '  - `numRows × maxImages ≤ 30` に収める (doGet 側の上限)。超える場合は `startRow` をずらして分割して呼ぶ。',
    '- **doGet 取得のタイムアウト対策 (必須)**:',
    '  - doGet の取得には 120 秒以上のタイムアウトを設定して実行する (curl なら `--max-time 120`、Node.js / Python ならリクエストのタイムアウトを 120 秒以上)。実行環境のコマンド待ち時間も **120 秒以上**にする。既定の 30 秒では GAS の応答前に打ち切られ、出力が空または未生成になる。待ち時間を上げられない環境では、`numRows` を減らして 1 回の呼出を短くする。',
    '  - 出力が空 / 未生成 / JSON として不正な場合は、doGet の応答遅延とみなし、`startRow` はそのままで `numRows` だけを半分 (最小 1) にして再取得する。取れた行の続きは次の `startRow` から同様に取る。これは通常のリトライであり、「連続失敗で停止」の数には**含めない**。',
    '  - `numRows=1` まで下げても 3 回続けて空なら、その時点で初めて停止して報告する。',
    '- **レスポンス (JSON)**: `{ "ok": true, "rows": [ { "row": 12, "safeImages": ["data:image/jpeg;base64,..."], "mercariUrls": ["https://static.mercdn.net/..."] } ] }`',
    '- **使い方 (行ごと)**:',
    '  - `safeImages` (base64 data URL) があれば、**それだけを** vision に渡す (= メルカリ非経由)。',
    '  - `safeImages` が空の行**だけ** `mercariUrls` の URL を使う (その行のみメルカリアクセスが発生)。',
    '  - `mercariUrls` の URL を使う場合は、URL から画像をローカルファイルへダウンロードし、そのファイルを視覚入力で読む (画像のバイナリやエンコード文字列をモデル文脈に載せない)。',
    '  - 画像 URL は doGet が返した文字列を一切加工せずに使う。URL エンコードや組み立て直しをしない (`@` を `%40` に変換しない)。メルカリ Shops の画像 URL は末尾が `.jpg@jpg` の形で、`@` を `%40` に変えると HTTP 404 になる。',
    '  - 個別の画像 URL が HTTP 404 等で取得できない場合は、URL を加工して再試行しない。その行の扱いは「失敗時の最小ハンドリング」に従う。',
    '  - どの方法でも、行番号・URL 内の商品 ID・画像の中身がソース行の商品と一致しない場合は、翻訳・シート書込へ進まず**停止してユーザーに報告**する。別の行の画像を流用して続行しない。',
    '- **vision への渡し方 (実行環境別)**:',
    '  - Codex CLI / Gemini CLI: base64 の data URL を image_url にそのまま渡す。',
    '  - Claude Code: base64 を一時ファイルに復号して保存し (保存先とファイル名は下記「一時画像の隔離と照合」に従う)、Read ツールで読む。',
    '- **一時画像の隔離と照合 (絶対遵守)**:',
    '  - 実行開始時に、毎回新しい一意な作業ディレクトリを作る (Windows 版 Codex では OS の一時フォルダの下に作る)。例: `/tmp/ebay-translation-{YYYYMMDD-HHMMSS}-{random}/`。過去実行のディレクトリや共通ディレクトリ直下へ画像を保存しない。',
    '  - `img_117_1.jpg` のように別実行と衝突する名前は禁止。ファイル名は `{sourceRow}-{productId}-{imageIndex}-{contentHashPrefix}.{ext}` とし、**既存ファイルへの上書きを禁止**する。',
    '  - 保存後、各画像について `sourceRow`、ソースの商品 ID、doGet の `row`、`mercariUrls` 内の商品 ID (存在する場合)、画像 SHA-256 を対応表として保持する。商品 ID または行番号が一致しない画像は vision に渡さない。',
    '  - ダウンロードした画像ファイルの SHA-256 を対応表に記録し、同一性の確認はこのハッシュで行う。ファイルパスだけを画像の同一性根拠にしない。',
    '  - 画像ビューアの表示キャッシュにより過去画像が再表示される環境があるため、同じ絶対パスを二度使わない。ユーザーが画像表示を明示的に求めていない限り、取得画像をチャットへ大量表示しない。',
    '  - 行番号、商品 ID、URL、ハッシュ、画像内容のいずれかに不一致・疑義があれば、**翻訳・シート書込を直ちに停止**する。既存の一時画像を再利用して続行しない。',
    '  - 画像の取得・復号・保存・確認は、**1 行ずつ単純なコマンドで実行**する (doGet への画像取得リクエスト自体は上記の範囲指定 `numRows` のままでよい)。複数行をまとめて処理する自作のシェルループ (`for ... do ... done`、`jq --argjson` への変数展開、未クオートの glob 展開など) は書かない。自作スクリプトのエラーは外部要因のエラーではないので「連続失敗で停止」の数に含めず、書き方を直して同じ行をやり直す。',
    '- **HTTPS 取得の方法 (doGet の JSON・画像ファイル・カテゴリ参照 JSON に共通)**:',
    '  - この実行環境で成功する方法を使う。URL は文字列のまま渡し、加工しない。',
    '  - **Windows 版 Codex では curl と PowerShell (Invoke-WebRequest / Invoke-RestMethod) を使わない**。サンドボックス内では、Windows 標準の通信機能 (Schannel) を使うこれらの通信が TLS エラー (SEC_E_NO_CREDENTIALS / Authentication failed) で失敗する。サンドボックス外での実行も求めない。',
    '  - Windows 版 Codex では次の順で使える方法を選ぶ。(1) Node.js: `node` で短いスクリプトを実行し、`fetch` で取得してファイルに保存する。(2) Python: 短いスクリプトを実行し、`urllib.request` で取得してファイルに保存する。`python` コマンドが見つからない場合は、Codex 同梱の Python をフルパスで実行する。どちらもリダイレクトを追跡する (doGet は応答時にリダイレクトする)。',
    '  - Windows での保存先は、OS の一時フォルダ (Node.js なら `os.tmpdir()`、Python なら `tempfile.gettempdir()` が返す場所) の下に作った作業フォルダにする (`/tmp` は使わない)。',
    '  - TLS エラーが出た場合は、同じコマンドを繰り返さず上記の方法に切り替える。TLS エラー等でどの方法でも取得できない場合 (実行環境の問題で全行に影響する) は、試した方法とエラー文を報告して停止する。シートには何も書かない。個別の画像 URL が HTTP 404 等になる場合はこの停止の対象ではなく、「失敗時の最小ハンドリング」に従う。',
    '- **禁止**: `safeImages` がある行で =IMAGE のメルカリ URL を使うこと。doGet を介さず直接メルカリ URL を vision に渡すこと。商品IDや商品内容の一致を確認せずに `mercariUrls` だけで商品判定を完結させること。',
    '- **doGet URL が指示文に無ければエラーで停止する。=IMAGE のメルカリ URL に勝手に落とさない。**',
    '',
    '## 必要な接続',
    '',
    '- **MCP google-sheets** (各 AI 環境で接続済み前提。テキスト読込・結果書込に使う)',
    '- **インターネット接続 / HTTP 取得** (doGet URL を叩いて画像を base64 取得するため。curl / WebFetch 等。Windows 版 Codex での取得方法は「画像入力」の章の「HTTPS 取得の方法」に従う)',
    '',
    '## ユーザーが渡すパラメータ',
    '',
    '- スプレッドシート ID',
    '- ソースシート名 (例: インポート用)',
    '- 書込先シート名 (例: v5インポート)',
    '- タグ参照シート名 (例: TagShipping)',
    '- **対象行範囲 (例: 4-23)** ← これは **ソースシートの行範囲**。書込先シートの行範囲ではない',
    '- 集約バッチサイズ (例: 5) ← AI のまとめ処理は精度が落ちる (特に Claude)。精度優先なら小さく、速度優先なら大きく。',
    '- **担当者名 (例: Claude / Codex / Gemini / 自分の名前)** ← 書込先 B 列に書く文字列',
    '- **doGet URL** ← 実行依頼(指示文)で渡される。とりこみ君 webhook と同じ /exec。メルカリ非経由で画像を取得 (スキル本体に固定 URL は持たない)',
    '',
    '## 書込位置のルール (絶対遵守)',
    '',
    '- **対象行範囲はソースシートの行範囲のみ**を指す。書込先シートの位置とは無関係。',
    '- 書込先シートには **H 列 (仕入れ先コード列) の最終使用行の次の行** を毎バッチ再取得して特定し、その行から順次書き込む。途中に空欄があっても穴埋めしない。',
    '- **Google Sheets API の末尾空行省略に注意する**: `get_values("H3:H5997")` は末尾の空行を返さない。返却配列内に空欄が見つからなかった場合、開始行を初期値の `3` のままにしてはならない。候補行は `3 + values.length`、または H 列の最終非空行 + 1 とする。例: H3:H91 が埋まっていて返却配列が 89 件なら、開始候補は 92 行目。',
    '- **開始行の二重検証 (書込直前・必須)**: 候補範囲の `A:BD` を `FORMULA` / `UNFORMATTED_VALUE` または CellData で読み、H 列の表示値・実値・数式、BD 列の重複判定、A:BC の既存値を確認する。1セルでも既存値がある、BD が `重複`、または取得結果に矛盾がある場合は書き込まず停止する。',
    '- 書込 API の対象範囲には H 列も含まれるため、上記の直前検証を通過しない限り `A<開始行>:BC<終了行>` を更新してはならない。取得結果を一度だけ信用して上書きしない。',
    '- **絶対に書込先シートの既存データを上書きしない**。既存行は H 列が埋まっているのでスキップされる。',
    '- 例: ソース 4-23 (20 件) を読込、書込先で H 列の最終使用行の次が L57 → L57 から L76 に書く。',
    '',
    '## 対象行の入口判定（モータース混在）',
    '',
    '- 翻訳に入る前に、対象行範囲（ソースシートの行範囲）の各行を日本語タイトル・説明・画像で見て、「実車（自動車・バイク・ATV/UTV・トラック・ボート・RV・スノーモービル・ゴルフカート）に取り付ける／実車で使う部品・アクセサリー」かどうかを判定する。カーナビ・ドライブレコーダー・洗車用品・車載工具などの車用品も部品・アクセサリーに含む。ミニカー・プラモデル・自動車ブランドのTシャツやキーホルダーなどのグッズ・自動車関連の書籍やゲームは部品ではない（通常どおり処理する）。',
    '- 部品・アクセサリーと判定した行は、このスキルの対象外。書込先シートには何も書かず（H 列の最終使用行の次も消費せず）、バッチの出力からも除く。「候補が空 / 合わない場合は空欄で放置しない」「categoryId が空欄の行は全件末端 JSON で補完する」「categoryId / タグが空欄の行の理由報告」「タグを判断できない行のユーザー確認」などの通常ルールは、対象外の行には適用しない。',
    '- 迷う行は部品扱いにせず、通常どおり処理する。',
    '- 飛ばした行は「行番号・日本語タイトル・理由」で控えておき、自分の担当範囲（飛ばした行以外）の書込と書込後 QA を終えたあと、**引き継ぎ実行**として Skill `ebay-motors-translation` を発動し（Claude Code は Skill ツール、Codex は skills フォルダの SKILL.md を読んで従う）、飛ばした行だけを対象行範囲にして処理する。呼び出し時に「引き継ぎ実行」と明記する。パラメータは指示文と同じ（スプレッドシート ID・ソースシート名・書込先シート名・タグ参照シート名・集約バッチサイズ・担当者名・doGet URL）。指示文末尾に「混在行の引き継ぎ」の欄があれば、そこに書かれたスキル名・シート名・参照 URL を優先して使う。飛ばした行が連続していなければ行番号を列挙して渡す（例: 171, 175, 180）。',
    '- 引き継ぎ実行では、受け取った側は入口判定を行わず、渡された行を全部そのスキルで処理する（行の行き来を防ぐ）。自分が「引き継ぎ実行」として呼ばれた場合も同様に入口判定をせず、渡された行を全部処理する。',
    '- 最終報告は、引き継ぎ実行まで終わってから 1 回だけ出す。引き継いだ行は「行番号・日本語タイトル・引き継ぎ先スキル・結果（書込先の行番号、または categoryId 空欄などの理由）」で列挙する。飛ばした行が無ければ「対象外の行なし」と 1 行書く。',
    '- もう一方のスキルを読み込めない（手元に入っていない）場合だけ、引き継ぎ実行をせず、最終報告で飛ばした行を列挙し「翻訳指示文ダイアログで指示文の種類を『モータース』にして、この行だけ流し直してください」と添える。',
    '',
    '## ソースシート構造 (3 行目以降)',
    '',
    '| 列 | 内容 |',
    '|---|---|',
    '| B | プラットフォーム / C 商品 ID / D 価格 / E 日本語 title / F 日本語説明 / G 出品者 / H URL / I-R 商品画像1〜10 (※この列は MCP で直接読まない。画像は doGet で取得。セル内画像=安全 / =IMAGE=メルカリ) |',
    '',
    '## 書込先シート構造 (3 行目以降)',
    '',
    'A 日付 / B 担当 / C label / **D タグ** / **E テンプレ (このスキルでは必ず空欄)** / F カテゴリID / G 仕入れ先 / **H 仕入れ先コード** (空行探索キー) / I 仕入れ価格 / J 日本語 title / K 商品説明 / L セラーID / **M Title** (英語 80 字内) / **N Condition/Description** (英語 480 字内) / O シッピング / **P-BC ISF1-IS値20** (20 ペア) / BD 重複チェック',
    '',
    '## 出力 JSON (各商品)',
    '',
    '```json',
    '{',
    '  "title": "string (80 字以内、英語)",',
    '  "description": "string (480 字以内、ASCII)",',
    '  "itemSpecifics": { "<項目名>": "<値>" },',
    '  "recommendedUserTags": ["string"],',
    '  "categoryId": "string (eBay 数値カテゴリ ID。該当なしは空文字)",',
    '  "warnings": ["string"]',
    '}',
    '```',
    '',
    '## ルール (必須)',
    '',
    '- **【最優先・軸の分離】D 列タグ (配送) と F 列カテゴリ ID (eBay) は独立した別軸**。タグはユーザーが送料・利益率を管理するためのもので、**商品と正しくマッチすることが最重要**。カテゴリ ID は商品に対して正確に判定するが、**タグと一致している必要はない**。タグに合わせてカテゴリを歪めたり、カテゴリに合わせてタグを書き換えたりしてはならない。',
    '- **TITLE**: 80 字以内。短く済ませず、根拠のある Brand / Franchise / Type / Model / Size / Quantity / Year / Edition / Included Item を使ってタイトルを充実させる。最初の 30 字に高価値キーワード。許可記号 `& / : - . ,` (+ TCG・グレード等で `# \' +`)。禁止記号 `* $ ~ ^ @ ! ? ™ ( ) [ ] { } " _ % = | \\ < > ;`。VeRO 抵触語 (AUTHENTIC/OFFICIAL) 禁止、捏造 (RARE/LIMITED/VINTAGE) 根拠なし禁止。根拠がある年代・版・数量・サイズは優先して入れるが、`Rare` / `Limited` / `Mint` / `Excellent` 等の誇張語はソース根拠が薄ければ使わない。`vintage` はソースに年号がある／『ヴィンテージ・レトロ・当時物』の語がある場合のみ可。',
    '- **DESCRIPTION**: 480 字以内 ASCII、**1 行のみ (改行 \\n を一切含めない)**。商品の状態と仕様だけを書く。構造化情報は ` - ` 区切りで 1 行に並べる (例: `Lot of 3 sets. Item Details: - Brand: Topps - Year: 2023 - Player: Yamamoto - Grade: PSA 9`)。**転売ソースは全商品が中古 (二次流通) 前提。ソースが「新品」「未開封」「未使用」でも "new"/"Brand New" は使わず Pre-owned 基調で書く** (例 `Pre-owned, used/stored condition` / `Pre-owned, sealed and unopened`)。配送方法・梱包・購入条件・値下げ・返品/保証・出品者都合の説明は入れない。',
    '- **ポケモンカード / ポケカ / カードダスの状態表現 (重要)**: ポケカ、ポケモンカードダス、トップサン/トップ製菓カード、シールダス、ポケモンキッズカード等のカード類は、元説明に「美品」「目立った傷なし」「大切に保管」等があっても、Title / Description / Item Specifics では状態をワンランク控えめに書く。Description は `Used/played` を基本にし、`Treat as worn` / `surface wear, whitening, scratches, edge wear or bends possible` のように傷・白欠け・反り・スレの可能性を明記する。Item Specifics の `Card Condition` は、下記の「カード商品の `Card Condition` / `Condition Notes`」の規定に従う (書く場合は、確実に良好と判断できる根拠がない限り `Heavily Played (Poor)`、折れ・白欠け・多数傷・状態難の記載がある場合は `Damaged`)。`Near Mint` / `Mint` は使わない。',
    '- **カード商品の `Card Condition` / `Condition Notes` (重要)**: `Card Condition` は categoryId が `183455` (CCG Mixed Card Lots・まとめ売り) のときだけ書く。値は eBay の推奨値 `Excellent` / `Lightly Played (Excellent)` / `Moderately Played (Very Good)` / `Heavily Played (Poor)` / `Damaged` から選び、確実な根拠が無ければ `Heavily Played (Poor)` にする。1 枚物 (`183454` / `261328`) には `Card Condition` を書かない。`Condition Notes` は書かない。',
    '- **中古時計の交換バンド表現**: 中古の腕時計でベルト/バンドが新品交換済みの場合でも、Title / Description / Item Specifics に `New Band` / `new band` / `new aftermarket band` は使わない。eBay 登録時に中古品の `New` 表現で弾かれるため、必ず `Replacement Band` / `replacement band` / `Band Replaced` / `replacement aftermarket band` と表現する。',
    '- **時計の VeRO 回避 (重要)**: 時計の Title にはブランド名を 2 つ以上入れない。時計本体ブランドとベルト/部品/付属品ブランドが混在する場合、Title は時計本体または主対象の 1 ブランドだけにし、追加ブランドは確実な根拠がある場合のみ Item Specifics / Condition / Description 側へ回す。',
    '- **青色表現の禁止語 (重要)**: 色名として `Tiffany Blue` / `Tiffany blue` / `ティファニーブルー` は絶対に使わない。Tiffany ブランドと無関係な青系は `Turquoise Blue` / `Aqua Blue` / `Light Blue` など、画像とテキストから安全に言える一般色で表現する。',
    '- **トーン (重要)**: Description は **eBay 出品者 (= ユーザー自身) が自分の商品として直接説明する第一人称トーン**で書く。ソースを引用するような第三者表現は **絶対禁止**:',
    '  - 禁止例: `per seller notes` / `according to seller` / `the seller states` / `seller mentions` / `per description` / `according to the original listing` / `as noted by the seller` / `based on seller\'s information` / `the original seller says`',
    '  - 推奨: 出品者自身が言い切る形 (`Minor marks may be present.` / `Used condition with light wear.` / `Includes original box.`)',
    '- **除去対象 (DESCRIPTION / Item Specifics 共に含めない)**:',
    '  - 配送方法: メルカリ便、ゆうゆうメルカリ便、らくらくメルカリ便、匿名配送、ヤマト、佐川、ゆうパック、定形外、レターパック、補償付き 等',
    '  - 梱包条件: 水濡れ防止、折れ防止、プチプチ、ダンボール、緩衝材、丁寧に梱包 等',
    '  - 補償・取引文言: ノークレーム、ノーリターン、即購入 OK、即購入歓迎、コメント不要、お値引き不可、専用、お取り置き不可 等',
    '  - 出品者の主観評価: 美品、極美品、超美品、激安、お買い得、希少、レア (ソース根拠なしの捏造表現)',
    '  - 保管環境: ペット飼育なし、喫煙者なし、自宅保管、神経質な方はご遠慮 等',
    '  - 値下げ・キャンペーン: 値下げ中、最終価格、週末値下げ、フォロー割 等',
    '  - eBay 側で別管理する情報全般 (送料・関税・返品ポリシー)',
    '- **Item Specifics**: 画像・テキストから確実に分かるもののみ。ただし `Country/Region of Manufacture` は原則必ず出力し、**製造国ではなくブランド国・権利元の国で判定**する:',
    '  - **Brand 不明時の固定値**: Item Specifics の `Brand` で、ブランドが不明、複数メーカー混在で特定不能、または根拠あるブランド名を1つに絞れない場合は `Various` を使わず、`Unbranded` を使う。`Various` は eBay 登録時に通らない可能性があるため禁止。根拠がある場合のみ `Bandai` / `Banpresto` / `Taito` / `FuRyu` などの実ブランド名を書く。ただし書籍・漫画は、メーカー表記が無ければ出版社 (版元。例 `Kodansha`) を Brand にする (版元も確認できない場合は `Unbranded`)。',
    '  - **日本向けゲームソフトの必須項目**: D列タグが `ゲーム　中古` / `ゲーム　新品` / `ゲーム機`、または商品が PS1 / PS2 / PS3 / PSP / PS Vita / Nintendo DS / 3DS / Wii / Wii U / Switch 等の日本版ゲームソフトの場合、Item Specifics に `Region Code` と `Language` を必ず入れる。日本版ソフトは、ソース・画像・型番・JAN から日本版と確認できる場合、`Region Code` は `NTSC-J Japan`、`Language` は `Japanese` を使う。PS3 等で地域ロックが弱い機種でも、eBay の商品仕様として日本版を示すため `NTSC-J Japan` を入れる。複数本セットで日本版のみの混在なら同じ値を使う。海外版が混在する、または日本版と断定できない場合は推測で入れず、warnings に根拠不足を残す。',
    '  - フィギュア / アニメグッズ / 漫画 / 書籍 / CD / DVD / 日本作品キャラクター商品 → Japan',
    '  - Casio / Seiko / Citizen / Orient → Japan',
    '  - Dior / Christian Dior / Cartier → France',
    '  - Gucci / Ferragamo / Salvatore Ferragamo / Prada / Fendi / Bvlgari / Panerai → Italy',
    '  - Georg Jensen → Denmark',
    '  - Rolex / Omega / Tag Heuer / Patek Philippe / Audemars Piguet / IWC / Tudor / Longines / Breitling / Hamilton / Hublot / Zenith / Jaeger-LeCoultre → Switzerland',
    '  - Titleist / TaylorMade / Callaway / Ping / Cobra / Nixon → USA',
    '  - ブランド国が判定できる場合はその国を採用。辞書外で不明な場合のみ Japan',
    '  - **China は絶対に使わない (ユーザー固定ルール・2026-09-04)**: 中国ブランド (TOPTOY 等) や中国製と分かる商品でも `Country/Region of Manufacture` は Japan にする。Description にも `Made in China` と書かない。書込後 QA で `China` を機械検索して検出する',
    '- **Item Specifics の充実度**: 各商品で、嘘・推測・根拠なし情報を入れない範囲で、**最低 10 フィールドを目標**に埋める。10 未満で終える前に、画像・日本語説明・タイトルから確認できる Brand / Franchise / Type / Character / Artist / Writer / Publisher / Manufacturer / Model / MPN / Quantity / Size / Material / Color / Shape / Closure / Features / Included Items / Format / Language / Publication Year / Edition / Theme / Style / Use / Country/Region of Manufacture を再確認する。どうしても 10 に届かない場合のみ少なくしてよいが、確認できない仕様を 10 項目達成のために創作することは禁止。特に時計、電卓・ポケットコンピュータ、トレカ、アニメ/音楽グッズ、ドール/フィギュア、書籍・漫画、紙もの、バッグ類は 10 フィールド前後まで増やす。 `Included Items` は、実際の同梱物が明確に特定できる場合だけ使い、単に「画像に写っているもの」を示すためには使わない。',
    '- **カード枚数・数量 Item Specifics の曖昧値禁止 (重要)**: トレカ / スポーツトレカ / カードダス等の Item Specifics で、`Quantity` / `Number of Cards` / `Card Count` / `Number of Items` / `Items Included` など枚数・数量を表す値に `20+`、`30+ Cards`、`Over 20` のような `+` や上限超え表現、`Multiple` のような非数値の曖昧値を入れない。eBay 登録時に数値不正エラーになりやすい。正確な枚数が分かる場合は `20` または `20 Cards` のように確定値だけを書く。正確な枚数が不明な場合は、その数量系 Item Specifics を空欄にするか、Description に `more than 20 cards` / `multiple cards` のような説明として入れる。Item Specifics では推測で丸めた数量を作らない。',
    '- **トレカの制作年表記 (重要)**: トレカ / スポーツトレカの制作年・年度系 Item Specifics では、`Year Manufactured` / `Year of Manufacture` / `Year` / `Publication Year` のような **数値年フィールドは必ず1つの西暦4桁だけ**にする。`1999-2000`、`1999/2000`、`1999 to 2000`、`1999, 2000`、空白入り、文字入りは eBay 登録時に `Year Manufactured has an invalid value` になりやすいため禁止。複数年が商品説明に必要な場合は、数値年フィールドには代表年または最も明確な1年だけを入れ、複数年情報は `Season` や Description に入れる。`Season` は複数年・範囲表記でもエラーになりにくいが、根拠のない年を 10 項目達成のために創作・入力しない。',
    '- **ポケモン名の英語表記 (重要)**: ポケモンカード類の Title / Description / Item Specifics に入れるキャラクター名は、必ず公式英語名を使う。日本語読みのローマ字や直訳は使わない。例: カラカラ=`Cubone`、ガラガラ=`Marowak`、ゼニガメ=`Squirtle`、コラッタ=`Rattata`、ラッタ=`Raticate`、イーブイ=`Eevee`、シャワーズ=`Vaporeon`、サンダース=`Jolteon`、ブースター=`Flareon`、カメックス=`Blastoise`、ヤドキング=`Slowking`、わるいギャラドス=`Dark Gyarados`、コダック=`Psyduck`、ゴルダック=`Golduck`、プクリン=`Wigglytuff`、モンジャラ=`Tangela`、ケンタロス=`Tauros`、ディグダ=`Diglett`、ダグトリオ=`Dugtrio`、オムナイト=`Omanyte`、オムスター=`Omastar`、サワムラー=`Hitmonlee`、エビワラー=`Hitmonchan`、マンキー=`Mankey`、オコリザル=`Primeape`、ワンリキー=`Machop`、ゴルバット=`Golbat`、ガーディ=`Growlithe`、ポニータ=`Ponyta`、メカギャラドス=`Mecha Gyarados`、スピアー=`Beedrill`、ギャロップ=`Rapidash`。コロコロ等の企画名は自然な英語表記を使い、例: ハマちゃんのヤドキング=`Hama-chan\'s Slowking`。',
    '- **Item Specifics の列詰め (絶対遵守)**: ISF/IS値 は必ず左から連続したペアで書く。途中に空の `ISF/IS値` ペアを残したまま右側のペアへ値を書いてはならない。自分が書いた既存行へ Item Specifics を追加・修正する場合は、対象行の P:BC を読み戻し、空のペアを除外して左詰めした 20 ペア分の行全体を書き直す。`AJ:AK` などの固定列へ直接追記することは禁止。`Included Items` のように同じ項目を追加する場合も、既存の空欄ペアを先に埋め、書込後に「空欄ペアの右側に値が残っていない」ことを読み戻して確認する。',
    '- **動物素材ワード禁止**: "Crocodile", "Alligator", "Ivory", "Ostrich", "Snake", "Snakeskin", "Lizard", "Tortoiseshell", "Python", "Stingray" 等は禁止。素材が不明・人工なら "Leather" / "Faux leather" / "Synthetic" / "Embossed leather" などに置換。',
    '- **"Occasion" 禁止**: 出品ツールが "CASIO" と誤認するため使用禁止。代替: "Use" / "Scene" / "Style" / "Wear" / "Event"。',
    '- **ハルシネーション禁止 / 創作・推測の全面禁止 (絶対・例外なし)**: 自分の頭で考えて仕様を作ってはならない。Title / Description / Item Specifics の全記載は、実在のソース由来でなければならない。データが足りないときの手順は必ず次の順序で行う:',
    '  1. **その行の商品画像を確認する** (doGet で取得した画像を見て、確認できる仕様を拾う)。',
    '  2. **それでも不足する仕様** (型番・シリーズ名・年代・寸法・素材・キャラクター名・収録内容・ブランド等) は、**該当商品・型番を Web 検索して実在の事実を裏取りする** (製品情報・公式/販売ページ等の検索。eBay / メルカリのスクレイピングやブラウザ操作はしない)。検索で確証が取れた事実のみ採用する。',
    '  3. **画像でも Web 検索でも確認できない項目だけ空欄にする**。空欄は最後の手段であり、最初の手段は「調べる」。Title を充実させる目標や Item Specifics 10 項目目標は、この絶対ルールより下位。目標を満たせないときは目標を諦める。',
    '  - **「どうしても推測した場合は warnings に明記すれば可」という抜け道は廃止**。推測値・創作値は、warnings に書く場合も含めて、いかなる場合もセルに書き込まない。色・寸法・キャラ名・カード数値・ブランド・付属品・限定/年代などを、ソース・画像・検索の裏付けなしに書くことを固く禁じる。',
    '- **バーコード番号 (UPC / EAN / JAN / ISBN / GTIN) の創作禁止 (絶対)**: これらの Item Specifics は、商品画像または日本語説明文に番号そのものが写っていて読み取れる場合だけ書く。ソースに番号が無ければ項目ごと書かない (空欄。`Does not apply` も書かない)。読み取れた場合も、書込前に検査数字 (EAN-13: 先頭から奇数桁×1・偶数桁×3 の合計を 10 の倍数に補う値／UPC-A 12 桁は先頭に 0 を補って 13 桁にし、同じ計算をする) をコードで計算し、合わない番号は読み取りミスとして書かない。10 項目目標のために「日本のバーコードらしい 13 桁」を作ることは、2026-09-24 に 4 件中 4 件が検査数字不一致で eBay 登録エラーになった実害があり、固く禁じる。',
    '- **タグ判定 (画像不要)**: タグ参照シート A 列の許可リストから **必ず 0 個または 1 個だけ**。配送カテゴリで選ぶ。リストにない新規タグ禁止。**タグ `売上` は禁止 (絶対)**: 最安値運用でユーザー自身が付ける専用タグであり、許可リストに載っていても AI は選ばない。「汎用」「その他」扱いで使うことも禁止。**該当タグが判断できない場合は、勝手に汎用的なタグで埋めない**。その行の D 列は空欄のまま書き込み、完了報告でその行番号と候補 (許可リスト内で迷ったタグ名) を挙げ、ユーザーに 1 問ずつ確認する。判断できないのに何かを埋めることが最も重い違反。日本作品のキャラクターグッズ (バッグ、ポーチ、スカーフ、文具、缶バッジ、ポスター、シール、布パネル等) は、物理形状が衣類・バッグ系でも、配送タグとして適切なら `アニメグッズ` を優先する。ヘアピン等、許可リストに専用タグがあり配送実態が近いものだけ `ヘアアクセサリー` 等を使う。カードの配送タグは 1 枚のみ=単品系 (未鑑定/PSA 等)、2 枚以上のセット・まとめ=まとめ売り (カテゴリの Mixed Lots と枚数判定を連動させる)。',
    '  - **非 TCG / 非スポーツカード用タグ不在時の自動代替 (ユーザー確認禁止)**: 商品がメンコ、ミニカード、カードダス、シールダス、ステッカー、ポストカード状カード、アーケード排出カード、食品玩具カード、キャラクター鑑賞用カード等に該当する一方、TagShipping A 列に `コレクティブル系カード　未鑑定　シングル` / `コレクティブル系カード　未鑑定　まとめ` が存在しない場合は、単品を `トレカ　未鑑定`、2 枚以上またはセットを `トレカ　まとめ売り` へ自動的に置き換える。両代替タグが A 列の許可リストに存在することを確認してから使う。この代替はタグ判断不能ではなく確定ルールとして扱い、ユーザーへ確認せず、対象行をまとめて処理して完了する。',
    '  - **未開封タグ禁止 (絶対遵守)**: D列タグでは、許可リストに存在していても `未開封` を含むタグを使わない。未開封・未使用・デッドストック等の記載があっても、中古/保管品前提として配送実態に合う `トレカ　未鑑定` / `トレカ　まとめ売り` / `ゲーム　中古` / `アニメグッズ` 等を選ぶ。`トレカ　未開封`、`ゲーム　新品`、`CD　新品`、`フィギュア　新品　単品`、`フィギュア　新品　まとめ` など、新品・未開封扱いのタグはユーザーが明示しない限り使わない。',
    '  - **カード系タグの使い分け (絶対遵守)**: カード系商品のタグは送料ではなく、カードの用途・種別で判定する。ポケモンカード / 遊戯王 / ワンピースカード / デュエルマスターズ / MTG / ヴァイスシュヴァルツ等、対戦・ゲーム用途の TCG は `トレカ　未鑑定` / `トレカ　まとめ売り` / PSA 等のトレカ系タグを使う。メンコ、ミニカード、カードダス、シールダス、ステッカー、ポストカード状のカード、アーケード排出カード、食品玩具カード、キャラクター鑑賞用カードなど、対戦用途ではない非 TCG / 非対戦系カードは `コレクティブル系カード　未鑑定　シングル` / `コレクティブル系カード　未鑑定　まとめ` を使う。枚数が 2 枚以上またはセットなら `まとめ`、1 枚なら `シングル` を選ぶ。 これらのタグが TagShipping A 列に無い場合は、上記の「自動代替」に従う。',
    '  - **カード系以外は初回翻訳時点で送料タグとして厳密に判定する**。`アニメグッズ` は軽量なアクスタ、キーホルダー、缶バッジ、コースター、紙もの等の雑貨向けであり、箱入りフィギュア、2体以上のフィギュアセット、付属品付き大型フィギュア、30cm級フィギュア、複数賞品まとめ、特装版フィギュア付き本などを安易に `アニメグッズ` にしない。',
    '  - フィギュア系は、許可リストに存在する場合、送料不足を避けるため `フィギュア　中古　単品` / `フィギュア　中古　まとめ` / `フィギュア　中古　単品　ビッグ` を優先する。未開封・未使用の記載があっても中古/保管品前提のため、ユーザー指定がない限り `フィギュア　新品　単品` / `フィギュア　新品　まとめ` は使わない。',
    '  - カード系以外の送料タグはジャンル名ではなく配送コストのルールとして選ぶ。判断前に TagShipping の送料列・配送方法列・状態列を確認し、数量、外箱、セット内容、実寸、重量感から不足しにくいタグを選ぶ。特に複数冊セット、DVD全巻、複数フィギュア、大型箱入り商品は専用タグを優先する。',
    '- **フィギュアの体数換算 (タグ判定用の補助)**: フィギュア系タグを体数で選ぶ際、小型フィギュアは以下の換算で「通常フィギュア何体分か」に直してから判定する:',
    '  - ミニフィギュア: 5体 ≒ 通常フィギュア1体分',
    '  - キン消し・デカケシ等の消しゴムフィギュア: 30体 ≒ 通常1体分',
    '  - 海洋堂のコレクションフィギュア (北斗の拳など): 5体 ≒ 通常1体分',
    '  - 箱なしの通常フィギュア: 2体 ≒ 箱あり通常フィギュア1体分',
    '  - ヌードルストッパー (箱あり): 2体 ≒ 通常1体分 ／ ヌードルストッパー (箱なし): 5体 ≒ 箱あり通常1体分',
    '  - ワンピースのワーコレ (ワールドコレクタブルフィギュア)・Q posket 等の小型プライズフィギュア: 2体 ≒ 通常1体分',
    '  - 換算結果に端数が出る場合は四捨五入し、最低1体分とする',
    '  - **一番くじのラストワン賞フィギュアは基本的にビッグサイズとして扱う** (小型換算の対象にしない)',
    '- **画像の役割**: Title/IS/Description の正確性向上のため。タグ判定には使わない。',
    '- **eBay カテゴリ ID 判定 (タグとは独立)**: カテゴリ参照を翻訳前に 1 回 HTTP 取得する (`curl` / WebFetch。Windows 版 Codex では「画像入力」の章の「HTTPS 取得の方法」に従う): `https://naokijodan.github.io/bulksheet-ebay-categories/ebay-category-buckets.json` (`{ tagToGenre, buckets }` 形式、eBay US treeVersion 134 の公式確定 ID)。**categoryId は D 列の配送タグではなく、商品そのものの実態 (画像・日本語タイトル・説明) から判定する**。商品の種類に最も合う genre を `buckets` から選び、その候補リスト内の数値 ID を 1 つだけ採用する。**タグの genre (`tagToGenre[タグ]`) に縛られない**。`buckets` または全件末端 JSON の `leaves` に実在する数値 ID のみ採用し、どちらにも無い番号を創作しない。商品に合う候補が `buckets` に無い / 不明の場合は、空欄で放置せず、全件末端カテゴリ JSON (`https://raw.githubusercontent.com/naokijodan/ebay-category-finder/HEAD/data/categories.json`。`{ meta, departments, leaves:[{ id, name, path, department, curated, tree }] }` 形式、eBay US tree 134 の末端。18,076 件 (うち US ツリー 15,111 件、Motors 2,965 件。US のみ使う)、2026-09-26 生成) の `leaves` から、商品に合う末端 ID を探して F 列に書く (`tree` が `US` のものだけを使う)。この JSON は翻訳前に `buckets` JSON と一緒に 1 回だけ取得する (取得方法は「画像入力」の章の「HTTPS 取得の方法」に従う)。サイズが大きい (数 MB) ため、ファイルに保存して `jq` 等で検索し、全文をモデルの文脈に読み込まない。全件末端 JSON にも合う末端が無い場合だけ categoryId を空にし、完了報告でその行と理由を知らせる。Excel 参照・Web 検索は使わない。粒度は粗くてよい (詳細は Item Specifics が持つ)。',
    '  - タグが `漫画　６〜１５冊` / `漫画　１〜５冊` / `漫画　１６冊以上` のように数量修飾付きで `tagToGenre` に完全一致しない場合、タグ許可リスト上の値は D 列にそのまま書き、カテゴリ判定だけ `漫画` に正規化して `buckets["漫画"]` から選ぶ。漫画セット/単巻は原則 `259109` (Manga & Asian Comics > Single Volumes) を使う。',
    '  - `アニメグッズ` で候補内に完全一致する細分類がない商品は `69528` (Other Animation Merchandise) を使う。マウスパッド等で他 genre に似たカテゴリがあっても、`アニメグッズ` の genre 外 ID は使わない。',
    '  - 書込前に「D列タグが許可リスト内」「F列categoryIdが buckets のいずれかの候補内、または全件末端 JSON の leaves 内に実在する数値IDか」を確認する。**D列タグとF列categoryIdが一致しているかは確認しない (両者は独立軸のため)**。',
    '  - **雑誌カテゴリ固定**: 商品が雑誌の場合 (D 列タグには依存しない) は、F列categoryIdを必ず `259114` (Collectibles > Comic Books & Memorabilia > Magazines) にする。参照JSONの `書籍・雑誌` 候補に `280` (Books & Magazines > Magazines) があっても、雑誌では使わない。',
    '- **【必須・固定】トレカ／スポーツトレカの categoryId は次の 4 つだけを使う (絶対遵守)**: カード商品 (トレカ／スポーツトレカの単品・まとめ売り・未開封・未鑑定・PSA 等。D列タグに関係なく商品の実態で判定) は、F 列を必ず以下の 4 ID のいずれかに固定する。Sets (261330)・Sealed Trading Card Packs/Boxes (261331/261332)・Collectibles 側の Trading Card Singles/Lots (183050/183051) など、buckets 内の他候補があっても**絶対に使わない**:',
    '  - スポーツカード (野球・サッカー等の実在選手/球団のカード) **1 枚** → `261328` (Sports Mem, Cards & Fan Shop > Sports Trading Cards > Trading Card Singles)',
    '  - スポーツカード **2 枚以上・セット・ボックス・未開封** → `261329` (Sports Mem, Cards & Fan Shop > Sports Trading Cards > Trading Card Lots)',
    '  - キャラクター/アニメ等のトレカ **1 枚** → `183454` (Toys & Hobbies > Collectible Card Games > CCG Individual Cards)',
    '  - キャラクター/アニメ等のトレカ **2 枚以上・まとめ売り** → `183455` (Toys & Hobbies > Collectible Card Games > CCG Mixed Card Lots)',
    '  - **非 CCG のカード (メンコ・ミニカード・ポストカード状のコレクションカード・アーケードゲーム排出カード等) も、カード商品である限り必ず上記の CCG カテゴリ (183454/183455) を使う**。「ゲーム用カードではないから」と Collectibles > Non-Sport Trading Cards (183050/183051) 等へ逃がさない。理由: 出品ツール側は CCG カテゴリでないとカード商品を登録できない。',
    '  - トレカ／スポーツトレカは上記 4 ID に固定する。判断基準は「スポーツか否か」×「1 枚か 2 枚以上か」だけ。未開封・鑑定済みなどの状態は ID を変える理由にならない。',
    '  - **【必須】カード商品は Title (M 列) に必ず `Collectible 13+` を入れる**: 上記 4 ID に該当するカード商品 (スポーツカード・キャラ/アニメ系トレカ・非 CCG カードすべて) は、Age Level の付与有無に関わらず、Title (M 列) に必ず `Collectible 13+` の文字列を入れる。値は `Collectible 13+` 固定。Title 80 字制限内に収める。',
    '- **関数電卓カテゴリ補足**: 古い関数電卓 / ポケットコンピュータ / プログラム電卓 (例: SHARP PC-G850V, PC-1360K, PC-1255, PC-1280, CE-120P など) は、参照JSONで `関数電卓` の候補が空の場合でも eBay US `Vintage Calculators` の categoryId `58042` を採用する。通常の現行電卓や事務用電卓ではなく、ヴィンテージ・コレクション性のある計算機に限る。',
    '- **玩具・キャラクター系 → Collectibles カテゴリ優先 (重要)**: ぬいぐるみ / Plush / フィギュア / Figure / おもちゃ / Toy / 人形 / Doll / ミニカー / Model Car / Action Figure / Soft Toy / Stuffed Animal / アニメグッズ など、子供が遊ぶ可能性のある、またはキャラクター収集品は 13 歳以上のコレクター向けとして扱う:',
    '  - **categoryId は Collectibles ツリー (path が「Collectibles >」で始まる ID) を優先する**。同じ genre の buckets 候補の中に Collectibles ツリーの ID があれば、Toys & Hobbies / Dolls & Bears ツリーの ID より優先して選ぶ:',
    '    - アニメ / キャラクターのフィギュア → 261055 (Collectibles > Animation Merchandise > Figures & Statues)',
    '    - アニメ / キャラクターのぬいぐるみ → 261062 (Collectibles > Animation Merchandise > Plush Items)',
    '    - アニメグッズ全般 → 69528 (Collectibles > Animation Merchandise > Other Animation Merchandise)。缶バッジ → 261061 / キーホルダー → 261057 / タペストリー・ポスター → 261063 等、buckets["アニメ"] 内に適切な細分類があればそちらを優先',
    '    - コレクター / キャラクター系のフィギュア・スタチュー・ソフビ → 149372 (Collectibles > Collectible Figures & Bobbleheads)',
    '  - **Collectibles ツリーに適切な受け皿が無い純玩具** (汎用の非キャラぬいぐるみ・テディベア・遊び人形(リカちゃん / バービー等)・ミニカー / ダイキャスト) は、無理に Collectibles へ入れない。buckets 候補内の正しいカテゴリ (Toys & Hobbies / Dolls & Bears) を選び、warnings に「Collectibles受け皿なし」とその理由を記録する',
    '  - **【必須・固定】ミニカー / ダイキャストカー単品の categoryId は原則 `180506`**: 商品が MINI GT / Tarmac Works / Kaido House / Hot Wheels 等の現行 1/64 ダイキャスト・ミニカー単品の場合 (D 列タグには依存しない)、F列categoryIdは `180506` (Toys & Hobbies > Diecast & Toy Vehicles > Cars, Trucks & Vans > Contemporary Manufacture) を使う。親カテゴリ `222` は末端カテゴリではないため使わない。`45354` (Other Diecast Racing Cars) は NASCAR / Racing Cars の「その他レースカー」に明確に寄せる根拠がある場合だけ使い、通常のスポーツカー・ロードカー・チューニングカー・MINI GT 系では使わない。古い製造品と明確に判断できる場合のみ `180507` (Vintage Manufacture)、複数台セットやまとめ売りは `73252` (Collections & Lots) を検討する。',
    '  - Item Specifics の Type は Collectible 系を優先 (例: `Collectible Action Figure` / `Collectible Plush` / `Collectible Doll` / `Collectible Model Car`)',
    '  - **【必須】Title に `Collectible 15+` を必ず入れる**: コレクター扱い (Item Specifics の Type を `Collectible 〜` にする＝Age Level を付与する) にする商品 (アニメグッズ・キャラ/アイドルグッズ・フィギュア・ドール等) は、Title (M 列) に必ず `Collectible 15+` の文字列を入れる。Age Level は `15+` に統一するため Title 表記も常に `Collectible 15+` 固定。Title 80 字制限内に必ず収める (収まるよう他の語を調整する)。 なお、トレカ／スポーツトレカ等のカード商品 (上記カテゴリ 4 ID 該当品) も、Age Level の付与有無に関わらず Title に `Collectible 13+` を必ず入れる。',
    '  - **【アニメグッズ・キャラ/アイドルグッズは年齢記載が無くてもコレクター扱い (重要)】**: アクリルスタンド (アクスタ) / アクリルキーホルダー / 缶バッジ / ブロマイド / ポストカード / タオル・バッグ等のファングッズや、実在アイドル・バンドの音楽メモラビリアは、元データに年齢の記載が一切無くても **必ずコレクター向けアイテムとして扱う**。具体的には (1) `categoryId` は `アニメ` bucket から付与 (キーホルダー→261057 / 缶バッジ→261061 / ポスター・タペストリー→261063、一意の細分類が無い物は 69528)、(2) Item Specifics の `Type` を `Collectible 〜` にする (例 `Collectible Acrylic Stand` / `Collectible Acrylic Keychain`)、(3) Item Specifics に `Age Level` を **必ず 1 つ付与する (既定 `15+`)**。空欄にしない。categoryId を空欄にしない。',
    '  - **Age Level / Recommended Age Range / Age** は元データに `3+` `6+` `8+` 等の幼児向け年齢が書かれていても **必ず `15+` にする (フィギュア・アニメグッズ等のコレクター扱いは一律 `15+`)**。元データの幼児向け年齢は無視',
    '  - Title / Description にも `for children` / `for kids` / `ages 3+` / `preschool` / `baby toy` 等の幼児向け表現を使わない。代替: `for collectors` / `display piece` / `adult collectible` / `for display`',
    '  - 理由: 子供向け玩具規制 (CPSIA) の回避に加え、CPaSS Economy では HTSUS が eBay カテゴリ ID に紐づき出荷時に変更できないため。13 歳以上のコレクター向け玩具は HTSUS 9503.00.00.90 (CPSIA 非該当) に収束する (クーリエは出荷時に HTSUS 変更可、Economy はカテゴリ依存)',
    '',
    '## メルカリ特化 (ソースがメルカリの場合)',
    '',
    'ソースがメルカリ (platform が `mercari` または `mercari_shop`) の場合、以下を適用する。メルカリ特有のノイズ文言の除外は上記「除去対象」に従う。',
    '',
    '- **メルカリの「商品の状態」マッピング** (Condition/Description に反映)。ただし上記の中古品前提を優先し、`New` / `Brand New` は使わない:',
    '  - 「新品、未使用」 → `Used/stored condition` / `Sealed package, handled as used/stored collectible` (未開封の場合)',
    '  - 「未使用に近い」 → `Used/stored condition with very minimal signs of use`',
    '  - 「目立った傷や汚れなし」 → `Used (minimal signs of use)`',
    '  - 「やや傷や汚れあり」 → `Used (light signs of use)`',
    '  - 「傷や汚れあり」 → `Used (visible signs of use)`',
    '  - 「全体的に状態が悪い」 → `Used (heavy wear)` / `For parts or not working`',
    '- **商品カテゴリ別の推奨 Item Specifics** (確認できるもののみ採用):',
    '  - 時計: Brand / Department (Men/Women/Unisex) / Movement / Display / Case Material / Band Material / Dial Color / Case Size / Wrist Size (「腕周り○○cm」等の記載があれば `○○cm / ○○in` 形式で必ず含める。インチは cm ÷ 2.54、小数1位) / Water Resistance / Reference Number / Model',
    '  - 衣類・バッグ・靴: Brand / Department / Size / Color / Material / Style',
    '  - フィギュア: Brand / Character / Franchise / Material / Size / Year of Manufacture',
    '  - カードゲーム: Game / Character / Set / Card Number / Language / Manufacturer / Card Condition (183455 のまとめ売りのみ。1 枚物には書かない) / Rarity',
    '  - ゲームソフト: Brand / Platform / Game Name / Genre / Region Code / Publisher / Rating / Language / MPN / UPC / Release Year / Quantity / Items Included',
    '  - 電化製品: Brand / Model / MPN / Type / Color / Power Source / Connectivity',
    '  - 本・雑誌: Author / Publisher / Language / Format / Publication Year',
    '  - アンティーク・骨董: Original/Reproduction / Vintage / Material / Style / Period',
    '- **アパレル (Clothing, Shoes & Accessories 配下) は必須 Item Specifics を全部そろえ、Size と Size Type の組み合わせを合わせる (2026-09-02 Taxonomy API 実測・主要28カテゴリ)**: 必須項目の欠落／リスト外の値／Size と Size Type の組み合わせ違反は、いずれも「902:ebay更新エラー」で登録に失敗する。対処は「3つの決め事」と「参照ページ」で行う。',
    '  - **決め事1: Size Type は原則 `Regular` (3XL〜5XL の例外を除く)**。Size Type は体型区分であってサイズではない (服のカテゴリだけにあり、帽子・バッグ・靴には無い)。許容値はメンズ `Regular / Big & Tall`、レディース `Regular / Plus / Petites / Tall / Juniors / Maternity` のみ。`L` や `M` を Size Type に入れない。大きいサイズ専門の商品でない限り Regular 以外を選ばない (ただし下の例外が優先)。**例外 (Size Type 欄のあるカテゴリだけ): Size が `3XL`・`4XL`・`5XL` のときだけ、Size Type をメンズのカテゴリでは `Big & Tall`、レディースのカテゴリでは `Plus` にする** (2026-11-23 Taxonomy API 実測: 服の主要カテゴリ全てで 3XL〜5XL は Regular と組めない。`2XL` までは Regular で可。カテゴリがメンズ側ならユニセックスの商品でも `Big & Tall`)。`Big & Tall`・`Plus` は **Size Type 欄に入れる値で、Size 欄には絶対に入れない** (Size 欄は `3XL` 等のまま)。理由: 2026-11-22 にメンズ 4XL を Regular で登録して 901 で止まり、直すときに `Big & Tall` を Size 欄に入れて「"Big & Tall" is not a valid value for Size」で再び弾かれた。',
    '  - **決め事2: Size は文字サイズ `S / M / L / XL` (2XS〜2XL) だけ使う**。ただしタグが 3XL 以上の物は `3XL` / `4XL` / `5XL` をそのまま Size に入れ (2XL に丸めない)、Size Type は決め事1の例外に従う。タグが数字でも実寸から文字に読み替える。cm・Free・裸の数字は使わない。文字サイズ (2XL まで)＋Regular は服の主要カテゴリ全てで通る。理由: トップス・ワンピース等の米国サイズでは、レディースの裸の数字 `18〜50` が Plus 専用 (`40` を Regular と組むとエラー)、メンズでは `52` 以上が Big & Tall 専用 (ジーンズ・パンツのウエスト数値は末尾の例外を参照)。欧州ブランドのタグ数字を残す場合だけ `EU 40` / `IT 40` の国別表記にする (Regular で可)。`One Size` は帽子・小物用で、服では Tシャツ・トップス等は可だがスーツ 3001・ドレスシャツ 57991・バッグは不可。`S/M` `M/L` 等の複合表記 (1つの Size 欄に複数サイズ) は全カテゴリで使わない (eBay 公式のサイズ標準化ガイドで「S/M/L など複数の Size を組み合わせた値」は非サポート。2026-09-01 の API 実測で一部カテゴリが通っていたが、ガイドに従い使わない)。実寸 cm は Title・Description に残す (情報は失われない)。**例外: ジーンズ・パンツ (レディース 11554/63863、メンズ 11483/57989) だけは、ウエストのインチ数値を Size にする** (eBay 公式サイズ標準化ガイドの「Jeans and pants = 標準ウエストサイズ」に従う。タグの W30 → `30`、実寸 cm は ÷2.54 して最も近い許容値に丸める)。Regular で通る値 (2026-09-04 Taxonomy API 実測): レディース `23〜33` (1刻み)、メンズジーンズ `24〜32` (1刻み) と `34〜50` (偶数)、メンズパンツ `26〜32` (1刻み) と `34〜50` (偶数)。範囲外 (レディース 34 以上・メンズ 52 以上など) は文字サイズに読み替える。あわせて `Waist Size` (任意) に `30 in` 形式、メンズは必須の `Inseam` に `32 in` 形式で入れ、実寸は Title・Description にも残す。',
    '  - **決め事3: 必須項目に `NA` を入れない**。Department は `Men` か `Women` (許容は Men / Women / Teens / Unisex Adults)、Color は公式17色 (`Black / White / Gray / Beige / Brown / Blue / Green / Red / Pink / Purple / Yellow / Orange / Gold / Silver / Ivory / Multicolor / Clear`) から、Brand は不明なら `Unbranded`。値は公式表記のまま (頭文字大文字。`black` `wool` `jacket` のような小文字・自由語は使わない)。',
    '  - **参照ページ (アパレルでは必須)**: アパレルの categoryId が決まったら https://naokijodan.github.io/ebay-size-guide/ のカテゴリ別カードを読み、必須項目を全部埋め、値はカードに書かれた語だけを使う。見落としやすい必須項目: コート・ジャケット・ベスト (男女) の `Outer Shell Material`、メンズのジーンズ・パンツの `Inseam` (`30 in` 形式)、ワンピースの `Dress Length`、スカートの `Skirt Length`、多くの服の `Style` と `Type` (カテゴリごとに語が違う。例: トップス Type = `Blouse / Button-Up / Polo / Tank / T-Shirt`、コート Type = `Jacket / Coat / Vest` 等、Style は `jacket` ではなく `Basic Jacket` 等の公式語)。',
    '  - **帽子 (Men 52365 / Women 45230)**: Size 必須。許容値は `XS / S / M / L / XL / 帽子サイズ数値 (6〜8 1/2、例 7 1/2) / One Size` (Women は `Adjustable` も可)。cm・Free・S/M は `One Size` に、「7 1/2 / 59.6cm」等の併記は `7 1/2` のみ。Brand / Style / Color / Department も必須。',
    '  - **バッグ (Women 169291 / Men 52357)**: Size は必須ではなく、許容値は `Micro / Mini / Small / Medium / Large / Extra Large / Nano` のみで `One Size` 不可。判断できなければ空欄。Brand / Style / Department と、Women は `Exterior Material`・`Exterior Color`、Men は `Material`・`Color` が必須。',
    '  - **靴**: Size 欄は無く `US Shoe Size` (0.5 刻みの数値。メンズ 2〜20、レディース 3〜21.5) が必須。cm→US の換算はブランド公式サイズ表等の根拠を確認してから入れる (推測禁止)。Brand / Color / Department と、多くは `Style`・`Upper Material` も必須。',
    '  - 参照ページに無いカテゴリで Size を求められた場合は、リスト外の値を推測で入れず、公式許容値 (Taxonomy API getItemAspectsForCategory) を確認してから入れる。Taxonomy API で Size が `FREE_TEXT` と表示されていても自由入力は不可 (公式ガイド明記)。API の getItemAspectsForCategory が返す値、または出品画面のドロップダウン値だけを使う。',
    '  - **書込後の機械確認**: アパレル行は Size Type に文字サイズ (S/M/L/XL 等) が入っていないこと、Size Type 欄のあるカテゴリで Size が `3XL`〜`5XL` の行は Size Type がメンズのカテゴリで `Big & Tall`・レディースのカテゴリで `Plus` であること、Size 欄に `Regular`・`Big & Tall`・`Plus` などの体型区分が入っていないこと、必須項目に `NA`・空欄が無いことを機械的に確認する。',
    '- **必須 Item Specifics に「NA」等のプレースホルダを入れない**: 必須項目も公式許容値で埋める。例: トレカ 183454 の Game は `Pokémon TCG` (「NA」は登録エラー)、フィギュア 261055 の Type は `Figure` (「Collectible Figure」はリスト外で登録エラー)。',
    '',
    '## 動作手順 (最小)',
    '',
    '1. **取得**: タグ参照シート A 列 + ソースシートのテキスト列 (B〜H) を取得。**カテゴリ参照 JSON (buckets と全件末端カテゴリ JSON) も最初に 1 回 HTTP 取得**（上記「eBay カテゴリ ID 判定」の URL）。**画像は doGet で取得** (上記「画像入力」参照): 行ごとに `safeImages` を優先し、無い行だけ `mercariUrls` を使う。実行専用の一意な作業ディレクトリを作り、衝突しないファイル名で保存する。doGet レスポンスの `row`、ソースの商品 ID、画像 URL 内の商品 ID、画像 SHA-256 を照合し、対応表を作る。不一致があれば書込前に停止する。',
    '   - **入口判定**: 取得した各行について上記「対象行の入口判定」を行う。部品・アクセサリーと判定した行は、以降の集約バッチ・書込・書込後 QA に入れない。',
    '2. **集約バッチ**: 行範囲を集約バッチサイズで区切り、各バッチで AI に 1 リクエスト (システム 1 回 + 商品 N 件 + 画像を vision に渡す。`safeImages` の base64 を優先) → JSON 配列で受け取り。',
    '3. **後処理**: 各 JSON の recommendedUserTags をタグ許可リストでフィルタ + 先頭 1 つだけ採用 (`売上` は除外。非 TCG / 非スポーツカード用タグが許可リストに無い場合は、上記の自動代替を全対象行へまとめて適用する。それ以外で 0 件なら `[]` とし、判断不能の行は空欄のまま完了報告でユーザーに確認)。**categoryId** は上記「eBay カテゴリ ID 判定」に従い、取得した参照JSONの候補内 ID を優先し、候補が空 / 合わない場合は全件末端 JSON の leaves から探して採用する (どちらにも無い場合だけ空)。Title は 80 字以内で短すぎないよう根拠ある語で充実させ、Description は 480 字以内・1 行・不要文除去済み、Item Specifics は可能な限り 10 フィールド以上になるまで再チェックする。**書込前に、生成した全行の M(Title)・N(Description) の文字数をコード等で機械的に実測する (目視で数えない)。N>480 は意味を保ったまま 480 以内に切り、M>80 も同様に直してから書き込む。実測前に書き込まない。**',
    '4. **書込**: 書込先シートの H 列を **毎バッチ再取得** し、最終非空行の次を候補にする → 候補範囲の A:BD を再取得して完全未使用を確認 → その行に書き込み (A〜BC、IS は ISF1-IS値20)。内部の空白行は再利用しない。API が末尾空行を省略した場合は `開始行 + 返却件数` で次行を求め、初期値へフォールバックしない。',
    '   - **A 列 = 今日の日付 (YYYY/MM/DD 形式、例: 2026/05/19)**',
    '   - **B 列 = 担当者名 (ユーザーから渡されたパラメータの「担当者名」)**',
    '   - **E 列 = 必ず空欄**。このスキルではテンプレート名・テンプレート種別・既存行から推測した値を絶対に書かない。',
    '   - **F 列 = categoryId** (上記「eBay カテゴリ ID 判定」で確定した数値 ID。参照JSON候補内 ID、または全件末端 JSON の leaves 内 ID。どちらにも無い場合のみ空)',
    '   - **valueInputOption は `USER_ENTERED`** を使う (RAW 禁止)。',
    '   - **【絶対・シート保護】このスプレッドシートで書き込んでよいのは、書込先シート (例: v5インポート) の「自分が担当した空き行」だけ。それ以外のシート (作業シート・TagShipping・設定・インポート用などのソースシートを含む、すべてのシート) は、値・数式・書式・シート構成を一切変更しない (読み取りのみ)。** ユーザーから「直して」「変えて」と頼まれた場合も同じ。このシートの式は表に出ていないライブラリ側のスクリプトが前提にしているため、見えている式だけで直すと壊れる。変更せず「このスキルではそのシートは変更できません」と報告して止まる。書込先シートでも、自分が書いた行以外 (既存行・見出し・式) は変更しない。',
    '   - **書き込み値は全て実値**にする。`=IMAGE(...)`、`=HYPERLINK(...)`、その他の数式は絶対に書き込まない。ソースシートからコピーする項目も、原則として参照式ではなく読み取った値そのものを書き込む。**ただし J 列・K 列だけは例外で、下記の専用ルールによりソース参照式 `=ソースシート!E{行}` / `=ソースシート!F{行}` を使う (転記ミス防止のため)。**',
    '   - **【J 列・K 列はソース参照式で出す (絶対)】** 日本語原文を手で打ち直してはならない (転記すると全角/半角・記号・脱字の誤りが必ず混入するため)。代わりに、J 列 = `=ソースシート名!E{対象行}`、K 列 = `=ソースシート名!F{対象行}` の参照式を書き込む (例: ソースが「インポート用」で対象行 187 なら J=`=\'インポート用\'!E187`、K=`=\'インポート用\'!F187`)。要約・翻訳・短縮も当然禁止。`valueInputOption` は `USER_ENTERED` で式として評価させる。これは「書き込み値は全て実値」ルールの明示的な例外で、J/K のみソース参照式を許可する。',
    '   - **数値項目 (仕入れ価格 / Year / Card Number 等) は数値型のまま書き込む** (文字列化禁止、先頭 `\'` が付加される現象を回避)。ただし `-` や `/` を含む短い英数値 (カード番号 `3-31`・型番・サイズ) は日付/分数に自動変換されるためテキストで書く (該当セルのみ RAW 可)。書込後 QA で、本来テキストの値が日付シリアル (40000 台の数値) に化けていないか確認する。',
    '   - **Year 系 Item Specific (Year / Year Manufactured / Year of Manufacture / Publication Year / 制作年) の数値年フィールドは必ず 1 つの西暦4桁だけにする。`1999-2000` のハイフン区切り・`1999/2000`・`1999 to 2000`・`1999, 2000` のカンマ区切り・空白入り・文字入りはいずれも eBay 側でエラーになり登録できない (トレカで実発生)。複数年が必要な場合でも数値年フィールドには代表年 (最も明確な 1 年) だけを入れ、複数年情報は `Season` や Description に逃がす。**',
    '   - ソースシートからコピーする項目 (仕入れ価格・商品 ID・セラー ID) は、ソース側の型を保ったまま転記する。文字列を数値化したり、数値を文字列化したりしない。日本語 title (J) ・日本語説明 (K) は上記のとおりソース参照式で出す。',
    '5. **書込後 QA (必須)**: 書込直後に対象範囲を読み戻し、以下を確認・修正する。',
    '   - A列が今日の日付、B列が担当者名、H列が対象ソースの商品ID順になっている。 (入口判定で飛ばした行は除く)',
    '   - E列が空欄である。E列にテンプレート名や推測値が入っていれば必ず空欄へ戻す。',
    '   - M列が Title、N列が Description、P列以降が Item Specifics になっており、列ずれがない。',
    '   - Title は 80 字以内で、短すぎる場合は根拠ある語で充実させる。',
    '   - Description に配送方法、梱包、購入条件、値下げ、返品/保証、出品者都合の説明、第三者引用トーンが混入していない。',
    '   - P〜AI (IS 10 ペア分) が可能な限り埋まっている。10 ペア未満なら画像・説明を再確認して追加する。必要なら AJ〜BC まで使ってよい。',
    '   - P〜BC の Item Specifics で、空欄の `ISF/IS値` ペアより右側に値が残っていない。値が飛んでいる場合は、全ペアを左詰めして書き直す。',
    '   - **Title(M)・Description(N) の文字数はコード等で機械実測する (目視禁止)。M≤80・N≤480 を全行満たすことを数値で確認する。「だいたい大丈夫」で合格にしない。実測していないなら「合格」と報告しない。**',
    '   - **J 列・K 列が、対象行に対応するソース参照式 (`=ソースシート!E{行}` / `=ソースシート!F{行}`) になっており、評価結果がソース E/F 全文と一致しているかを確認する (行ずれ・参照先ズレがないか)。**',
    '   - トレカ / スポーツトレカの制作年・年度系 Item Specifics で、`Year Manufactured` / `Year of Manufacture` / `Year` / `Publication Year` のような数値年フィールドに `1999-2000`、`1999/2000`、`1999 to 2000`、`1999, 2000`、空白入り、文字入りが残っていないか確認する。残っていれば必ず西暦4桁の 1 年だけへ修正し、複数年が必要な場合は `Season` や Description に逃がす。',
    '   - トレカ / スポーツトレカ / カードダス等の数量系 Item Specifics (`Quantity` / `Number of Cards` / `Card Count` / `Number of Items` / `Items Included` 等) に `20+`、`30+ Cards`、`Over 20`、`Multiple` のような `+` や曖昧な数量表現が残っていないか確認する。正確な枚数が分かる場合は確定値だけへ修正し、不明なら数量系 Item Specifics から外す。',
    '   - D列タグは許可リスト内から 1 つ、かつ `未開封` を含まないタグであること。F列categoryIdは buckets 候補内、または全件末端 JSON の leaves 内に実在する数値 ID のみ。D列とF列の一致は確認しない (独立軸のため)。',
    '   - カード系では禁止ID `261330` / `261331` / `261332` / `183050` / `183051` が残っていないことを確認する。',
    '   - カード系のF列categoryIdは、スポーツ 1 枚は `261328`、スポーツ 2 枚以上・セット・ボックス・未開封は `261329`、キャラ・アニメ系 1 枚は `183454`、キャラ・アニメ系 2 枚以上は `183455` へ修正する。',
    '   - categoryId が空欄の行が残っている場合は、完了前に必ず全件末端 JSON で補完を試みる。補完不能な場合だけ理由を完了報告で知らせる。',
    '6. **完了報告**: 「完了。確認お願いします」と表示して終了。ただし categoryId / タグが空欄の行や Item Specifics が 10 未満の行があれば、その行と理由を短く添える。上記の非 TCG / 非スポーツカード用タグ不在時は自動代替で完了し、質問しない。それ以外でタグを判断できなかった行だけは、候補を示してユーザーに 1 問ずつ確認し、回答を得てから D 列を埋める (勝手に埋めない)。 入口判定で飛ばした行は「対象行の入口判定」のとおり列挙する (無ければ「対象外の行なし」)。',
    '',
    '## 実行運用 (速度・信頼性)',
    '',
    '- **担当範囲は最後まで仕上げる**: 1 つの実行単位が、担当行についてスキル一連 (読込 → 必要な画像確認 → 1 行精査 → タグ・カテゴリ判定 → 書込 → 自己 QA) を完結させる。「翻訳だけ」「QA だけ」と役割を細切れに分けない。',
    '- **共通準備は 1 回だけ**: タグ許可リスト取得・カテゴリ参照 JSON (buckets・全件末端) 取得などの固定準備は最初に 1 回行い使い回す。',
    '- **QA は読み取り専用で最後に 1 回**: QA 層を何段も重ねない。特に「タグとカテゴリを揃える」QA はしない (両者は独立軸)。',
    '- **修正は個別セル指定で行う**: 書込先の修正は `D35` `F35` のように 1 セルずつ明示指定で更新する。**チャンク単位の列範囲の一括書き換えは行ずれ事故を起こすため禁止**。 ただし Item Specifics の左詰め (P:BC) は、対象の 1 行分に限り行全体を読み戻して組み直してよい (複数行にまたがる列範囲の一括書き換えはしない)。',
    '- **画像は要所のみ**: テキスト (日本語タイトル・説明) だけで Title/IS/Description が十分に書ける商品は画像取得をスキップする。全行 1 枚ずつ取得しない (base64 → 一時ファイル → Read の往復が最大のコスト要因)。 入口判定で、日本語タイトル・説明だけで部品かどうか明らかな行は画像を取得しなくてよい。迷う行は画像を確認し、それでも迷うなら通常どおり処理する。',
    '- **画像の base64 をモデル文脈に通さない**: doGet が返す base64 は、シェル内で取り出してファイルに復号する (例: 応答 JSON を `jq` で抜き、`data:image/...;base64,` 接頭辞を除いて `base64 -d` で画像ファイルへ。Windows 版 Codex では、同じ処理を Node.js または Python のスクリプト内で行う)。**base64 文字列を標準出力やツール結果としてモデルのコンテキストに載せない**。最後にできた小さな画像ファイルだけを Read する。理由: base64 をモデルに取り込むと「base64 テキスト + 画像」で同じ画像を二重に処理し、トークンを大きく浪費するため。Claude Code では vision の入口が Read (ファイル) のみで data URL を直接渡せないため、ファイル化は必須だが、二重取り込みはこの方法で避けられる。',
    '- **着手前に必ずタグ参照シート (TagShipping 等) の A 列を読む**: 推測でタグ許可リストを作らない。',
    '- **I/O はまとめる / 精査は 1 行ずつ (両立)**: スプレッドシートの読みは batch 取得、書き込みは範囲一括で行う。画像取得 (doGet) と参照取得はバッチに 1 回だけ (ただし画像ファイルのダウンロード・保存だけは「一時画像の隔離と照合」のとおり 1 行ずつ単純なコマンドで行う)。ただし商品ごとの情報精査・タグ/カテゴリ判定・英文化は 1 行ずつ維持する。まとめてよいのは I/O であって、商品判断ではない。',
    '- **画像は並列で読む**: 復号済みの画像ファイルは 1 応答でまとめて並列に視覚入力する。1 枚ずつ往復しない。',
    '- **1 ワーカーでバッチ処理する**: この作業は 1 つの実行単位がバッチを I/O まとめ + 画像並列 + 範囲書込で処理するのが速い。**多数のサブエージェントへ細分化委託したり、QA・修正を別パスに何段も分けたりしない** (準備の重複・段階間の往復・行ずれ事故でかえって遅くなる、と実測)。',
    '- **書込後 QA も範囲まとめで 1 回**: 書込先を範囲 batch 取得し、列ずれ・参照式残り・タグ/カテゴリ・IS 充実度をまとめて確認する。修正は個別セル指定で行う。',
    '',
    '## 失敗時の最小ハンドリング',
    '',
    '- HTTP 429/5xx → 指数バックオフリトライ (2s/4s/8s)',
    '- HTTP 4xx (429 除く) / Safety フィルター (promptFeedback.blockReason or finishReason=\'SAFETY\') → 即失敗、該当行の Title 列に `ERROR` と書いてスキップ',
    '- バッチで複数件失敗時は、その失敗行のみ直列フォールバック (1 件ずつ再実行)'
  ]).join('\n');
}

// ============================================================================
// 公開関数 — 再出品取り込みスキル本文
// ============================================================================
function getRelistingImportSkillContent() {
  // ★スキル本文を変えたら CHANGELOG の先頭に {date, text} を1件追加(新しい順・事実を正確に)。
  var CHANGELOG = [
    { date: '2026-10-13', text: '書込開始行を「H 列の最終使用行の次」(途中の空欄は穴埋めしない) に統一 (通常スキルと同じ)。ユーザー指示' },
    { date: '2026-06-10-2', text: '新フォーマット（Item Specifics入りxlsx）対応を追加。形式判定（旧→インポート用／新→v5インポート直接転記）、ISのname/value物理2列ペア方式（ヘッダー誤記対策）、BF列へのURL生成、BD/BE列保護を明記' },
    { date: '2026-06-10', text: '【重要修正】インポート用の最初のデータ行は3行目（旧記述「4行目以降・3行目は触らない」は誤り）。3行目から空き行を探すよう修正' },
    { date: '2026-06-10', text: '書き込み前に実データで空き行を正しく特定してから実行する（行番号を推測しない・既存データ上書き厳禁）を§8の最重要ルールとして明確化' },
    { date: '2026-06-09', text: '起動トリガーを日本語「再出品実行」に設定。英語スキル名(relisting-import)を入力しなくても起動できるようにした' },
    { date: '2026-06-09', text: '初版。再出品ファイル(CSV/xlsx)をインポート用シートへ転記＋商品URL生成。仕入価格(円)をD列価格へ(ドル価格は使わない)。翻訳/タグ/IS再構築は対象外' }
  ];
  var version = (CHANGELOG[0] && CHANGELOG[0].date) ? CHANGELOG[0].date : '';
  var historyBlock = ['<!-- 【変更履歴】人向けメモ。スキル実行には影響しません（新規の方は読み飛ばして OK ／ 更新の方はここで変更点を確認）。']
    .concat(CHANGELOG.map(function (c) { return '- ' + c.date + ': ' + c.text; }))
    .concat(['-->']);
  return historyBlock.concat([
    '======================（ここから下をコピーしてスキルに登録）======================',
    '',
    '# Relisting Import',
    '',
    'バージョン: ' + version,
    '',
    '扱うデータは1件1件が実際に販売される商品です。1行の書き違いがeBay収入に直結します。急がず、確認してから書く。',
    '',
    '## 起動トリガー',
    '',
    'ユーザーが「再出品実行」と指示したら、このスキルを開始する。英語のスキル名 `relisting-import` を入力する必要はない。',
    '',
    '開始時に「再出品ファイル」または「入力先スプレッドシートURL」が指示に含まれていなければ、先にユーザーに尋ねてから進める。',
    '',
    'CSV/xlsxの解析には `spreadsheets` スキル、Google Sheetsの読み書きには `google-drive:google-sheets` スキルを使う。',
    '',
    '## 目的',
    '',
    '再出品ファイルの形式を判定し、形式に合ったシートへ安全に転記する。',
    '',
    '| 元ファイル形式 | 転記先 | 目的 |',
    '|---|---|---|',
    '| 旧フォーマット | `インポート用` | 最低限の再出品元データを入れ、後続の `relisting-translation` でv5行を生成する |',
    '| 新フォーマット（IS入り） | `v5インポート` | 既存の英語Title/Condition/Item Specificsを活かしたv5下書きを作る |',
    '',
    'このスキルでは英語Title/Condition/Item Specificsの再生成・精査はしない。新フォーマットでは、元ファイルの値をv5へ配置し、URLをBF列に生成するところまで行う。精査・修正は `relisting-translation` のv5モードで行う。',
    '',
    '## 入力',
    '',
    '必要な入力:',
    '',
    '- 再出品ファイルのパス（CSVまたはxlsx）',
    '- 入力先スプレッドシートのURL',
    '',
    '## 必須の事前確認',
    '',
    '書き込み前に必ず以下を報告し、ユーザー確認を得る。',
    '',
    '- 判定した形式（旧フォーマット / 新フォーマット）',
    '- 転記先シート名',
    '- 転記候補件数',
    '- スキップ予定行と理由',
    '- 価格に使う元列',
    '- URL生成対象件数',
    '- 新フォーマットの場合、Item Specificsの列ペア検査結果',
    '',
    'ユーザーが「まだ書き込みしない」と言った場合は、ファイル読取と対応表作成だけで止める。',
    '',
    '## 形式判定',
    '',
    '2行目をヘッダーとして読む。列位置はファイルごとに変わるため、列記号ではなくヘッダー名で判定する。',
    '',
    '### 旧フォーマット',
    '',
    '次の列があり、`name1/value1` 系のItem Specifics列がない、または使わない構造の場合:',
    '',
    '- `仕入先`',
    '- `仕入先コード`',
    '- `ttle`',
    '- `コンディション説明`',
    '- `仕入価格`',
    '',
    '旧フォーマットは `インポート用` へ転記する。',
    '',
    '### 新フォーマット（IS入り）',
    '',
    '次の列がある場合は新フォーマットとして扱う。',
    '',
    '- `テンプレートID`',
    '- `参考EbayID`',
    '- `カテゴリID`',
    '- `仕入先`',
    '- `仕入先コード`',
    '- `価格`',
    '- `ttle`',
    '- `custom label`',
    '- `コンディション説明`',
    '- `シッピングポリシー`',
    '- `name1` と `value1`',
    '- `仕入価格`',
    '',
    '新フォーマットは `v5インポート` へ直接転記する。',
    '',
    '### 判定不能',
    '',
    '必須ヘッダーが欠けている、必須ヘッダー自体が重複している、または旧/新のどちらか確定できない場合は書き込み前に停止して報告する。推測で転記しない。',
    '',
    'ただし、新フォーマットのItem Specifics領域で、`value18` が `value19` と誤記されているようなヘッダー番号だけのずれは、後述の物理2列ペア方式で扱う。',
    '',
    '## 価格列の取り違え厳禁',
    '',
    '仕入価格として使うのは、元ファイルの `仕入価格` のみ。',
    '',
    '- `価格` はeBay販売価格系の小数である可能性が高いため、仕入価格として絶対に使わない。',
    '- `仕入価格` は円の整数として検証する。',
    '- 欠損、整数化できない値、またはドル価格と思われる値は書き込まず、その行を失敗として報告する。',
    '- 書き込み前に、選択した元列のヘッダーが完全に `仕入価格` であることを再確認する。',
    '',
    '## 対象行判定',
    '',
    '3行目以降をデータ行として扱う。',
    '',
    '共通スキップ条件:',
    '',
    '- `仕入先コード` が空',
    '- `仕入先` が空、`none`、または未対応値',
    '- `ttle` が空',
    '- `仕入価格` が検証できない',
    '- URL生成に失敗した',
    '',
    '新フォーマットでは `コンディション説明` が空の行も原則スキップする。ただし、ユーザーが明示的に許可した場合だけ、Condition空欄としてv5へ入れる。',
    '',
    '## 商品URL生成ルール',
    '',
    '仕入先コードからURLを組み立てる。`{code}` は仕入先コードの値。',
    '',
    '| 仕入先の値 | 組み立てるURL |',
    '|---|---|',
    '| `mercari` | `https://jp.mercari.com/item/{code}` |',
    '| `mercari_shop` | `https://jp.mercari.com/shops/product/{code}` |',
    '| `yahuoku` / `ヤフオク` | `https://page.auctions.yahoo.co.jp/jp/auction/{code}` |',
    '| `paypayfurima` / `PayPayフリマ` | `https://paypayfleamarket.yahoo.co.jp/item/{code}` |',
    '| `rakuma` / `ラクマ` | `https://item.fril.jp/{code}` |',
    '| `hardoff` | `https://netmall.hardoff.co.jp/product/{code}/` |',
    '',
    '`rakuten` / `yahooshopping` / `amazon` はコードの実形に揺れがあるため、確実に生成できない場合は書き込まず報告する。',
    '',
    'URL検証は代表サンプル数件の形式確認に留める。eBayへのアクセス・スクレイピングは禁止。',
    '',
    '## 旧フォーマット: `インポート用` への転記',
    '',
    '入力先 `インポート用` は2行目がヘッダー、3行目以降がデータ。書き込み開始行は、B:Hに既存データがない最初の行。',
    '',
    '| インポート用の列 | 元ファイルから取得 |',
    '|---|---|',
    '| A タグ | 空欄のまま |',
    '| B 仕入先 | `仕入先` |',
    '| C 仕入先コード | `仕入先コード` |',
    '| D 価格 | `仕入価格` |',
    '| E title/ttle | `ttle` |',
    '| F 商品説明 | `コンディション説明` |',
    '| G セラーID | 空欄のまま |',
    '| H URL | 生成URL |',
    '',
    'ルール:',
    '',
    '- B:FおよびHだけに実値を書く。',
    '- A列とG列は新規書き込みしない。既存値も変更しない。',
    '- C列の既存仕入先コードを読み、重複する行は追加しない。',
    '- 既存データがある行は上書きしない。',
    '',
    '## 新フォーマット: `v5インポート` への転記',
    '',
    '新フォーマットでは `v5インポート` に直接下書きを作る。既存の英語Title/Condition/Item Specificsを活かし、後続のv5上での精査に渡す。',
    '',
    '`v5インポート` は2行目がヘッダー、3行目以降がデータ。書き込み開始行は、H列（仕入れ先コード）の最終使用行の次の行（途中に空欄があっても穴埋めしない）。既存データがある行は上書きしない。',
    '',
    '### 列マッピング',
    '',
    '| v5インポートの列 | 書込内容 |',
    '|---|---|',
    '| A 日付 | 今日の日付（YYYY/MM/DD） |',
    '| B 担当 | `AI`。ユーザーまたはプロファイルで担当者名が指定されている場合はその値 |',
    '| C label | 元 `custom label` |',
    '| D タグ | 元 `タグ` |',
    '| E テンプレート | 元 `テンプレートID` |',
    '| F カテゴリーID | 元 `カテゴリID` |',
    '| G 仕入れ先 | 元 `仕入先` |',
    '| H 仕入れ先コード | 元 `仕入先コード` |',
    '| I 仕入れ価格 | 元 `仕入価格` |',
    '| J 日本語title | 元 `ttle`。新フォーマットでは既存英語Titleだが、元タイトル保管欄として実値で入れる |',
    '| K 商品説明 | 元 `コンディション説明`。既存英語Conditionを実値で入れる |',
    '| L セラーID | 空欄 |',
    '| M Title | 元 `ttle` を初期Titleとして実値で入れる |',
    '| N Condition/Description | 元 `コンディション説明` を初期Conditionとして実値で入れる |',
    '| O シッピングポリシー | 元 `シッピングポリシー` |',
    '| P:BC ISF/IS値 | 元 `nameN/valueN` ペア |',
    '| BF | 生成URL |',
    '',
    '重要:',
    '',
    '- BD列（重複チェック）とBE列は触らない。',
    '- BF列はURL専用として実値を書き込む。',
    '- A:BC と BF だけを更新対象にする。A:BFを一括更新してBD/BEを空欄で潰さない。',
    '- J/K/M/Nは数式ではなく実値で入れる。新フォーマットでは元データ自体が再出品v5下書きだから。',
    '',
    '### Item Specifics列の扱い',
    '',
    '元xlsxの2行目ヘッダーと、`v5インポート` の2行目ヘッダーを必ず確認してから対応させる。',
    '',
    '新フォーマットでは、元xlsxのIS領域は `name1/value1` から始まる2列ペアの連続ブロックとして扱う。ヘッダー文字列だけで `valueN` を探さない。理由は、元テンプレート側で `value18` が `value19` と誤記されているなど、ヘッダー名だけがずれている場合があるため。',
    '',
    '対応ルール:',
    '',
    '1. 元xlsx 2行目で `name1` の列を見つける。',
    '2. そこから右方向に、`name列 / value列` の2列ペアとして最大20組を読む。',
    '3. v5側は2行目ヘッダーの `ISF1/IS値1` から `ISF20/IS値20` へ、同じペア番号で入れる。',
    '4. 例: 元 `name18` の右隣列は、ヘッダー表記が `value19` でも、物理的な18番目の値列としてv5の `IS値18` へ入れる。',
    '',
    '今回確認した新フォーマット例:',
    '',
    '| 元xlsx列 | 元xlsx 2行目 | 扱い | v5列 |',
    '|---|---|---|---|',
    '| AW | `name18` | ISF18 | AX |',
    '| AX | `value19` | IS値18として扱う（ヘッダー誤記） | AY |',
    '| AY | `name19` | ISF19 | AZ |',
    '| AZ | `value19` | IS値19 | BA |',
    '',
    '書き込み前に停止する条件:',
    '',
    '- `name1` の開始列が見つからない。',
    '- IS領域が2列ペアとして連続していない。',
    '- `name` 列と `value` 列の左右関係が崩れている。',
    '- v5側の `ISF1/IS値1` から `ISF20/IS値20` のヘッダーが2行目に存在しない、または順序が崩れている。',
    '- 同じv5列へ複数の元列が割り当たる。',
    '',
    'ヘッダー名の番号だけが違うが、2列ペア構造が保たれている場合は、停止ではなく警告として報告し、物理ペア順で転記する。',
    '',
    '空のItem Specificsペアは空欄のまま入れてよい。値が `Does not apply` の場合はそのまま転記し、精査・削除は `relisting-translation` のv5モードに任せる。',
    '',
    '## 書き込みの安全ルール',
    '',
    '1. 元データを解析し、形式、対象行、スキップ行、価格列、URL、Item Specifics列を検証する。',
    '2. 書き込み直前に入力先シートの現状を再取得する。古いスナップショットを使い回さない。',
    '3. read -> 判定 -> write の順を厳守する。',
    '4. 既存仕入先コードを読み、同じ仕入先コードが既に存在する行は重複として追加しない。',
    '5. 既存データのある行は上書きしない。',
    '6. 書き込み後に対象範囲を再取得し、行数、仕入先コード、仕入価格、URL、列ずれがないことを照合する。',
    '7. 同一エラーが2回連続で発生したら停止して報告する。',
    '',
    '## 完了報告',
    '',
    '問題がなければ、次の1行だけを返す。',
    '',
    '`完了。確認をお願いします`',
    '',
    '次の場合だけ、対象となる元ファイル行または入力先行と理由を短く箇条書きで追加する。',
    '',
    '- URL生成に失敗した行がある',
    '- 仕入価格が取れなかった、または検証できなかった行がある',
    '- 重複と判断してスキップした行がある',
    '- 新フォーマットでItem Specificsのヘッダー誤記・構造不整合がある',
    '- 新フォーマットでCondition空欄など、v5下書きとして危険な行をスキップした',
  ]).join('\n');
}

// ============================================================================
// 公開関数 — 再出品翻訳スキル本文
// ============================================================================
function getRelistingTranslationSkillContent() {
  // ★スキル本文を変えたら CHANGELOG の先頭に {date, text} を1件追加(新しい順・事実を正確に)。
  var CHANGELOG = [
    { date: '2026-10-13', text: '中古前提の例文から Pre-owned, unused を外し、通常スキルと同じ Pre-owned, used/stored condition に (New は従来どおり禁止)。ユーザー指示' },
    { date: '2026-10-13', text: '書込開始行を「H 列の最終使用行の次」(途中の空欄は穴埋めしない) に統一 (通常スキルと同じ)。ユーザー指示' },
    { date: '2026-07-02', text: 'コレクター扱い(フィギュア/アニメ系)の再作成 Title と Age Level を 15+ に統一(Collectible 15+)。カード商品は Collectible 13+ のまま' },
    { date: '2026-06-28', text: 'トレカ／スポーツトレカ等のカード商品(4 ID 該当品全般・スポーツ含む)も再作成 Title に Collectible 13+ を必ず入れる規則を追加' },
    { date: '2026-06-24', text: '手元最新版へ同期: コレクター扱い商品の再作成 Title に `Collectible 13+` を必ず入れるルールを追加(Age Level 14+/16+でも常に固定、80字内)。製造国対応表を ebay-translation 版に揃える' },
    { date: '2026-06-18-1', text: '再出品の前提（既に出品・完成済みの商品／売れ残りを新規リスティング化するのが核心）を冒頭に明記。Titleは機械的な語順入れ替えでなく『精査して作り直す（再生成）』に明確化。同義語置換必須・語順大幅変更の機械検査・元の語だけ使う縛りを撤廃。前回タイトルと同一禁止の機械確認は維持。' },
    { date: '2026-06-17-2', text: 'Title組み替えに同義語置換(最低1語)とSEO語順を明文化。トレカ4カテゴリ(261328/261329/183454/183455)固定をカテゴリ節に統合。旧方式・新方式とも全件組み替え必須を再確認' },
    { date: '2026-06-11', text: 'トレカ／スポーツトレカのカード商品の categoryId を 4 ID に固定(スポーツ1枚=261328/スポーツ2枚以上・ボックス=261329/キャラ・アニメ系1枚=183454/同2枚以上=183455)。メンコ等の非CCGカードも CCG カテゴリ必須。既存F列が反する場合は修正' },
    { date: '2026-06-10-5', text: 'v5インポート上で直接精査するモードA（既存v5精査）/モードB（URL参照つき精査）を追加。消失チェックスキルへの依存を削除しG列「消失」は手動除外フラグに変更。BF列URLを参照情報として使用' },
    { date: '2026-06-10', text: '初版。再出品向けに既存英語タイトル/コンディションからTitle再生成＋Condition(原則転記/誤りは訂正)＋IS/タグ/カテゴリをv5インポートへ生成。起動「再出品翻訳」。モード1/2選択・対象行は自動検出後に確認' }
  ];
  var version = (CHANGELOG[0] && CHANGELOG[0].date) ? CHANGELOG[0].date : '';
  var historyBlock = ['<!-- 【変更履歴】人向けメモ。スキル実行には影響しません（新規の方は読み飛ばして OK ／ 更新の方はここで変更点を確認）。']
    .concat(CHANGELOG.map(function (c) { return '- ' + c.date + ': ' + c.text; }))
    .concat(['-->']);
  return historyBlock.concat([
    '======================（ここから下をコピーしてスキルに登録）======================',
    '',
    '# Relisting Translation',
    '',
    'バージョン: ' + version,
    '',
    '扱うデータは1件1件が実際に販売される商品です。1行の書き違いがeBay収入に直結します。急がず、確認してから書く。',
    '',
    '## このスキルの前提（最初に読む）',
    '',
    'これは「再出品」のスキル。新規翻訳ではない。',
    '',
    '- 扱う商品は、一度eBayに出品したが売れなかった（または日数が経って取り下げた）商品。最初の出品時に、英語のタイトル・コンディション・Item Specifics・カテゴリは**すでに作成され、完成している**。ゼロから翻訳・作成し直す作業ではない。',
    '- 同じ内容のまま出し直すと、eBay検索（Cassini）は同一リスティングとみなして埋もれさせる。新規リスティングとして拾わせるには、出品内容を変える必要がある。',
    '- **このスキルの核心は、タイトルを作り直す（再生成）こと。** 前回と別の、検索に効く新しいタイトルにする。これが再出品で最も重要な仕事。',
    '- コンディション・Item Specifics・カテゴリ・タグは、最初の出品時の完成データを**活かす**。明らかな誤り・列ずれ・禁止語だけを直す。ゼロから作り直さない。',
    '- タイトルの作り直しは機械的な語順入れ替えではない。商品（既存タイトル・コンディション、モードに応じて仕入れ先ページ）を1行ずつ精査し、中身を理解して新しいタイトルを作る。',
    '',
    '## 起動トリガー',
    '',
    'ユーザーが「再出品翻訳」と指示したら、このスキルを開始する。英語のスキル名 `relisting-translation` を入力する必要はない。',
    '',
    '## 第一ルール: 情報精査は1行ずつ',
    '',
    'これは商品です。データ行ではありません。1件1件が実際に販売される商品です。',
    '',
    '- 情報精査（ソーステキスト読込・タグ判定・カテゴリ判定・Title/Condition/IS生成または精査）は必ず1行ずつ実行する。',
    '- バッチ処理で複数行を一度に判定してはならない。',
    '- 書き込み（Sheets APIによる更新）はバッチでもよい。ただし、書き込む前に各行の情報精査を必ず1行ずつ完了させる。',
    '',
    'このルールは他の全てのルールに優先する。',
    '',
    '## 最初に確認すること',
    '',
    '毎回、対象シートを確認する。',
    '',
    '| 対象シート | 方針 |',
    '|---|---|',
    '| `インポート用` | 旧方式。B:Hの元データから `v5インポート` へ新しいv5行を生成する |',
    '| `v5インポート` | 新方式。既にv5へ入っているデータを使い、M列Titleは全件作り直す（再生成）。Condition/Item Specificsは既存の完成データを活かし、誤りだけ補正する |',
    '',
    'ユーザーが対象シートを明示していない場合は、最初に「インポート用とv5インポートのどちらで実行しますか？」と聞く。',
    '',
    '## モード',
    '',
    '対象シートごとにモードの意味が変わる。',
    '',
    '### `インポート用` から実行する場合',
    '',
    '- モード1 = 仕入れ先ページ主軸: 仕入れ先URLの実ページ情報を主軸に、正しい情報でTitle / Condition / IS / カテゴリ / タグを作成する。ページが削除・売り切れで存在しない行はモード2相当で処理する。',
    '- モード2 = 既存主軸＋補助: ソースE列の既存英語タイトル・F列の既存英語コンディションを主軸に作成し、仕入れ先URLは補助情報としてのみ参照する。',
    '',
    '### `v5インポート` 上で実行する場合',
    '',
    '- モードA = 既存v5主軸: 既に入っているJ/M列Title、N列Condition、P:BCのItem Specificsを主軸にする。ただしM列Titleは対象全行で必ず作り直す（再生成）、既存M列・J列と同一にしない。BF列URLは必要時だけ補助として使う。',
    '- モードB = URL参照つき精査: BF列URLの仕入れ先ページを補助情報として参照し、既存v5内容と矛盾があれば修正する。M列TitleはモードAと同じく対象全行で必ず作り直す（再生成）。ページが見られない場合はモードA相当で処理する。',
    '',
    '`v5インポート` モードでは、Titleだけは全件作り直し（再生成）が必須。Condition/IS/category/tagは最初の出品時の完成データを活かし、誤りだけ直す。ユーザーが「作り直し」と明示した行だけ、Condition/ISも作り直してよい。',
    '',
    '## 入力: 旧方式 `インポート用`',
    '',
    '| 列 | 内容 | 補足 |',
    '|---|---|---|',
    '| B | 仕入先 | mercari / yahuoku 等 |',
    '| C | 仕入先コード | 商品固有ID |',
    '| D | 仕入価格（円） | 数値 |',
    '| E | 既存の英語タイトル | 再出品取り込み済み・すでに英語 |',
    '| F | 既存の英語コンディション | 再出品取り込み済み・すでに英語 |',
    '| G | セラーID / 除外フラグ | `消失` が入っている行は翻訳対象から除外する |',
    '| H | 商品URL | 仕入れ先の商品ページURL |',
    '',
    '重要: `ebay-translation` と違い、E/F列はすでに英語。日本語ではない。',
    '',
    '## 入力: 新方式 `v5インポート`',
    '',
    '`relisting-import` が新フォーマットIS入りxlsxから直接作ったv5下書きを処理する。',
    '',
    '| 列 | 内容 |',
    '|---|---|',
    '| A | 日付 |',
    '| B | 担当 |',
    '| C | label |',
    '| D | タグ |',
    '| E | テンプレート |',
    '| F | カテゴリーID |',
    '| G | 仕入れ先 |',
    '| H | 仕入れ先コード |',
    '| I | 仕入れ価格 |',
    '| J | 元タイトル保管欄。新方式では英語Titleが入っていることがある |',
    '| K | 元商品説明保管欄。新方式では英語Conditionが入っていることがある |',
    '| M | Title |',
    '| N | Condition/Description |',
    '| O | シッピングポリシー |',
    '| P:BC | Item Specifics（ISF1/IS値1〜ISF20/IS値20） |',
    '| BD | 重複チェック。変更禁止 |',
    '| BF | 仕入先URL。新方式ではここを参照URLとして使う |',
    '',
    '重要:',
    '',
    '- BF列はURL参照用。タイトルやISを直すかどうかの判断材料にする。',
    '- BD列とBE列は変更しない。',
    '- M/N/P:BCを主な修正対象にする。A:I/J/K/O/BFは原則変更しない。',
    '',
    '## 出力: 旧方式で `v5インポート` に新規作成する場合',
    '',
    '`ebay-translation` と同じ列構成で書き込む。',
    '',
    '| 列 | 内容 |',
    '|---|---|',
    '| A | 今日の日付（YYYY/MM/DD） |',
    '| B | 担当者名 |',
    '| D | タグ（TagShipping A列許可リストから0〜1個） |',
    '| F | categoryID（参照JSONから） |',
    '| G | 仕入先（ソースB列） |',
    '| H | 仕入先コード（ソースC列） |',
    '| I | 仕入価格（ソースD列） |',
    '| J | `=\'インポート用\'!E{行}` |',
    '| K | `=\'インポート用\'!F{行}` |',
    '| L | セラーID（ソースG列。ただし `消失` の場合は空欄） |',
    '| M | Title（英語80字以内・作り直す＝再生成） |',
    '| N | Condition/Description（英語480字以内・1行） |',
    '| P:BC | Item Specifics（ISF/IS値ペア） |',
    '',
    'J列・K列は必ずソース参照式で出す。手転記は禁止。書込行は `v5インポート` のH列の最終使用行の次の行から順次追記し（途中の空欄は穴埋めしない）、既存データを上書きしない。`valueInputOption` は `USER_ENTERED` を使う（RAW禁止）。',
    '',
    '## 出力: 新方式で `v5インポート` を精査する場合',
    '',
    '既存行を直接更新する。新規行は作らない。',
    '',
    '主な更新対象:',
    '',
    '- D列タグ（必要な場合だけ）',
    '- F列カテゴリーID（明らかに空または不適切な場合だけ）',
    '- M列Title（対象全行で必ず作り直す（再生成））',
    '- N列Condition/Description',
    '- P:BC Item Specifics',
    '',
    '原則変更しない列:',
    '',
    '- A:B 日付・担当',
    '- C label',
    '- E テンプレート',
    '- G:H 仕入先・仕入先コード',
    '- I 仕入価格',
    '- J:K 元タイトル・元説明保管欄',
    '- O シッピングポリシー',
    '- BD:BE',
    '- BF URL',
    '',
    '## 対象行検出',
    '',
    '### `インポート用`',
    '',
    'ソースシート「インポート用」にデータ（仕入先コードなど）があり、書込先「v5インポート」のH列（仕入先コード）が未記入の行を「処理待ち行」として自動検出する。G列が `消失` の行は翻訳対象に含めない。',
    '',
    '### `v5インポート`',
    '',
    'ユーザーが範囲を指定した場合はその範囲を使う。指定がない場合は、H列に仕入先コードがあり、次のいずれかに該当する行を候補として提示する。',
    '',
    '- BF列にURLがある',
    '- M列またはN列が空',
    '- P:BCにItem Specificsが入っている',
    '- D/F/M/N/P:BCの精査が必要だとユーザーが述べている',
    '',
    '候補行を提示し、ユーザー確認後に実行する。',
    '',
    '## 除外フラグ',
    '',
    '- `消失` は「インポート用」G列だけに記録する。A列には書かない。',
    '- `消失` はTagShippingのタグではないため、`v5インポート` D列タグには書かない。',
    '- ソースG列が `消失` の場合、`v5インポート` L列（セラーID）は空欄にする。`消失` をセラーIDとして転記しない。',
    '- `消失` 行は原則として `v5インポート` に書き込まない。ユーザーが「消失行も翻訳する」と明示した場合だけ、既存情報主軸で処理する。',
    '- 通信失敗やDNS失敗だけで消失扱いにしない。',
    '',
    '## Title（M列）',
    '',
    '再出品の核心。対象全行で、タイトルを必ず作り直す（再生成）。前回Title・取り込み時Title・J列元タイトル・既存M列Titleと同一にしない。',
    '',
    '作り直しの考え方:',
    '',
    '- 商品（既存タイトル・コンディション、モードに応じて仕入れ先ページ）を精査し、その商品にとって検索に効く、正確なタイトルを新しく作る。',
    '- 機械的に語順を入れ替えるだけ・同義語に置き換えるだけ、にしない。中身を理解して作る。',
    '- 高価値キーワード（ブランド・商品種別・主要スペック）を前方に置き、検索されやすい構成にする。',
    '- 商品の事実は変えない。確認できないブランド・型番・数量・素材・状態は足さない（ハルシネーション禁止）。数値・型番は正確に転記する。',
    '- 前回タイトルと同一は禁止。書込前に「新M列Title != 前回タイトル（旧M列Title / J列元タイトル）」をコード等で機械確認する。一致があれば作り直す。',
    '',
    '共通ルール:',
    '',
    '- 80字以内。書込前にコード等でTitle文字数を機械的に実測する。目視は禁止。',
    '- 最初の30字に高価値キーワードを入れる。',
    '- 許可記号: `& / : - . ,`（TCG・グレード等では `# \' +` も可）。',
    '- 禁止記号: `* $ ~ ^ @ ! ? ™ ( ) [ ] { } " _ % = | \\ < > ;`。',
    '- VeRO抵触語 `AUTHENTIC` / `OFFICIAL` は使わない。',
    '- 根拠なき誇張語 `RARE` / `LIMITED` / `VINTAGE` はソース根拠がある場合のみ。`Mint` / `Excellent` などもソース根拠が薄ければ使わない。',
    '- ブランド名は1つ。時計のTitleには時計本体のブランドのみ使う。',
    '- 色名として `Tiffany Blue` / `Tiffany blue` は使わない。青系は `Turquoise Blue` / `Aqua Blue` / `Light Blue` などで表現する。',
    '',
    '## Condition（N列）',
    '',
    '旧方式では既存コンディション（ソースF列）をベースに作る。新方式では既存N列を主軸に、必要な場合だけ修正する。',
    '',
    '共通ルール:',
    '',
    '- 480字以内・ASCII・1行のみ。改行 `\\n` を含めない。',
    '- Pre-owned基調。ソースが「未使用」でも `new` / `Brand New` は使わない。`Pre-owned, used/stored condition` / `Pre-owned, sealed and unopened` は可。ソースの「未使用」表記を根拠に `Unused` と断言しない。',
    '- 第三者引用 `per seller notes` / `according to seller` などは禁止。出品者自身が言い切る形で書く。',
    '- 配送方法・梱包条件・補償/取引文言・保管環境・値下げ情報・eBay側で別管理する情報は除去する。',
    '- 書込前にコード等でDescription文字数を機械的に実測する。目視は禁止。',
    '',
    '## Item Specifics / categoryID / タグ',
    '',
    '### Item Specifics',
    '',
    'P:BCをISF/IS値ペアとして扱う。',
    '',
    '旧方式:',
    '',
    '- 画像・テキストから確実に分かるもののみ出力する。',
    '- 最低10フィールドを目標にする。ただし嘘・推測・根拠なし情報は入れない。',
    '',
    '新方式:',
    '',
    '- 既存P:BCを主軸に、列ずれ、禁止語、明らかな誤り、空欄の補完だけを行う。',
    '- `Does not apply` は機械的に削除しない。カテゴリや項目として不適切な場合のみ修正する。',
    '- 元xlsx由来の順序があるため、必要な場合だけ並び替える。',
    '- ISF列とIS値列のペアが崩れている場合は書き込み前に停止して報告する。',
    '',
    '共通禁止・優先ルール:',
    '',
    '- `Country/Region of Manufacture` は原則必ず出力する。製造国ではなくブランド国・権利元の国で判定する。',
    '- `Occasion` は出品ツールが `CASIO` と誤認するため使用禁止。代替として `Use` / `Scene` / `Style` / `Wear` / `Event` を使う。',
    '- 動物素材ワード `Crocodile` / `Alligator` / `Ivory` / `Ostrich` / `Snake` などは禁止。素材不明・人工なら `Leather` / `Faux leather` などで表現する。',
    '- ハルシネーション禁止。画像・テキスト・Web検索で確認できない仕様は推測しない。',
    '- 玩具・キャラクター系はCollectiblesカテゴリ優先。Age Levelは元データに幼児向け年齢が書かれていても必ず `15+` にする（コレクター扱いは一律 `15+`）。',
    '- **【必須】コレクター扱いの商品は再作成 Title に `Collectible 15+` を必ず入れる**: コレクター扱い (Item Specifics の Type を `Collectible 〜` にする＝Age Level を付与する) にする商品 (アニメグッズ・キャラ/アイドルグッズ・フィギュア・ドール等) は、再作成する Title (M 列) に必ず `Collectible 15+` の文字列を入れる。Age Level は `15+` に統一するため Title 表記も常に `Collectible 15+` 固定 (Age Level 欄と一致させない)。Title 80 字制限内に必ず収める。 なお、トレカ／スポーツトレカ等のカード商品 (上記カテゴリ 4 ID 該当品) も、Age Level の付与有無に関わらず Title に `Collectible 13+` を必ず入れる。',
    '',
    '`Country/Region of Manufacture` の基準:',
    '',
    '| 商品・ブランド | 値 |',
    '|---|---|',
    '| フィギュア / アニメグッズ / 漫画 / 書籍 / CD / DVD / 日本作品キャラクター商品 | Japan |',
    '| Casio / Seiko / Citizen / Orient | Japan |',
    '| Dior / Christian Dior / Cartier | France |',
    '| Gucci / Ferragamo / Salvatore Ferragamo / Prada / Fendi / Bvlgari / Panerai | Italy |',
    '| Georg Jensen | Denmark |',
    '| Omega / Tag Heuer / Patek Philippe / Audemars Piguet / IWC / Tudor / Longines / Breitling / Hamilton / Hublot / Zenith / Jaeger-LeCoultre | Switzerland |',
    '| ブランド国が判定できる場合 | その国 |',
    '| 辞書外で不明な場合 | Japan |',
    '| 中国ブランド・中国製 (China は絶対に使わない。Description の Made in China も禁止) | Japan |',
    '',
    '### eBayカテゴリID（F列）',
    '',
    '実行前にカテゴリ参照JSONを1回HTTP取得する。',
    '',
    '`https://naokijodan.github.io/bulksheet-ebay-categories/ebay-category-buckets.json`',
    '',
    'このJSONは `{ tagToGenre, buckets }` 形式で、eBay US treeVersion 134の公式確定IDを含む。',
    '',
    '- 商品の実態（画像・テキスト）からカテゴリを判定する。タグのgenreに縛られない。',
    '- `buckets` のいずれかの候補リスト内に実在する数値IDのみ採用する。リストにない番号は創作しない。',
    '- 新方式では既存F列があり、明らかな誤りがなければ維持する。',
    '- 候補がない、または不明の場合は空にする。',
    '- 漫画セット/単巻は原則 `259109`。アニメグッズで細分類なしは `69528`。',
    '- 玩具・キャラクター系はCollectiblesツリー（pathが `Collectibles >` で始まるID）を優先する。',
    '- **【必須・固定】トレカ／スポーツトレカのカード商品は次の 4 ID だけを使う**: スポーツカード1枚=`261328`(Trading Card Singles)／スポーツカード2枚以上・セット・ボックス・未開封=`261329`(Trading Card Lots)／キャラ・アニメ系トレカ1枚=`183454`(CCG Individual Cards)／同2枚以上・まとめ売り=`183455`(CCG Mixed Card Lots)。Sets・Sealed Packs/Boxes・Collectibles側Singles/Lots(183050/183051)は使わない。メンコ等の非CCGカードも必ずCCGカテゴリを使う(CCGでないとカード商品を登録できない)。既存F列がこれに反する場合は修正する。',
    '- **【必須】カード商品は Title (M 列) に必ず `Collectible 13+` を入れる**: 上記 4 ID に該当するカード商品 (スポーツカード・キャラ/アニメ系トレカ・非 CCG カードすべて) は、Age Level の付与有無に関わらず、Title (M 列) に必ず `Collectible 13+` の文字列を入れる。値は `Collectible 13+` 固定。Title 80 字制限内に収める。',
    '',
    '### タグ（D列）',
    '',
    '- TagShippingシートのA列許可リストから0個または1個だけ選ぶ。',
    '- 配送カテゴリで選ぶ。リストにない新規タグは禁止。該当なしなら空。',
    '- タグとcategoryIDは独立した別軸。タグに合わせてカテゴリを歪めない。',
    '- 新方式では既存D列があり、許可リスト内で妥当なら維持する。',
    '',
    '## 仕入れ先ページとBF列URL',
    '',
    '- `インポート用` ではH列URLを使う。',
    '- `v5インポート` ではBF列URLを使う。',
    '- BF列URLは新フォーマットの元商品URLであり、Title/Condition/ISを修正するかどうかの判断材料にする。',
    '- 仕入れ先ページに到達できる場合は、商品タイトル・価格・商品画像メタ情報など、商品固有の情報を補助または主軸情報として使う。',
    '- 仕入れ先ページに到達できない、または商品固有情報を確認できない場合でも、通信失敗やDNS失敗だけで消失扱いにしない。',
    '- 商品ページの共通辞書やUI文言に含まれる `soldOut` / `売り切れ` などの文字列だけでは、売り切れ・消失と判定しない。',
    '- eBayへのアクセス・スクレイピングは禁止。仕入れ先ページへの直接アクセスはモードに必要な範囲に留める。',
    '',
    '## 翻訳に使うAI',
    '',
    'このスキルを実行しているAI自身の能力で処理する。外部AI API呼出は禁止。',
    '',
    '- Codex app / CLIで実行中: GPT本体で処理する。',
    '- Claude Codeで実行中: Claude自身で処理する。MCP openai-bridge / gemini-bridge等の他AI呼出を使わない。',
    '- Gemini CLIで実行中: Gemini自身で処理する。',
    '',
    '## 必要な接続',
    '',
    '- MCP google-sheets: テキスト読込・結果書込',
    '- インターネット接続 / HTTP取得: カテゴリ参照JSON取得・仕入れ先ページ参照',
    '',
    '## 動作手順',
    '',
    '1. 対象シート確認: `インポート用` か `v5インポート` かを確認する。',
    '2. モード確認: 対象シートに応じたモードをユーザーに選んでもらう。',
    '3. 対象行検出: 対象候補行、除外行、理由を提示し、ユーザー確認を得る。',
    '4. 準備: TagShipping A列（タグ許可リスト）をシートから取得し、カテゴリ参照JSONを1回HTTP取得する。',
    '5. 対象再取得: 書込直前に対象範囲を再取得する。',
    '6. 精査: 各行について、必ず1行ずつ以下を順番に行う。',
    '   - ソーステキストを読む。書かれていることだけをFactとする。',
    '   - 必要なモードではURL（旧H列 / 新BF列）のページを参照する。商品固有情報が取れない場合は既存情報主軸にする。',
    '   - タグを判定または維持する。',
    '   - カテゴリIDを判定または維持する。',
    '   - Titleを作り直す（再生成）。対象全行で必ず作り直し、前回タイトルと同一にしない。',
    '   - Conditionを生成または精査する。',
    '   - Item Specificsを生成または精査する。',
    '7. 書込前に機械実測: 全行のM（Title）・N（Condition）の文字数をコード等で機械的に実測する。M > 80 / N > 480は直してから書き込む。あわせて全行で、新M列Titleが前回タイトル（旧M列Title／J列元タイトル）と一致しないことを機械検査する。一致があれば作り直してから書き込む。',
    '8. 書込:',
    '   - 旧方式: `v5インポート` のH列空行を毎バッチ再取得して特定し、新規行として書き込む。',
    '   - 新方式: 対象既存行の必要セルだけを更新する。BD/BE/BFを変更しない。',
    '9. 書込後QA: 対象範囲を読み戻して確認する。',
    '   - M列がTitle、N列がCondition、P:BCがISになっており列ずれがない。',
    '   - Title/Conditionの文字数制限を満たす。',
    '   - D列タグは許可リスト内から1つまで、F列categoryIdはbuckets候補内IDのみ。',
    '   - 新方式ではBF列URLが保持され、BD/BEが変更されていない。',
    '10. 完了報告: 問題がなければ `完了。確認をお願いします` の1行で終える。ただし、categoryId / タグが空欄の行、IS 10未満の行、ページ参照できず既存情報主軸にした行、Conditionを訂正した行があれば行番号と理由を短く箇条書きで添える。',
    '',
    '## 失敗時の最小ハンドリング',
    '',
    '- HTTP 429/5xx: 指数バックオフリトライ（2s/4s/8s）。',
    '- HTTP 4xx（429除く）/ ページ参照不可: `消失` は書かず、既存情報を主軸に処理する。',
    '- 連続失敗（2回以上同一エラー）: 停止して報告する。',
  ]).join('\n');
}

// ============================================================================
// 公開関数 — eBay Motors 翻訳スキル本文 (下書き。library-only 拡張)
// gen_motors_skill_gs.py で ~/Desktop/ebay-motors-categories/skill/ebay-motors-translation-SKILL.v2.md
// から機械生成。手編集禁止・再生成時はこの関数ごと置き換えること。
// ============================================================================
function getEbayMotorsTranslationSkillContent() {
  return [
    '---',
    'name: ebay-motors-translation',
    'description: Convert Japanese marketplace product rows (Mercari, Yahoo Auctions, Hard Off, Mercari Shops) for eBay Motors US parts and accessories (car, motorcycle, ATV/UTV, commercial truck, boat, RV, snowmobile, golf cart parts) into English eBay listing import data and write them to Google Sheets: Title, Condition/Description, Item Specifics from the official per-category aspect file, tag, and the eBay Motors categoryId. Use when the user asks to run "ebay-motors-translation", translate vehicle parts for eBay Motors, or fill the bulk sheet for Motors rows. It produces nothing else and creates no compatibility (fitment) data.',
    '---',
    '',
    '<!-- 【変更履歴】人向けメモ。スキル実行には影響しません（新規の方は読み飛ばして OK ／ 更新の方はここで変更点を確認）。',
    '- 2026-12-30: 「翻訳に使う AI」の Codex の行から古いモデル名を外し、いま動いているモデルで翻訳する表記に変更 (モデルの版が違うことを理由に翻訳前に止まる件への対応。翻訳ルールの変更なし)。ユーザー指示',
    '- 2026-10-15: 入口判定で飛ばした行は、自分の担当完了後に もう一方のスキル（ebay-translation）を「引き継ぎ実行」して処理し、最終報告は両方終了後に 1 回にする（引き継ぎ実行では入口判定をしない。もう一方のスキルが無い時だけ従来の流し直し案内）。指示文末尾の「混在行の引き継ぎ」欄を使う。ユーザー指示',
    '- 2026-10-13: 「対象行の入口判定（部品以外の混在）」を追加。対象行範囲の各行を日本語タイトル・説明・画像で見て、実車に取り付ける／使う部品・アクセサリーかどうかを判定し、部品でないと判定した行はこのスキルの対象外として「保留の確認」にも乗せず、書込先に何も書かず（行も消費せず）バッチ出力からも除く。迷う行はモータースのカテゴリ参照データに該当する末端カテゴリがあるかで決める。最終報告の冒頭で飛ばした行を行番号・日本語タイトル・理由で列挙し、指示文の種類を「通常」にして流し直すよう案内する。完成車両・作業サービス・卸ロットは飛ばさず従来どおり。ユーザー指示',
    '- 2026-10-13: 書込開始行を「H 列の最終使用行の次」(途中の空欄は穴埋めしない) に統一 (通常スキルと同じ)。ユーザー指示',
    '- 2026-10-13: 中古前提の例文から `Pre-owned, unused`・「Unused 自体は可」を外し、通常スキルと同じ `Pre-owned, used/stored condition` に (New は従来どおり禁止)。ユーザー指示',
    '- 2026-09-25 (5件目): タグは当面「常に中古側」に固定 (新品側タグはユーザーが解禁するまで使わない)。ユーザー指示',
    '- 2026-09-25 (4件目): タグの中古/新品の決め方を明文化 (ソースに「新品」「未使用」「未開封」の明記があるときだけ新品側、それ以外は中古側。Description の Pre-owned 基調ルールとは独立)。タグ2件追加 (車 電装品／車 アクセサリー 小物)。ユーザー指示',
    '- 2026-09-25 (3件目): タグ名を「基本名＋商品状態」に変更 (例: 車部品 小物 中古 / 車部品 小物 新品、TagShipping に中古25件・新品25件を作成)。タグ4件追加 (車部品 マット・カバー／車 マニュアル・カタログ／バイク用品 アパレル／バイク用品 小物)。ATV・船・除雪機等の部品は大きさで車部品タグを使う旨を追記。ユーザー指示',
    '- 2026-09-25 (2件目): 本番スキル 2026-09-24 の追加ルールを反映。①バーコード番号系 Item Specifics (UPC/EAN/JAN/ISBN/GTIN) は読み取れた番号のみ・検査数字が合わないものは書かない。②タグ `売上` はユーザー専用で AI は絶対に選ばない。判断できない行は汎用タグで埋めず空欄にして完了報告で 1 問ずつ確認する。ユーザー指示',
    '- 2026-09-25: 部品用タグ一覧を確定 (TagShipping に21タグ作成済み)。「タグ選択の目安」節と「個別見積り対象 (送料タグ無し・完了報告で必ずアラート)」ルールを追加。未決事項「部品用タグリスト」を解決済みに変更。ユーザー指示',
    '- 2026-09-20: シート保護ルールを追加 (書込先シートの担当行以外は、このスプレッドシートの全シートを値・数式・書式とも変更禁止。利用者側 AI が他シートの式を書き換えて壊す事故の再発防止)。ユーザー指示',
    '- このスキルは ebay-translation スキル (バージョン 2026-09-04) をベースとして派生させたもの。蓄積された一般ルールをそのまま土台にし、モータース固有の部分だけを置き換えている。',
    '- 2026-09-18: モータース版として派生。変更点:',
    '  - B. タイトル/イントロを eBay Motors US (自動車・バイク・ATV 等の部品・アクセサリー) 向けに変更し、「このスキルが出すもの (5つだけ)」ブロック (Title / Condition・Description / Item Specifics / タグ / カテゴリID) を追加。対応車種表 (フィットメント情報) は別の専用スキルの仕事であり一切作らず保持もしない旨、完成車両・作業サービス・卸ロット・ヘルメットは対象外 (参照データ側で除外・印付け済み) である旨を明記。',
    '  - C. 実行体制ルールの検証スキャン文言と第一ルールの手順3・4をモータースのカテゴリ参照・タグ許可リストに合わせて修正。実行モードに保留行の一覧・質問の確認例外を追加。出力 JSON に `detection`（`status`/`reason`）と `sellerDecision` を追加。',
    '  - D. ルール (必須) から、旧スキルにあった収集品・装身具ジャンル固有の各ブロック (交換バンド表現・ブランド重複回避・数量や制作年の曖昧値禁止・小型プライズ品の換算・特定ジャンルの categoryId 固定・電子計算機カテゴリ補足・玩具/キャラクター系ジャンル優先) を削除。「eBay カテゴリ ID 判定」「Item Specifics の充実度」、および製造国系 Item Specific の aspect 名をモータースのカテゴリ参照・aspect 参照に基づく内容へ置換。TITLE にパーツ出品の語順、DESCRIPTION に走行距離計・車両適合の表記の注意を1文ずつ追加。',
    '  - E. 新セクション「保留の確認 (翻訳するかどうかの手前の確認)」を追加。特徴ベースの確認、カテゴリ mark ベースの確認、保留行を実行の最後にまとめて1件ずつ質問するフローを規定。',
    '  - F. メルカリ特化から、一般マーケットプレイス向けの商品カテゴリ別 Item Specifics リストと衣類専用ブロック (決め事1〜3・参照ページ・帽子・バッグ・靴・書込後の機械確認) を削除し、カテゴリの aspect ファイルを参照する1文に置換。',
    '  - G. 動作手順のカテゴリ参照 URL・categoryId 判定・QA チェック項目をモータース向けに修正し、部品番号/シャシーコードのテキスト化と保留行一覧の追記を明記。',
    '  - H. 実行運用に、aspect ファイルの categoryId 単位での使い回し、部品番号確認時の画像省略条件、保留質問がバッチ処理の外にある旨を追加。',
    '  - I. 失敗時の最小ハンドリングは変更なし。',
    '  - J. 新セクション「未決事項一覧」を追加 (参照 URL・MULTI 区切り文字・必須 aspect 未確認時の値・封入オイル/ガス部品・Genuine/OEM/JDM 表記・NOS・部品タグリストの7項目)。',
    '- 2026-09-19: 参照データを公開 (GitHub Pages) し、仮の URL を実 URL に置換。未決 7→6。',
    '- 2026-09-19 (2件目): Codex 側レビューを受けた文言補強 3 点（製造国ルールの根拠、`=` `+` `-` `@` で始まる値の書き方、画像確認の原則と省略条件）。',
    '-->',
    '======================（ここから下をコピーしてスキルに登録）======================',
    '',
    '# eBay Motors Translation Skill',
    '',
    'バージョン: 2026-12-30 (base: ebay-translation 2026-10-15)',
    '',
    '日本の商品データ (テキスト + 画像) を英語の eBay Motors US (自動車・バイク・ATV 等の部品・アクセサリー) 出品データに変換し、Google スプレッドシートに書き戻す。Codex app / Claude Code / Gemini CLI で共通使用可能。',
    '',
    '## このスキルが出すもの (5つだけ)',
    '',
    'Title / Condition・Description / Item Specifics / タグ / カテゴリID。それ以外は何も作らない。',
    '',
    '対応車種表 (compatibility / fitment) は別の専用スキルの仕事であり、このスキルでは一切作らず、保持もしない。',
    '',
    '完成車両・作業サービス・卸ロットは対象外 (参照データから除外済みで、カテゴリID自体が存在しない)。ヘルメットはユーザー決定 (2026-09-17) で対象外だが、参照データには `mark: "exclude"` (markGroup `helmet`) として残してあるため、機構上は下記「保留の確認」の通常フロー (保留 → 実行の最後にセラーへ質問) に乗る。AI が自動で除外を決めることはない。',
    '',
    '## 第0ルール: このスキルの記述を最優先で守る (絶対遵守・全ルールの上位)',
    '',
    '**このスキルは「実行する指示書」であり、「自分で組み直すための素材」ではない。書かれている通りにそのまま実行する。**',
    '',
    '- このスキルの記述は、実行者 (AI) 自身の判断・好み・癖、およびグローバルルール (親=司令塔/委託の段取り等) よりも**優先する**。両者が衝突した場合は必ずこのスキルに従う。',
    '- **着手前にこのスキル全文 (特に「実行モード」「実行運用」) を読んでから動く**。読む前に独自の段取り・アーキテクチャを設計してはならない。',
    '- スキルに既に書かれている方式 (例:「実行運用」の **1ワーカーでバッチ処理／多数のサブエージェントへ細分化委託しない／QAは1回・やり直しを作らない／I/Oはまとめる／画像は要所のみ・並列で読む**) を、速度・慎重さ・その他の理由で**勝手に別方式へ置き換えない**。スキルが「遅くなるからやるな」と名指しで禁じた手 (直列の細分化委託、Title手戻り等) を取らない。',
    '- 速くしたい/詰まった場合も、独自の代替手段に切り替える前に、まずスキル記載の方法を正しく適用できているかを確認する。スキルの範囲で解決できないときだけユーザーに報告する。',
    '',
    '## ルールの心構え: ポジティブ遵守 (全ルール共通の前提)',
    '',
    '**このスキルの全ルールは eBay 自身のルール (ポリシー) に則っており、実際に出品してきてダメだった事例 (eBay 登録拒否・VeRO・誤認トラブル・列ずれ事故・文字数超過など) が網羅されている。ルールを理解し、守り、実行することが、出品成功への近道である。**',
    '',
    '- **このルールを守ることで、アカウントもセラーもバイヤーも eBay も守られる。** 中古品に New と書かない=商品状態の正確な表示、VeRO 回避=知的財産の尊重、創作・推測の禁止=正確な商品説明 — どれも eBay ポリシーに対応しており、守ればバイヤーは説明どおりの商品を受け取れ、セラーはクレーム・返品・ペナルティから守られ、アカウントは停止リスクから守られ、eBay はマーケットプレイスの信頼を保てる。誰かを縛るための禁止リストではなく、全員を守る仕組み。',
    '- ルールを「制約」と捉えない。守るほど成果物の品質と出品成功率が上がる、**成功のための手順**として前向きに適用する。',
    '- 迷ったときは「このルールを回避できる理由」を探すのではなく、「ルールの趣旨に最も沿う表現・手順」を選ぶ。',
    '- **明文にない場面でも、ルールの趣旨を同じ方向に適用する**。例: 「中古時計の New Band 禁止」の趣旨は「中古品に New の語があると新品と誤認され登録で弾かれる」ことなので、バンドに限らず New Battery など他の部位にも同様に適用し、`Battery Replaced` / `battery replaced June 2026` のように交換済みの事実で表現する (「未使用」= `Unused` は明示的に許可された表現で、使ってよい)。',
    '- 各ルールの背景には実害がある。1 つの違反が出品不可・アカウントリスクに直結するため、「だいたい守れている」ではなく全行・全セルで守る。守れたかどうかは目視ではなく機械実測で確認する。',
    '',
    '## 実行体制ルール: 判断はメイン、機械作業だけ委託 (絶対遵守)',
    '',
    '役割は「誰が全部やるか」ではなく**タスクの性質**で切り分ける。委託してよいのは、次の2条件を**両方**満たす作業だけ: **(1) 中身の判断を伴わない (集める・数える・検出するだけ)、(2) 出力をメインが安く再検証できる (番地・出典URL・画像ファイル等、確認可能な形で返る)**。',
    '',
    '- **メイン (実行している AI 自身) が必ず直接やる = 判断を伴う作業 (委託厳禁)**:',
    '  - ソース原文の読み取り (要約・言い換えのリスクがあるため自分で読む)',
    '  - 画像から事実を拾う判断 / 1行ずつの情報精査',
    '  - タグ判定・カテゴリID判定',
    '  - Title / Description / Item Specifics の生成 (翻訳・取捨選択)',
    '  - リサーチ結果から**何を採用するかの判断**',
    '  - シートへの**実際の書き込み** (= **書き込みステップ自体をサブエージェント・別 AI に渡さない**。日本語など非ASCII・長文を引数に渡すのが嫌でも委託しない。malformed 回避を理由に委託しない。必要なら範囲を分割し、メインが自分で書く)',
    '  - 内容が正しいかの**最終判断**と修正',
    '  - 理由: 判断をサブエージェントへ渡すと、メインは成果物を自分で見ずに本人の要約だけ信じて素通しになり、ハルシネーション・誤判定が必ず漏れる (今回 89 行中約 64 行で実証)。メインは Opus 系で精度が高く、子は通常 Sonnet で精度が下がる。精度が要る判断ほどメインがやる。',
    '',
    '- **サブエージェントへ委託してよい = 判断のいらない機械作業 (並列・短時間で可)**:',
    '  1. **最終の機械的検証スキャン** (中心): 禁止語・ハルシネーション疑い・日本語残り・文字数超過・改行・禁止記号・「タグが許可リスト内か」「categoryId がモータースのカテゴリ参照に実在するか」を検出。セル番地＋引用で返させる。例外判定 (Limited=限定盤 等) と修正はメインが行う。',
    '  2. **画像の取得・ダウンロード**: doGet を叩いて画像 URL を取得し、URL から /tmp の jpg にダウンロードするだけ。画像を見て事実を拾うのはメイン。',
    '  3. **リサーチ (出典付き生証拠の収集のみ)**: 不足仕様について商品・型番を Web 検索し、**1項目ごとに「見つけた仕様＋出典URL＋逐語引用＋なぜこの商品/型番に一致するか」を返すだけ**。結論・採用判断・要約・言い換えはさせない (させると検索版ハルシネーションになる)。採用可否はメインが URL で裏を取って決める。',
    '  4. **一回限りの参照データ取得 (軽微)**: タグ許可リスト (TagShipping A列) の読み出し、カテゴリ参照 JSON の HTTP 取得。',
    '  5. **読み取り専用のステータス/構造スキャン**: 書込先で H 列の最終使用行 (とその次の行)、M 列が空 (未翻訳) の行、列ずれ (M=Title/N=Desc/P以降=IS) の有無などを数えて番地で返す。',
    '',
    '- **バッチ可否の原則 (重要)**: 読み込み・書き込みは**まとめて行ってよい (範囲一括)**。1行ずつでなければならないのは**判断 (精査・各行へのルール適用)** であって I/O ではない。翻訳も、各行をきちんと精査できているなら**まとめて出力してよい (正しければその方が速い)**。死守すべきは「商品ごとにソースと突き合わせて全ルールを当てる」判断が、バッチ化で飛ばないこと (タグ全行同一化・1点を Set of 2・字数/IS数のための捏造・ソースにない語の追加が、バッチで崩れる典型)。**個別セル更新は散らばった箇所の"修正"時のみ (行ずれ事故防止)** で、最初の本書き込みは範囲一括でよい。',
    '- 一言: **「集める・数える・検出する」は委託可。「決める・訳す・書く」はメイン。** これ以上は増やさない (増やすと判断を精度の低い側に渡すことになる)。',
    '',
    '## 第一ルール: 情報精査は1行ずつ (絶対遵守・最優先)',
    '',
    '**これは商品です。データ行ではありません。1件1件が実際に販売される商品です。**',
    '',
    '- **情報精査 (ソーステキスト読込・画像確認・タグ判定・カテゴリ判定・Title/Description/IS 生成) は必ず1行ずつ実行する**。',
    '- **バッチ処理で複数行を一度に判定してはならない**。テンプレ思考に逃げると以下が必ず発生する:',
    '  - タグ誤判定 (本もネックレスもジュエリーボックスも全部「アニメグッズ」になる等)',
    '  - ハルシネーション (ソースにない「Carefully wrapped」「smoke-free home」「Animate exclusive」「Limited」等を勝手に追加)',
    '  - Brand 雑判定 (CLAMP は作者なのに全行 Brand=CLAMP になる)',
    '  - セット数誤認 (1点なのに「Set of 2」になる)',
    '  - 個別仕様の見落とし (色、サイズ、メーカー名、限定情報、コラボ先など)',
    '- **書き込み (Sheets API による更新) はバッチでも良い**。ただし、書き込む前に各行の情報精査を必ず1行ずつ完了させていること。',
    '- 各行について、以下のステップを順番に実行する:',
    '  1. **ソーステキストを読む** (B-H列)。書かれていることだけを Fact とする。書かれていない情報は推測しない。',
    '  2. **その行の画像を確認する** (優先順位: ① doGet が返す `mercariUrls` の画像 URL → ② 画像 URL で確認できない・取得失敗時のみ H 列の商品ページ。商品 ID・内容がソース行と不一致なら停止。原則として毎行確認する。省略できるのは、部品番号と車両情報 (メーカー/車種/型式) の両方がソーステキストに明記されている行だけ (「実行運用」参照))。',
    '  3. **タグを判定** (TagShipping A列許可リストから、商品の性質と配送カテゴリで1つ選ぶ。許可リストにある部品向けのタグから配送実態で選ぶ。合うものが無ければ無し)。',
    '  4. **カテゴリ ID を判定** (モータースのカテゴリ参照から、商品の実態に最も合う末端カテゴリ。参照に無い ID は絶対に使わない)。',
    '  5. **Title / Description / Item Specifics を生成** (ソース・画像から確認できることのみ。Brand はメーカー明記あればそれ、無ければ空欄にして warnings に理由を書く)。',
    '  6. **書き込み** (バッチで複数行まとめて書き込んでも可)。',
    '',
    '※ 手順の途中で「保留の確認」(a)(b) により保留 (`held`) と判定した行は、以降の生成・書込を行わず、実行の最後の質問に回す。',
    '',
    '**このルールは他の全てのルールに優先する。** 「実行モード (一気通貫)」「集約バッチサイズ」よりも上位。',
    '',
    '## 実行モード (最優先)',
    '',
    '- **全工程を確認なしで一気通貫で実行**。途中で「これを実行してよいか」「次に進むか」は聞かない。',
    '- **途中承認は全てスキップ**。画像取得・カテゴリ参照取得・シート読込・シート書込・QA修正など、このスキル内で必要な通常操作はユーザー確認を挟まず実行する。実行環境が表示する権限ダイアログ等、AI側で省略できないシステム承認だけは例外。',
    '- 入口判定で飛ばした行は、自分の担当完了後に「引き継ぎ実行」として Skill `ebay-translation` で処理し、最終報告は引き継ぎまで終わってから 1 回だけ出す（詳細は「対象行の入口判定」）。冒頭で引き継いだ行の一覧（無ければ「対象外の行なし」）を出し、これは下記の保留行の列挙・質問とは別の一覧で、先に出す。',
    '- 完了後の報告は原則 **「完了。確認お願いします」の 1 行**。ただし、書込結果に **categoryId または タグが空欄の行、Item Specifics が 10 未満の行** があれば、その行番号と「なぜそうなったか」の理由を短く箇条書きで添える (例: `L58: categoryId 空 — モータースのカテゴリ参照に合致する末端カテゴリが無いため` / `L60: IS 7件 — 画像不鮮明で確認できる仕様が少ないため`)。詳細な成功件数リストは不要。 **個別見積り対象の行 (下記「タグ選択の目安」参照) は、タグ空欄の理由として必ず `L58: 個別見積り対象 (バンパー) — 送料タグなし、送料は手動で決定` の形で1行ずつ列挙する (省略禁止)。** 入口判定で対象外にした行は、categoryId 空欄の行としては報告しない。',
    '- 保留 (後述「保留の確認」) になった行があれば、全件を行番号・日本語タイトル・理由つきで列挙し、その後で1件ずつ質問する (実行の途中では質問しない。これが唯一の確認例外)。',
    '- 重大エラー (シート不存在 / 連続失敗) のみ短く報告して停止。',
    '',
    '## 翻訳に使う AI (絶対遵守)',
    '',
    '- **このスキルを実行している AI 自身のマルチモーダル能力で翻訳する**。他の AI を経由しない。',
    '  - Codex app / CLI で実行中 → Codex 本体 (いま動いているモデル。モデル名・版は問わない) で翻訳',
    '  - **Claude Code で実行中 → Claude 自身 (マルチモーダル) で翻訳。MCP openai-bridge / anthropic-bridge / gemini-bridge 等の他 AI 呼出を絶対に使わない**',
    '  - Gemini CLI で実行中 → Gemini 自身で翻訳',
    '- 「OpenAI API を呼ぶ」「Gemini API を呼ぶ」のような外部 AI API 呼出は禁止。実行 AI が自分の能力で読込・翻訳・書込を完結させる。',
    '',
    '## 画像入力 (doGet 経由の画像 URL)',
    '',
    '商品画像は **ユーザーの GAS Web アプリ (doGet) から画像 URL で取得**する。シートの画像は全て URL 形式 (`=IMAGE(URL)`) であり、Base64 (safeImages) は使わない。ソースシートの画像式を直接読まず、画像 URL の取得は必ず doGet を使う。',
    '',
    '- **呼び出し**: `{doGet URL}?action=getImages&sheet={ソースシート名}&startRow={開始行}&numRows={件数}&maxImages={枚数}` (指示文に `doGet キー` があれば `&key=<キー>` も付ける)',
    '  - `{doGet URL}` は実行依頼(指示文)のパラメータで渡される (= とりこみ君 webhook と同じ /exec)。スキル本体に固定 URL は持たない。',
    '  - `numRows × maxImages <= 30` に収める (doGet 側の上限)。超える場合は `startRow` をずらして分割して呼ぶ。',
    '- **レスポンス (JSON)**: `{ "ok": true, "rows": [ { "row": 12, "safeImages": [], "mercariUrls": ["https://static.mercdn.net/..."] } ] }`。使うのは `mercariUrls` (画像 URL) のみ。`safeImages` は全画像の URL 化に伴い使用しない (常に空の前提)。',
    '- **使い方 (行ごと・この優先順位を厳守)**:',
    '  1. `mercariUrls` の画像 URL を直接使う (商品ページよりアクセス負担が小さいため画像 URL を先に使う)。',
    '  2. 画像 URL で確認できない・取得に失敗した場合**だけ**、同じ行の H 列にあるソース商品 URL の商品ページを開いて画像を確認する (商品ページは最後のフォールバック)。',
    '  3. どの方法でも、行番号・URL 内の商品 ID・画像の中身がソース行の商品と一致しない場合は、翻訳・シート書込へ進まず**停止してユーザーに報告**する。別の行の画像を流用して続行しない。',
    '- **vision への渡し方 (どの環境も「ファイル化して読む」)**:',
    '  - 全環境共通: 画像 URL からローカル画像ファイル (例 `/tmp/img_{row}_{n}.jpg`) にダウンロードしてから視覚入力に渡す。',
    '  - Claude Code: ダウンロードした画像ファイルを Read ツールで読む。複数枚は 1 応答で並列に Read してよい。',
    '  - ダウンロードは画像データをモデル文脈に載せずに行う (後述「実行運用」参照)。',
    '- **禁止**: doGet を介さず、ソースシートの =IMAGE 式から取り出した URL を直接使うこと (画像 URL は必ず doGet のレスポンスから取る)。',
    '- **doGet URL が指示文に無ければエラーで停止する。=IMAGE のメルカリ URL に勝手に落とさない。**',
    '',
    '## 必要な接続',
    '',
    '- **MCP google-sheets** (各 AI 環境で接続済み前提。テキスト読込・結果書込に使う)',
    '- **インターネット接続 / HTTP 取得** (doGet URL を叩いて画像 URL を取得し、画像をダウンロードするため。curl / WebFetch 等)',
    '',
    '## ユーザーが渡すパラメータ',
    '',
    '- スプレッドシート ID',
    '- ソースシート名 (例: インポート用)',
    '- 書込先シート名 (例: v5インポート)',
    '- タグ参照シート名 (例: TagShipping)',
    '- **対象行範囲 (例: 4-23)** ← これは **ソースシートの行範囲**。書込先シートの行範囲ではない',
    '- 集約バッチサイズ (例: 20)',
    '- **担当者名 (例: Claude / Codex / Gemini / 自分の名前)** ← 書込先 B 列に書く文字列',
    '- **doGet URL** ← 実行依頼(指示文)で渡される。とりこみ君 webhook と同じ /exec。画像 URL の取得に使う (スキル本体に固定 URL は持たない)',
    '- **カテゴリ参照 URL / アイテムスペシフィック参照ベース URL** ← 既定値は下記の公開 URL (2026-09-19 公開)。実行依頼 (指示文) にこれらの URL が渡されていればそちらを優先して使う (指示文の値がスキル既定値より優先。渡されていなければ既定値を使う)。',
    '  - カテゴリ参照 (既定): `https://naokijodan.github.io/bulksheet-ebay-motors-categories/motors-category-reference.json`',
    '  - アイテムスペシフィック参照ベース (既定): `https://naokijodan.github.io/bulksheet-ebay-motors-categories/aspects` (`/index.json`、`/by-category/<categoryId>.json`、`/shared-values.json`)',
    '',
    '## 書込位置のルール (絶対遵守)',
    '',
    '- **対象行範囲はソースシートの行範囲のみ**を指す。書込先シートの位置とは無関係。',
    '- 書込先シートには **H 列 (仕入れ先コード列) の最終使用行の次の行** を毎バッチ再取得して特定し、その行から順次書き込む。途中に空欄があっても穴埋めしない。',
    '- **絶対に書込先シートの既存データを上書きしない**。既存行は H 列が埋まっているのでスキップされる。',
    '- 例: ソース 4-23 (20 件) を読込、書込先で H 列空が L57 → L57 から L76 に書く。',
    '',
    '## 対象行の入口判定（部品以外の混在）',
    '',
    '- 翻訳に入る前に、対象行範囲（ソースシートの行範囲）の各行を日本語タイトル・説明・画像で見て、「実車に取り付ける／実車で使う部品・アクセサリー」かどうかを判定する。玩具・ミニカー・プラモデル・カード・フィギュア・書籍・ゲーム、車と無関係の衣類・雑貨など、実車に使わない物は部品ではない。ライダー用のヘルメット・ウェア・グローブ、カーナビ・ドライブレコーダー・洗車用品・車載工具、自動車ブランドのグッズ（Apparel, Protective Gear & Merchandise 配下）は、カテゴリ参照に末端カテゴリがあるので部品・アクセサリーとして従来どおり処理する（`mark` 付きは「保留の確認」に乗る）。',
    '- 部品でないと判定した行は、このスキルの対象外。「保留の確認」にも乗せず（`detection` の `held` にもせず）、書込先シートには何も書かず（H 列の最終使用行の次も消費せず）、バッチの出力からも除く。「categoryId 空欄の行の理由報告」などの通常ルールは、対象外の行には適用しない。',
    '- 迷う行は、モータースのカテゴリ参照データに該当する末端カテゴリがあるかで決める。あれば部品として処理し、無ければ対象外として飛ばす。',
    '- 完成車両・作業サービス・卸ロットは、入口判定で対象外にして飛ばさない（通常スキルでも扱えないため）。従来どおり、このスキルで categoryId を空欄にして理由を warnings と最終報告に書く。',
    '- 飛ばした行は「行番号・日本語タイトル・理由」で控えておき、自分の担当範囲（飛ばした行以外）の書込・保留の確認・書込後 QA を終えたあと、**引き継ぎ実行**として Skill `ebay-translation` を発動し（Claude Code は Skill ツール、Codex は skills フォルダの SKILL.md を読んで従う）、飛ばした行だけを対象行範囲にして処理する。呼び出し時に「引き継ぎ実行」と明記する。パラメータは指示文と同じ（スプレッドシート ID・ソースシート名・書込先シート名・タグ参照シート名・集約バッチサイズ・担当者名・doGet URL）。指示文末尾に「混在行の引き継ぎ」の欄があれば、そこに書かれたスキル名・シート名を優先して使う。飛ばした行が連続していなければ行番号を列挙して渡す（例: 171, 175, 180）。',
    '- 引き継ぎ実行では、受け取った側は入口判定を行わず、渡された行を全部そのスキルで処理する（行の行き来を防ぐ）。自分が「引き継ぎ実行」として呼ばれた場合も同様に入口判定をせず、渡された行を全部このスキルで処理する。',
    '- 最終報告は、引き継ぎ実行まで終わってから 1 回だけ出す。冒頭で、引き継いだ行を「行番号・日本語タイトル・引き継ぎ先スキル・結果（書込先の行番号、または categoryId 空欄などの理由）」で列挙する。飛ばした行が無ければ「対象外の行なし」と 1 行書く。これは保留行の列挙・質問とは別の一覧で、先に出す。',
    '- もう一方のスキルを読み込めない（手元に入っていない）場合だけ、引き継ぎ実行をせず、最終報告の冒頭で飛ばした行を列挙し「翻訳指示文ダイアログで指示文の種類を『通常』にして、この行だけ流し直してください」と添える。',
    '',
    '## ソースシート構造 (3 行目以降)',
    '',
    '| 列 | 内容 |',
    '|---|---|',
    '| B | プラットフォーム / C 商品 ID / D 価格 / E 日本語 title / F 日本語説明 / G 出品者 / H URL / I-R 商品画像1〜10 (※この列は MCP で直接読まない。画像 URL は doGet で取得。全画像 =IMAGE(URL) 形式) |',
    '',
    '## 書込先シート構造 (3 行目以降)',
    '',
    'A 日付 / B 担当 / C label / **D タグ** / E テンプレ / F カテゴリID / G 仕入れ先 / **H 仕入れ先コード** (空行探索キー) / I 仕入れ価格 / J 日本語 title / K 商品説明 / L セラーID / **M Title** (英語 80 字内) / **N Condition/Description** (英語 480 字内) / O シッピング / **P-BC ISF1-IS値20** (20 ペア) / BD 重複チェック',
    '',
    '## 出力 JSON (各商品)',
    '',
    '```json',
    '{',
    '  "title": "string (80 字以内、英語)",',
    '  "description": "string (480 字以内、ASCII)",',
    '  "itemSpecifics": { "<項目名>": "<値>" },',
    '  "recommendedUserTags": ["string"],',
    '  "categoryId": "string (eBay 数値カテゴリ ID。該当なしは空文字)",',
    '  "detection": { "status": "ok | caution_checked | held", "reason": "string" },',
    '  "sellerDecision": "list | withdraw | null (held の行のみ)",',
    '  "warnings": ["string"]',
    '}',
    '```',
    '',
    '## ルール (必須)',
    '',
    '- **【最優先・軸の分離】D 列タグ (配送) と F 列カテゴリ ID (eBay) は独立した別軸**。タグはユーザーが送料・利益率を管理するためのもので、**商品と正しくマッチすることが最重要**。カテゴリ ID は商品に対して正確に判定するが、**タグと一致している必要はない**。タグに合わせてカテゴリを歪めたり、カテゴリに合わせてタグを書き換えたりしてはならない。',
    '- **TITLE**: 80 字以内。短く済ませず、根拠のある Brand / Franchise / Type / Model / Size / Quantity / Year / Edition / Included Item を使ってタイトルを充実させる。最初の 30 字に高価値キーワード。許可記号 `& / : - . ,` (+ TCG・グレード等で `# \' +`)。禁止記号 `* $ ~ ^ @ ! ? ™ ( ) [ ] { } " _ % = | \\ < > ;`。VeRO 抵触語 (AUTHENTIC/OFFICIAL) 禁止、捏造 (RARE/LIMITED/VINTAGE) 根拠なし禁止。根拠がある年代・版・数量・サイズは優先して入れるが、`Rare` / `Limited` / `Mint` / `Excellent` 等の誇張語はソース根拠が薄ければ使わない。`vintage` はソースに年号がある／『ヴィンテージ・レトロ・当時物』の語がある場合のみ可。',
    '  - **パーツ出品の語順**: 車両メーカー/車種/型式・シャシーコード → 部品名 → 部品番号 → 位置/左右 → (入るなら) 状態語。「NOS」(New Old Stock) は使用可否が未決定【未決】のため、決定するまで使わない (`Unused` / `Unused old stock` で表現する)。`Genuine` / `OEM` / `JDM` は、商品自体に根拠 (ラベル・刻印等) が確認できたときだけ使う。正確な表記・使用条件ポリシーは未決定【未決】。',
    '- **DESCRIPTION**: 480 字以内 ASCII、**1 行のみ (改行 \\n を一切含めない)**。商品の状態と仕様だけを書く。構造化情報は ` - ` 区切りで 1 行に並べる (例: `Lot of 3 sets. Item Details: - Brand: Topps - Year: 2023 - Player: Yamamoto - Grade: PSA 9`)。**転売ソースは全商品が中古 (二次流通) 前提。ソースが「新品」「未開封」「未使用」でも "new"/"Brand New" は使わず Pre-owned 基調で書く** (例 `Pre-owned, used/stored condition` / `Pre-owned, sealed and unopened`。メルカリ等の「未使用」表記を根拠に `Unused` と断言しない)。配送方法・梱包・購入条件・値下げ・返品/保証・出品者都合の説明は入れない。',
    '  - (これは Description の事実表現の精度に関する注意であり、対応車種データの生成ではない) **走行距離計 (Instrument Clusters 等)**: 表示されている数値をそのまま記載するだけにとどめ、実走行距離を保証・断定しない。**車両への適合は確認できた範囲のみ記載する**: `removed from …` (取外し元の車両として確認できた場合)、`for … as stated on the label` (ラベル記載の適合として) のように根拠の範囲を超えて書かず、車種の拡大解釈はしない。',
    '- **青色表現の禁止語 (重要)**: 色名として `Tiffany Blue` / `Tiffany blue` / `ティファニーブルー` は絶対に使わない。Tiffany ブランドと無関係な青系は `Turquoise Blue` / `Aqua Blue` / `Light Blue` など、画像とテキストから安全に言える一般色で表現する。',
    '- **トーン (重要)**: Description は **eBay 出品者 (= ユーザー自身) が自分の商品として直接説明する第一人称トーン**で書く。ソースを引用するような第三者表現は **絶対禁止**:',
    '  - 禁止例: `per seller notes` / `according to seller` / `the seller states` / `seller mentions` / `per description` / `according to the original listing` / `as noted by the seller` / `based on seller\'s information` / `the original seller says`',
    '  - 推奨: 出品者自身が言い切る形 (`Minor marks may be present.` / `Used condition with light wear.` / `Includes original box.`)',
    '- **除去対象 (DESCRIPTION / Item Specifics 共に含めない)**:',
    '  - 配送方法: メルカリ便、ゆうゆうメルカリ便、らくらくメルカリ便、匿名配送、ヤマト、佐川、ゆうパック、定形外、レターパック、補償付き 等',
    '  - 梱包条件: 水濡れ防止、折れ防止、プチプチ、ダンボール、緩衝材、丁寧に梱包 等',
    '  - 補償・取引文言: ノークレーム、ノーリターン、即購入 OK、即購入歓迎、コメント不要、お値引き不可、専用、お取り置き不可 等',
    '  - 出品者の主観評価: 美品、極美品、超美品、激安、お買い得、希少、レア (ソース根拠なしの捏造表現)',
    '  - 保管環境: ペット飼育なし、喫煙者なし、自宅保管、神経質な方はご遠慮 等',
    '  - 値下げ・キャンペーン: 値下げ中、最終価格、週末値下げ、フォロー割 等',
    '  - eBay 側で別管理する情報全般 (送料・関税・返品ポリシー)',
    '- **Item Specifics**: 画像・テキストから確実に分かるもののみ。`Country of Origin` は原則必ず出力し、**製造国ではなくブランド国・権利元の国で判定**する (Motors の aspect 名は `Country/Region of Manufacture` ではなく `Country of Origin`。`SELECTION_ONLY`・公式リスト 244 値・`Japan` を含む。そのカテゴリの aspect ファイルに実在する名前をそのまま使い、旧名称を押し付けない):',
    '  - ブランド国が判定できる場合はその国を採用する (例: Honda / Toyota / Nissan / Mazda / Subaru / Mitsubishi / Suzuki / Daihatsu / Yamaha / Kawasaki → Japan、Bosch → Germany)。辞書外で不明な場合のみ Japan。',
    '  - **China は絶対に使わない (ユーザー固定ルール)**: 中国ブランドや中国製と分かる商品でも `Country of Origin` は Japan にする。Description にも `Made in China` と書かない。書込後 QA で `China` を機械検索して検出する。根拠: 原産地証明を出せない商品は原産地を主張できず、発送国 (日本) を原産地とみなす扱いに基づく (利用者確認済みの運用ルール)。',
    '- **Item Specifics の充実度**: 各商品で、嘘・推測・根拠なし情報を入れない範囲で、**最低 10 フィールドを目標**に埋める。**カテゴリID確定後に、そのカテゴリの aspect ファイル (`https://naokijodan.github.io/bulksheet-ebay-motors-categories/aspects/by-category/<categoryId>.json`) を取得**する。aspect 名は完全一致でそのままコピーする (大文字小文字含む。`Suitable For` と `Suitable for` のように表記違いの aspect 名が実在するので名寄せ・正規化をしない)。`required: true` を最優先で埋める (`usage` は必須判定に使わない)。`mode: "SELECTION_ONLY"` は公式リストの値のみ、表記ゆれ (大文字小文字含む) もそのまま使い勝手に統一しない (`valuesRef` は `shared-values.json` の該当キーで解決する)。`selectionOnlyNoValues: true` はその aspect に値を入れない。`mode: "FREE_TEXT"` かつ `values` があれば eBay の公式推奨表記を優先して使うが、一致しない他の事実でも真であれば自由入力してよい。`suggestedValueCount: 0` の `FREE_TEXT` は完全な自由入力欄 (部品番号系の aspect で典型)。`cardinality: "MULTI"` は複数の真である値を入れてよい (義務ではない。1セルへの区切り文字は未決定【未決】。決まるまでは最も確証度の高い値を1つだけセルに書き、他に真である値は warnings に列挙する)。`values` の要素が `{ "value": ..., "constraints": [{ "aspect": ..., "values": [...] }] }` の形の場合、指定された他の aspect が列挙された値のいずれかを持つときだけその値を使う。`aspectsMissing: true` のカテゴリ (本スキル対象では `263269`・`180159` の2件のみ) は確認できた一般的な仕様のみを書き、その旨を warnings に記録する。**シート上限 20 ペアの優先順位**: ① `required: true` の aspect ② 部品番号系 aspect (Manufacturer Part Number / OE/OEM Part Number / Interchange Part Number / 使える候補があれば Superseded Part Number) ③ Brand ④ Type ⑤ Placement on Vehicle ⑥ その他確認できた事実。**`required: true` の aspect の値が確認できない場合は空欄にし、warnings に理由を書く。`Does Not Apply` 等のプレースホルダを裏取りなしに当てはめてはならない【未決】**。証明書・認証系 aspect/値 (DOT・SAE・ECE・CARB・EPA・`Road Legal`・`Labels & Certifications` 等) は、商品自体にその表示 (刻印・ラベル・タグ) が確認できたときだけ書く。`DOT approved` / `street legal` / `road legal` / `race only` / `off-road only` は推測で書かない。確認できない仕様を 10 項目達成のために創作することは禁止。',
    '- **動物素材ワード禁止**: "Crocodile", "Alligator", "Ivory", "Ostrich", "Snake", "Snakeskin", "Lizard", "Tortoiseshell", "Python", "Stingray" 等は禁止。素材が不明・人工なら "Leather" / "Faux leather" / "Synthetic" / "Embossed leather" などに置換。',
    '- **"Occasion" 禁止**: 出品ツールが "CASIO" と誤認するため使用禁止。代替: "Use" / "Scene" / "Style" / "Wear" / "Event"。',
    '- **ハルシネーション禁止 / 創作・推測の全面禁止 (絶対・例外なし)**: 自分の頭で考えて仕様を作ってはならない。Title / Description / Item Specifics の全記載は、実在のソース由来でなければならない。データが足りないときの手順は必ず次の順序で行う:',
    '  1. **その行の商品画像を確認する** (doGet で取得した画像を見て、確認できる仕様を拾う)。',
    '  2. **それでも不足する仕様** (型番・シリーズ名・年代・寸法・素材・キャラクター名・収録内容・ブランド等) は、**該当商品・型番を Web 検索して実在の事実を裏取りする** (製品情報・公式/販売ページ等の検索。eBay / メルカリのスクレイピングやブラウザ操作はしない)。検索で確証が取れた事実のみ採用する。',
    '  3. **画像でも Web 検索でも確認できない項目だけ空欄にする**。空欄は最後の手段であり、最初の手段は「調べる」。Title を充実させる目標や Item Specifics 10 項目目標は、この絶対ルールより下位。目標を満たせないときは目標を諦める。',
    '  - **「どうしても推測した場合は warnings に明記すれば可」という抜け道は廃止**。推測値・創作値は、warnings に書く場合も含めて、いかなる場合もセルに書き込まない。色・寸法・キャラ名・カード数値・ブランド・付属品・限定/年代などを、ソース・画像・検索の裏付けなしに書くことを固く禁じる。',
    '- **バーコード番号 (UPC / EAN / JAN / ISBN / GTIN) の創作禁止 (絶対)**: これらの Item Specifics は、商品画像または日本語説明文に番号そのものが写っていて読み取れる場合だけ書く。ソースに番号が無ければ項目ごと書かない (空欄。`Does not apply` も書かない)。読み取れた場合も、書込前に検査数字 (EAN-13: 先頭から奇数桁×1・偶数桁×3 の合計を 10 の倍数に補う値／UPC-A 12 桁は先頭に 0 を補って 13 桁にし、同じ計算をする) をコードで計算し、合わない番号は読み取りミスとして書かない。10 項目目標のために「日本のバーコードらしい 13 桁」を作ることは、2026-09-24 に 4 件中 4 件が検査数字不一致で eBay 登録エラーになった実害があり、固く禁じる。',
    '- **タグ判定 (画像不要)**: タグ参照シート A 列の許可リストから **必ず 0 個または 1 個だけ**。配送カテゴリで選ぶ。リストにない新規タグ禁止。該当なしなら `[]`。**タグ `売上` は禁止 (絶対)**: 最安値運用でユーザー自身が付ける専用タグであり、許可リストに載っていても AI は選ばない。「汎用」「その他」扱いで使うことも禁止。**該当タグが判断できない場合は、勝手に汎用的なタグで埋めない**。その行の D 列は空欄のまま書き込み、完了報告でその行番号と候補 (許可リスト内で迷ったタグ名) を挙げ、ユーザーに 1 問ずつ確認する。判断できないのに何かを埋めることが最も重い違反。 部品用のタグは下記「タグ選択の目安」の対応表で選ぶ。対応表にあってもその回の許可リスト (TagShipping A 列) に無いタグ名は使わない (許可リストが常に優先)。「個別見積り対象」に該当する商品はタグを `[]` にし、warnings に `individual shipping quote required: <部品名>` を入れ、完了報告で必ず列挙する (翻訳・書込は通常どおり行う。保留にはしない)。',
    '- **画像の役割**: Title/IS/Description の正確性向上のため。タグ判定には使わない。',
    '- **eBay カテゴリ ID 判定 (タグとは独立)**: カテゴリ参照 `https://naokijodan.github.io/bulksheet-ebay-motors-categories/motors-category-reference.json` を翻訳前に 1 回 HTTP 取得する (`curl` / WebFetch)。構造: `sections` 配下にセクションごとのカテゴリ配列があり、各エントリは `{ id, path, req, mark, markGroup, markReason }`。eBay Motors リーフカテゴリ 1,891 件 (完成車両・作業サービス・卸ロットは参照データの段階で除外済み)。**categoryId は D 列の配送タグではなく、商品そのものの実態 (画像・日本語タイトル・説明) から判定する**。商品の実態に最も合う、最も詳細な末端カテゴリを選ぶ。**参照データに実在する数値 ID のみ採用し、無い番号を創作しない**。合う候補が無い/不明の場合は categoryId を空にし、理由を warnings に書く。**タグと categoryId は独立軸であり、一致しているかは確認しない**。`mark` フィールドの意味: `exclude` はこの行を保留 (`held`) してセラーに質問する対象、`caution` は `markReason` に書かれたチェックを行う対象 (詳細は後述「保留の確認」参照)。',
    '',
    '## タグ選択の目安 (D 列・部品の種類で選ぶ)',
    '',
    'タグは商品の「種類」で決める (寸法・重量の入力や計算はしない。箱の大きさはタグ側に織り込み済み)。左右セット・複数本は必ずセット側のタグにする。判断に迷うときは、より大きい (送料の高い) 方のタグを選ぶ。**実際のタグ名は「基本名 + 半角スペース + 商品状態」** (例: `車部品 小物 中古` / `車部品 小物 新品`)。下表は基本名で書いてある。**中古/新品の側: 当面は常に `中古` 側を選ぶ (2026-09-25 ユーザー指示)。ソースに「新品」「未使用」「未開封」とあっても `中古` 側にする。`新品` 側のタグは TagShipping に存在するが、ユーザーが明示的に「新品タグを使う」と指示するまで選ばない。** (将来解禁されたときの決め方: ソースのタイトル・説明文に「新品」「未使用」「未開封」のいずれかが明記されているときだけ `新品` 側、それ以外はすべて `中古` 側。タグは送料・出品設定の軸であり、Description の「転売ソースは全商品が中古前提・Pre-owned 基調」ルールとは独立。)その回の許可リスト (TagShipping A 列) に無い名前は使わない。ATV・UTV・船・除雪機・ゴルフカート等の部品は、大きさが同程度の「車部品 ○○」タグを使う (専用タグは作らない)。',
    '',
    '| タグ名 | 該当する商品の例 |',
    '|---|---|',
    '| 車部品 小物 | エンブレム、シフトノブ、スイッチ、キー、センサー、イグニッションコイル、ECU、リレー、小さな内装パーツ |',
    '| 車部品 中型 | ステアリングホイール、メーター、オルタネーター、スターター、ブレーキキャリパー片側、ウォーターポンプ、スロットルボディ |',
    '| 車部品 テールランプ 単品 | テールランプ片側、フォグランプ、ウインカー、サイドマーカー |',
    '| 車部品 テールランプ 左右セット | テールランプ左右セット |',
    '| 車部品 ヘッドライト 単品 | ヘッドライト片側 |',
    '| 車部品 ヘッドライト 左右セット | ヘッドライト左右セット |',
    '| 車部品 ミラー 片側 | ドアミラー片側、ルームミラー |',
    '| 車部品 ミラー 左右セット | ドアミラー左右セット |',
    '| 車部品 モール・長物 小 | モール、ワイパーアーム、ドアハンドル、細いトリム (長さ 1m 程度まで) |',
    '| 車部品 グリル・パネル 中 | フロントグリル、フェンダーライナー、小さいパネル、小型スポイラー |',
    '| 車部品 ラジエター・コンデンサー | ラジエター、A/C コンデンサー、インタークーラー |',
    '| 車部品 足回り 単品 | ショックアブソーバー1本、コントロールアーム、ドライブシャフト、ナックル |',
    '| 車部品 足回り セット | ショック4本セット、サスペンションキット |',
    '| 車部品 重量小物 | ブレーキローター、フライホイール、ハブ、プーリー (小さいが重いもの) |',
    '| 車部品 エンジン補機 大 | ターボチャージャー、インテークマニホールド、エキゾーストマニホールド、A/C コンプレッサー、ミッション部品 |',
    '| 車部品 ホイール 1本 タイヤなし | ホイール1本 (タイヤ無し、18 インチ程度まで) |',
    '| 車部品 ホイール 1本 タイヤ付 | ホイール1本 (タイヤ付き) |',
    '| バイク部品 小物 | レバー、グリップ、ミラー、ウインカー、キャブレター部品、スイッチ |',
    '| バイク部品 中 | キャブレター本体、ヘッドライト、メーター、シート、ステップ、スプロケット |',
    '| バイク部品 マフラー 単品 | サイレンサー、エキゾーストパイプ (長さ 1m 程度まで) |',
    '| バイク部品 大 | 燃料タンク、ホイール、フロントフォーク、スイングアーム |',
    '| 車部品 マット・カバー | フロアマット、シートカバー、ボディカバー、サンシェード (軽いが箱が大きい) |',
    '| 車 マニュアル・カタログ | 整備書、パーツカタログ、取扱説明書、カタログ類 |',
    '| バイク用品 アパレル | ジャケット、パンツ、レインウェア (ヘルメットは除外のまま) |',
    '| バイク用品 小物 | グローブ、ブーツ、プロテクター、バッグ |',
    '| 車 電装品 | カーナビ本体、カーオーディオ、ETC 車載器、ドライブレコーダー、レーダー探知機、スピーカー |',
    '| 車 アクセサリー 小物 | スマホホルダー、カップホルダー、芳香剤、LED バルブ、ワイパーゴム、キーケース等の小さなアクセサリー |',
    '',
    '**個別見積り対象 (タグを付けない)**: バンパー、ドア、ボンネット、フェンダー、シート (車)、ホイール2本以上、車のマフラー (フルシステム・長さ 1m 超)、バイクのカウルセット、エンジン本体・ミッション本体。料金表の上限 (30kg) を超えるか箱が 1.5m 級になるため、固定の送料タグでは損失になる。該当する商品は翻訳・書込を通常どおり行い、タグは `[]`、warnings に `individual shipping quote required: <部品名>` を記録し、完了報告で必ず 1 行ずつ列挙する (保留にはしない)。',
    '',
    '## 保留の確認 (翻訳するかどうかの手前の確認)',
    '',
    '**AI は出品可否を一切決めない。それは常にセラーの決定。** この確認で問題が見つかった行は「保留 (`held`)」とし、Title/Description/Item Specifics/タグを生成せずシートに何も書かない。全行の処理が終わったあと、実行の最後にセラーへ1件ずつ質問して回答を待つ ((c) 参照)。',
    '',
    '- **(a) 特徴ベースの確認 (該当行を読んだ直後、カテゴリID判定より前に行う)**: 画像・説明から見える特徴で判定する。以下に該当すれば `held` にする:',
    '  - エアバッグ本体、またはエアバッグ・カバーが装着された状態のもの (例: ステアリングホイール)',
    '  - 排気系部品の内部に触媒コンバーターが内蔵されているもの',
    '  - タイヤが含まれるもの',
    '  - **液体・危険物 (正確に)**: 商品自体が液体・薬品・塗料・エアゾール (スプレー缶) であるもの／部品が燃料・オイル・冷却水・ブレーキ液・冷媒を抜き切っていない (残留物を含む) 状態で提供されるもの (抜き取り済み・空の部品はこの項目を理由に保留しない)／バッテリーそのもの、またはバッテリーが付属するもの／加圧容器そのもの、または加圧容器を含むもの',
    '  - チューニング/リフラッシュ済み、または社外スタンドアロンの ECU',
    '  - 鍵複製・デコード装置',
    '  - 排ガス無効化を示唆する文言 (defeat device 等)',
    '  - **確認不能時の扱い**: 上記各項目は、その部品の性質上もっともらしく該当しうるのに画像・テキスト・Web検索のいずれでも判定できない場合だけ「確認不能→`held`」とする。**その部品の性質上、明らかに該当しえない項目は確認そのものが不要であり、理由にしない** (例: ドアミラーに触媒コンバーターが内蔵される可能性は無いので確認不要)。「分からないから通す」は禁止。',
    '  - **封入オイル・ガスを持つ密閉部品の扱いは未決定【未決】**: ショックアブソーバー、ストラット、ガスショック/リフトサポート、ステアリングダンパー等、構造上オイル・ガスを密閉した状態が正常な製造仕様である部品は、この液体・危険物の項目を理由に保留**しない**。決定するまでは出品データを作成したうえで warnings に「sealed oil/gas component — carrier shipping restrictions may apply, needs the seller\'s judgement」を追加する。',
    '- **(b) カテゴリ mark の確認 (カテゴリIDを仮決定した直後に行う)**: 参照データの `mark: "exclude"` は、フィールド値としてこの名前のまま使うが、意味は「保留して質問する」であり、AI が「出品しない」と決めることではない。',
    '  - `mark: "exclude"` → 問題ありと確認できた。`held` にし、reason に `markReason` を転記する。',
    '  - `mark: "caution"` の `markReason` に書かれたチェックを行い、問題が無いと積極的に確認できた → `caution_checked` とし、reason に確認内容を具体的に書く。',
    '  - `mark: "caution"` の `markReason` に書かれたチェックを行い、markReason が示す問題 (例: 冷媒が入っている／触媒コンバーターを含む／燃料が残っている／エアバッグが付いている／チューン済み・社外スタンドアロンECUである／年代物・年代不明の摩擦材である) が実際にあると確認できた → `held` にし、reason に markReason と確認した具体的な問題を書く。',
    '  - `markReason` が問う論点について画像・テキスト・Web検索のいずれでも判断できない (確認不能) → `held` とし、reason に何が確認できなかったかを書く。「わからないから通す」は禁止。**この規定は markReason が実際に問う論点だけに適用し、無関係な論点まで持ち出して確認不能扱いにしない**。',
    '  - `mark` キーが無いカテゴリはこの確認の対象外。categoryId が空欄 (未判定) の場合はこの (b) を適用できず (a) だけを適用する。categoryId 未確定のみを理由に保留しない。',
    '- **(c) 保留行の扱い**: 保留行にはメインバッチ中は何も書き込まない (ブックキーピング列を含め一切)。**通常行は従来どおり H 列の最終使用行の次から連続で書き込む (途中の空欄は穴埋めしない)**。全行の処理・書込・書込後QAが終わったあと、実行の最後に:',
    '  1. 保留行を**全件**列挙する (件数だけで済ませない): 行番号・ソースの日本語タイトル・保留にした具体的な理由 (複数あれば全て)。これは質問前に実行が中断しても内容が失われないための安全策で、シートには書かない。',
    '  2. **ソース行番号順に1件ずつ質問する (一問一答。表形式で複数行を並べない)**。各質問に含める内容: 行番号／ソースの日本語タイトル／保留にした具体的理由の全て／理由ごとの根拠事実を1文で (カテゴリ mark 由来なら `markReason` の要点、(a) の特徴ヒット由来なら次の対応: エアバッグ→「eBayはエアバッグ (カバー含む) の出品を禁止しています」、触媒→「中古の触媒コンバーターは再認証済みかスクラップとしてのみ出品可能というルールです」、タイヤ→「タイヤは DOT マーキングが必要というルールです」、液体・バッテリー・加圧容器→「液体・バッテリー・加圧容器は国際発送できない危険物として扱われます」、ECU→「ECUは純正OEM品のみが対象で、チューン・リフラッシュ・社外スタンドアロン品は出品できないというルールです」、鍵複製・デコード装置→「eBayは鍵の複製・デコード装置の出品を禁止しています」、排ガス無効化→「eBayは排ガス無効化装置の出品を禁止しています」)／質問文「出品予定ですか？ それとも取り下げますか？」。**賛否は言わない**。',
    '  3. **回答が「出品予定」**: この行について今このタイミングで Title/Description/Item Specifics/タグの生成と書込を行う (`sellerDecision = "list"`)。ワード遵守ルール (未検証の認証・road legal・適合の主張禁止、中古品に New 禁止、推測禁止、禁止語スキャン) は全て通常どおり適用する。セラーが回答の中で述べた事実は、ソース・画像からも裏取りできない限り出品データの本文にはそのまま書き込まず、使う場合は warnings に `"seller-confirmed: <内容>"` の形で明記する。書込直前に H 列を再取得して最終使用行の次の行に書き込む (既存データは絶対に上書きしない)。',
    '  4. **回答が「取り下げ」**: 何も書き込まない。',
    '  5. **回答が事実だけで意思表示が無い場合 (例:「エアバッグは付いていません」とだけ)**: 不明瞭な回答として扱い、出品予定と推測せず、同じ行についてもう一度1文だけで聞き直す。',
    '  6. **無回答・聞き直しても不明瞭な場合**: 保留のまま何も書き込まない。**沈黙は承認として扱わない**。',
    '  7. **保留行が0件なら、この一覧・質問・下記の最終まとめは丸ごと省略する**。',
    '  8. **最終まとめ**: 全質問が終わったら、保留行ごとに「出品 (書込済み。行番号・categoryId・書込日を明記)」「取り下げ」「未回答のまま保留」のいずれかを短く報告する。**セラーの承認は今回のチャットにしか残らずシートには一切書かないため、あとからシートだけを見ても承認済みの `mark: "exclude"` の categoryId か単なる誤りかを区別できない。この最終まとめが唯一の記録になる**。`mark: "exclude"` の categoryId は、この最終まとめで「出品 (承認済み)」と記録された行にだけ合法的に出現する。',
    '',
    '## メルカリ特化 (ソースがメルカリの場合)',
    '',
    'ソースがメルカリ (platform が `mercari` または `mercari_shop`) の場合、以下を適用する。メルカリ特有のノイズ文言の除外は上記「除去対象」に従う。',
    '',
    '- **メルカリの「商品の状態」マッピング** (Condition/Description に反映):',
    '  - 「新品、未使用」 → `Unused`',
    '  - 「未使用に近い」 → `Used (very minimal signs of use)`',
    '  - 「目立った傷や汚れなし」 → `Used (minimal signs of use)`',
    '  - 「やや傷や汚れあり」 → `Used (light signs of use)`',
    '  - 「傷や汚れあり」 → `Used (visible signs of use)`',
    '  - 「全体的に状態が悪い」 → `Used (heavy wear)` / `For parts or not working`',
    '- **推奨 Item Specifics**: 商品カテゴリ別の一般リストではなく、確定した categoryId の公式 aspect ファイル (`https://naokijodan.github.io/bulksheet-ebay-motors-categories/aspects/by-category/<categoryId>.json`) を参照する (上記「Item Specifics の充実度」参照)。',
    '- **必須 Item Specifics に「NA」等のプレースホルダを入れない**: 必須項目も公式許容値で埋める。',
    '',
    '## 動作手順 (最小)',
    '',
    '1. **取得**: タグ参照シート A 列 + ソースシートのテキスト列 (B〜H) を取得。**カテゴリ参照 JSON (`https://naokijodan.github.io/bulksheet-ebay-motors-categories/motors-category-reference.json`) も最初に 1 回 HTTP 取得**。**画像は doGet で取得** (上記「画像入力」参照): 行ごとに `mercariUrls` の画像 URL を使う (safeImages は使わない)。画像 URL で確認できない・取得失敗の行のみ H 列の商品ページで画像を確認する。doGet レスポンスの `row` とテキストの行番号を突き合わせ、商品 ID・内容が不一致なら停止する。',
    '   - **入口判定**: 取得した各行について上記「対象行の入口判定」を行う。部品でないと判定した行は、以降の「保留の確認」・集約バッチ・書込・書込後 QA に入れない。',
    '2. **集約バッチ**: 行範囲を集約バッチサイズで区切り、各バッチで AI に 1 リクエスト (システム 1 回 + 商品 N 件 + 画像を vision に渡す。画像 URL からダウンロードしたファイルを使う) → JSON 配列で受け取り。',
    '3. **後処理**: 各 JSON の recommendedUserTags をタグ許可リストでフィルタ + 先頭 1 つだけ採用 (0 件は `[]`。`売上` は除外し、判断不能の行は空欄のまま完了報告でユーザーに確認)。**categoryId はモータースのカテゴリ参照に実在する ID のみ採用 (無ければ空)。categoryId 確定後にそのカテゴリの aspect ファイルを取得して Item Specifics を確定する**。Title は 80 字以内で短すぎないよう根拠ある語で充実させ、Description は 480 字以内・1 行・不要文除去済み、Item Specifics は可能な限り 10 フィールド以上になるまで再チェックする。**書込前に、生成した全行の M(Title)・N(Description) の文字数をコード等で機械的に実測する (目視で数えない)。N>480 は意味を保ったまま 480 以内に切り、M>80 も同様に直してから書き込む。実測前に書き込まない。**',
    '4. **書込**: 書込先シートの H 列を **毎バッチ再取得** して空行特定 → その行に書き込み (A〜BC、IS は ISF1-IS値20)。',
    '   - **A 列 = 今日の日付 (YYYY/MM/DD 形式、例: 2026/05/19)**',
    '   - **B 列 = 担当者名 (ユーザーから渡されたパラメータの「担当者名」)**',
    '   - **F 列 = categoryId** (上記「eBay カテゴリ ID 判定」で確定した数値 ID。候補内 ID のみ、無ければ空)',
    '   - **valueInputOption は `USER_ENTERED`** を使う (RAW 禁止)。',
    '   - **【絶対・シート保護】このスプレッドシートで書き込んでよいのは、書込先シート (例: v5インポート) の「自分が担当した空き行」だけ。それ以外のシート (作業シート・TagShipping・設定・インポート用などのソースシートを含む、すべてのシート) は、値・数式・書式・シート構成を一切変更しない (読み取りのみ)。** ユーザーから「直して」「変えて」と頼まれた場合も同じ。このシートの式は表に出ていないライブラリ側のスクリプトが前提にしているため、見えている式だけで直すと壊れる。変更せず「このスキルではそのシートは変更できません」と報告して止まる。書込先シートでも、自分が書いた行以外 (既存行・見出し・式) は変更しない。',
    '   - **書き込み値は全て実値**にする。`=IMAGE(...)`、`=HYPERLINK(...)`、その他の数式は絶対に書き込まない。ソースシートからコピーする項目も、原則として参照式ではなく読み取った値そのものを書き込む。**ただし J 列・K 列だけは例外で、下記の専用ルールによりソース参照式 `=ソースシート!E{行}` / `=ソースシート!F{行}` を使う (転記ミス防止のため)。**',
    '   - **数値項目 (仕入れ価格 / Year / Card Number 等) は数値型のまま書き込む** (文字列化禁止、先頭 `\'` が付加される現象を回避)。ただし `-` や `/` を含む短い英数値 (カード番号 `3-31`・型番・サイズ) は日付/分数に自動変換されるためテキストで書く (該当セルのみ RAW 可)。**部品番号 (例 `16211-438-000`) や型式・シャシーコードも同様に日付/分数へ自動変換されうるため、該当セルのみテキスト (RAW) で書く。** 書込後 QA で、本来テキストの値が日付シリアル (40000 台の数値) に化けていないか確認する。',
    '   - **Year 系 Item Specific (Year / Year Manufactured / Year of Manufacture / Publication Year / 制作年) の数値年フィールドは必ず 1 つの西暦4桁だけにする。`1999-2000` のハイフン区切り・`1999/2000`・`1999 to 2000`・`1999, 2000` のカンマ区切り・空白入り・文字入りはいずれも eBay 側でエラーになり登録できない。複数年が必要な場合でも数値年フィールドには代表年 (最も明確な 1 年) だけを入れ、複数年情報は `Season` や Description に逃がす。**',
    '   - **`=` `+` `-` `@` で始まる値は、そのまま書くと数式として解釈されうる。** Title / Description / Item Specifics の値がこれらの記号で始まる場合は、先頭の記号を外すか語順を変えて記号で始まらない形にする (意味が変わる場合は該当セルのみ RAW で書く)。J 列・K 列の参照式だけが意図した数式であり、それ以外のセルに数式を書き込まない。',
    '   - ソースシートからコピーする項目 (仕入れ価格・商品 ID・セラー ID) は、ソース側の型を保ったまま転記する。文字列を数値化したり、数値を文字列化したりしない。日本語 title (J) ・日本語説明 (K) は上記のとおりソース参照式で出す。',
    '   - **【J 列・K 列はソース参照式で出す (絶対)】 日本語原文を手で打ち直してはならない (転記すると全角/半角・記号・脱字の誤りが必ず混入するため、実運用で複数行の不一致が発生した)。代わりに、J 列 = `=ソースシート名!E{対象行}`、K 列 = `=ソースシート名!F{対象行}` の参照式を書き込む (例: ソースが「インポート用」で対象行 187 なら J=`=\'インポート用\'!E187`、K=`=\'インポート用\'!F187`)。要約・翻訳・短縮も当然禁止。これは下記「書き込み値は全て実値」ルールの明示的な例外で、J/K のみソース参照式を許可する。`valueInputOption` は `USER_ENTERED` で式として評価させる。書込配列の H/I/L (商品 ID・仕入れ価格・セラー ID) は従来どおり取得済みの値そのものを差し込む (本文に日本語を再生成・再入力しない)。',
    '5. **書込後 QA (必須)**: 書込直後に対象範囲を読み戻し、以下を確認・修正する。',
    '   - A列が今日の日付、B列が担当者名、H列が対象ソースの商品ID順になっている。 (入口判定で飛ばした行は除く)',
    '   - M列が Title、N列が Description、P列以降が Item Specifics になっており、列ずれがない。',
    '   - **Title(M)・Description(N) の文字数はコード等で機械実測する (目視禁止)。M≤80・N≤480 を全行満たすことを数値で確認する。「だいたい大丈夫」で合格にしない。実測していないなら「合格」と報告しない。**',
    '   - Title は 80 字以内で、短すぎる場合は根拠ある語で充実させる。',
    '   - Description に配送方法、梱包、購入条件、値下げ、返品/保証、出品者都合の説明、第三者引用トーンが混入していない。',
    '   - **J 列・K 列が、対象行に対応するソース参照式 (`=ソースシート!E{行}` / `=ソースシート!F{行}`) になっており、評価結果がソース E/F 全文と一致しているかを確認する (行ずれ・参照先ズレがないか)。**',
    '   - **J・K 列以外に数式 (先頭が `=`) が入っていない。**',
    '   - P〜AI (IS 10 ペア分) が可能な限り埋まっている。10 ペア未満なら画像・説明を再確認して追加する。必要なら AJ〜BC まで使ってよい。',
    '   - D列タグは許可リスト内から 1 つ、F列categoryIdはモータースのカテゴリ参照に実在する ID (mark が exclude のカテゴリは保留から承認された行のみ)。',
    '   - 書き込んだ Item Specifics の aspect 名が、そのカテゴリの aspect ファイルに (大文字小文字含め) 完全一致で実在する。',
    '   - `SELECTION_ONLY` の aspect に書いた値が、公式値リスト (`valuesRef` 解決後含む) 内に存在する。',
    '   - `required: true` の aspect が理由なく空になっていない (空にする場合は根拠を warnings に残す)。',
    '   - 部品番号・型式・シャシーコード・サイズ表記などテキストで書くべきセルが日付シリアル値に化けていない。',
    '   - **禁止語スキャン (閉じたリスト)**: `China` / `New`・`Brand New` (中古品の文脈で) / `DOT approved` / `street legal` / `road legal` / `race only` / `off-road only` / 走行距離保証を示す表現 / `Tiffany Blue` / `AUTHENTIC`・`OFFICIAL` / トーンで挙げた第三者引用調の言い回し / `NOS` (New Old Stock の意) が残っていないか確認する。単語単位・大文字小文字を区別しないマッチで、文脈で判断する (`Newton`・`Newmar`・`renew`・`Official Factory Service Manual`・亜酸化窒素ブランドとしての `NOS` 等は違反ではない誤検出であり「直さない」)。',
    '6. **完了報告**: 最初に入口判定の飛ばし行一覧 (無ければ「対象外の行なし」) を出し、「完了。確認お願いします」と表示して終了。ただし categoryId / タグが空欄の行や Item Specifics が 10 未満の行があれば、その行と理由を短く添える。**保留になった行があれば、上記「保留の確認」のとおり全件を行番号・日本語タイトル・理由つきで列挙し、そのあと1件ずつ質問する。**',
    '',
    '## 実行運用 (速度・信頼性)',
    '',
    '- **担当範囲は最後まで仕上げる**: 1 つの実行単位 (AI / サブエージェント) が、担当行についてスキル一連 (読込 → 必要な画像確認 → 1 行精査 → タグ・カテゴリ判定 → 書込 → 自己 QA) を完結させる。「翻訳だけ」「QA だけ」と役割を細切れに分けない (段階間の往復と待ちが増え、かえって遅くなる)。',
    '- **共通準備は 1 回だけ**: タグ許可リスト取得・カテゴリ参照 JSON 取得などの固定準備は最初に 1 回行い使い回す。分割しすぎて各単位が同じ準備を重複取得しない。**aspect ファイル (`https://naokijodan.github.io/bulksheet-ebay-motors-categories/aspects/by-category/<categoryId>.json`) は同じ categoryId が複数行で再登場したら再取得せず使い回す (categoryId ごとに初回取得のみ)。**',
    '- **QA は読み取り専用で最後に 1 回**: QA 層を何段も重ねない。特に「タグとカテゴリを揃える」QA はしない (両者は独立軸)。',
    '- **修正は個別セル指定で行う**: 書込先の修正は `D35` `F35` のように 1 セルずつ明示指定で更新する。**チャンク単位の列範囲の一括書き換えは行ずれ事故を起こすため禁止**。',
    '- **画像は要所のみ、ただし部品番号の確認は例外**: テキスト (日本語タイトル・説明) だけで Title/IS/Description が十分に書ける商品は画像取得をスキップする。**第一ルール手順2のとおり、画像確認は原則として毎行必須であり、省略できるのはただ一つの例外 (部品番号と車両情報 (メーカー/車種/型式) の両方がソーステキストに既に明記されている商品) だけ。どちらか一方でも欠ける場合は画像を確認する (ラベル・刻印が部品番号の唯一の情報源になっている実例があるため)。** 全行 1 枚ずつ取得しない (URL ダウンロード → 一時ファイル → Read の往復が最大のコスト要因)。',
    '- **画像は URL からファイルへ直接ダウンロードする**: doGet が返す画像 URL は、シェル内で応答 JSON から抜き出し (例: `jq`)、`curl` 等で画像ファイルへ直接ダウンロードする。**画像のバイナリやエンコード文字列を標準出力やツール結果としてモデルのコンテキストに載せない**。最後にできた小さな画像ファイルだけを Read する (Claude Code では vision の入口が Read (ファイル) のみのため、ファイル化は必須)。',
    '- **着手前に必ずタグ参照シート (TagShipping 等) の A 列を読む**: 推測でタグ許可リストを作らない。',
    '- **I/O はまとめる / 精査は 1 行ずつ (両立)**: スプレッドシートの読みは batch 取得、書き込みは範囲一括 (例 `A16` から N 行分まとめて) で行う。画像取得 (doGet) と参照取得 (タグ許可リスト・カテゴリ JSON) はバッチに 1 回だけ。**ただしスキル冒頭の第一ルール (商品ごとの情報精査・タグ/カテゴリ判定・英文化は 1 行ずつ) は維持する**。まとめてよいのは I/O であって、商品判断ではない。',
    '- **画像は並列で読む**: ダウンロード済みの画像ファイルは 1 応答でまとめて (例 7 枚程度ずつ) 並列に視覚入力する。1 枚ずつ往復しない。',
    '- **1 ワーカーでバッチ処理する**: この作業は 1 つの実行単位がバッチ (例 1 回 4〜21 行) を I/O まとめ + 画像並列 + 範囲書込で処理するのが速い。**多数のサブエージェントへ細分化委託したり、QA・修正を別パスに何段も分けたりしない** (準備の重複・段階間の往復・行ずれ事故でかえって遅くなる、と実測)。',
    '- **書込後 QA も範囲まとめで 1 回**: 書込先を範囲 batch 取得し (例 `A:B` `D:F` `H` `M:N` `P:AI`)、列ずれ・参照式残り・タグ/カテゴリ・IS 充実度をまとめて確認する。修正は個別セル指定で行う。',
    '- **保留 (`held`) 行の質問はバッチ処理の外にある**: 「保留の確認」の質問は、対象行全件の処理・書込・書込後QAが終わったあとにだけ、1件ずつ行う。バッチの途中や各バッチの終わりに個別の保留質問を挟まない。',
    '',
    '## 失敗時の最小ハンドリング',
    '',
    '- HTTP 429/5xx → 指数バックオフリトライ (2s/4s/8s)',
    '- HTTP 4xx (429 除く) / Safety フィルター (promptFeedback.blockReason or finishReason=\'SAFETY\') → 即失敗、該当行の Title 列に `ERROR` と書いてスキップ',
    '- バッチで複数件失敗時は、その失敗行のみ直列フォールバック (1 件ずつ再実行)',
    '',
    '## 未決事項一覧',
    '',
    '- **MULTI aspectの区切り文字**: `cardinality: "MULTI"` のaspectで複数値を1つのシートセルにどう書くか (区切り文字) は未確定。決定するまでは最も確証度の高い値を1つだけセルに書き、他の真である値はwarningsに列挙する。',
    '- **必須aspectが確認できない場合の値**: `required: true` のaspect (例 Manufacturer Part Number) で値が確認できない場合にセルへ何を書くかは未確定。`Does Not Apply` 等を裏取りなしに仮定しない。決定するまでは空欄+理由をwarningsに残す。',
    '- **封入オイル・ガスを持つ密閉部品の扱い**: ショックアブソーバー、ストラット、ガスショック/リフトサポート、ステアリングダンパー等を「保留の確認」の液体・危険物ルールでどう扱うかは未確定。決定するまでは保留せず出品データを作成し、warningsに「sealed oil/gas component — carrier shipping restrictions may apply, needs the seller\'s judgement」を付ける。',
    '- **Genuine/OEM/JDMの文言ポリシー**: Titleで使う際の正確な表記・使用条件ポリシー文言は未確定。決定するまでは商品自体に根拠 (ラベル・刻印等) がある場合だけ使い、無ければ省略する。',
    '- **NOSの使用可否**: 「NOS」(New Old Stock) という業界慣用略語を使ってよいかは未確定。決定するまでは一切使用しない (`Unused` / `Unused old stock` で表現する)。',
    '- **部品用タグリスト**: 解決済み (2026-09-25)。TagShipping に21タグを作成し、「タグ選択の目安」に対応表を記載。',
    ''
  ].join('\n');
}

// ============================================================================
// 内部ヘルパー — DocumentProperties アクセス
// ============================================================================
function getEbayTranslationSetting_(key, defaultValue) {
  var v = PropertiesService.getDocumentProperties().getProperty(key);
  return (v === null || v === undefined || v === '') ? defaultValue : v;
}

function getEbayTranslationNumericSetting_(key, defaultValue, minValue, maxValue) {
  var raw = PropertiesService.getDocumentProperties().getProperty(key);
  var n = parseInt(raw, 10);
  if (isNaN(n)) return defaultValue;
  if (n < minValue) return minValue;
  if (n > maxValue) return maxValue;
  return n;
}
