/******************************************************
 * 完全版（エラー修正済み）Part 5/5
 *  - メニュー onOpen（統合）
 *  - README 作成/更新、PDF書き出し、簡易図解
 *  - 価格計算ポップアップ（A/B）
 *  - 簡易版メニュー・初期設定・実行フロー
 ******************************************************/

/*━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  メニュー onOpen（統合）
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━*/
function onOpen() {
  try {
    var ui = SpreadsheetApp.getUi();

    // 1. eBay 翻訳 (AI) メニュー — Library/EbayTranslationSkill.gs 委譲
    ui.createMenu('🌐 eBay 翻訳 (AI)')
      .addItem('⚙️ 設定', 'showEbayTranslationSettings')
      .addItem('📋 選択行の翻訳指示文を作成', 'showEbayTranslationGenerator')
      .addItem('🔎 現在の設定を確認', 'showEbayTranslationCurrentSettings')
      .addSeparator()
      .addItem('📄 スキル本文をダウンロード (Codex/Claude/Gemini 登録用)', 'showEbayTranslationSkillDownload')
      .addSeparator()
      .addItem('🔑 API設定 (APIキー登録)', 'ebApiShowAllSettingsDialog')
      .addItem('🔑 サイドパネルでバッチ翻訳', 'ebApiShowSidebar')
      .addItem('🔑 翻訳プロンプト編集', 'showTranslationPromptEditor')
      .addToUi();

    // 2. 設定メニュー（初期設定 + EAGLE更新 + 簡易版）
    ui.createMenu('⚙️ 設定メニュー')
      .addItem("⚙️ 初期設定（いつでも変更可）", "initialSetup")
      .addItem("📝 プロンプト編集", "showPromptEditorSidebar")
      .addSeparator()
      .addItem('📊 EAGLE データ更新（初回/定期更新）', 'updateEagleData')
      .addItem('🛠️ EAGLEシート初期作成', 'setupInitial')
      .addSeparator()
      .addItem('🔗 旧データインポート', 'showDataImportDialog')
      .addItem('📤 設定をエクスポート', 'exportSettingsToSheet')
      .addItem('📥 設定をインポート', 'showSettingsImportDialog')
      .addItem('📥 データインポート', 'showDataImportDialog')
      .addSeparator()
      .addItem('🔄 テンプレート・ポリシー再取得', 'updateTemplatePolicyOnly')
      .addItem('🚀 検証→マスター反映', 'validateAndApplyImport')
      .addItem('🔑 APIトークン管理', 'manageApiToken')
      .addItem('📋 現在の設定確認', 'showCurrentSetupStatus')
      .addSeparator()
      .addSubMenu(ui.createMenu('📱 簡易版')
        .addItem('🎯 簡易版を開く', 'openSimpleMode')
        .addItem('🔄 簡易版を更新', 'updateSimpleMode'))
      .addToUi();

    // 3. 実行メニュー
    ui.createMenu("🔁 実行メニュー")
      .addItem("🧹 選択行を交通整理（ソース整理）", "runSanitizeSelectedRows")
      .addItem("↩️ 交通整理を元に戻す", "restoreSanitizeSelectedRows")
      .addItem("📝　選択行を翻訳のみ", "runSelectedRowsTranslate")
      .addItem("🔢　選択行を計算のみ", "runSelectedRowsCalculate")
      .addSeparator()
      .addItem("📋 Item Specifics 選択行に出力", "IS_step1BasicSelectedRows")
      .addItem("📋 Item Specifics 全行に出力", "IS_step1BasicAllRows")
      .addItem("📖 辞書管理", "IS_showDictionaryManager")
      .addItem("📖 辞書を初期化", "IS_initializeDictionaryWithConfirm")
      .addSeparator()
      .addItem("📦 選択行を保存してクリア", "saveSelectedRowsAndClear")
      .addItem("🗑️ 選択行のデータのみ削除", "clearSelectedRowsOnly")
      .addSeparator()
      .addItem("🔄 計算式を再出力（R～AG列）", "reapplyCalculationFormulasToSelectedRows")
      .addItem("🔄 選択行クリア＋式再設定", "clearAndReapplyFormulas")
      .addSeparator()
      .addItem('選択行の高さを150pxに調整', 'adjustSelectedRowHeights')
      .addItem('選択行の高さをリセット', 'resetSelectedRowHeights')
      .addItem('選択行をクリア', 'clearSelectedRowsSafely')
      .addItem('作業シートにコピー', 'copyToWorkSheet')
      .addToUi();
    
    // 4. 計算メニュー
    addPriceCalcStandaloneMenu_();
    
    // 5. 為替レートメニュー
    ui.createMenu('💱 為替レート')
      .addItem('🔄 為替レート自動更新を開始（毎日午前11時）', 'setupExchangeRateUpdateTrigger')
      .addItem('⏸️ 為替レート自動更新を停止', 'removeExchangeRateUpdateTrigger')
      .addItem('📊 為替レート自動更新の状態確認', 'checkExchangeRateUpdateStatus')
      .addToUi();

    // 為替レート自動更新の状態を通知（起動時）
    notifyExchangeRateUpdateStatus_();

  } catch (e) {
    // menu失敗時は黙殺
  }
}

/**
 * 為替レート自動更新の状態を画面に表示（起動時）
 * @private
 */
function notifyExchangeRateUpdateStatus_() {
  try {
    var docProps = PropertiesService.getDocumentProperties();
    var sheetName = docProps.getProperty('SHEET_NAME') || '作業シート';
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(sheetName);

    if (!sheet) return;

    var isActive = isExchangeRateUpdateTriggerActive();
    var a2Value = sheet.getRange("A2").getValue();
    var c2Value = sheet.getRange("C2").getValue();

    // A2とC2のセルに背景色で状態を示す
    if (isActive) {
      // 自動更新が有効な場合
      sheet.getRange("A2").setBackground("#e3f2fd"); // 薄い青（参考値）
      sheet.getRange("C2").setBackground("#d4edda"); // 薄い緑（使用値）
      sheet.getRange("A1").setValue("参考為替(GF)");
      sheet.getRange("C1").setValue("使用為替(API)");
    } else {
      // 自動更新が無効な場合
      sheet.getRange("A2").setBackground("#e3f2fd"); // 薄い青
      sheet.getRange("C2").setBackground("#fff3cd"); // 薄い黄色（警告）
      sheet.getRange("A1").setValue("参考為替(GF)");
      sheet.getRange("C1").setValue("使用為替");
    }
  } catch (e) {
    // エラーは無視
  }
}

/**
 * 為替レート自動更新の状態を確認して表示
 */
function checkExchangeRateUpdateStatus() {
  try {
    var isActive = isExchangeRateUpdateTriggerActive();
    var docProps = PropertiesService.getDocumentProperties();
    var sheetName = docProps.getProperty('SHEET_NAME') || '作業シート';
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(sheetName);

    if (!sheet) {
      showAlert('作業シートが見つかりません', 'error');
      return;
    }

    var a2Value = Number(sheet.getRange("A2").getValue()) || 0;
    var c2Value = Number(sheet.getRange("C2").getValue()) || 0;

    var message = '【為替レート自動更新の状態】\n\n';

    if (isActive) {
      message += '✅ 自動更新: 有効（毎日午前11時）\n';
      message += 'データソース: exchangerate-api.com\n\n';
    } else {
      message += '⚠️ 自動更新: 無効\n\n';
    }

    message += 'A2（GOOGLEFINANCE）: ¥' + a2Value.toFixed(2) + '\n';
    message += 'C2（使用為替）: ¥' + c2Value.toFixed(2) + '\n\n';

    if (!isActive) {
      message += '※ 自動更新を開始するには、メニューから\n「💱 為替レート」→「🔄 為替レート自動更新を開始」\nを選択してください。';
    }

    showAlert(message, 'info');
  } catch (e) {
    showAlert('状態確認に失敗しました: ' + e.message, 'error');
  }
}

function createOrUpdateReadme_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var name = 'README';
  var sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name); else sh.clear();

  function h(row, text){ sh.getRange(row,1).setValue(text).setFontWeight('bold').setFontSize(12); }
  function p(row, text){ sh.getRange(row,1).setValue(text).setWrap(true); }
  function kvTable(row, title, obj){
    h(row, '■ ' + title);
    var i = row+1, data = [['Key','Value']];
    for (var k in obj){ data.push([k, (typeof obj[k]==='object'? JSON.stringify(obj[k]) : String(obj[k]))]); }
    sh.getRange(i,1,data.length,data[0].length).setValues(data);
    sh.getRange(i,1,1,2).setFontWeight('bold').setBackground('#e6f0ff');
    sh.getRange(i,data[0].length, data.length, 1).setWrap(true);
    return i + data.length;
  }

  var row = 1;
  h(row++, '📖 このスプレッドシートの使い方（自動生成）');
  p(row++, '最終更新: ' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss'));
  row++;

  h(row++, '1. 概要');
  p(row++, 'このブックは、eBay出品向けに「タイトル/説明の英訳生成」「送料・手数料・利益を考慮した販売価格計算」「配送方法の自動判定」を行うツールです。OpenAI/Claude/Gemini いずれかのAPIを使用します。');
  row++;

  h(row++, '2. 初期設定（最初にやること）');
  p(row++, [
    '① メニュー「🔁 AI翻訳・価格計算」→「⚙️ 初期設定（初回のみ）」でAPIキー/モデル/作業シート名などを保存します。',
    '② 作業シートのセル設定：為替 C2、手数料率 F1、広告費率 F2、利益率 H2 もしくは利益額 H1 を入力。',
    '③ 配送関連：Q1/Q2/R2/T1/T2（燃油・割引・追加500g）を必要に応じて設定。',
    '④ 送料テーブルを使う場合は「🚚 送料テーブル設定」で Shipping_Rates を作成し、国・ゾーンごとの料金を入力。',
    '   ※ Airmail の帯は Shipping_Rates の I/J 列を使用します（I=閾値Max, J=料金）。'
  ].join('\n'));
  row += 3;

  h(row++, '3. 主要セル・列（作業シート）');
  var cols = CONFIG && CONFIG.COLUMNS ? CONFIG.COLUMNS : {};
  row = kvTable(row, '列マッピング（CONFIG.COLUMNS）', cols);
  row = kvTable(row+1, '送料メタ（CONFIG.SHIPPING_METHODS）', CONFIG && CONFIG.SHIPPING_METHODS ? CONFIG.SHIPPING_METHODS : {});
  row++;

  h(row++, '4. 基本的な使い方フロー');
  p(row++, [
    '1) 作業シートの J列（日本語タイトル）/K列（日本語説明）/I列（仕入れ値）を入力。',
    '2) J2: 梱包重量、L2/M2/N2: 梱包サイズを入力。',
    '3) 「一括実行」または「選択行を実行」を押すと、英語タイトル/説明（M/N列）、配送方法（V列）、送料（R列）、販売価格（Q列）などが埋まります。',
    '4) eパケット不可や料金表未整備の場合は FedEx へフォールバックし、セルに注記や色で警告します。',
    '5) O2=1 の場合は Airmail を強制選択します（US宛のみ運用想定）。'
  ].join('\n'));
  row += 2;

  h(row++, '5. メニューの説明（🔁 AI翻訳・価格計算）');
  var menu = [
    ['一括実行', '未翻訳行を一気に処理。J2/L2/M2/N2の重量・サイズを使います。'],
    ['選択行を実行', '選択範囲のみ処理。'],
    ['🛑 処理を停止', '長時間処理の中断。再開は自動トリガー or 手動で。'],
    ['📦 選択行を保存してクリア', '保存シートへコピーし、元の行を値クリア（数式/検証は保持）。'],
    ['🗑️ 選択行のデータのみ削除', '選択行の入力値のみ削除（O/P列の数式は保持）。'],
    ['📋 保存シート一覧', '保存済みの「保存データ_*」シートの容量を一覧表示。'],
    ['⚙️ 初期設定（初回のみ）', 'APIキー、モデル、作業シート名、送料計算方法などを保存。'],
    ['📊 利益額設定シートを開く', '仕入れ値レンジごとの利益額/固定送料を編集（Profit_Amounts）。'],
    ['🚚 送料テーブル設定', 'Shipping_Methods / Shipping_Rates シートを作成/更新（Airmail は I/J 列）。'],
    ['🔍 現在の設定確認', 'プロパティ/主要セル/検証状態をダイアログで表示。'],
    ['🔧 ドロップダウン設定', '重量/サイズ/発送方法の検証（プルダウン）を一括設定。'],
    ['📊 処理状況確認', '未翻訳行/完了率などの進捗を表示。'],
    ['📝 プロンプト編集', 'GPT_Prompts シートの選択IDの本文をサイドバーで編集。']
  ];
  sh.getRange(row,1,menu.length+1,2).setValues([['機能','説明']].concat(menu))
    .setWrap(true);
  sh.getRange(row,1,1,2).setFontWeight('bold').setBackground('#e6f0ff');
  row += menu.length + 2;

  h(row++, '6. よくあるエラーと対処');
  var tips = [
    ['API_TIMEOUT 超過','APIの待ち時間が合計で制限を超過。BATCH_SIZEを下げる/説明文を短くする/再実行してください。'],
    ['送料セルが赤文字（999999）','Shipping_Rates 未入力 or 範囲外。テーブル入力や Q1/Q2/R2/T1/T2 を見直し。'],
    ['eパケット不可','サイズ三辺合計 or 重量が制限超過。FedExへ自動フォールバック（V列が薄赤&注記）。'],
    ['為替が異常値','GOOGLEFINANCE 失敗時は既定145円を自動セット。C2を手入力でもOK。'],
    ['Airmail 帯が効かない','Shipping_Rates の I/J 列に (Max, 料金) の行を設定しているか確認。上から小さい順に。']
  ];
  sh.getRange(row,1,tips.length+1,2).setValues([['症状','対処']].concat(tips)).setWrap(true);
  sh.getRange(row,1,1,2).setFontWeight('bold').setBackground('#fff3cd');
  row += tips.length + 2;

  row = insertAsciiFlowToReadme_(sh, row);

  h(row++, '9. トークン料金見積（参考・暫定）');
  var rateRows = [['Platform/Model','単価(combined, USD/Ktok)']];
  try {
    var ps = CONFIG.RATES.PLATFORMS;
    Object.keys(ps).forEach(function(pl){
      Object.keys(ps[pl].models).forEach(function(m){
        var rt = ps[pl].models[m];
        rateRows.push([pl + ' / ' + m, (rt.combined || ((rt.input || rt.output) ? 'in ' + (rt.input || 0) + ' / out ' + (rt.output || 0) : 0))]);
      });
    });
  } catch(_) {}
  sh.getRange(row,1,rateRows.length,2).setValues(rateRows);
  sh.getRange(row,1,1,2).setFontWeight('bold').setBackground('#e6f7e9');
  row += rateRows.length + 2;

  sh.setColumnWidths(1, 1, 900);
  sh.setColumnWidths(2, 1, 320);
  sh.setFrozenRows(1);
  sh.getRange(1,1,Math.max(2,row-1),2).setVerticalAlignment('top');
  sh.activate();
}

function openReadme() {
  createOrUpdateReadme_();
  SpreadsheetApp.getUi().alert('README を作成/更新しました。');
}

function exportReadmeToPDF_() {
  var ss = SpreadsheetApp.getActive();
  var sh = ss.getSheetByName('README');
  if (!sh) {
    SpreadsheetApp.getUi().alert('README が見つかりません。先に「READMEを作成/更新」を実行してください。');
    return;
  }

  try {
    sh.setPrintGridlines(false);
    sh.setHiddenGridlines(true);
    sh.setFrozenRows(1);
  } catch (e) {}

  var ui = SpreadsheetApp.getUi();
  var defaultName = 'README_' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyyMMdd_HHmm');
  var resp = ui.prompt('PDFファイル名を入力', defaultName, ui.ButtonSet.OK_CANCEL);
  if (resp.getSelectedButton() !== ui.Button.OK) return;
  var fileName = (resp.getResponseText() || defaultName).replace(/\.[Pp][Dd][Ff]$/, '') + '.pdf';

  var url = ss.getUrl().replace(/edit$/, '') + 'export?' + [
    'format=pdf',
    'size=A4',
    'portrait=true',
    'fitw=true',
    'sheetnames=false',
    'printtitle=false',
    'pagenumbers=false',
    'gridlines=false',
    'fzr=false',
    'top_margin=0.5',
    'bottom_margin=0.5',
    'left_margin=0.5',
    'right_margin=0.5',
    'gid=' + sh.getSheetId()
  ].join('&');

  var token = ScriptApp.getOAuthToken();
  var res = UrlFetchApp.fetch(url, { headers: { Authorization: 'Bearer ' + token } , muteHttpExceptions:true });
  if (res.getResponseCode() !== 200) {
    ui.alert('PDF書き出しエラー', 'HTTP ' + res.getResponseCode() + '\n' + res.getContentText().slice(0,300), ui.ButtonSet.OK);
    return;
  }

  var blob = res.getBlob().setName(fileName);
  var file = DriveApp.createFile(blob);
  ui.alert('PDFを書き出しました', 'ファイル名: ' + file.getName() + '\nURL: ' + file.getUrl(), ui.ButtonSet.OK);
}

function insertAsciiFlowToReadme_(sh, startRow){
  function h(r,t){ sh.getRange(r,1).setValue(t).setFontWeight('bold'); }
  function p(r,t){ sh.getRange(r,1).setValue(t).setFontFamily('Courier New').setWrap(true); }
  var r = startRow;
  h(r++, '8. 図解（処理フローのざっくりイメージ）');
  p(r++, [
    '入力(J/K/I) ──▶ AI生成(M/N) ──▶ 送料判定(V/R) ──▶ 価格計算(Q) ──▶ 保存/クリア',
    '                 ↑                                    ',
    '               プロンプト(GPT_Prompts) と 設定(Properties & 各セル)'
  ].join('\n'));
  return r + 1;
}

/*━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  価格計算ポップアップ（A/B）- 利益額対応版
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━*/
function _getWorkSheetName_() {
  try {
    var docProps = PropertiesService.getDocumentProperties();
    return docProps.getProperty('SHEET_NAME') || '作業シート';
  } catch (e) {
    return '作業シート';
  }
}

function getExchangeRateForPopup() {
  var name = _getWorkSheetName_();
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  var v = sh ? Number(sh.getRange('C2').getValue()) : NaN;
  return (isNaN(v) || v <= 0) ? 145 : v;
}

function getPayoneerRateForPopup() {
  var name = _getWorkSheetName_();
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  var v = sh ? Number(sh.getRange('Z2').getValue()) : NaN;
  return (!isNaN(v) && v >= 0 && v < 1) ? v : 0.02;
}

function getTariffRateForPopup() {
  var name = _getWorkSheetName_();
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  var v = sh ? Number(sh.getRange('AF2').getValue()) : NaN;
  return (!isNaN(v) && v >= 0) ? v : 0;
}

function _volWeightFromDims_(length, width, height, actualWeight) {
  var L = Number(length)||0, W = Number(width)||0, H = Number(height)||0;
  if (L>0 && W>0 && H>0) return Math.max(200, Math.round((L*W*H)/5));
  return Number(actualWeight)||0;
}

function _resolveShippingJPY_(mode, args) {
  if (mode === 'manual') return Number(args.shippingYen)||0;

  var costYen = Number(args.costYen)||0;
  var w   = Number(args.weight)||0;
  var L   = Number(args.length)||0;
  var W   = Number(args.width)||0;
  var H   = Number(args.height)||0;
  var vol = _volWeightFromDims_(L,W,H,w);
  var sizeStr = (L>0&&W>0&&H>0) ? [L,W,H].join('x') : '';
  var method  = String(args.method||'自動選択');

  var yen = SHIPPING_COST(costYen, w, vol, method, sizeStr);
  if (Number(yen) >= 999000) throw new Error('送料計算エラー/レート未定義（Shipping_Ratesや入力値を確認）');
  return Number(yen)||0;
}

function calcPriceFromMargin(payload) {
  var ex   = getExchangeRateForPopup();
  var cost = Number(payload.costYen)||0;
  var ebay = (Number(payload.ebayFeePct)||18)/100;
  var ad   = (Number(payload.adFeePct)||5)/100;
  var payo = getPayoneerRateForPopup();
  var customsFee = Number(payload.customsFeeUSD)||10;
  var tariffRate = (Number(payload.tariffRatePct)||15)/100;
  var safetyFactor = Number(payload.safetyFactor)||1.35;
  
  var profitMode = payload.profitMode || 'rate';

  var shipping = _resolveShippingJPY_(payload.shippingMode, {
    shippingYen: payload.shippingYen,
    costYen: cost,
    weight: payload.weight,
    length: payload.length,
    width:  payload.width,
    height: payload.height,
    method: payload.method
  });

  var priceUSD, profitJPY;

  if (profitMode === 'amount') {
    // ★利益額モード：指定された利益額から販売価格を逆算
    var targetProfitYen = Number(payload.profitAmountYen) || 0;
    
    // 必要な手取り = 仕入れ + 送料 + 利益
    var requiredNetJPY = cost + shipping + targetProfitYen;
    
    // ✅ 合算方式に修正
    var feeMultiplier = 1 - (ebay + ad + payo);
    if (feeMultiplier <= 0) throw new Error('手数料の合計が大きすぎます。');
    
    var revenueJPY = requiredNetJPY / feeMultiplier;
    priceUSD = revenueJPY / ex;
    profitJPY = targetProfitYen;
    
  } else {
    // ★利益率モード：従来の計算
    var prof = (Number(payload.profitRatePct)||0)/100;
    
    // ✅ 合算方式に修正
    var denom = 1 - (ebay + ad + payo + prof);
    if (denom <= 0) throw new Error('率の合計が大きすぎます（分母<=0）。手数料/利益率を下げてください。');

    priceUSD = ((cost + shipping) / denom) / ex;
    
    // 収益計算
    var revenueJPY = priceUSD * ex;
    
    // ✅ 合算方式に修正
    var netJPY = revenueJPY * (1 - (ebay + ad + payo));
    profitJPY = Math.round(netJPY - (cost + shipping));
  }

  // 関税計算：販売価格ベース
  var baseAmount = priceUSD + customsFee;
  var tariffUSD = baseAmount * tariffRate * safetyFactor;
  var taxIncludedPriceUSD = priceUSD + tariffUSD;
  
  return {
    ok: true,
    exchange: ex,
    shippingYen: shipping,
    priceUSD: Number(priceUSD.toFixed(2)),
    taxIncludedPriceUSD: Number(taxIncludedPriceUSD.toFixed(2)),
    tariffUSD: Number(tariffUSD.toFixed(2)),
    profitYen: Math.round(profitJPY)
  };
}

function calcBreakEvenFromSelling(payload) {
  var ex   = getExchangeRateForPopup();
  var usd  = Number(payload.targetPriceUSD)||0;
  if (usd <= 0) throw new Error('販売価格(USD)を入力してください。');

  var ebay = (Number(payload.ebayFeePct)||18)/100;
  var ad   = (Number(payload.adFeePct)||5)/100;
  var payo = getPayoneerRateForPopup();
  var customsFee = Number(payload.customsFeeUSD)||10;
  var tariffRate = (Number(payload.tariffRatePct)||15)/100;
  var safetyFactor = Number(payload.safetyFactor)||1.35;
  
  var profitMode = payload.profitMode || 'rate';

  var shipping = _resolveShippingJPY_(payload.shippingMode, {
    shippingYen: payload.shippingYen,
    costYen: 0,
    weight: payload.weight,
    length: payload.length,
    width:  payload.width,
    height: payload.height,
    method: payload.method || 'ePacket'
  });

  // 目標販売価格から商品本体価格を逆算
  var basePrice = (usd - customsFee) / (1 + tariffRate * safetyFactor);
  var tariffUSD = basePrice * tariffRate * safetyFactor;
  
  // 商品本体価格に対して手数料を計算
  var revenueJPY = basePrice * ex;
  
  // ✅ 合算方式に修正
  var takeJPY = revenueJPY * (1 - (ebay + ad + payo));
  
  var breakEvenJPY = Math.round(takeJPY - shipping);
  var maxCostForWant, wantDisplay;

  if (profitMode === 'amount') {
    // ★利益額モード：指定された利益額を確保できる最大仕入値
    var targetProfitYen = Number(payload.wantProfitAmountYen) || 0;
    maxCostForWant = Math.round(takeJPY - shipping - targetProfitYen);
    wantDisplay = '¥' + targetProfitYen.toLocaleString() + '利益';
    
  } else {
    // ★利益率モード：従来の計算
    var want = (Number(payload.wantProfitRatePct)||0)/100;
    maxCostForWant = Math.round((takeJPY * (1 - want)) - shipping);
    wantDisplay = Number((want*100).toFixed(2)) + '%';
  }

  return {
    ok: true,
    exchange: ex,
    shippingYen: shipping,
    basePriceUSD: Number(basePrice.toFixed(2)),
    tariffUSD: Number(tariffUSD.toFixed(2)),
    customsFeeUSD: customsFee,
    targetPriceUSD: usd,
    breakEvenJPY: breakEvenJPY,
    maxCostForWantJPY: maxCostForWant,
    wantRatePct: wantDisplay  // 表示用（率または額）
  };
}

function showPriceCalc() {
  var html = HtmlService.createHtmlOutput(HTML_TEMPLATES['PriceCalc'])
    .setWidth(1200).setHeight(900);
  SpreadsheetApp.getUi().showModalDialog(html, '💲 EC価格計算ツール');
}

function addPriceCalcStandaloneMenu_() {
  try {
    var ui = SpreadsheetApp.getUi();
    ui.createMenu('💲 価格計算')
      .addItem('価格計算ツール', 'showPriceCalc')
      .addToUi();
  } catch (e) {
    // UI無い環境では無視
  }
}
/*━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  簡易版メニュー
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━*/
function addSimpleModeMenu_() {
  try {
    SpreadsheetApp.getUi()
      .createMenu("⚡ 簡易版")
      .addItem("　✅簡易版：選択行を実行　", "runSimpleSelected")
      .addSeparator()
      .addItem("簡易版：選択行を保存してクリア", "simpleSaveSelectedRowsAndClear")
      .addItem("簡易版：選択行のデータのみ削除", "simpleClearSelectedRowsOnly")
      .addSeparator()
      .addItem("簡易版 初期設定（APIキーのみ）", "openSimpleSetup")
      .addToUi();
  } catch (e) {}
}

function getSimpleExecSettings_() {
  var apiKey = getSimpleApiKey_();
  if (!apiKey) throw new Error('簡易版APIキーが未設定です。「⚡ 簡易版→簡易版 初期設定」で保存してください。');
  var sheetName = (PropertiesService.getDocumentProperties().getProperty('SHEET_NAME')) || '作業シート';
  return {
    platform: 'openai',
    model: 'gpt-6-luna',
    apiKey: apiKey,
    sheetName: sheetName,
    promptId: 'EBAY_FULL_LISTING_PROMPT'
  };
}

function createAIPromptSimple_(fullText) {
  var tmpl = getPromptContent('EBAY_FULL_LISTING_PROMPT');
  if (!tmpl) {
    tmpl = [
      "You are a listing generator. Return ONLY JSON with keys:",
      "Title (string), Description (string), ProductName (string), Category (string).",
      "Input:\n${fullText}"
    ].join("\n");
  }
  
  // 既存のプロンプトに新機能を動的に追加
  if (tmpl.indexOf('Condition') === -1 || tmpl.indexOf('EbayCategory') === -1) {
    var additionalInstructions = [
      "",
      "Additionally, also return these fields in the same JSON:",
      "- Condition (string): Product condition - MUST be exactly '新品', '中古', or 'エラー'",
      "  * '新品': 新品、未開封、未使用、MINT、NEW等の完全新品表現",
      "  * '中古': 中古、使用済み、開封済み、新品同様、美品等（準新品含む）",
      "  * 'エラー': 商品状態情報が不十分で判定不可の場合のみ",
      "- EbayCategory (string): Select the most appropriate category from:",
      "  Cell Phones & Smartphones, Video Games, Video Game Consoles, Cameras & Photo, Computer Components, Consumer Electronics, Audio Equipment, Clothing, Shoes, Handbags & Purses, Jewelry, Watches, Fashion Accessories, Home Decor, Kitchen & Dining, Garden & Outdoor, Tools & Hardware, Action Figures, Trading Cards, Model Kits, Other Toys, Sports Equipment, Outdoor Gear, Fitness Equipment, Books, Movies & TV, Music, Video Games Software, Skincare, Makeup, Health Supplements, Office Supplies, Industrial Equipment, Car Parts, Motorcycle Parts, String Instruments, Electronic Instruments, Other Instruments, Collectibles, Antiques, Art, Other"
    ].join("\n");
    
    // プロンプトの末尾に追加
    tmpl = tmpl + additionalInstructions;
  }
  
  return tmpl.replace('${fullText}', fullText);
}

// 【修正版】
function getSimpleProfitAndShipping_(costYen) {
  var profitAmount = 0;
  var fixedShipping = 0;
  
  try {
    // 作業シートのH1とJ1を優先的にチェック
    var sheetName = _getWorkSheetName_();
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(sheetName);
    
    if (sheet) {
      // H1（利益額）をチェック
      var h1Value = sheet.getRange('H1').getValue();
      if (typeof h1Value === 'number' && !isNaN(h1Value) && h1Value > 0) {
        profitAmount = h1Value;
      } else {
        // H1が未設定の場合はProfit_Amountsシートから取得
        profitAmount = getProfitAmountByCost(costYen) || 0;
      }
      
      // J1（送料）をチェック
      var j1Value = sheet.getRange('J1').getValue();
      if (typeof j1Value === 'number' && !isNaN(j1Value) && j1Value > 0) {
        fixedShipping = j1Value;
      } else {
        // J1が未設定の場合はProfit_Amountsシートから取得
        fixedShipping = getShippingCostByCost(costYen) || 0;
      }
    } else {
      // シートが見つからない場合はProfit_Amountsシートから取得
      profitAmount = getProfitAmountByCost(costYen) || 0;
      fixedShipping = getShippingCostByCost(costYen) || 0;
    }
    
  } catch (e) {
    // エラー時はProfit_Amountsシートから取得（フォールバック）
    profitAmount = getProfitAmountByCost(costYen) || 0;
    fixedShipping = getShippingCostByCost(costYen) || 0;
  }
  
  return { 
    profitAmount: profitAmount, 
    fixedShipping: fixedShipping 
  };
}

/*━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  更新版：簡易版の価格表示モード対応
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━*/

/** 簡易版用のFormulas設定（価格表示モード対応） */
function setFormulasSimple_(sheet, row, profitAmount, fixedShipping) {
  var feeRate = sheet.getRange("F1").getValue() || 0;
  var adRate  = sheet.getRange("F2").getValue() || 0;

  sheet.getRange(row, CONFIG.COLUMNS.RATE).clearContent();
  sheet.getRange(row, CONFIG.COLUMNS.PROFIT).setValue(profitAmount);
  sheet.getRange(row, CONFIG.COLUMNS.SHIPPING).setValue(fixedShipping);
  sheet.getRange(row, CONFIG.COLUMNS.FEE).setValue(feeRate);

  // ✅ 合算方式に修正
  sheet.getRange(row, CONFIG.COLUMNS.PRICE).setFormula(
    '=ROUND(((I' + row + '+T' + row + '+U' + row + ')/(1-(V' + row + '+$F$2+$Z$2))/$C$2)*100)/100'
  );

  // ★★★ ここを修正 ★★★
  // 想定関税（通関手数料込み）
  sheet.getRange(row, CONFIG.COLUMNS.ESTIMATED_TAX).setFormula(
    '=ROUND(R' + row + '*$AD$2*$AE$2+$AC$1,2)'
  );

  // 関税込み価格（DDU + 想定関税のみ）
  sheet.getRange(row, CONFIG.COLUMNS.TAX_INCLUDED_PRICE).setFormula(
    '=ROUND(R' + row + '+AB' + row + ',2)'
  );
  // ★★★ 修正ここまで ★★★

  setPriceCellHighlight(sheet, row);
  updateListingSheetPrice(row);
}


/** 更新版：簡易版1行処理（価格表示モード対応） */
function processRowSimple_(sheet, row, simple) {
  var jpTitle = sheet.getRange(row, CONFIG.COLUMNS.JP_TITLE).getValue();  // 10（変更なし）
  var jpDesc  = sheet.getRange(row, CONFIG.COLUMNS.JP_DESC).getValue();   // 11（変更なし）
  var cost    = Number(sheet.getRange(row, CONFIG.COLUMNS.COST_YEN).getValue());  // 9（変更なし）
  if (!jpTitle || !jpDesc || !cost) return { success:false, skip:true, error:'必要入力不足' };

  var fullText = 'Japanese Title: ' + jpTitle + '\nJapanese Description: ' + jpDesc;
  var prompt = createAIPromptSimple_(fullText);
  var ai = callOpenAI(prompt, { apiKey: simple.apiKey, model: simple.model });
  var data = ai;

  var ps = getSimpleProfitAndShipping_(cost);
  var profitAmt = ps.profitAmount;
  var fixedShip = ps.fixedShipping;

  setCellValues(sheet, row, {
    weight: '',
    size: '',
    method: '（簡易版：固定送料）',
    title: data.title || '',
    description: data.description || '',
    condition: data.condition || '',           // 28→29
    ebayCategory: data.ebayCategory || ''      // 29→30
  });

  setFormulasSimple_(sheet, row, profitAmt, fixedShip);
  setHighlight(sheet, row, data.description || '');

  return {
    success: true,
    tokens_prompt: (data.usage && data.usage.prompt_tokens) || 0,
    tokens_completion: (data.usage && data.usage.completion_tokens) || 0,
    model_used: data.model_used || simple.model
  };
}

/** 簡易版用：選択行実行（更新版） */
function runSimpleSelected() {
  var start = new Date();
  var totals = { prompt:0, completion:0, ok:0, err:0 };

  try {
    var simple = getSimpleExecSettings_();
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(simple.sheetName);
    if (!sheet) { showAlert('シート「' + simple.sheetName + '」が見つかりません。', 'error'); return; }

    var range = sheet.getActiveRange();
    if (!range) { showAlert('選択範囲がありません。', 'info'); return; }
    var s = Math.max(5, range.getRow());
    var e = range.getLastRow();
    var rows = [];
    for (var i=s;i<=e;i++) {
    var jpTitle = sheet.getRange(i, CONFIG.COLUMNS.JP_TITLE).getValue();  // 10（変更なし）
    var jpDesc  = sheet.getRange(i, CONFIG.COLUMNS.JP_DESC).getValue();   // 11（変更なし）
    var cost    = Number(sheet.getRange(i, CONFIG.COLUMNS.COST_YEN).getValue());  // 9（変更なし）
    var enTitle = sheet.getRange(i, CONFIG.COLUMNS.EN_TITLE).getValue();  // 13（変更なし）
    var enDesc  = sheet.getRange(i, CONFIG.COLUMNS.EN_DESC).getValue();   // 14（変更なし）
    if (jpTitle && jpDesc && cost>0 && (!enTitle || !enDesc)) rows.push(i);
  }
    if (rows.length === 0) { showAlert('選択範囲に処理対象がありません。', 'info'); return; }

    // 価格表示モードを取得
    var priceMode = getPriceDisplayMode();
    var priceModeText = (priceMode === 'TAX_INCLUDED') ? '関税込み価格' : '販売価格（通常）';

    for (var k=0;k<rows.length;k++) {
      var r = processRowSimple_(sheet, rows[k], simple);
      if (r.success) {
        totals.ok++; totals.prompt += r.tokens_prompt; totals.completion += r.tokens_completion;
      } else {
        totals.err++;
      }
      Utilities.sleep(500);
    }

    var usd = calculateTokenCostUSD('openai', simple.model, totals.prompt, totals.completion);
    var rate = sheet.getRange("C2").getValue() || 145;
    showAlert(
      '✅ 簡易版（選択行）：処理完了\n\n' +
      '処理件数: ' + totals.ok + ' / エラー: ' + totals.err + '\n' +
      '価格表示モード: ' + priceModeText + '\n' +
      '入力tokens: ' + totals.prompt.toLocaleString() + ' / 出力tokens: ' + totals.completion.toLocaleString() + '\n' +
      '推定費用: $' + usd.toFixed(4) + '（約' + Math.round(usd * rate) + '円, ' + simple.model + '）',
      'success'
    );
  } catch (e) {
    showAlert('簡易版 選択行エラー: ' + e.message, 'error');
  }
}

function simpleSaveSelectedRowsAndClear() { saveSelectedRowsAndClear(); }
function simpleClearSelectedRowsOnly()    { clearSelectedRowsOnly(); }

function openSimpleSetup() {
  try {
    var tmpl;
    try {
      // まず .html ファイルを探す（ユーザーシート用）
      tmpl = HtmlService.createTemplateFromFile('SimpleSetup');
    } catch (_) {
      // なければ HtmlTemplates.gs から取得（ライブラリ用）
      try {
        var htmlContent = getHtmlTemplate('SimpleSetup');
        if (htmlContent) {
          tmpl = HtmlService.createTemplate(htmlContent);
        }
      } catch (_) {
        tmpl = null;
      }
    }
    if (!tmpl) {
      var ui = SpreadsheetApp.getUi();
      var resp = ui.prompt('簡易版 初期設定', 'OpenAI APIキーを入力してください（保存はユーザーごと）', ui.ButtonSet.OK_CANCEL);
      if (resp.getSelectedButton() !== ui.Button.OK) return;
      var key = (resp.getResponseText() || '').trim();
      if (!key) { showAlert('APIキーが空です。', 'error'); return; }
      saveSimpleApiKey_(key);
      showAlert('✅ 簡易版APIキーを保存しました。', 'success');
      return;
    }
    tmpl.currentApiKey = getSimpleApiKey_() || '';
    var html = tmpl.evaluate().setWidth(420).setHeight(260);
    SpreadsheetApp.getUi().showModalDialog(html, '🔑 簡易版 初期設定（APIキーのみ）');
  } catch (e) {
    showAlert('簡易版 初期設定の表示に失敗: ' + e.message, 'error');
  }
}

function saveSimpleApiKey_(apiKey) {
  var docProps = PropertiesService.getDocumentProperties();
  if (!apiKey || !apiKey.trim()) throw new Error('APIキーが空です。');
  docProps.setProperty('SIMPLE_OPENAI_API_KEY', apiKey.trim());
}

function getSimpleApiKey_() {
  return PropertiesService.getDocumentProperties().getProperty('SIMPLE_OPENAI_API_KEY') || '';
}

function saveSimpleSettings(apiKey) {
  try {
    saveSimpleApiKey_(apiKey);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

function getSimpleSettings() {
  return {
    apiKey: getSimpleApiKey_(),
    platform: 'openai',
    model: 'gpt-6-luna',
    promptId: 'EBAY_FULL_LISTING_PROMPT'
  };
}

/**
 * テンプレート名生成のデバッグテスト
 */
function debugTemplateNameGeneration() {
  try {
    var testCases = [
      { name: 'トレカGraded', condition: '新品', shipping: 'エコノミー' },
      { name: 'トレカGraded', condition: '中古', shipping: 'EX' },
      { name: '一般汎用', condition: '新品', shipping: 'エコノミー' },
      { name: 'ゲーム・本', condition: '中古', shipping: 'EX' },
      { name: '時計', condition: '新品', shipping: 'EX' }
    ];
    
    var report = '【テンプレート名生成テスト】\n\n';
    
    for (var i = 0; i < testCases.length; i++) {
      var tc = testCases[i];
      var standardName = generateNewTemplateName(tc.name, tc.condition, tc.shipping);
      
      report += '入力: ' + tc.name + ' / ' + tc.condition + ' / ' + tc.shipping + '\n';
      report += '出力: ' + standardName + '\n';
      
      // Policy_Masterで検索
      if (standardName) {
        var templateId = findTemplateId(standardName);
        report += '結果: ' + (templateId !== null ? 'ID=' + templateId : '見つからない') + '\n';
      } else {
        report += '結果: 生成失敗\n';
      }
      report += '\n';
    }
    
    // Policy_Masterに実際に登録されているテンプレート名も表示
    report += '━━━━━━━━━━━━━━━━━━━━\n';
    report += '【Policy_Masterの登録内容】\n\n';
    
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('Policy_Master');
    if (sheet) {
      var data = sheet.getRange(1, 1, sheet.getLastRow(), 2).getValues();
      var inTemplateSection = false;
      var count = 0;
      
      for (var j = 0; j < data.length; j++) {
        if (String(data[j][0]).indexOf('【Templates】') !== -1) {
          inTemplateSection = true;
          continue;
        }
        if (String(data[j][0]).indexOf('【Shipping') !== -1) {
          break;
        }
        if (inTemplateSection && data[j][1]) {
          count++;
          report += 'ID ' + data[j][0] + ': ' + data[j][1] + '\n';
          if (count >= 10) {
            report += '... (残り省略)\n';
            break;
          }
        }
      }
    }
    
    showAlert(report, 'info');
    
  } catch (e) {
    showAlert('テストエラー: ' + e.message, 'error');
  }
}

/**
 * 作業シートの指定行にテンプレート値を設定（4次元対応版）
 * @param {Sheet} sheet - 作業シート
 * @param {number} row - 行番号
 */
function setTemplateToWorkSheet(sheet, row) {
  try {
    var maxRetries = 3;
    var retryDelay = 200;
    
    for (var attempt = 1; attempt <= maxRetries; attempt++) {
      var selectedCategory = getSavedCategory();
      if (!selectedCategory) {
        console.log('行' + row + ': 保存されたカテゴリーが見つかりません');
        return false;
      }
      
      // ⚠️ 列参照の修正
      var priceUSD = Number(sheet.getRange(row, CONFIG.COLUMNS.PRICE).getValue());  // 17→18
      var condition = String(sheet.getRange(row, CONFIG.COLUMNS.CONDITION).getValue() || '').trim();  // 28→29
      var shippingMethod = String(sheet.getRange(row, CONFIG.COLUMNS.METHOD).getValue() || '').trim();  // 23→24
      var shippingType = convertShippingMethodToType(shippingMethod);
      
      console.log('テンプレート設定試行 ' + attempt + '/3: 行' + row + ', カテゴリ=' + selectedCategory + ', 状態=' + condition + ', 配送=' + shippingType + ', 価格=' + priceUSD);
      
      if (isNaN(priceUSD) || priceUSD <= 0) {
        if (attempt < maxRetries) {
          console.log('行' + row + ': 価格がまだ計算中です。' + retryDelay + 'ms待機後に再試行...');
          Utilities.sleep(retryDelay);
          SpreadsheetApp.flush();
          continue;
        } else {
          console.log('行' + row + ': 価格が無効です (' + priceUSD + ')');
          sheet.getRange(row, 5).setValue('エラー');  // E列（変更なし）
          return false;
        }
      }
      
      if (!condition || !['新品', '中古'].includes(condition)) {
        console.log('行' + row + ': 商品状態が無効です (' + condition + ')');
        sheet.getRange(row, 5).setValue('エラー');  // E列（変更なし）
        return false;
      }
      
      if (shippingType === 'エラー') {
        console.log('行' + row + ': 配送方法が無効です (' + shippingMethod + ')');
        sheet.getRange(row, 5).setValue('エラー');  // E列（変更なし）
        return false;
      }

      var templateValue = getTemplateFromReferenceData4D(selectedCategory, condition, shippingType, priceUSD);
      
      if (templateValue !== null) {
        sheet.getRange(row, 5).setValue(templateValue);  // E列（変更なし）
        console.log('行' + row + ': テンプレート値 ' + templateValue + ' を設定しました（試行' + attempt + '回目で成功）');
        return true;
      } else {
        console.log('行' + row + ': 該当するテンプレートが見つかりませんでした');
        sheet.getRange(row, 5).setValue('エラー');  // E列（変更なし）
        return false;
      }
    }
    
    console.log('行' + row + ': ' + maxRetries + '回試行しましたが、価格が確定しませんでした');
    sheet.getRange(row, 5).setValue('エラー');  // E列（変更なし）
    return false;

  } catch (error) {
    console.error('行' + row + 'のテンプレート設定エラー: ' + error.message);
    sheet.getRange(row, 5).setValue('エラー');  // E列（変更なし）
    return false;
  }
}

/**
 * 参照データシートの内容をデバッグ確認
 */
function debugReferenceDataSheet() {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var refSheet = ss.getSheetByName('参照データ');
    if (!refSheet) {
      showAlert('参照データシートが見つかりません', 'error');
      return;
    }

    var lastRow = refSheet.getLastRow();
    if (lastRow < 2) {
      showAlert('参照データシートにデータがありません', 'info');
      return;
    }

    var report = '参照データシート内容確認:\n\n';
    
    // ヘッダー確認
    var headers = [];
    for (var col = 10; col <= 16; col++) { // J列からP列
      headers.push(refSheet.getRange(1, col).getValue());
    }
    report += 'ヘッダー: ' + headers.join(' | ') + '\n\n';
    
    // データ確認（最大10行まで表示）
    var maxDisplay = Math.min(lastRow, 11); // 2-11行目（最大10行）
    for (var row = 2; row <= maxDisplay; row++) {
      var rowData = [];
      for (var col = 10; col <= 16; col++) { // J列からP列
        rowData.push(refSheet.getRange(row, col).getValue());
      }
      report += '行' + row + ': ' + rowData.join(' | ') + '\n';
    }
    
    if (lastRow > 11) {
      report += '\n... (残り' + (lastRow - 11) + '行)\n';
    }
    
    // 「その他」「新品」の組み合わせを検索
    report += '\n【その他＋新品の組み合わせ検索】\n';
    var found = false;
    for (var row = 2; row <= lastRow; row++) {
      var category = String(refSheet.getRange(row, 12).getValue() || '').trim(); // L列
      var condition = String(refSheet.getRange(row, 13).getValue() || '').trim(); // M列
      var shipping = String(refSheet.getRange(row, 14).getValue() || '').trim();  // N列
      
      if (category === 'その他' && condition === '新品') {
        var templateId = refSheet.getRange(row, 10).getValue(); // J列
        var minPrice = refSheet.getRange(row, 15).getValue();   // O列
        var maxPrice = refSheet.getRange(row, 16).getValue();   // P列
        report += '行' + row + ': テンプレート' + templateId + ', 配送=' + shipping + ', 価格=' + minPrice + '-' + maxPrice + '\n';
        found = true;
      }
    }
    
    if (!found) {
      report += '「その他」「新品」の組み合わせは見つかりませんでした。\n';
    }
    
    showAlert(report, 'info');
    
  } catch (error) {
    showAlert('デバッグエラー: ' + error.message, 'error');
  }
}

/**
 * 参照データシートの基本構造を作成（サンプルデータ付き）
 */
function createReferenceDataSample() {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var refSheet = ss.getSheetByName('参照データ');
    
    if (!refSheet) {
      refSheet = ss.insertSheet('参照データ');
    } else {
      // 既存シートをクリア
      refSheet.clear();
    }
    
    // ヘッダー設定（A列からR列まで）
    var headers = [
      '', '', '', '', '', '', '', '', '', 
      '新品テンプレート', '新品説明', '新品最低価格', '新品最高価格', 
      '', '中古テンプレート', '中古説明', '中古最低価格', '中古最高価格'
    ];
    
    refSheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    
    // ヘッダーの書式設定
    refSheet.getRange(1, 10, 1, 4).setFontWeight('bold').setBackground('#c6efce'); // 新品部分（緑）
    refSheet.getRange(1, 15, 1, 4).setFontWeight('bold').setBackground('#fce4d6'); // 中古部分（オレンジ）
    
    // サンプルデータ（あなたの例に合わせて設定）
    var sampleData = [
      ['', '', '', '', '', '', '', '', '', 
       1, '低価格新品テンプレート', 0, 20, 
       '', 288, '低価格中古テンプレート', 40.01, 50],
      ['', '', '', '', '', '', '', '', '', 
       2, '中価格新品テンプレート', 20.01, 50, 
       '', 289, '中価格中古テンプレート', 50.01, 80],
      ['', '', '', '', '', '', '', '', '', 
       3, '高価格新品テンプレート', 50.01, 100, 
       '', 290, '高価格中古テンプレート', 80.01, 120]
    ];
    
    refSheet.getRange(2, 1, sampleData.length, headers.length).setValues(sampleData);
    
    // 列幅調整
    refSheet.setColumnWidth(10, 130); // J列（新品テンプレート）
    refSheet.setColumnWidth(11, 150); // K列（新品説明）
    refSheet.setColumnWidth(12, 100); // L列（新品最低価格）
    refSheet.setColumnWidth(13, 100); // M列（新品最高価格）
    refSheet.setColumnWidth(15, 130); // O列（中古テンプレート）
    refSheet.setColumnWidth(16, 150); // P列（中古説明）
    refSheet.setColumnWidth(17, 100); // Q列（中古最低価格）
    refSheet.setColumnWidth(18, 100); // R列（中古最高価格）
    
    // 説明用のコメントを追加
    refSheet.getRange('J1').setNote('新品商品のテンプレート番号を入力');
    refSheet.getRange('L1').setNote('新品価格の最低値（USD）');
    refSheet.getRange('M1').setNote('新品価格の最高値（USD）');
    refSheet.getRange('O1').setNote('中古商品のテンプレート番号を入力');
    refSheet.getRange('Q1').setNote('中古価格の最低値（USD）');
    refSheet.getRange('R1').setNote('中古価格の最高値（USD）');
    
    showAlert('参照データシートを作成しました。\n\n【構造説明】\nJ列: 新品テンプレート値\nL-M列: 新品価格範囲（USD）\nO列: 中古テンプレート値\nQ-R列: 中古価格範囲（USD）\n\n作成例：\n・新品20ドル → テンプレート1\n・中古50ドル → テンプレート288', 'success');
    
    // 参照データシートを表示
    ss.setActiveSheet(refSheet);
    
  } catch (error) {
    showAlert('参照データシート作成エラー: ' + error.message, 'error');
  }
}


/**
 * 作業シート全体のテンプレート値を一括更新
 */
function updateAllTemplates() {
  try {
    var settings = getSettings();
    if (!settings) return;
    
    var sheet = validateAndGetSheet();
    if (!sheet) return;

    var lastRow = sheet.getLastRow();
    if (lastRow < 5) {
      showAlert('処理対象のデータがありません（5行目以降）。', 'info');
      return;
    }

    var ui = SpreadsheetApp.getUi();
    var ok = ui.alert('全行テンプレート更新確認',
      '作業シート「' + settings.sheetName + '」の5行目以降の全データに対して、\n' +
      '価格（Q列）と商品状態（AB列）からテンプレート値（E列）を設定します。\n\n' +
      '既存のE列の値は上書きされます。続行しますか？',
      ui.ButtonSet.YES_NO);
    
    if (ok !== ui.Button.YES) {
      showAlert('キャンセルしました。', 'info');
      return;
    }

    var updatedCount = 0;
    var errorCount = 0;
    var skippedCount = 0;

    for (var row = 5; row <= lastRow; row++) {
      try {
        // 価格と商品状態があるかチェック
        var priceUSD = Number(sheet.getRange(row, CONFIG.COLUMNS.PRICE).getValue());
        var condition = String(sheet.getRange(row, CONFIG.COLUMNS.CONDITION).getValue() || '').trim();
        
        if (isNaN(priceUSD) || priceUSD <= 0) {
          skippedCount++;
          continue;
        }
        
        if (!condition || !['新品', '中古'].includes(condition)) {
          skippedCount++;
          continue;
        }

        if (setTemplateToWorkSheet(sheet, row)) {
          updatedCount++;
        } else {
          errorCount++;
        }
      } catch (e) {
        console.error('行' + row + 'のテンプレート更新エラー: ' + e.message);
        errorCount++;
      }
    }

    var report = '全行テンプレート更新完了:\n\n' +
      '対象シート: 「' + settings.sheetName + '」\n' +
      '処理範囲: 5～' + lastRow + '行\n' +
      '更新成功: ' + updatedCount + '行\n' +
      '更新失敗: ' + errorCount + '行\n' +
      'スキップ: ' + skippedCount + '行\n\n' +
      'スキップ理由: 価格未入力・商品状態未入力・該当テンプレート未発見';

    showAlert(report, updatedCount > 0 ? 'success' : 'warning');

  } catch (error) {
    showAlert('全行テンプレート更新エラー: ' + error.message, 'error');
  }
}

/**
 * 価格計算式のデバッグ機能
 */
function debugPriceCalculation() {
  try {
    var settings = getSettings();
    if (!settings) return;
    
    var sheet = validateAndGetSheet();
    if (!sheet) return;
    
    var testRow = 5;
    
    // ⚠️ 各セルの値を取得（列番号変更）
    var costYen = Number(sheet.getRange(testRow, CONFIG.COLUMNS.COST_YEN).getValue()) || 0;  // 9（変更なし）
    var shipping = Number(sheet.getRange(testRow, CONFIG.COLUMNS.SHIPPING).getValue()) || 0;  // 19→20
    var feeRate = Number(sheet.getRange("F1").getValue()) || 0;  // 変更なし
    var adRate = Number(sheet.getRange("F2").getValue()) || 0;  // 変更なし
    var profitRate = Number(sheet.getRange(testRow, CONFIG.COLUMNS.RATE).getValue()) || 0;  // 22→23
    var payoneerRate = Number(sheet.getRange("V2").getValue()) || 0.02;  // U2→V2
    var exchangeRate = Number(sheet.getRange("C2").getValue()) || 145;  // 変更なし
    var currentPrice = Number(sheet.getRange(testRow, CONFIG.COLUMNS.PRICE).getValue()) || 0;  // 17→18
    
    // 現在の数式を取得
    var priceFormula = sheet.getRange(testRow, CONFIG.COLUMNS.PRICE).getFormula();  // 17→18
    
    // 手動計算（VAT除去後の計算式）
    var numerator = costYen + shipping;
    var denominator = (1 - feeRate) * (1 - profitRate) * (1 - adRate) * (1 - payoneerRate);
    var calculatedPrice = numerator / denominator / exchangeRate;
    
    var report = '価格計算デバッグ情報:\n\n' +
      '【入力値】\n' +
      '仕入れ値(I列): ¥' + costYen.toLocaleString() + '\n' +
      '送料(S列): ¥' + shipping.toLocaleString() + '\n' +
      '手数料率(F1): ' + (feeRate * 100).toFixed(1) + '%\n' +
      '広告費率(F2): ' + (adRate * 100).toFixed(1) + '%\n' +
      '利益率(V列): ' + (profitRate * 100).toFixed(1) + '%\n' +
      'ペイオニア率(Y2): ' + (payoneerRate * 100).toFixed(1) + '%\n' +
      '為替レート(C2): ¥' + exchangeRate + '\n\n' +
      
      '【計算過程】\n' +
      '分子: ¥' + numerator.toLocaleString() + ' (仕入れ値+送料)\n' +
      '分母: ' + denominator.toFixed(4) + ' (手数料・利益率等を考慮)\n' +
      '計算結果: $' + calculatedPrice.toFixed(2) + '\n\n' +
      
      '【結果】\n' +
      '現在のシート値: $' + currentPrice + '\n' +
      '手動計算値: $' + calculatedPrice.toFixed(2) + '\n' +
      '差異: $' + (currentPrice - calculatedPrice).toFixed(2) + '\n\n' +
      
      '【使用中の数式】\n' + priceFormula;
    
    showAlert(report, 'info');
    
  } catch (error) {
    showAlert('価格計算デバッグエラー: ' + error.message, 'error');
  }
}

function fixPriceFormula() {
  try {
    var settings = getSettings();
    if (!settings) return;
    
    var sheet = validateAndGetSheet();
    if (!sheet) return;
    
    var testRow = 5;
    
    var currentFormula = sheet.getRange(testRow, CONFIG.COLUMNS.PRICE).getFormula();  // 17→18
    
    // ✅ 合算方式に修正
    var newFormula = '=ROUND(((I' + testRow + '+T' + testRow + ')/(1-(V' + testRow + '+W' + testRow + '+$F$2+$Z$2))/$C$2)*100)/100';
    // I列: 変更なし
    // S→T（送料）
    // U→V（手数料率）
    // V→W（利益率）
    // Y2→Z2（Payoneer率）
    
    var report = '価格計算式の比較:\n\n' +
      '【現在の式】\n' + currentFormula + '\n\n' +
      '【修正案（合算方式）】\n' + newFormula + '\n\n' +
      '修正点:\n' +
      '- 順次控除方式 → 合算方式に変更\n' +
      '- すべての率を販売額に対する率として計算\n' +
      '- 計算式: (原価+送料) ÷ (1-(手数料率+利益率+広告率+Payoneer率))\n\n' +
      '修正版を適用しますか？';
    
    var ui = SpreadsheetApp.getUi();
    var response = ui.alert('価格計算式の修正', report, ui.ButtonSet.YES_NO);
    
    if (response === ui.Button.YES) {
      sheet.getRange(testRow, CONFIG.COLUMNS.PRICE).setFormula(newFormula);  // 17→18
      showAlert('修正版の数式を適用しました。結果を確認してください。', 'success');
    }
    
  } catch (error) {
    showAlert('価格計算式修正エラー: ' + error.message, 'error');
  }
}


/**
 * 設定保存のテスト（eLogistics選択をシミュレート）
 */
function testElogisticsSaveSettings() {
  try {
    // 現在の設定を保存
    var docProps = PropertiesService.getDocumentProperties();
    var backup = {
      highPrice: docProps.getProperty('HIGH_PRICE_SHIPPING_METHOD'),
      threshold: docProps.getProperty('SHIPPING_THRESHOLD')
    };

    // テスト用のformDataを作成
    var testFormData = {
      platform: 'openai',
      apiKey: 'test-key-' + Math.random(),
      model: 'gpt-6-luna',
      sheetName: '作業シート',
      profitMethod: 'RATE',
      promptId: 'EBAY_FULL_LISTING_PROMPT',
      shippingThreshold: '20000',
      shippingCalcMethod: 'TABLE',
      lowPriceMethod: 'EP',
      highPriceMethod: 'EL' // ← eLogisticsをテスト
    };

    // saveSettings関数を呼び出し
    var result = saveSettings(testFormData);

    // 結果確認
    var savedHighPrice = docProps.getProperty('HIGH_PRICE_SHIPPING_METHOD');

    var report = 'saveSettings テスト結果:\n\n' +
      '実行結果: ' + (result.success ? '✅ 成功' : '❌ 失敗') + '\n' +
      '保存された高価格配送方法: ' + savedHighPrice + '\n';

    if (result.success && savedHighPrice === 'EL') {
      report += '\n✅ eLogisticsの保存処理は正常です。';
    } else {
      report += '\n❌ 保存処理に問題があります。';
      if (!result.success) {
        report += '\nエラー: ' + result.error;
      }
    }

    // 元の設定に復元
    if (backup.highPrice) {
      docProps.setProperty('HIGH_PRICE_SHIPPING_METHOD', backup.highPrice);
    } else {
      docProps.deleteProperty('HIGH_PRICE_SHIPPING_METHOD');
    }
    if (backup.threshold) {
      docProps.setProperty('SHIPPING_THRESHOLD', backup.threshold);
    }

    showAlert(report, result.success ? 'success' : 'error');

  } catch (e) {
    showAlert('saveSettingsテストエラー: ' + e.message, 'error');
  }
}


// 送料テーブルの重量帯を修正する関数
function fixShippingTableWeightRanges() {
  try {
    var ui = SpreadsheetApp.getUi();
    var response = ui.alert(
      '送料テーブル重量帯修正',
      '重量帯の範囲を正しい値に修正します。\n既存の重量範囲（A/B列）のみを修正し、料金データは保持します。\n続行しますか？',
      ui.ButtonSet.YES_NO
    );
    
    if (response !== ui.Button.YES) return;
    
    var ratesSheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Shipping_Rates');
    if (!ratesSheet) {
      showAlert('Shipping_Ratesシートが見つかりません', 'error');
      return;
    }
    
    // 正しい重量帯データ
    var correctRanges = [
      [1, 100], [101, 200], [201, 300], [301, 400], [401, 500],
      [501, 600], [601, 700], [701, 800], [801, 900], [901, 1000],
      [1001, 1100], [1101, 1200], [1201, 1300], [1301, 1400], [1401, 1500],
      [1501, 1600], [1601, 1700], [1701, 1800], [1801, 1900], [1901, 2000],
      [2001, 2500], [2501, 3000], [3001, 3500], [3501, 4000], [4001, 4500],
      [4501, 5000], [5001, 6000], [6001, 7000], [7001, 8000], [8001, 9000],
      [9001, 10000], [10001, 15000], [15001, 20000], [20001, 30000]
    ];
    
    // A/B列のみを修正
    for (var i = 0; i < correctRanges.length; i++) {
      var row = i + 3; // 3行目から開始
      ratesSheet.getRange(row, 1).setValue(correctRanges[i][0]); // A列
      ratesSheet.getRange(row, 2).setValue(correctRanges[i][1]); // B列
    }
    
    showAlert('重量帯の修正が完了しました。\n「送料テーブル デバッグ」で確認してください。', 'success');
    
  } catch (error) {
    showAlert('修正エラー: ' + error.message, 'error');
  }
}

/*━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  Q1/Q2セル用 送料計算機能
  - Q1: 配送方法選択ドロップダウン
  - Q2: 選択された方法での送料計算結果表示
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━*/

/**
 * Q1/Q2セルの送料計算機能をセットアップ
 */
function setupShippingCalculatorCells() {
  try {
    var settings = getSettings();
    if (!settings) return;
    
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(settings.sheetName);
    if (!sheet) {
      showAlert('作業シート「' + settings.sheetName + '」が見つかりません。', 'error');
      return;
    }

    // ⚠️ Q1→R1, Q2→R2に変更
    setupShippingMethodDropdown(sheet);
    setupShippingCalculationFormula(sheet);
    formatShippingCalculatorCells(sheet);
    
    showAlert('✅ 送料計算機能を設定しました。\n\nR1: 配送方法を選択\nR2: 選択方法での送料を自動計算\n\n重量(J2)とサイズ(L2:N2)の入力も必要です。', 'success');
    
  } catch (e) {
    showAlert('送料計算機能のセットアップエラー: ' + e.message, 'error');
  }
}

/**
 * Q1セルに配送方法のドロップダウンを設定
 */
function setupShippingMethodDropdown(sheet) {
  var shippingOptions = [
    '自動選択',
    'ePacket',
    'Cpass-Economy',
    'Cpass-FedEx',
    'Cpass-DHL',
    'eLogistics',
    'EMS'
  ];
  
  var r1Cell = sheet.getRange('R1');  // Q1→R1
  r1Cell.clearDataValidations();
  
  var validation = SpreadsheetApp.newDataValidation()
    .requireValueInList(shippingOptions, true)
    .setAllowInvalid(false)
    .setHelpText('送料計算に使用する配送方法を選択してください')
    .build();
    
  r1Cell.setDataValidation(validation);
  
  if (!r1Cell.getValue()) {
    r1Cell.setValue('自動選択');
  }
}

/**
 * Q2セルに送料計算数式を設定
 */
function setupShippingCalculationFormula(sheet) {
  var r2Cell = sheet.getRange('R2');  // Q2→R2
  var formula = '=IF(OR(ISBLANK(J2),ISBLANK(L2),ISBLANK(M2),ISBLANK(N2)),"重量・サイズを入力",SHIPPING_COST_FOR_CALCULATOR(J2,L2,M2,N2,R1,IFERROR(I2,10000)))';
  r2Cell.setFormula(formula);
}

/**
 * Q1/Q2セルの表示形式を設定
 */
function formatShippingCalculatorCells(sheet) {
  // ⚠️ Q1→R1, Q2→R2
  var r1Cell = sheet.getRange('R1');  // Q1→R1
  r1Cell.setFontWeight('bold');
  r1Cell.setHorizontalAlignment('center');
  r1Cell.setBackground('#e1f5fe');
  
  var r2Cell = sheet.getRange('R2');  // Q2→R2
  r2Cell.setFontWeight('bold');
  r2Cell.setHorizontalAlignment('right');
  r2Cell.setBackground('#f3e5f5');
  
  // ⚠️ ラベル位置も変更：P1→Q1, P2→Q2
  sheet.getRange('Q1').setValue('配送方法:').setFontWeight('bold').setHorizontalAlignment('right');  // P1→Q1
  sheet.getRange('Q2').setValue('送料(円):').setFontWeight('bold').setHorizontalAlignment('right');  // P2→Q2
}

/**
 * 送料計算専用のUDF関数（Q2セル用）
 */
function SHIPPING_COST_FOR_CALCULATOR(weight, length, width, height, method, costYen) {
  try {
    var w = Number(weight);
    var l = Number(length);
    var wi = Number(width);  
    var h = Number(height);
    var cost = Number(costYen) || 10000;
    
    if (isNaN(w) || isNaN(l) || isNaN(wi) || isNaN(h) || w <= 0 || l <= 0 || wi <= 0 || h <= 0) {
      return "入力値エラー";
    }

    // 配送方法に応じて容積重量の計算式を変更
    // Cpass-Economy: 体積 ÷ 8、それ以外: 体積 ÷ 5、最小値200g
    var selectedMethod = String(method || '自動選択');
    var volumetricWeight;
    if (selectedMethod === 'Cpass-Economy') {
      volumetricWeight = Math.max(200, Math.round((l * wi * h) / 8));
    } else {
      volumetricWeight = Math.max(200, Math.round((l * wi * h) / 5));
    }
    var sizeString = l + 'x' + wi + 'x' + h;
    
    if (selectedMethod === '自動選択' || selectedMethod === '') {
      return selectCheapestShippingRateWithConstraints(cost, w, volumetricWeight, sizeString);
    } else {
      return calculateSpecificMethodRate(selectedMethod, w, volumetricWeight);
    }
    
  } catch (error) {
    return "計算エラー";
  }
}

/**
 * 送料計算機能のテスト
 */
function testShippingCalculator() {
  try {
    var settings = getSettings();
    if (!settings) return;
    
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(settings.sheetName);
    if (!sheet) {
      showAlert('作業シートが見つかりません。', 'error');
      return;
    }
    
    // テスト用の値を設定（変更なし）
    sheet.getRange('J2').setValue(1500);
    sheet.getRange('L2').setValue(30);
    sheet.getRange('M2').setValue(25);
    sheet.getRange('N2').setValue(20);

    var methods = ['自動選択', 'ePacket', 'Cpass-FedEx', 'Cpass-DHL', 'eLogistics'];
    var results = [];
    
    for (var i = 0; i < methods.length; i++) {
      sheet.getRange('R1').setValue(methods[i]);  // Q1→R1
      SpreadsheetApp.flush();
      Utilities.sleep(100);
      
      var cost = sheet.getRange('R2').getValue();  // Q2→R2
      results.push(methods[i] + ': ' + (typeof cost === 'number' ? '¥' + cost.toLocaleString() : cost));
    }
    
    var report = '送料計算機能テスト結果:\n\n' +
      'テスト条件: 重量1500g、サイズ30x25x20cm\n\n' +
      '各方法での送料:\n' + results.join('\n');
    
    showAlert(report, 'info');
    
  } catch (e) {
    showAlert('テストエラー: ' + e.message, 'error');
  }
}

/**
 * Q2セルの送料を手動更新（再計算強制）
 */
function refreshShippingCalculation() {
  try {
    var settings = getSettings();
    if (!settings) return;
    
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(settings.sheetName);
    if (!sheet) {
      showAlert('作業シートが見つかりません。', 'error');
      return;
    }
    
    var r2Cell = sheet.getRange('R2');  // Q2→R2
    var currentFormula = r2Cell.getFormula();
    
    if (currentFormula) {
      r2Cell.clearContent();
      SpreadsheetApp.flush();
      r2Cell.setFormula(currentFormula);
      SpreadsheetApp.flush();
      
      showAlert('送料を再計算しました。', 'success');
    } else {
      setupShippingCalculationFormula(sheet);
      showAlert('送料計算数式を設定しました。', 'success');
    }
    
  } catch (e) {
    showAlert('再計算エラー: ' + e.message, 'error');
  }
}

/*━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  シンプル重複チェック機能（既存HTML対応版）
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━*/
/**
 * 重複チェック設定ダイアログを表示
 */
function showDuplicateCheckSettings() {
  try {
    var html;
    try {
      // まず .html ファイルを探す（ユーザーシート用）
      html = HtmlService.createHtmlOutputFromFile('DuplicateCheckSettings');
    } catch (_) {
      // なければ HtmlTemplates.gs から取得（ライブラリ用）
      html = createHtmlFromTemplate('DuplicateCheckSettings');
    }
    if (!html) {
      showAlert('DuplicateCheckSettings.html が見つかりません', 'error');
      return;
    }
    html.setWidth(700).setHeight(600);
    SpreadsheetApp.getUi().showModalDialog(html, '🔍 重複チェック設定');
  } catch (e) {
    showAlert('設定ダイアログの表示に失敗: ' + e.message, 'error');
  }
}
/**
 * 重複チェック設定を保存（出力先選択・貼り付け機能付き）
 */
function saveDuplicateCheckSettings(formData) {
  try {
    // バリデーション
    if (!formData.sourceSheet || !formData.sourceColumn) {
      return { success: false, error: '作業シートと列を選択してください。' };
    }
    
    if (!formData.targetSheets || formData.targetSheets.length === 0) {
      return { success: false, error: 'チェック対象シートを選択してください。' };
    }
    
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    
    // COUNTIF式を作成
    var countifFormulas = [];
    for (var i = 0; i < formData.targetSheets.length; i++) {
      var target = formData.targetSheets[i];
      var targetSheet = target.sheet;
      var targetColumn = target.column;
      
      if (targetSheet.endsWith('*')) {
        // パターンマッチング対応
        var prefix = targetSheet.slice(0, -1);
        var allSheets = ss.getSheets();
        for (var j = 0; j < allSheets.length; j++) {
          var sheetName = allSheets[j].getName();
          if (sheetName.indexOf(prefix) === 0) {
            countifFormulas.push('COUNTIF(\'' + sheetName + '\'!' + targetColumn + ':' + targetColumn + ',' + formData.sourceColumn + '1)>0');
          }
        }
      } else {
        countifFormulas.push('COUNTIF(\'' + targetSheet + '\'!' + targetColumn + ':' + targetColumn + ',' + formData.sourceColumn + '1)>0');
      }
    }
    
    // 重複チェック関数を生成
    var duplicateFormula = '=IF(AND(NOT(ISBLANK(' + formData.sourceColumn + '1)), OR(' + countifFormulas.join(',') + ')), "重複", "")';
    
    // 🆕 出力先が指定されている場合は実際に貼り付け
    if (formData.outputSheet && formData.outputColumn && formData.outputStartRow) {
      var outputSheet = ss.getSheetByName(formData.outputSheet);
      if (!outputSheet) {
        return { success: false, error: '出力先シート「' + formData.outputSheet + '」が見つかりません。' };
      }
      
      // 出力先の範囲を決定
      var startRow = parseInt(formData.outputStartRow);
      if (isNaN(startRow) || startRow < 1) {
        return { success: false, error: '出力開始行は1以上の数値で入力してください。' };
      }
      
      // 🆕 貼り付け実行
      var pasteResult = applyDuplicateFormulaToSheet(outputSheet, formData.outputColumn, startRow, duplicateFormula, formData.outputRange);
      
      if (!pasteResult.success) {
        return { success: false, error: pasteResult.error };
      }
      
      return { 
        success: true, 
        message: '重複チェック式を生成し、「' + formData.outputSheet + '」の' + formData.outputColumn + '列に適用しました。',
        formula: duplicateFormula,
        applied: true,
        appliedRange: pasteResult.range,
        appliedCount: pasteResult.count
      };
    } else {
      // 従来通り式のみ生成
      return { 
        success: true, 
        message: '重複チェック関数を生成しました。',
        formula: duplicateFormula,
        applied: false
      };
    }
    
  } catch (e) {
    return { success: false, error: e.message };
  }
}

/**
 * 🆕 重複チェック式をシートに実際に適用（ARRAYFORMULA版）
 * @param {Sheet} sheet - 出力先シート
 * @param {string} column - 出力先列（例: 'A', 'B', 'C'）
 * @param {number} startRow - 開始行番号
 * @param {string} formula - 適用する数式
 * @param {string} range - 適用範囲（'ALL', 'DATA', 'CUSTOM'）※ARRAYFORMULAでは使用しない
 * @return {Object} 適用結果
 */
function applyDuplicateFormulaToSheet(sheet, column, startRow, formula, range) {
  try {
    // ARRAYFORMULAを使用するため、開始セルにのみ式を設定
    var targetCell = sheet.getRange(startRow, getColumnNumber(column));

    // 元の式からARRAYFORMULA版を生成
    var arrayFormula = convertToArrayFormula(formula, column, startRow);

    // ARRAYFORMULAを設定
    targetCell.setFormula(arrayFormula);

    return {
      success: true,
      range: targetCell.getA1Notation(),
      count: 1 // ARRAYFORMULAは1セルのみ
    };

  } catch (e) {
    return { success: false, error: '数式適用エラー: ' + e.message };
  }
}

/**
 * 通常の重複チェック式をARRAYFORMULA形式に変換
 * @param {string} formula - 元の数式（例: =IF(AND(NOT(ISBLANK(H1)), OR(COUNTIF('保存データ_'!H:H,H1)>0)), "重複", "")）
 * @param {string} column - 対象列（例: 'H'）
 * @param {number} startRow - 開始行（見出し行、例: 4）
 * @return {string} ARRAYFORMULA形式の数式
 */
function convertToArrayFormula(formula, column, startRow) {
  try {
    var dataStartRow = startRow + 1; // データ開始行（見出しの次の行）

    // 元の式: =IF(AND(NOT(ISBLANK(H1)), OR(COUNTIF('保存データ_'!H:H,H1)>0,...)), "重複", "")
    // 目標: =ARRAYFORMULA(IF(ROW(AT4:AT)=4,"重複チェック",IF((H5:H<>"")*((COUNTIF('保存データ_'!H:H,H5:H)>0)+...)>0,"重複","")))

    // 式から条件部分を抽出
    var match = formula.match(/=IF\(AND\(NOT\(ISBLANK\(([A-Z]+)1\)\),\s*OR\((.*)\)\),\s*"重複",\s*""\)/);

    if (!match) {
      throw new Error('重複チェック式の形式が不正です: ' + formula);
    }

    var sourceColumn = match[1]; // ソース列（例：H）
    var conditions = match[2];

    // 出力列の範囲（結果を表示する列）
    var outputColRange = column + startRow + ':' + column;
    // ソース列の範囲（チェック対象のデータ列） - startRowから開始
    var sourceColRange = sourceColumn + startRow + ':' + sourceColumn;

    // COUNTIF条件を配列化
    // 各COUNTIF内の sourceColumn + '1' を sourceColRange に置換
    // 例: COUNTIF('保存データ_'!H:H,H1) → COUNTIF('保存データ_'!H:H,H4:H)
    var arrayConditions = conditions.replace(new RegExp(',' + sourceColumn + '1', 'g'), ',' + sourceColRange);

    // ORを加算に変換
    // 各COUNTIF条件（...>0）を抽出して括弧で囲む
    // 例: COUNTIF('保存データ_'!H:H,AT5:AT)>0,COUNTIF('EAGLE商品一覧'!A:A,AT5:AT)>0
    // → (COUNTIF('保存データ_'!H:H,AT5:AT)>0)+(COUNTIF('EAGLE商品一覧'!A:A,AT5:AT)>0)
    var conditionParts = arrayConditions.split(')>0');
    var formattedConditions = [];
    for (var i = 0; i < conditionParts.length; i++) {
      var part = conditionParts[i].trim();
      if (part) {
        // カンマを削除
        part = part.replace(/^,\s*/, '');
        // 最後の要素以外は )>0 を付ける
        if (i < conditionParts.length - 1) {
          formattedConditions.push('(' + part + ')>0)');
        }
      }
    }
    var sumConditions = '(' + formattedConditions.join('+') + ')';

    // 最終的なARRAYFORMULA（1行で生成）
    // 見出し行とデータ行を正しく対応させる
    // 例: =ARRAYFORMULA(IF(ROW(AT4:AT)=4,"重複チェック",IF(H4:H<>"",IF((COUNTIF('保存データ_'!H:H,H4:H)>0)+(COUNTIF('EAGLE商品一覧'!A:A,H4:H)>0)>0,"重複",""),"")))
    var arrayFormula = '=ARRAYFORMULA(IF(ROW(' + outputColRange + ')=' + startRow + ',"重複チェック",IF(' + sourceColRange + '<>"",IF(' + sumConditions + '>0,"重複",""),"")))';

    return arrayFormula;

  } catch (e) {
    throw new Error('ARRAYFORMULA変換エラー: ' + e.message);
  }
}

/**
 * 🆕 出力可能なシート一覧を取得（システムシートを除外）
 * @return {Array} シート名の配列
 */
function getOutputAvailableSheets() {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var allSheets = ss.getSheets();
    var availableSheets = [];
    
    // システム系シートを除外
    var excludePatterns = ['GPT_Prompts', 'Shipping_', 'Profit_Amounts', 'README'];
    
    allSheets.forEach(function(sheet) {
      var sheetName = sheet.getName();
      var shouldExclude = excludePatterns.some(function(pattern) {
        return sheetName.indexOf(pattern) !== -1;
      });
      
      if (!shouldExclude) {
        availableSheets.push(sheetName);
      }
    });
    
    return availableSheets;
    
  } catch (e) {
    console.error('出力可能シート取得エラー: ' + e.message);
    return ['作業シート'];
  }
}

/**
 * 🆕 列選択肢を生成（A～Z, AA～AZ）
 * @return {Array} 列文字の配列
 */
function getColumnOptions() {
  var columns = [];
  
  // A～Z
  for (var i = 0; i < 26; i++) {
    columns.push(String.fromCharCode(65 + i));
  }
  
  // AA～AZ（必要に応じて拡張可能）
  for (var i = 0; i < 26; i++) {
    columns.push('A' + String.fromCharCode(65 + i));
  }
  
  return columns;
}
/**
 * シンプルな重複チェック関数
 */
function DUPLICATE_CHECK(value) {
  if (!value || value === '') return false;
  
  try {
    var settings = getDuplicateCheckSettings();
    if (!settings.enabled || !settings.targetSheets || settings.targetSheets.length === 0) {
      return false;
    }
    
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var valueStr = value.toString();
    
    // 各対象シートでチェック
    for (var i = 0; i < settings.targetSheets.length; i++) {
      var targetConfig = settings.targetSheets[i];
      var targetSheetPattern, columnIndex;
      
      if (typeof targetConfig === 'string') {
        // 旧形式（文字列のみ）
        targetSheetPattern = targetConfig;
        columnIndex = 8; // H列
      } else if (targetConfig && targetConfig.sheet) {
        // 新形式（オブジェクト）
        targetSheetPattern = targetConfig.sheet;
        columnIndex = getColumnIndex(targetConfig.column || 'H');
      } else {
        continue;
      }
      
      var matchingSheets = findMatchingSheets(targetSheetPattern);
      
      for (var j = 0; j < matchingSheets.length; j++) {
        var sheetName = matchingSheets[j];
        var targetSheet = ss.getSheetByName(sheetName);
        if (!targetSheet) continue;
        
        if (checkInSheet(targetSheet, columnIndex, valueStr)) {
          return true;
        }
      }
    }
    
    return false;
    
  } catch (error) {
    console.error('DUPLICATE_CHECK関数エラー: ' + error.message);
    return false;
  }
}

/**
 * 指定シートで重複をチェック
 */
function checkInSheet(sheet, columnIndex, value) {
  try {
    var lastRow = sheet.getLastRow();
    if (lastRow < 1) return false;
    
    var data = sheet.getRange(1, columnIndex, lastRow, 1).getValues();
    for (var i = 0; i < data.length; i++) {
      if (data[i][0] && data[i][0].toString() === value) {
        return true;
      }
    }
    return false;
  } catch (e) {
    return false;
  }
}

/**
 * シンプルな条件付き書式を適用
 */
function applyDuplicateCheckConditionalFormatting(settings) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(settings.sourceSheet);
    if (!sheet) return;
    
    var column = settings.sourceColumn;
    var range = sheet.getRange(column + ':' + column);
    
    // 既存の条件付き書式をクリア
    var rules = sheet.getConditionalFormatRules();
    var newRules = rules.filter(function(rule) {
      try {
        var condition = rule.getBooleanCondition();
        if (condition) {
          var formula = condition.getCriteriaValues()[0];
          return !formula || formula.indexOf('DUPLICATE_CHECK') === -1;
        }
        return true;
      } catch (e) {
        return true;
      }
    });
    
    // 新しいルールを追加
    var formula = '=AND(NOT(ISBLANK(' + column + '1)), DUPLICATE_CHECK(' + column + '1))';
    var rule = SpreadsheetApp.newConditionalFormatRule()
      .whenFormulaSatisfied(formula)
      .setBackground('#ffcdd2')
      .setRanges([range])
      .build();
    
    newRules.push(rule);
    sheet.setConditionalFormatRules(newRules);
    
  } catch (e) {
    console.error('条件付き書式適用エラー: ' + e.message);
  }
}

/**
 * 重複チェック設定を取得
 */
function getDuplicateCheckSettings() {
  try {
    var docProps = PropertiesService.getDocumentProperties();

    var settings = {
      sourceSheet: docProps.getProperty('DUPLICATE_CHECK_SOURCE_SHEET') || '',
      sourceColumn: docProps.getProperty('DUPLICATE_CHECK_SOURCE_COLUMN') || '',
      targetSheets: JSON.parse(docProps.getProperty('DUPLICATE_CHECK_TARGET_SHEETS') || '[]'),
      enabled: docProps.getProperty('DUPLICATE_CHECK_ENABLED') === 'true'
    };

    return settings;
  } catch (e) {
    return {
      sourceSheet: '',
      sourceColumn: '',
      targetSheets: [],
      enabled: false
    };
  }
}

/**
 * スプレッドシート内の全シート名を取得
 * @return {Array} シート名の配列
 */
function getAllSheetNames() {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheets = ss.getSheets();
    var sheetNames = [];

    for (var i = 0; i < sheets.length; i++) {
      sheetNames.push(sheets[i].getName());
    }

    return sheetNames;
  } catch (e) {
    console.error('シート名取得エラー: ' + e.message);
    return [];
  }
}

/**
 * 参照データシートのL列からユニークなカテゴリー一覧を取得
 * @return {Array} カテゴリー名の配列
 */
function getCategoryListFromReferenceData() {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var refSheet = ss.getSheetByName('参照データ');
    if (!refSheet) {
      console.log('参照データシートが見つかりません');
      return ['その他']; // デフォルト値
    }

    var lastRow = refSheet.getLastRow();
    if (lastRow < 2) {
      console.log('参照データシートにデータがありません');
      return ['その他']; // デフォルト値
    }

    // L列のデータを取得（2行目以降）
    var data = refSheet.getRange(2, 12, lastRow - 1, 1).getValues(); // 12 = L列
    var categories = [];
    
    // ユニークなカテゴリーのみを抽出
    for (var i = 0; i < data.length; i++) {
      var category = String(data[i][0] || '').trim();
      if (category && categories.indexOf(category) === -1) {
        categories.push(category);
      }
    }
    
    // カテゴリーが見つからない場合はデフォルト値
    if (categories.length === 0) {
      return ['その他'];
    }
    
    return categories.sort(); // アルファベット順にソート
    
  } catch (error) {
    console.error('カテゴリー取得エラー: ' + error.message);
    return ['その他']; // エラー時のフォールバック
  }
}

/**
 * カテゴリー取得関数のテスト
 */
function testGetCategoryList() {
  try {
    var categories = getCategoryListFromReferenceData();
    
    var report = 'カテゴリー取得テスト結果:\n\n' +
      '取得件数: ' + categories.length + '件\n' +
      'カテゴリー一覧:\n' + categories.join('\n');
    
    showAlert(report, 'info');
    
    // コンソールにも出力
    console.log('取得したカテゴリー:', categories);
    
  } catch (error) {
    showAlert('テストエラー: ' + error.message, 'error');
  }
}

/**
 * 配送方法をエコノミー/EXに変換
 * @param {string} shippingMethod - W列の配送方法
 * @return {string} "エコノミー", "EX", または "エラー"
 */
function convertShippingMethodToType(shippingMethod) {
  try {
    var method = String(shippingMethod || '').trim();

    // 自動選択の場合はエラー
    if (method === '自動選択' || method === '') {
      return 'エラー';
    }

    // エコノミー系の判定（新形式の略称と旧形式の両方に対応）
    var economyMethods = [
      'CE',              // Cpass-Economy (新形式)
      'EP',              // ePacket (新形式)
      'Cpass-Economy',   // 旧形式（互換性のため）
      'ePacket'          // 旧形式（互換性のため）
    ];
    for (var i = 0; i < economyMethods.length; i++) {
      if (method === economyMethods[i]) {
        return 'エコノミー';
      }
    }

    // EX系の判定（新形式の略称と旧形式の両方に対応）
    var exMethods = [
      'CF',             // Cpass-FedEx (新形式)
      'CD',             // Cpass-DHL (新形式)
      'EL',             // eLogistics (新形式)
      'Cpass-FedEx',    // 旧形式（互換性のため）
      'Cpass-DHL',      // 旧形式（互換性のため）
      'eLogistics'      // 旧形式（互換性のため）
    ];
    for (var j = 0; j < exMethods.length; j++) {
      if (method === exMethods[j]) {
        return 'EX';
      }
    }

    // どちらにも該当しない場合はエラー
    console.log('未対応の配送方法: ' + method);
    return 'エラー';

  } catch (error) {
    console.error('配送方法変換エラー: ' + error.message);
    return 'エラー';
  }
}

/**
 * 配送方法変換のテスト
 */
function testConvertShippingMethod() {
  try {
    var testMethods = [
      'Cpass-Economy',
      'ePacket',
      'Cpass-FedEx',
      'Cpass-DHL',
      'eLogistics',
      '自動選択',
      'EMS',
      ''
    ];
    
    var results = [];
    for (var i = 0; i < testMethods.length; i++) {
      var method = testMethods[i];
      var result = convertShippingMethodToType(method);
      results.push('"' + method + '" → "' + result + '"');
    }
    
    var report = '配送方法変換テスト結果:\n\n' + results.join('\n');
    showAlert(report, 'info');
    
  } catch (error) {
    showAlert('変換テストエラー: ' + error.message, 'error');
  }
}

/**
 * 【非推奨】2次元テンプレート検索（後方互換性のため残存）
 * 新しいコードでは getTemplateFromReferenceData4D を使用してください
 * @deprecated Use getTemplateFromReferenceData4D instead
 * @param {number} priceUSD - 販売価格（USD）
 * @param {string} condition - 商品状態（"新品" または "中古"）
 * @return {number|null} - 該当するテンプレート値、見つからない場合はnull
 */
function getTemplateFromReferenceData(priceUSD, condition) {
  console.warn('【警告】getTemplateFromReferenceData は非推奨です。getTemplateFromReferenceData4D を使用してください。');
  
  try {
    // デフォルト値で4次元検索にリダイレクト
    var defaultCategory = 'その他';
    var defaultShipping = 'エコノミー';
    
    console.log('2次元検索を4次元検索にリダイレクト: カテゴリ=' + defaultCategory + ', 配送=' + defaultShipping);
    
    return getTemplateFromReferenceData4D(defaultCategory, condition, defaultShipping, priceUSD);
    
  } catch (error) {
    console.error('2次元→4次元リダイレクトエラー: ' + error.message);
    return null;
  }
}



/**
 * 選択されたカテゴリーを一時保存
 * @param {string} category - 選択されたカテゴリー
 */
function saveSelectedCategory(category) {
  try {
    var props = PropertiesService.getDocumentProperties();
    props.setProperty('SELECTED_CATEGORY', category);
    console.log('カテゴリーを保存: ' + category);
  } catch (error) {
    console.error('カテゴリー保存エラー: ' + error.message);
  }
}

/**
 * 保存されたカテゴリーを取得
 * @return {string|null} 保存されたカテゴリー
 */
function getSavedCategory() {
  try {
    var props = PropertiesService.getDocumentProperties();
    return props.getProperty('SELECTED_CATEGORY');
  } catch (error) {
    console.error('カテゴリー取得エラー: ' + error.message);
    return null;
  }
}

/**
 * 保存されたカテゴリーをクリア
 */
function clearSavedCategory() {
  try {
    var props = PropertiesService.getDocumentProperties();
    props.deleteProperty('SELECTED_CATEGORY');
    console.log('保存されたカテゴリーをクリア');
  } catch (error) {
    console.error('カテゴリークリアエラー: ' + error.message);
  }
}

/**
 * カテゴリー選択ダイアログのテスト
 */
function testCategorySelectionDialog() {
  try {
    var selectedCategory = showCategorySelectionDialog();
    
    if (selectedCategory) {
      saveSelectedCategory(selectedCategory);
      var savedCategory = getSavedCategory();
      showAlert('テスト成功:\n\n選択: ' + selectedCategory + '\n保存確認: ' + savedCategory, 'success');
    } else {
      showAlert('カテゴリー選択がキャンセルされました', 'info');
    }
    
  } catch (error) {
    showAlert('テストエラー: ' + error.message, 'error');
  }
}
/**
 * 4次元条件でテンプレートを検索（NaN対応修正版）
 */
function getTemplateFromReferenceData4D(category, condition, shippingType, priceUSD) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var refSheet = ss.getSheetByName('参照データ');
    if (!refSheet) {
      console.log('参照データシートが見つかりません');
      return null;
    }

    var lastRow = refSheet.getLastRow();
    if (lastRow < 2) {
      console.log('参照データシートにデータがありません');
      return null;
    }

    var price = Number(priceUSD);
    if (isNaN(price)) {
      console.log('価格が無効です: ' + priceUSD);
      return null;
    }

    // 条件の正規化
    var searchCategory = String(category || '').trim();
    var searchCondition = String(condition || '').trim();
    var searchShippingType = String(shippingType || '').trim();

    console.log('検索条件: カテゴリ=' + searchCategory + ', 状態=' + searchCondition + ', 配送=' + searchShippingType + ', 価格=' + price);

    // データを一括取得（2行目以降）
    var dataRange = refSheet.getRange(2, 10, lastRow - 1, 7); // J列からP列まで
    var data = dataRange.getValues();

    for (var i = 0; i < data.length; i++) {
      var row = data[i];
      var templateId = row[0];        // J列 - テンプレートID
      var rowCategory = String(row[2] || '').trim();     // L列 - カテゴリ
      var rowCondition = String(row[3] || '').trim();    // M列 - 状態
      var rowShipping = String(row[4] || '').trim();     // N列 - 配送方法
      
      // ★★★ 修正: NaN対応の価格範囲取得 ★★★
      var minPriceRaw = row[5];  // O列 - 最低価格
      var maxPriceRaw = row[6];  // P列 - 最高価格
      
      var minPrice = (minPriceRaw === null || minPriceRaw === '' || isNaN(Number(minPriceRaw))) ? 0 : Number(minPriceRaw);
      var maxPrice = (maxPriceRaw === null || maxPriceRaw === '' || isNaN(Number(maxPriceRaw))) ? 999999 : Number(maxPriceRaw);
      
      console.log('行' + (i + 2) + ': 価格範囲 ' + minPriceRaw + '→' + minPrice + ', ' + maxPriceRaw + '→' + maxPrice);
      // ★★★ ここまで修正 ★★★

      // 4つの条件をすべてチェック
      if (rowCategory === searchCategory &&
          rowCondition === searchCondition &&
          rowShipping === searchShippingType) {
        
        // 価格範囲のチェック（修正済み）
        if (price >= minPrice && price <= maxPrice) {
          console.log('マッチしたテンプレート: ID=' + templateId + ', 行=' + (i + 2) + ', 価格範囲=' + minPrice + '-' + maxPrice);
          return typeof templateId === 'number' ? templateId : Number(templateId);
        } else {
          console.log('価格範囲外: ' + price + ' not in ' + minPrice + '-' + maxPrice);
        }
      }
    }

    console.log('該当するテンプレートが見つかりません');
    return null;

  } catch (error) {
    console.error('4次元テンプレート検索エラー: ' + error.message);
    return null;
  }
}
/**
 * 参照データシートの「その他」カテゴリーの内容を確認
 */
function checkOtherCategoryData() {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var refSheet = ss.getSheetByName('参照データ');
    if (!refSheet) {
      showAlert('参照データシートが見つかりません', 'error');
      return;
    }

    var lastRow = refSheet.getLastRow();
    var report = '「その他」カテゴリーのデータ確認:\n\n';
    
    var found = false;
    for (var row = 2; row <= lastRow; row++) {
      var templateId = refSheet.getRange(row, 10).getValue();  // J列（変更なし）
      var category = String(refSheet.getRange(row, 12).getValue() || '').trim(); // L列（変更なし）
      var condition = String(refSheet.getRange(row, 13).getValue() || '').trim(); // M列（変更なし）
      var shipping = String(refSheet.getRange(row, 14).getValue() || '').trim();  // N列（変更なし）
      var minPrice = refSheet.getRange(row, 15).getValue();   // O列（変更なし）
      var maxPrice = refSheet.getRange(row, 16).getValue();   // P列（変更なし）
      
      if (category === 'その他') {
        found = true;
        report += 'テンプレート' + templateId + ': ' + condition + ' + ' + shipping + ' ($' + minPrice + '-' + maxPrice + ')\n';
      }
    }
    
    if (!found) {
      report += '「その他」カテゴリーのデータが見つかりませんでした。\n\n';
      report += '対処法:\n';
      report += '1. 参照データシートに「その他」カテゴリーのデータを追加\n';
      report += '2. または既存のカテゴリー（ゲーム、本等）でテスト';
    } else {
      report += '\n上記の組み合わせが利用可能です。';
    }
    
    showAlert(report, found ? 'info' : 'warning');
    
  } catch (error) {
    showAlert('確認エラー: ' + error.message, 'error');
  }
}
/**
 * 4次元検索ロジックの詳細デバッグ
 */
function debugDetailedSearch() {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var refSheet = ss.getSheetByName('参照データ');
    if (!refSheet) return;

    var searchCategory = 'その他';
    var searchCondition = '新品';
    var searchShippingType = 'EX';
    var searchPrice = 100;

    var report = '詳細検索デバッグ:\n\n';
    report += '検索条件: "' + searchCategory + '", "' + searchCondition + '", "' + searchShippingType + '", $' + searchPrice + '\n\n';

    var lastRow = refSheet.getLastRow();
    var dataRange = refSheet.getRange(2, 10, lastRow - 1, 7);
    var data = dataRange.getValues();

    var matchCount = 0;
    for (var i = 0; i < data.length; i++) {
      var row = data[i];
      var templateId = row[0];        // J列
      var rowCategory = String(row[2] || '').trim();     // L列
      var rowCondition = String(row[3] || '').trim();    // M列
      var rowShipping = String(row[4] || '').trim();     // N列
      var minPrice = Number(row[5]);  // O列
      var maxPrice = Number(row[6]);  // P列

      // 「その他」カテゴリーのみチェック
      if (rowCategory === searchCategory) {
        matchCount++;
        report += '行' + (i + 2) + ': テンプレート' + templateId + '\n';
        report += '  カテゴリー: "' + rowCategory + '" (一致: ' + (rowCategory === searchCategory) + ')\n';
        report += '  状態: "' + rowCondition + '" (一致: ' + (rowCondition === searchCondition) + ')\n';
        report += '  配送: "' + rowShipping + '" (一致: ' + (rowShipping === searchShippingType) + ')\n';
        report += '  価格範囲: ' + minPrice + '-' + maxPrice + ' (型: ' + typeof minPrice + ', ' + typeof maxPrice + ')\n';
        report += '  価格判定: ' + searchPrice + '>=' + minPrice + '? ' + (searchPrice >= minPrice) + ', ' + searchPrice + '<=' + maxPrice + '? ' + (searchPrice <= maxPrice) + '\n';
        
        if (rowCategory === searchCategory && rowCondition === searchCondition && rowShipping === searchShippingType) {
          if (!isNaN(minPrice) && !isNaN(maxPrice) && searchPrice >= minPrice && searchPrice <= maxPrice) {
            report += '  ★★★ 完全一致！ ★★★\n';
          } else {
            report += '  価格範囲不一致\n';
          }
        } else {
          report += '  条件不一致\n';
        }
        report += '\n';
      }
    }

    if (matchCount === 0) {
      report += '「その他」カテゴリーのデータが見つかりませんでした。';
    }

    showAlert(report, 'info');

  } catch (error) {
    showAlert('詳細デバッグエラー: ' + error.message, 'error');
  }
}
/*━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  テンプレート手動検索機能
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━*/

/*━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  テンプレート手動検索機能
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━*/

/**
 * テンプレート手動検索ダイアログを表示
 */
function showTemplateManualSearchDialog() {
  try {
    var html;
    try {
      // まず .html ファイルを探す（ユーザーシート用）
      html = HtmlService.createHtmlOutputFromFile('TemplateManualSearch');
    } catch (_) {
      // なければ HtmlTemplates.gs から取得（ライブラリ用）
      html = createHtmlFromTemplate('TemplateManualSearch');
    }
    if (!html) {
      showAlert('TemplateManualSearch.html が見つかりません', 'error');
      return;
    }
    html.setWidth(600).setHeight(650);
    SpreadsheetApp.getUi().showModalDialog(html, '🔍 テンプレート手動検索');
  } catch (e) {
    showAlert('手動検索ダイアログの表示に失敗: ' + e.message, 'error');
  }
}

/**
 * 手動でテンプレートを検索する
 * @param {Object} searchData - 検索条件オブジェクト
 * @return {Object} 検索結果
 */
function searchTemplateManually(searchData) {
  try {
    console.log('手動テンプレート検索開始:', searchData);
    
    // 入力値検証
    if (!searchData || typeof searchData !== 'object') {
      return { success: false, error: '検索条件が無効です' };
    }
    
    var category = String(searchData.category || '').trim();
    var condition = String(searchData.condition || '').trim();
    var shippingType = String(searchData.shippingType || '').trim();
    
    // バリデーション
    if (!category) {
      return { success: false, error: 'カテゴリーを選択してください' };
    }
    
    // トレカ・予約販売以外は状態と配送が必要
    if (!['card_graded', 'card_raw'].includes(category)) {
      if (category !== 'preorder' && (!condition || !['新品', '中古'].includes(condition))) {
        return { success: false, error: '商品状態を正しく選択してください' };
      }
      
      if (!shippingType || !['エコノミー', 'EX'].includes(shippingType)) {
        return { success: false, error: '配送方法を正しく選択してください' };
      }
    }
    
    // テンプレート名を生成
    var templateName = generateTemplateName(category, shippingType, condition);
    
    if (!templateName) {
      return { success: false, error: 'テンプレート名の生成に失敗しました' };
    }
    
    // テンプレートIDを検索
    var templateId = findTemplateId(templateName);
    
    console.log('検索結果:', templateId, templateName);
    
    return {
      success: true,
      templateId: templateId,
      templateName: templateName,
      searchConditions: {
        category: category,
        condition: condition,
        shippingType: shippingType
      }
    };
    
  } catch (error) {
    console.error('手動検索エラー:', error);
    return { 
      success: false, 
      error: error.message || 'テンプレート検索中にエラーが発生しました' 
    };
  }
}
/**
 * Policy_Masterからテンプレート名のリストを取得
 */
function getTemplateNameList() {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var masterSheet = ss.getSheetByName('Policy_Master');
    
    if (!masterSheet) {
      return ['一般汎用']; // デフォルト
    }
    
    var lastRow = masterSheet.getLastRow();
    var templateNames = {};  // 重複排除用のオブジェクト
    
    // Templates セクションを探す
    var data = masterSheet.getRange(1, 1, lastRow, 2).getValues();
    var inTemplateSection = false;
    
    for (var i = 0; i < data.length; i++) {
      var cellValue = String(data[i][0]);
      
      // Templates セクション開始
      if (cellValue.indexOf('【Templates】') !== -1) {
        inTemplateSection = true;
        continue;
      }
      
      // 次のセクション（Shipping Policies）が始まったら終了
      if (cellValue.indexOf('【Shipping') !== -1) {
        break;
      }
      
      // Templatesセクション内でテンプレート名を抽出
      if (inTemplateSection && data[i][1]) {
        var templateFullName = String(data[i][1]);
        
        // Template_xxx_new_eco のような形式から xxx を抽出
        var match = templateFullName.match(/^Template_(.+?)_(new|used)_(eco|xp)$/);
        if (match) {
          templateNames[match[1]] = true; // テンプレート名部分を追加（重複排除）
        }
      }
    }
    
    // オブジェクトのキーを配列に変換してソート
    var result = Object.keys(templateNames).sort();
    
    // 空の場合はデフォルトを返す
    return result.length > 0 ? result : ['一般汎用'];
    
  } catch (e) {
    console.error('テンプレート名リスト取得エラー: ' + e.message);
    return ['一般汎用'];
  }
}
/**
 * テンプレート手動検索機能のテスト
 */
function testTemplateManualSearch() {
  try {
    // テストケース1: 新品、エコノミー、低価格
    var testCase1 = {
      category: 'その他',
      condition: '新品',
      shipping: 'エコノミー',
      price: 15
    };
    
    var result1 = searchTemplateManually(testCase1);
    
    // テストケース2: 中古、EX、中価格
    var testCase2 = {
      category: 'その他',
      condition: '中古',
      shipping: 'EX',
      price: 60
    };
    
    var result2 = searchTemplateManually(testCase2);
    
    // テストケース3: 存在しない条件
    var testCase3 = {
      category: 'その他',
      condition: '新品',
      shipping: 'EX',
      price: 9999
    };
    
    var result3 = searchTemplateManually(testCase3);
    
    var report = 'テンプレート手動検索テスト結果:\n\n' +
      '【テストケース1】新品・エコノミー・$15\n' +
      '結果: ' + (result1.success ? 'テンプレート' + result1.templateId : 'エラー: ' + result1.error) + '\n\n' +
      
      '【テストケース2】中古・EX・$60\n' +
      '結果: ' + (result2.success ? 'テンプレート' + result2.templateId : 'エラー: ' + result2.error) + '\n\n' +
      
      '【テストケース3】新品・EX・$9999（存在しない想定）\n' +
      '結果: ' + (result3.success ? (result3.templateId ? 'テンプレート' + result3.templateId : '該当なし') : 'エラー: ' + result3.error) + '\n\n' +
      
      '💡 実際の検索はダイアログから「テンプレート手動検索」で実行してください。';
    
    showAlert(report, 'info');
    
  } catch (error) {
    showAlert('手動検索テストエラー: ' + error.message, 'error');
  }
}

/*━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  GPT_Prompts同期（テンプレート → シート）
  - PROMPT_TEMPLATES の内容を GPT_Prompts シートへ追加/更新
  - オプション指定で新規追加・既存更新を制御
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━*/
/**
 * PROMPT_TEMPLATES を GPT_Prompts シートへ同期
 * @param {Object} options - { addNew: boolean, updateExisting: boolean }
 * @return {Object} 結果 { added: 数, updated: 数, skipped: 数 }
 * @private
 */
function syncPromptsToSheet_(options) {
  // 仕様: var を使用、DocumentPropertiesのみ使用、バルクIO、例外はcatchしてconsole.log
  var added = 0;
  var updated = 0;
  var skipped = 0;
  try {
    var opts = options || {};
    var doAdd = opts.addNew === true;
    var doUpdate = opts.updateExisting === true;

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('GPT_Prompts');

    // シートが無ければ作成し、ヘッダー行を用意
    if (!sheet) {
      sheet = ss.insertSheet('GPT_Prompts');
      sheet.getRange(1, 1, 1, 6).setValues([[
        'プロンプトID', '本文', '未使用', '更新日時', '対象タグ', 'バージョン'
      ]]);
    }

    // 既存データの一括読み込み（A～F列）
    var lastRow = sheet.getLastRow();
    var hasHeader = lastRow >= 1;
    var dataRows = Math.max(0, lastRow - 1);
    var values = dataRows > 0 ? sheet.getRange(2, 1, dataRows, 6).getValues() : [];

    // F列ヘッダーが無ければ追加（「バージョン」）
    var fHeader = sheet.getRange(1, 6).getValue();
    if (!fHeader) {
      sheet.getRange(1, 6).setValue('バージョン');
    }

    // 既存ID → 行インデックスのマップ（0始まり: values配列内）
    var idToIndex = {};
    for (var i = 0; i < values.length; i++) {
      var id = (values[i][0] || '').toString().trim();
      if (id) idToIndex[id] = i;
    }

    var now = new Date();

    // addNew: PROMPT_TEMPLATESにあってシートに無いIDを末尾に追加
    if (doAdd && typeof PROMPT_TEMPLATES === 'object') {
      var newRows = [];
      for (var key in PROMPT_TEMPLATES) {
        if (!PROMPT_TEMPLATES.hasOwnProperty(key)) continue;
        if (idToIndex.hasOwnProperty(key)) continue; // 既に存在
        var tpl = PROMPT_TEMPLATES[key] || {};
        var ver = Number(tpl.version) || 0;
        var content = (tpl.content || '').toString();
        newRows.push([key, content, '', now, '', ver]);
      }
      if (newRows.length > 0) {
        var startRow = sheet.getLastRow() + 1; // 末尾追加
        sheet.getRange(startRow, 1, newRows.length, 6).setValues(newRows);
        added = newRows.length;
        SpreadsheetApp.flush(); // 追加を確定させてから更新処理に進む
      }
    }

    // updateExisting: バックアップ作成 → バージョン比較して必要行を更新
    if (doUpdate && typeof PROMPT_TEMPLATES === 'object') {
      // バックアップ作成（先にコピーしてから旧バックアップを削除 = 安全な順序）
      var backupCreated = false;
      try {
        var copied = sheet.copyTo(ss);
        copied.setName('GPT_Prompts_Backup_temp');
        // コピー成功後に旧バックアップを削除
        var oldBackup = ss.getSheetByName('GPT_Prompts_Backup');
        if (oldBackup) ss.deleteSheet(oldBackup);
        copied.setName('GPT_Prompts_Backup');
        backupCreated = true;
      } catch (eCopy) {
        console.log('バックアップ作成失敗: ' + eCopy.message);
      }
      // バックアップ失敗時は更新を中断
      if (!backupCreated) {
        console.log('バックアップが作成できなかったため、既存プロンプトの更新をスキップします');
        return { added: added, updated: 0, skipped: 0 };
      }

      // 追加後の状態で再読込（更新対象が末尾追加されても更新は「既存のみ」が仕様）
      lastRow = sheet.getLastRow();
      dataRows = Math.max(0, lastRow - 1);
      values = dataRows > 0 ? sheet.getRange(2, 1, dataRows, 6).getValues() : [];
      idToIndex = {};
      for (var j = 0; j < values.length; j++) {
        var id2 = (values[j][0] || '').toString().trim();
        if (id2) idToIndex[id2] = j;
      }

      // 既存IDのみ更新判定
      var touched = 0;
      var commonTotal = 0;
      for (var key2 in PROMPT_TEMPLATES) {
        if (!PROMPT_TEMPLATES.hasOwnProperty(key2)) continue;
        if (!idToIndex.hasOwnProperty(key2)) continue; // シートに無ければスキップ（新規はadd側）
        commonTotal++;
        var tpl2 = PROMPT_TEMPLATES[key2] || {};
        var tplVer = Number(tpl2.version) || 0;
        var idx = idToIndex[key2];
        var row = values[idx];
        var sheetVer = Number(row[5]) || 0; // F列
        if (tplVer > sheetVer) {
          // 本文・更新日時・バージョンを更新
          row[1] = (tpl2.content || '').toString(); // B列
          row[3] = now;                               // D列
          row[5] = tplVer;                            // F列
          updated++;
          touched++;
        }
      }
      skipped = Math.max(0, commonTotal - updated);

      // 変更がある場合のみ一括書き込み
      if (touched > 0 && values.length > 0) {
        sheet.getRange(2, 1, values.length, 6).setValues(values);
      }
    }

    return { added: added, updated: updated, skipped: skipped };
  } catch (e) {
    console.log('syncPromptsToSheet_ エラー: ' + e.message);
    return { added: added, updated: updated, skipped: skipped };
  }
}

/**
 * 参照データの構造を確認（デバッグ用）
 */
function debugReferenceDataForManualSearch() {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var refSheet = ss.getSheetByName('参照データ');
    if (!refSheet) {
      showAlert('参照データシートが見つかりません', 'error');
      return;
    }
    
    var lastRow = refSheet.getLastRow();
    if (lastRow < 2) {
      showAlert('参照データシートにデータがありません', 'info');
      return;
    }
    
    var report = '参照データ構造確認（手動検索用）:\n\n';
    
    // ヘッダー確認
    var headers = [];
    for (var col = 10; col <= 16; col++) { // J列からP列
      headers.push(refSheet.getRange(1, col).getValue());
    }
    report += '列構造: ' + headers.join(' | ') + '\n\n';
    
    // 各カテゴリー・状態・配送方法の組み合わせを集計
    var combinations = {};
    
    for (var row = 2; row <= lastRow; row++) {
      var templateId = refSheet.getRange(row, 10).getValue();  // J列
      var category = String(refSheet.getRange(row, 12).getValue() || '').trim(); // L列
      var condition = String(refSheet.getRange(row, 13).getValue() || '').trim(); // M列
      var shipping = String(refSheet.getRange(row, 14).getValue() || '').trim();  // N列
      var minPrice = refSheet.getRange(row, 15).getValue();   // O列
      var maxPrice = refSheet.getRange(row, 16).getValue();   // P列
      
      if (category && condition && shipping) {
        var key = category + ' | ' + condition + ' | ' + shipping;
        if (!combinations[key]) {
          combinations[key] = [];
        }
        combinations[key].push({
          template: templateId,
          minPrice: minPrice,
          maxPrice: maxPrice
        });
      }
    }
    
    report += '利用可能な組み合わせ:\n';
    var keys = Object.keys(combinations).sort();
    for (var i = 0; i < keys.length; i++) {
      var key = keys[i];
      var items = combinations[key];
      report += '\n【' + key + '】\n';
      for (var j = 0; j < items.length; j++) {
        var item = items[j];
        report += '  テンプレート' + item.template + ': $' + item.minPrice + ' - $' + item.maxPrice + '\n';
      }
    }
    
    if (keys.length === 0) {
      report += '有効な組み合わせが見つかりませんでした。\n参照データシートの設定を確認してください。';
    }
    
    showAlert(report, 'info');
    
  } catch (error) {
    showAlert('参照データ確認エラー: ' + error.message, 'error');
  }
}
/**
 * 確認ダイアログの表示制御（保存・削除系）
 */
function conditionalConfirmDialog(message, title) {
  if (shouldShowPopups()) {
    var ui = SpreadsheetApp.getUi();
    return ui.alert(title || '確認', message, ui.ButtonSet.YES_NO);
  } else {
    // サイレントモード時は確認なしで実行
    return SpreadsheetApp.getUi().Button.YES;
  }
}

/**
 * 情報ダイアログの表示制御（一覧表示系）
 */
function conditionalInfoDialog(message, title) {
  if (shouldShowPopups()) {
    var ui = SpreadsheetApp.getUi();
    ui.alert(title || '情報', message, ui.ButtonSet.OK);
  }
  // サイレントモード時は何も表示しない
}

function saveIntegratedSettings(formData) {
  var ui = SpreadsheetApp.getUi();
  // すべての永続設定はDocumentPropertiesに保存（スプレッドシートに紐づく、ライブラリ更新で消えない）
  var docProps = PropertiesService.getDocumentProperties();
  try {
    // 基本設定のバリデーション
    var platform = formData.platform;
    // 空/空白のAPIキーは既存キーを誤って消さないよう __KEEP_EXISTING__ 扱い（直接呼び出し対策）
    var rawApiKey = formData.apiKey;
    var apiKey = (rawApiKey == null) ? '__KEEP_EXISTING__' : String(rawApiKey);
    if (apiKey !== '__KEEP_EXISTING__' && !apiKey.trim()) {
      apiKey = '__KEEP_EXISTING__';
    }
    var model = formData.model;
    var sheetName = formData.sheetName;
    var profitCalc = formData.profitMethod;
    var promptId = formData.promptId;
    var shippingThreshold = parseFloat(formData.shippingThreshold);
    // tagOverrideShipping ON → TAG_SHIPPINGに上書き（一元管理）
    var shippingCalcMethod = formData.tagOverrideShipping === 'true' ? 'TAG_SHIPPING' : formData.shippingCalcMethod;
    var lowPriceMethod = formData.lowPriceMethod;
    var highPriceMethod = formData.highPriceMethod;
    var showPopups = formData.showPopups || 'true';
    
    // 価格・利益設定
    var priceDisplayMode = formData.priceDisplayMode || 'NORMAL';
    var dduAdjustmentEnabled = formData.dduAdjustmentEnabled || 'false';
    var dduThreshold = parseFloat(formData.dduThreshold) || CONFIG.DDU_PRICE_ADJUSTMENT.DEFAULT_THRESHOLD;
    var dduAdjustment = parseFloat(formData.dduAdjustment) || CONFIG.DDU_PRICE_ADJUSTMENT.DEFAULT_ADJUSTMENT;

    // プロンプト自動選択（tagOverridePromptから一元管理）
    var autoPromptSelect = formData.tagOverridePrompt === 'true' ? '自動選択' : '手動';

    // プロンプト同期オプション
    var syncPromptAdd = formData.syncPromptAdd === 'true';
    var syncPromptUpdate = formData.syncPromptUpdate === 'true';

    // 重複チェック設定
    var duplicateCheckEnabled = formData.duplicateCheckEnabled || false;
    var duplicateSettings = null;
    if (duplicateCheckEnabled) {
      duplicateSettings = {
        sourceSheet: formData.duplicateSourceSheet,
        sourceColumn: formData.duplicateSourceColumn,
        targetSheets: formData.duplicateTargetSheets || [],
        applyToSheet: formData.duplicateApplyToSheet || false,
        outputSheet: formData.duplicateOutputSheet,
        outputColumn: formData.duplicateOutputColumn,
        outputStartRow: formData.duplicateOutputStartRow,
        outputRange: formData.duplicateOutputRange
      };
    }

    // バリデーション
    if (!platform || !['openai','claude','gemini'].includes(platform)) {
      throw new Error('有効なAIプラットフォームを選択してください。');
    }
    if (!model || !model.trim()) {
      throw new Error('AIモデルを選択してください。');
    }
    if (!sheetName || !sheetName.trim()) {
      throw new Error('作業シート名は必須です。');
    }
    if (!['RATE','AMOUNT'].includes(profitCalc)) {
      throw new Error('利益計算方法を選択してください。');
    }
    if (!['NORMAL','TAX_INCLUDED'].includes(priceDisplayMode)) {
      throw new Error('価格表示モードを選択してください。');
    }

    // すべての永続設定をDocumentPropertiesに保存（スプレッドシートに紐づく、ライブラリ更新で消えない）
    docProps.setProperty('AI_PLATFORM', platform);
    docProps.setProperty('AI_MODEL', model);
    // '__KEEP_EXISTING__'の場合は既存キーを維持
    if (apiKey !== '__KEEP_EXISTING__') {
      if (platform === 'openai') docProps.setProperty('OPENAI_API_KEY', apiKey);
      if (platform === 'claude') docProps.setProperty('CLAUDE_API_KEY', apiKey);
      if (platform === 'gemini') docProps.setProperty('GEMINI_API_KEY', apiKey);
    }

    docProps.setProperty('SHEET_NAME', sheetName);
    docProps.setProperty('PROFIT_CALC_METHOD', profitCalc);
    docProps.setProperty('PROMPT_ID', promptId);
    docProps.setProperty('SHIPPING_THRESHOLD', String(shippingThreshold));
    docProps.setProperty('SHIPPING_CALC_METHOD', shippingCalcMethod);
    docProps.setProperty('LOW_PRICE_SHIPPING_METHOD', lowPriceMethod);
    docProps.setProperty('HIGH_PRICE_SHIPPING_METHOD', highPriceMethod);
    docProps.setProperty('SHOW_POPUPS', showPopups);

    // DDU価格調整機能の保存
    docProps.setProperty('DDU_ADJUSTMENT_ENABLED', dduAdjustmentEnabled);
    docProps.setProperty('DDU_THRESHOLD', String(dduThreshold));
    docProps.setProperty('DDU_ADJUSTMENT_AMOUNT', String(dduAdjustment));

    // タグ自動判定の保存
    docProps.setProperty('TAG_OVERRIDE_PROMPT', formData.tagOverridePrompt || 'false');
    docProps.setProperty('TAG_OVERRIDE_TEMPLATE', formData.tagOverrideTemplate || 'false');
    docProps.setProperty('TAG_OVERRIDE_SHIPPING_CATEGORY', formData.tagOverrideShippingCategory || 'false');
    docProps.setProperty('TAG_OVERRIDE_PROFIT_RATE', formData.tagOverrideProfitRate || 'false');
    docProps.setProperty('TAG_OVERRIDE_AD_RATE', formData.tagOverrideAdRate || 'false');
    docProps.setProperty('TAG_OVERRIDE_FEE_RATE', formData.tagOverrideFeeRate || 'false');
    docProps.setProperty('TAG_OVERRIDE_SHIPPING', formData.tagOverrideShipping || 'false');
    docProps.setProperty('TAG_OVERRIDE_LOW_SHIPPING', formData.tagOverrideLowShipping || 'false');
    docProps.setProperty('TAG_OVERRIDE_HIGH_SHIPPING', formData.tagOverrideHighShipping || 'false');
    docProps.setProperty('TAG_OVERRIDE_THRESHOLD', formData.tagOverrideThreshold || 'false');
    docProps.setProperty('TAG_OVERRIDE_CONDITION', formData.tagOverrideCondition || 'false');
    docProps.setProperty('TAG_OVERRIDE_DDP_MODE', formData.tagOverrideDdpMode || 'false');

    // 価格表示モードの保存
    setPriceDisplayMode(priceDisplayMode);

    // 重複チェック設定の保存
    if (duplicateCheckEnabled && duplicateSettings) {
      saveIntegratedDuplicateCheckSettings(duplicateSettings);
    } else {
      // 無効化
      docProps.setProperty('DUPLICATE_CHECK_ENABLED', 'false');
    }

    // V5 ルートを使うかどうか
    var isV5 = (formData && formData.v5SheetEnabled === true);
    var v5ProfitMethodRaw = (formData && formData.v5ProfitMethod) ? String(formData.v5ProfitMethod) : '';
    var v5ProfitMethod = ['RATE', 'AMOUNT'].indexOf(v5ProfitMethodRaw) !== -1 ? v5ProfitMethodRaw : 'RATE';
    var v5ShippingMethodRaw = (formData && formData.v5ShippingMethod) ? String(formData.v5ShippingMethod) : '';
    var v5ShippingMethod = ['TAG_SHIPPING', 'FIXED'].indexOf(v5ShippingMethodRaw) !== -1 ? v5ShippingMethodRaw : 'TAG_SHIPPING';

    // V5固定設定の保存・書き込み（V5 ON時のみ）
    if (isV5) {
      // V5ルートは設定1種類: タグ自動判定は画面のチェック状態に関わらず全ONで保存
      [
        'TAG_OVERRIDE_PROMPT', 'TAG_OVERRIDE_TEMPLATE', 'TAG_OVERRIDE_SHIPPING_CATEGORY',
        'TAG_OVERRIDE_PROFIT_RATE', 'TAG_OVERRIDE_AD_RATE', 'TAG_OVERRIDE_FEE_RATE',
        'TAG_OVERRIDE_SHIPPING', 'TAG_OVERRIDE_LOW_SHIPPING', 'TAG_OVERRIDE_HIGH_SHIPPING',
        'TAG_OVERRIDE_THRESHOLD', 'TAG_OVERRIDE_CONDITION', 'TAG_OVERRIDE_DDP_MODE'
      ].forEach(function(key) {
        docProps.setProperty(key, 'true');
      });
      docProps.setProperty('V5_PROFIT_METHOD', v5ProfitMethod);
      docProps.setProperty('V5_SHIPPING_METHOD', v5ShippingMethod);
      var v5WriteResult = writeV5SettingsToSheet(sheetName, {
        v5ProfitMethod: v5ProfitMethod,
        v5ShippingMethod: v5ShippingMethod
      });
      if (!v5WriteResult.success) {
        throw new Error('V5設定のシートへの書き込みに失敗しました: ' + v5WriteResult.error);
      }
    }

    // システム設定（V5 ON 時はセル注釈付与をスキップ）
    if (!isV5) {
      ensureSurchargeCellsOnWorkSheet();
    }
    setupTagFormatToggle_();

    // 設定値を作業シートのAI列以降に書き出し（V5 ON 時はスキップ）
    if (!isV5) {
      var writeResult = writeSettingsToSheet(sheetName, {
        platform: platform,
        model: model,
        promptId: promptId,
        profitCalc: profitCalc,
        shippingCalcMethod: shippingCalcMethod,
        shippingThreshold: shippingThreshold,
        lowPriceMethod: lowPriceMethod,
        highPriceMethod: highPriceMethod,
        dduAdjustmentEnabled: dduAdjustmentEnabled,
        dduThreshold: dduThreshold,
        dduAdjustment: dduAdjustment,
        autoPromptSelect: autoPromptSelect,
        syncPromptAdd: syncPromptAdd,
        syncPromptUpdate: syncPromptUpdate,
        duplicateCheckEnabled: duplicateCheckEnabled,
        duplicateSettings: duplicateSettings
      });
      if (!writeResult.success) {
        throw new Error('設定値のシートへの書き込みに失敗しました: ' + writeResult.error);
      }
    }

    // 📝 デバッグ: 書き込みが実際に反映されたか確認
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(sheetName);
    if (sheet && !isV5) {
      var actualAJ2 = sheet.getRange('AJ2').getValue();
      Logger.log('初期設定後のAJ2の実際の値: ' + actualAJ2);
    }

    var actualShippingCalcMethod = shippingCalcMethod;
    if (sheet) {
      actualShippingCalcMethod = getShippingCalcMethodFromLabel_(sheet);
    }

    // 🆕 計算式ARRAYFORMULAを作業シートに適用（V5 ON 時は v5Mode で tagOverride 全 ON 相当）
    var formulaResult = applyCalculationFormulas(sheetName, {
      profitCalc: isV5 ? v5ProfitMethod : profitCalc,
      shippingCalcMethod: actualShippingCalcMethod
    }, isV5);

    if (!formulaResult.success) {
      throw new Error('計算式の適用に失敗しました: ' + formulaResult.error);
    }

    // 出品用シートの価格式を更新（V5 ON 時はスキップ。V5 ルートは v5出品 シートを使う）
    if (!isV5) {
      updateListingSheetPriceFormula(sheetName, priceDisplayMode);
    }

    // 成功メッセージ
    var platformNames = { openai:'OpenAI', claude:'Claude (Anthropic)', gemini:'Gemini (Google)' };
    var lowPriceName = CONFIG.SHIPPING_METHOD_OPTIONS.lowPrice[lowPriceMethod].displayName;
    var highPriceName = CONFIG.SHIPPING_METHOD_OPTIONS.highPrice[highPriceMethod].displayName;
    var popupText = (showPopups === 'true') ? 'ON' : 'OFF';
    var dduText = (dduAdjustmentEnabled === 'true') ? 'ON（$' + dduThreshold + '以上で$' + dduAdjustment + '調整）' : 'OFF';
    var priceText = (priceDisplayMode === 'TAX_INCLUDED') ? '関税込み価格（DDP）' : '販売価格（DDU）';
    var duplicateText = duplicateCheckEnabled ? 'ON' : 'OFF';
    
    // 📝 デバッグ: シートに実際に書き込まれた値を確認
    var debugInfo = '';
    try {
      var debugSheet = sheet;  // 既に取得済みのsheetを使用
      if (debugSheet) {
        var debugAJ2 = debugSheet.getRange('AJ2').getValue();
        var debugAJ3 = debugSheet.getRange('AJ3').getValue();
        debugInfo = '\n\n[デバッグ情報]\nシートAJ2: ' + debugAJ2 + '\nシートAJ3: ' + debugAJ3;
      }
    } catch (e) {
      debugInfo = '\n\n[デバッグ情報取得エラー: ' + e.message + ']';
    }

    var msg = '設定を保存しました！\n\n' +
      'AIプラットフォーム: ' + platformNames[platform] + '\n' +
      'AIモデル: ' + model + '\n' +
      '作業シート: ' + sheetName + '\n' +
      '利益計算: ' + (profitCalc === 'RATE' ? '利益率' : '利益額') + '\n' +
      '価格表示: ' + priceText + '\n' +
      '送料計算: ' + getLabelFromShippingCalcMethod_(shippingCalcMethod) + '\n' +
      '送料切替基準: ' + shippingThreshold + '円\n' +
      '低価格配送: ' + lowPriceName + '\n' +
      '高価格配送: ' + highPriceName + '\n' +
      'ポップアップ: ' + popupText + '\n' +
      'DDU調整機能: ' + dduText + '\n' +
      '重複チェック: ' + duplicateText +
      debugInfo;

    // Profit_Amounts 最大超過警告
    if (formulaResult.overMaxCount > 0) {
      var _warnMsg = '\n\n⚠ 警告: ' + formulaResult.overMaxCount + '件の商品の仕入が、Profit_Amounts の最大値(' + formulaResult.maxA + '円)を超えています。\n' +
        'これらの商品は最大行の利益額が一律で適用されます(赤字の可能性)。\n' +
        '利益表のレンジを広げるか、最後に「上限なし行」を追加してください。';
      if (formulaResult.overMaxRows && formulaResult.overMaxRows.length > 0) {
        _warnMsg += '\n（先頭' + formulaResult.overMaxRows.length + '件の行番号: ' + formulaResult.overMaxRows.join(', ') + '行...）';
      }
      msg += _warnMsg;
      Logger.log('[Profit_Amounts超過警告] ' + formulaResult.overMaxCount + '件が最大値' + formulaResult.maxA + '円超 / 先頭行: ' + (formulaResult.overMaxRows || []).join(', '));
    }

    // 送料レート更新処理（チェックボックスがOnの場合のみ）
    var shippingRatesUpdateResult = null;
    if (formData.updateShippingRates === true) {
      try {
        shippingRatesUpdateResult = updateShippingRatesToLatest();
        if (shippingRatesUpdateResult.success) {
          msg += '\n\n【送料レート更新】\n' + shippingRatesUpdateResult.message + '\n更新行数: ' + shippingRatesUpdateResult.updatedRows + '行';
          Logger.log('送料レートを2026年版に更新しました: ' + shippingRatesUpdateResult.updatedRows + '行');
        } else {
          msg += '\n\n【送料レート更新エラー】\n' + shippingRatesUpdateResult.message;
          Logger.log('送料レート更新エラー: ' + shippingRatesUpdateResult.message);
        }
      } catch (e) {
        msg += '\n\n【送料レート更新エラー】\n' + e.message;
        Logger.log('送料レート更新で例外発生: ' + e.message);
      }
    }

    // タグ一覧出力処理（チェックボックスがOnの場合のみ）
    if (formData.outputTagList === true) {
      try {
        var tagListResult = outputTagListSheet_();
        if (tagListResult.success) {
          msg += '\n\n【タグ一覧出力】\n' + tagListResult.message + '\n出力件数: ' + tagListResult.count + '件';
          Logger.log('タグ一覧を出力しました: ' + tagListResult.count + '件');
        } else {
          msg += '\n\n【タグ一覧出力エラー】\n' + tagListResult.message;
          Logger.log('タグ一覧出力エラー: ' + tagListResult.message);
        }
      } catch (e) {
        msg += '\n\n【タグ一覧出力エラー】\n' + e.message;
        Logger.log('タグ一覧出力で例外発生: ' + e.message);
      }
    }

    // TagShippingシートのタグ一覧更新（チェックボックスがOnの場合のみ）
    if (formData.updateTagShippingList === true) {
      try {
        var tsSheet = ss.getSheetByName(CONFIG.TAG_SHIPPING.SHEET_NAME);
        if (tsSheet) {
          writeTagListToSheet_(tsSheet);
          msg += '\n\n【TagShippingタグ一覧更新】\nU列のタグ一覧を最新に更新しました。';
          Logger.log('TagShippingシートのタグ一覧を更新しました');
        } else {
          msg += '\n\n【TagShippingタグ一覧更新】\nTagShippingシートが見つかりません。';
          Logger.log('TagShippingシートが見つかりません');
        }
      } catch (e) {
        msg += '\n\n【TagShippingタグ一覧更新エラー】\n' + e.message;
        Logger.log('TagShippingタグ一覧更新で例外発生: ' + e.message);
      }
    }

    // ゲーム・トレカ プリセット適用（指定なし以外の場合のみ）
    if (formData.presetGenre && formData.presetGenre !== 'none') {
      try {
        var presetResult = applyGenrePresetInternal_(sheet, formData.presetGenre, formData.presetWeight);
        if (presetResult.success) {
          var genreName = formData.presetGenre === 'game' ? 'ゲームソフト' : 'トレーディングカード';
          msg += '\n\n【プリセット適用】\n' + genreName + '（' + formData.presetWeight + 'g）を適用しました。\n\n※重要: O2セルに専用テンプレートを設定してください。';
          Logger.log('プリセット適用完了: ' + genreName + ' / ' + formData.presetWeight + 'g');

          // 🆕 プリセット適用後、AJ5が「ゲーム・トレカ」になっているので式を再出力
          // V5 シートの場合は v5ProfitMethod / v5Mode=true を引き継ぐ
          var aj5AfterPreset = sheet.getRange('AJ5').getValue();
          if (aj5AfterPreset === 'ゲーム・トレカ') {
            Logger.log('プリセット適用後のAJ5: ' + aj5AfterPreset + ' → GAME_CARDモードで式を再出力（V5=' + isV5 + '）');
            var reapplyResult = applyCalculationFormulas(sheetName, {
              profitCalc: isV5 ? v5ProfitMethod : profitCalc,
              shippingCalcMethod: 'GAME_CARD'
            }, isV5);
            if (reapplyResult.success) {
              Logger.log('GAME_CARDモードの式を再出力しました');
            } else {
              Logger.log('GAME_CARDモードの式再出力エラー: ' + reapplyResult.error);
            }
          }
        } else {
          msg += '\n\n【プリセット適用エラー】\n' + presetResult.error;
          Logger.log('プリセット適用エラー: ' + presetResult.error);
        }
      } catch (e) {
        msg += '\n\n【プリセット適用エラー】\n' + e.message;
        Logger.log('プリセット適用で例外発生: ' + e.message);
      }
    }

    if (showPopups === 'true') {
      ui.alert('設定保存', msg, ui.ButtonSet.OK);
    }

    // 🆕 為替レートを即座に更新（A2→C2）
    try {
      if (sheet) {
        updateExchangeRate(sheet);
        Logger.log('為替レートを更新しました');
      }
    } catch (e) {
      Logger.log('為替レート更新に失敗: ' + e.message);
    }

    // 🆕 為替レート自動更新トリガーを設定（初期設定時に自動で有効化）
    try {
      setupExchangeRateUpdateTrigger(true); // silentモードで実行
      Logger.log('為替レート自動更新トリガーを設定しました（毎日午前11時）');
    } catch (e) {
      Logger.log('為替レート自動更新トリガーの設定に失敗: ' + e.message);
    }

    // 🆕 V5 ルート設定（v5SheetEnabled = ON）: V5 関連処理を一括実行
    // - 作業シート B1 に「V5 ON」目印（runSelectedRowsTranslate がここを見て分岐）
    // - v5出品 シート作成・初期化
    // - v5インポート シート作成・初期化
    // - 作業シートの A,B,C,D,G,I,J,K,L,M,N 列を V5 用式で書き換え
    try {
      // 作業シート B1 に V5 ルート目印を書き込み（OFF なら クリア）
      if (sheet) {
        var b1 = sheet.getRange('B1');
        if (isV5) {
          b1.setValue('V5 ON').setBackground('#ffd966').setFontWeight('bold');
        } else {
          b1.clearContent().setBackground(null).setFontWeight('normal');
        }
      }
      if (isV5) {
        ensureV5ListingSheet_();
        Logger.log('v5出品 シートを作成・初期化しました');
        ensureV5ImportSheet_();
        Logger.log('v5インポート シートを作成・初期化しました');
        applyV5WorkSheetFormulas_();
        Logger.log('作業シートに V5 ルート用の式を適用しました');
      }
    } catch (e) {
      Logger.log('V5 ルート設定エラー: ' + e.message);
    }

    return { success: true };
  } catch (e) {
    ui.alert('設定保存エラー', 'エラー: ' + e.message, ui.ButtonSet.OK);
    return { success: false, error: e.message };
  }
}

/**
 * ゲーム・トレカ プリセット適用（内部関数）
 * saveIntegratedSettingsから呼び出され、作業シートにプリセット値を書き込む
 * @param {Sheet} sheet - 作業シート
 * @param {string} genre - 'game' または 'card'
 * @param {string} weight - '100', '200', '300'
 * @return {Object} { success: boolean, error?: string }
 */
function applyGenrePresetInternal_(sheet, genre, weight) {
  try {
    if (!sheet) {
      return { success: false, error: 'シートが指定されていません' };
    }

    Logger.log('[applyGenrePresetInternal_] ジャンル: ' + genre + ', 重量: ' + weight + 'g');

    // プリセット値の定義
    var presets = {
      game: {
        o1: 'Video Games（$20）',
        ap3: 20
      },
      card: {
        o1: '汎用（上限なし）',
        ap3: 500
      }
    };

    // 重量別送料設定
    var shippingByWeight = {
      '100': { j1: 880, ac2: 347 },
      '200': { j1: 1060, ac2: 307 },
      '300': { j1: 1240, ac2: 341 }
    };

    var preset = presets[genre];
    var shipping = shippingByWeight[weight];

    if (!preset || !shipping) {
      return { success: false, error: '無効なプリセット設定です' };
    }

    // 各セルに値を書き込み
    // O1: カテゴリ
    sheet.getRange('O1').setValue(preset.o1);
    Logger.log('[applyGenrePresetInternal_] O1 = ' + preset.o1);

    // J2: 梱包重量（g）- ゲーム・トレカ共通
    sheet.getRange('J2').setValue(200);
    Logger.log('[applyGenrePresetInternal_] J2 = 200');

    // L2: 長さ（cm）- ゲーム・トレカ共通
    sheet.getRange('L2').setValue(25);
    Logger.log('[applyGenrePresetInternal_] L2 = 25');

    // M2: 幅（cm）- ゲーム・トレカ共通
    sheet.getRange('M2').setValue(15);
    Logger.log('[applyGenrePresetInternal_] M2 = 15');

    // N2: 高さ（cm）- ゲーム・トレカ共通
    sheet.getRange('N2').setValue(2);
    Logger.log('[applyGenrePresetInternal_] N2 = 2');

    // AJ2: 低価格配送 = Cpass Economy（重量制限なし）
    sheet.getRange('AJ2').setValue('Cpass Economy（重量制限なし）');
    Logger.log('[applyGenrePresetInternal_] AJ2 = Cpass Economy（重量制限なし）');

    // AJ3: 高価格配送 = Cpass FedEx（燃油・割引・追加料金あり）
    sheet.getRange('AJ3').setValue('Cpass FedEx（燃油・割引・追加料金あり）');
    Logger.log('[applyGenrePresetInternal_] AJ3 = Cpass FedEx（燃油・割引・追加料金あり）');

    // AJ4: 送料切り替え基準（円）- デフォルト15000
    sheet.getRange('AJ4').setValue(15000);
    Logger.log('[applyGenrePresetInternal_] AJ4 = 15000');

    // AJ5: 送料計算方法 = ゲーム・トレカ（条件分岐型）
    sheet.getRange('AJ5').setValue('ゲーム・トレカ');
    Logger.log('[applyGenrePresetInternal_] AJ5 = ゲーム・トレカ');

    // AP3: 関税閾値
    sheet.getRange('AP3').setValue(preset.ap3);
    Logger.log('[applyGenrePresetInternal_] AP3 = ' + preset.ap3);

    // J1: eパケット送料
    sheet.getRange('J1').setValue(shipping.j1);
    Logger.log('[applyGenrePresetInternal_] J1 = ' + shipping.j1);

    // AC2: EU送料差額
    sheet.getRange('AC2').setValue(shipping.ac2);
    Logger.log('[applyGenrePresetInternal_] AC2 = ' + shipping.ac2);

    Logger.log('[applyGenrePresetInternal_] プリセット適用完了');
    return { success: true };

  } catch (e) {
    Logger.log('[applyGenrePresetInternal_] エラー: ' + e.message);
    return { success: false, error: e.message };
  }
}

/**
 * V5固定設定をシートの AL2 / AJ5 / AK5 / AL5 に書き出す（V5 ON時のみ呼び出す）
 * AL2: 利益計算方法ラベル、AJ5: 送料計算方法ラベル、AK5/AL5: AL2連動式
 * ⚠️ 通常版 writeSettingsToSheet の AL2/AJ5/AK5/AL5/データ検証ロジックと同期すること。
 *    仕様変更時は writeSettingsToSheet と writeV5SettingsToSheet の両方を必ず修正すること。
 * @param {string} sheetName - 作業シート名
 * @param {Object} settings - { v5ProfitMethod: 'RATE'|'AMOUNT', v5ShippingMethod: 'TAG_SHIPPING'|'FIXED' }
 */
function writeV5SettingsToSheet(sheetName, settings) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(sheetName);
    if (!sheet) return { success: false, error: 'シートが見つかりません: ' + sheetName };

    // データ検証をクリア（古いルールが残ると新しい値を拒否されるため）
    sheet.getRange('AJ5').clearDataValidations();
    sheet.getRange('AL2').clearDataValidations();

    // AL2: 利益計算方法ラベル（通常版 writeSettingsToSheet 3498-3500 と同一）
    var profitLabel = (settings.v5ProfitMethod === 'RATE') ? '利益率' : '利益額';
    sheet.getRange('AL2').setValue(profitLabel);

    // AJ5: 送料計算方法ラベル（通常版 writeSettingsToSheet 3487-3492 と同一）
    var shippingLabel = getLabelFromShippingCalcMethod_(settings.v5ShippingMethod);
    sheet.getRange('AJ5').setValue(shippingLabel);

    // AK5/AL5: AL2連動式（通常版 writeSettingsToSheet 3509-3512 と完全同一）
    sheet.getRange('AK5').setFormula('=IF(AL2="利益率","利益率","利益額")').setBackground('#FFF3E0').setFontWeight('bold');
    sheet.getRange('AL5').setFormula('=IF(AL2="利益率",H2,H1)').setBackground('#FFF3E0');

    // AJ5: 送料計算方法ドロップダウン（通常版 writeSettingsToSheet 3587-3592 と同一）
    var ruleAj5 = SpreadsheetApp.newDataValidation()
      .requireValueInList(['テーブル計算', '固定金額', 'ゲーム・トレカ', 'タグ別送料'], true)
      .setAllowInvalid(false)
      .build();
    sheet.getRange('AJ5').setDataValidation(ruleAj5);

    // AL2: 利益計算方法ドロップダウン（通常版 writeSettingsToSheet 3594-3599 と同一）
    var ruleAl2 = SpreadsheetApp.newDataValidation()
      .requireValueInList(['利益率', '利益額'], true)
      .setAllowInvalid(false)
      .build();
    sheet.getRange('AL2').setDataValidation(ruleAl2);

    return { success: true };
  } catch (e) {
    return { success: false, error: (e && e.message) ? e.message : String(e) };
  }
}

/**
 * 初期設定値を作業シートのAG列以降に書き出す
 * @param {string} sheetName - 作業シート名
 * @param {Object} settings - 設定オブジェクト
 */
function writeSettingsToSheet(sheetName, settings) {
  try {
    console.log('[writeSettingsToSheet] 開始 - シート名:', sheetName);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(sheetName);

    if (!sheet) {
      console.error('[writeSettingsToSheet] シートが見つかりません:', sheetName);
      throw new Error('シート「' + sheetName + '」が見つかりません');
    }

    console.log('[writeSettingsToSheet] シートを取得しました:', sheet.getName());

    // 配送方法の表示名を取得（バリデーション付き）
    console.log('[writeSettingsToSheet] lowPriceMethod受信値:', settings.lowPriceMethod);
    console.log('[writeSettingsToSheet] highPriceMethod受信値:', settings.highPriceMethod);

    // 低価格配送方法のバリデーション
    if (!settings.lowPriceMethod || !CONFIG.SHIPPING_METHOD_OPTIONS.lowPrice[settings.lowPriceMethod]) {
      throw new Error('低価格配送方法が不正です: ' + settings.lowPriceMethod +
                      '\n有効な値: ' + Object.keys(CONFIG.SHIPPING_METHOD_OPTIONS.lowPrice).join(', '));
    }

    // 高価格配送方法のバリデーション
    if (!settings.highPriceMethod || !CONFIG.SHIPPING_METHOD_OPTIONS.highPrice[settings.highPriceMethod]) {
      throw new Error('高価格配送方法が不正です: ' + settings.highPriceMethod +
                      '\n有効な値: ' + Object.keys(CONFIG.SHIPPING_METHOD_OPTIONS.highPrice).join(', '));
    }

    var lowPriceName = CONFIG.SHIPPING_METHOD_OPTIONS.lowPrice[settings.lowPriceMethod].displayName;
    var highPriceName = CONFIG.SHIPPING_METHOD_OPTIONS.highPrice[settings.highPriceMethod].displayName;
    console.log('[writeSettingsToSheet] AJ2に書き込む値:', lowPriceName);
    console.log('[writeSettingsToSheet] AJ3に書き込む値:', highPriceName);

    // 梱包情報を取得
    var weight = sheet.getRange('J2').getValue() || '';
    var length = sheet.getRange('L2').getValue() || '';
    var width = sheet.getRange('M2').getValue() || '';
    var height = sheet.getRange('N2').getValue() || '';

    // その他の設定を取得
    var feeRate = sheet.getRange('F1').getValue() || '';
    var adRate = sheet.getRange('F2').getValue() || '';
    var profitValue = settings.profitCalc === 'RATE' ? sheet.getRange('H2').getValue() : sheet.getRange('H1').getValue();

    // AI1: 見出し
    sheet.getRange('AI1').setValue('【初期設定値一覧】')
      .setFontWeight('bold')
      .setFontSize(12)
      .setBackground('#4285F4')
      .setFontColor('#FFFFFF');

    // 配送設定（青系）
    var shippingData = [
      ['低価格配送方法', lowPriceName],
      ['高価格配送方法', highPriceName],
      ['送料切替基準(円)', settings.shippingThreshold],
      ['送料計算方法', getLabelFromShippingCalcMethod_(settings.shippingCalcMethod)]
    ];
    console.log('[writeSettingsToSheet] shippingDataの内容:', JSON.stringify(shippingData));

    // 書き込み前に現在の値を確認
    var currentAJ2 = sheet.getRange('AJ2').getValue();
    console.log('[writeSettingsToSheet] 書き込み前のAJ2の値:', currentAJ2);

    // 🔧 既存のデータ検証をクリア（古いルールが残っていると新しい値を拒否されるため）
    sheet.getRange('AJ2:AJ5').clearDataValidations();
    sheet.getRange('AL2').clearDataValidations();
    sheet.getRange('AP2').clearDataValidations();
    sheet.getRange('AS2').clearDataValidations();

    sheet.getRange('AI2:AJ5').setValues(shippingData);

    // 書き込み後に値を確認
    var newAJ2 = sheet.getRange('AJ2').getValue();
    console.log('[writeSettingsToSheet] 書き込み後のAJ2の値:', newAJ2);
    console.log('[writeSettingsToSheet] AI2:AJ5への書き込み完了');
    sheet.getRange('AI2:AJ5').setBackground('#E8F0FE');
    sheet.getRange('AI2:AI5').setFontWeight('bold');

    // 利益設定（オレンジ系）
    // AK2:AL2は値として設定（利益計算方法のラベルと値）
    var profitLabelData = [
      ['利益計算方法', settings.profitCalc === 'RATE' ? '利益率' : '利益額']
    ];
    sheet.getRange('AK2:AL2').setValues(profitLabelData);
    // AL3, AL4は式として設定（F1, F2を参照）
    sheet.getRange('AK3').setValue('手数料率');
    sheet.getRange('AK4').setValue('広告費率');
    sheet.getRange('AL3').setFormula('=F1');
    sheet.getRange('AL4').setFormula('=F2');
    sheet.getRange('AK2:AL4').setBackground('#FFF3E0');
    sheet.getRange('AK2:AK4').setFontWeight('bold');

    // AK5: AL2に連動するラベル（数式）
    sheet.getRange('AK5').setFormula('=IF(AL2="利益率","利益率","利益額")').setBackground('#FFF3E0').setFontWeight('bold');
    // AL5: 利益値（AL2の値に応じてH1またはH2から自動取得）
    sheet.getRange('AL5').setFormula('=IF(AL2="利益率",H2,H1)').setBackground('#FFF3E0');

    // 梱包情報（緑系）
    // AM列はラベル、AN列は式として設定（J2, L2, M2, N2を参照）
    sheet.getRange('AM2').setValue('重量(g)');
    sheet.getRange('AM3').setValue('長さ(cm)');
    sheet.getRange('AM4').setValue('幅(cm)');
    sheet.getRange('AM5').setValue('高さ(cm)');
    sheet.getRange('AN2').setFormula('=J2');
    sheet.getRange('AN3').setFormula('=L2');
    sheet.getRange('AN4').setFormula('=M2');
    sheet.getRange('AN5').setFormula('=N2');
    sheet.getRange('AM2:AN5').setBackground('#E8F5E9');
    sheet.getRange('AM2:AM5').setFontWeight('bold');

    // 配送方法略称（非表示列、式で参照用）
    // AJ列の表示名から略称コードを自動抽出する数式を設定
    // 後方互換性: 旧名称「Small Packet」も「EP」に変換
    var lowPriceFormula = [
      '=IF(OR(AJ2="eパケット（重量・サイズ制限あり）",AJ2="Small Packet（重量・サイズ制限あり）"),"EP",IF(AJ2="Cpass Economy（重量制限なし）","CE",IF(AJ2="なし（高価格配送のみ使用）","NONE","")))'
    ];
    var highPriceFormula = [
      '=IF(AJ3="Cpass FedEx（燃油・割引・追加料金あり）","CF",IF(AJ3="Cpass DHL（燃油・割引・追加料金あり）","CD",IF(AJ3="eLogistics（追加料金なし）","EL","")))'
    ];

    sheet.getRange('AQ2').setFormula(lowPriceFormula[0]);
    sheet.getRange('AQ3').setFormula(highPriceFormula[0]);
    sheet.getRange('AQ2:AQ3').setBackground('#E8F0FE').setFontSize(9).setFontColor('#666666');

    // DDU調整（紫系）
    // AP3は想定関税の閾値（想定関税がこれ以上の場合に調整）
    var dduData = [
      ['DDU調整有効', settings.dduAdjustmentEnabled === 'true' ? 'ON' : 'OFF'],
      ['想定関税閾値($)', settings.dduThreshold]
    ];
    sheet.getRange('AO2:AP3').setValues(dduData);
    sheet.getRange('AO2:AP3').setBackground('#F3E5F5');
    sheet.getRange('AO2:AO3').setFontWeight('bold');
    // AP4は使用しなくなったのでクリア
    sheet.getRange('AO4:AP4').clearContent();

    // プロンプト設定（黄色系）
    var promptData = [
      ['使用プロンプト', settings.promptId || 'EBAY_FULL_LISTING_PROMPT'],
      ['プロンプト選択', settings.autoPromptSelect || '手動']
    ];
    sheet.getRange('AR2:AS3').setValues(promptData);
    sheet.getRange('AR2:AS3').setBackground('#FFF9C4');
    sheet.getRange('AR2:AR3').setFontWeight('bold');

    // 枠線を設定（AI1からAS5まで）
    var settingsRange = sheet.getRange('AI1:AS5');
    settingsRange.setBorder(true, true, true, true, true, true, '#000000', SpreadsheetApp.BorderStyle.SOLID_MEDIUM);

    // ドロップダウンを設定
    // AJ2: 低価格配送方法
    var lowPriceOptions = Object.keys(CONFIG.SHIPPING_METHOD_OPTIONS.lowPrice).map(function(key) {
      return CONFIG.SHIPPING_METHOD_OPTIONS.lowPrice[key].displayName;
    });
    var rule1 = SpreadsheetApp.newDataValidation()
      .requireValueInList(lowPriceOptions, true)
      .setAllowInvalid(false)
      .build();
    sheet.getRange('AJ2').setDataValidation(rule1);

    // AJ3: 高価格配送方法
    var highPriceOptions = Object.keys(CONFIG.SHIPPING_METHOD_OPTIONS.highPrice).map(function(key) {
      return CONFIG.SHIPPING_METHOD_OPTIONS.highPrice[key].displayName;
    });
    var rule2 = SpreadsheetApp.newDataValidation()
      .requireValueInList(highPriceOptions, true)
      .setAllowInvalid(false)
      .build();
    sheet.getRange('AJ3').setDataValidation(rule2);

    // AJ5: 送料計算方法（「ゲーム・トレカ」はプリセット専用だがドロップダウンには含める）
    var rule3 = SpreadsheetApp.newDataValidation()
      .requireValueInList(['テーブル計算', '固定金額', 'ゲーム・トレカ', 'タグ別送料'], true)
      .setAllowInvalid(false)
      .build();
    sheet.getRange('AJ5').setDataValidation(rule3);

    // AL2: 利益計算方法
    var rule4 = SpreadsheetApp.newDataValidation()
      .requireValueInList(['利益率', '利益額'], true)
      .setAllowInvalid(false)
      .build();
    sheet.getRange('AL2').setDataValidation(rule4);

    // AP2: DDU調整有効
    var rule5 = SpreadsheetApp.newDataValidation()
      .requireValueInList(['ON', 'OFF'], true)
      .setAllowInvalid(false)
      .build();
    sheet.getRange('AP2').setDataValidation(rule5);

    // プロンプト同期（新規追加・既存更新）
    var syncPromptAdd = settings.syncPromptAdd === true;
    var syncPromptUpdate = settings.syncPromptUpdate === true;
    if (syncPromptAdd || syncPromptUpdate) {
      var syncResult = syncPromptsToSheet_({ addNew: syncPromptAdd, updateExisting: syncPromptUpdate });
      console.log('[writeSettingsToSheet] プロンプト同期: 追加=' + syncResult.added + ' 更新=' + syncResult.updated + ' スキップ=' + syncResult.skipped);
    }

    // AS2: 使用プロンプト（GPT_Promptsシートから取得）
    var promptIds = getAllPromptIds();
    if (promptIds && promptIds.length > 0) {
      var rule6 = SpreadsheetApp.newDataValidation()
        .requireValueInList(promptIds, true)
        .setAllowInvalid(false)
        .build();
      sheet.getRange('AS2').setDataValidation(rule6);
    }

    // AS3: プロンプト選択モード（手動 / 自動選択）
    var rule7 = SpreadsheetApp.newDataValidation()
      .requireValueInList(['手動', '自動選択'], true)
      .setAllowInvalid(false)
      .build();
    sheet.getRange('AS3').setDataValidation(rule7);

    // GPT_PromptsシートのE列にタグマッピングを書き込み（可視化用）
    writePromptTagMapping_();

    // 交通整理(EN)の式を設定
    var listingSheet = ss.getSheetByName('出品用シート');
    if (listingSheet) {
      listingSheet.getRange('T2').setFormula('={"交通整理(EN)";ARRAYFORMULA(\'作業シート\'!AW5:AW)}');
    }
    var listing2Sheet = ss.getSheetByName('出品2');
    if (listing2Sheet) {
      var lock = LockService.getDocumentLock();
      try {
        lock.waitLock(5000);

        // シート列数を確認、57列(BE列)未満なら拡張
        var maxCols = listing2Sheet.getMaxColumns();
        if (maxCols < 57) {
          listing2Sheet.insertColumnsAfter(maxCols, 57 - maxCols);
        }
        // 旧式クリア（be43fa9 で AI2 にあった式 / fa739a6 で BA2 にあった式）
        listing2Sheet.getRange('AI2').clearContent();
        listing2Sheet.getRange('BA2').clearContent();

        // 冪等性: 既存式と一致すればスキップ（無駄な再実行・破壊回避）
        var newFormula = '={"交通整理(EN)";ARRAYFORMULA(\'出品用シート\'!T3:T)}';
        var be2Existing = listing2Sheet.getRange('BE2').getFormula();
        if (be2Existing !== newFormula) {
          // 限定クリア（使用行のみ、列全体クリアは破壊的すぎる）
          var lastRow = listing2Sheet.getLastRow();
          if (lastRow >= 2) {
            listing2Sheet.getRange(2, 57, lastRow - 1, 1).clearContent();
          }
          listing2Sheet.getRange('BE2').setFormula(newFormula);
        }
      } catch (e) {
        console.error('writeSettingsToSheet 出品2 BE列 更新失敗:', e);
      } finally {
        lock.releaseLock();
      }
    }

    // 注釈を追加
    sheet.getRange('AI6').setValue('※この設定値は計算式から参照されます。値セル（AJ, AL, AN, AP, AS列）は直接編集可能です。ドロップダウンから選択できます。')
      .setFontSize(9)
      .setFontColor('#666666')
      .setWrap(true);

    // 全ての書き込みをコミット
    SpreadsheetApp.flush();
    console.log('[writeSettingsToSheet] 書き込みをflushしました');

    return { success: true };

  } catch (e) {
    console.error('[writeSettingsToSheet] エラー発生:', e.message);
    return { success: false, error: e.message };
  }
}

/**
 * TagShippingシートの存在を確認し、なければ雛形を作成する
 * @param {Spreadsheet} ss - スプレッドシートオブジェクト
 * @return {Sheet} TagShippingシート
 */
function ensureTagShippingSheet_(ss) {
    var sheetName = CONFIG.TAG_SHIPPING.SHEET_NAME;
    var sheet = ss.getSheetByName(sheetName);
    if (sheet) {
        // 既存シートの移行処理: F列ヘッダーが無ければ追加
        var f1Value = sheet.getRange(1, 6).getValue();
        if (!f1Value || String(f1Value).trim() === '') {
            sheet.getRange(1, 6).setValue('SKU略称')
                .setFontWeight('bold')
                .setBackground(CONFIG.TAG_SHIPPING.HEADER_BG_COLOR)
                .setFontColor(CONFIG.TAG_SHIPPING.HEADER_FONT_COLOR)
                .setHorizontalAlignment('center');
            sheet.setColumnWidth(6, 100);
            Logger.log('[ensureTagShippingSheet_] 既存TagShippingシートにSKU略称列を追加しました');
        }
        // 既存シートの移行処理: G1が空ならG-N列の新ヘッダーを追加し、旧I-J列データをクリア
        var g1Value = sheet.getRange(1, 7).getValue();
        if (!g1Value || String(g1Value).trim() === '') {
            // 旧I-J列の参照リストデータをクリア（2行目以降のみ。ヘッダー行は保護）
            var oldLastRow = sheet.getLastRow();
            if (oldLastRow > 1) {
              sheet.getRange(2, 9, oldLastRow - 1, 2).clearContent();
            }
            // G-N列にヘッダーを書き込む（I列ヘッダーも上書きされる）
            var newHeaders = CONFIG.TAG_SHIPPING.HEADERS.slice(6);
            sheet.getRange(1, 7, 1, newHeaders.length).setValues([newHeaders])
              .setFontWeight('bold')
              .setBackground(CONFIG.TAG_SHIPPING.HEADER_BG_COLOR)
              .setFontColor(CONFIG.TAG_SHIPPING.HEADER_FONT_COLOR);
        }
        // 既存シートの移行処理: O列の設定（想定関税閾値）を追加（G1チェックの後、Q1チェックの前）
        // O列: 想定関税閾値（H列の送料上限カテゴリから自動抽出）
        var o1Value = sheet.getRange(1, 15).getValue();
        if (!o1Value || String(o1Value).trim() === '') {
          sheet.getRange(1, 15).setValue('想定関税閾値')
            .setFontWeight('bold')
            .setBackground(CONFIG.TAG_SHIPPING.HEADER_BG_COLOR)
            .setFontColor(CONFIG.TAG_SHIPPING.HEADER_FONT_COLOR);
        }
        // O列2行目以降にH列から閾値を抽出する数式を設定
        var tsLastRow = Math.max(sheet.getLastRow(), 50);
        var oFormulas = [];
        for (var r = 2; r <= tsLastRow; r++) {
          oFormulas.push(['=IF(H' + r + '="","",IFERROR(VALUE(REGEXEXTRACT(H' + r + ',"\\$([0-9]+)")),""))']);
        }
        if (oFormulas.length > 0) {
          sheet.getRange(2, 15, oFormulas.length, 1).setFormulas(oFormulas);
        }
        // 列幅調整: O列を100pxに
        sheet.setColumnWidth(15, 100);
        // 既存シートの移行処理: P列（商品状態）ヘッダーが無ければ追加
        var p1Value = sheet.getRange(1, 16).getValue();
        if (!p1Value || String(p1Value).trim() === '') {
          sheet.getRange(1, 16).setValue('商品状態')
            .setFontWeight('bold')
            .setBackground(CONFIG.TAG_SHIPPING.HEADER_BG_COLOR)
            .setFontColor(CONFIG.TAG_SHIPPING.HEADER_FONT_COLOR);
          sheet.setColumnWidth(16, 100);
        }
        // 既存シートの移行処理: Q列（翻訳プロンプト）ヘッダーが無ければ追加
        var qColHeader = sheet.getRange(1, 17).getValue();
        if (!qColHeader || String(qColHeader).trim() === '') {
          sheet.getRange(1, 17).setValue('翻訳プロンプト')
            .setFontWeight('bold')
            .setBackground(CONFIG.TAG_SHIPPING.HEADER_BG_COLOR)
            .setFontColor(CONFIG.TAG_SHIPPING.HEADER_FONT_COLOR);
          sheet.setColumnWidth(17, 160);
        }
        // 既存シートの移行処理: R列(18) DDP/DDU設定 ヘッダー追加（既存ユーザーデータ保護込み）
        var rColHeader = sheet.getRange(1, 18).getValue();
        if (!rColHeader || String(rColHeader).trim() === '') {
          var rDataLastRow = sheet.getLastRow();
          if (rDataLastRow >= 2) {
            var rExistingValues = sheet.getRange(2, 18, Math.min(rDataLastRow - 1, 50), 1).getValues();
            var hasRData = rExistingValues.some(function(row) {
              var v = row[0];
              return v !== '' && v !== null && v !== undefined;
            });
            if (hasRData) {
              Logger.log('[ensureTagShippingSheet_] WARNING: R列(2行目以降)に既存データ検出。DDP/DDU移行のためクリアします');
              sheet.getRange(2, 18, rDataLastRow - 1, 1).clearContent();
            }
          }
          sheet.getRange(1, 18).setValue('DDP/DDU設定')
            .setFontWeight('bold')
            .setBackground(CONFIG.TAG_SHIPPING.HEADER_BG_COLOR)
            .setFontColor(CONFIG.TAG_SHIPPING.HEADER_FONT_COLOR);
          sheet.setColumnWidth(18, 100);
          Logger.log('[ensureTagShippingSheet_] R列(DDP/DDU設定) ヘッダーを追加しました');
        } else if (String(rColHeader).trim() !== 'DDP/DDU設定') {
          Logger.log('[ensureTagShippingSheet_] CRITICAL: R1に既存ヘッダー "' + rColHeader + '" が存在。DDP/DDU移行をスキップ。手動確認要');
        }
        // 既存シートの移行処理: S列(19)「利益方法」ヘッダーが無ければ追加（べき等）
        var s1Value = String(sheet.getRange(1, 19).getValue() || '').trim();
        if (s1Value === '') {
          sheet.getRange(1, 19).setValue('利益方法')
            .setFontWeight('bold')
            .setBackground(CONFIG.TAG_SHIPPING.HEADER_BG_COLOR)
            .setFontColor(CONFIG.TAG_SHIPPING.HEADER_FONT_COLOR)
            .setHorizontalAlignment('center');
          sheet.setColumnWidth(19, 160);
          Logger.log('[ensureTagShippingSheet_] S列(19)「利益方法」ヘッダーを追加しました');
        } else if (s1Value !== '利益方法') {
          Logger.log('[ensureTagShippingSheet_] WARNING: S1="' + s1Value + '" は予期しない値。S列ヘッダー追加をスキップ');
        }
        // 既存シートの移行処理: T列(20)「送料方法」ヘッダーが無ければ追加（べき等）
        var t1Value = String(sheet.getRange(1, 20).getValue() || '').trim();
        if (t1Value === '') {
          sheet.getRange(1, 20).setValue('送料方法')
            .setFontWeight('bold')
            .setBackground(CONFIG.TAG_SHIPPING.HEADER_BG_COLOR)
            .setFontColor(CONFIG.TAG_SHIPPING.HEADER_FONT_COLOR)
            .setHorizontalAlignment('center');
          sheet.setColumnWidth(20, 160);
          Logger.log('[ensureTagShippingSheet_] T列(20)「送料方法」ヘッダーを追加しました');
        } else if (t1Value !== '送料方法') {
          Logger.log('[ensureTagShippingSheet_] WARNING: T1="' + t1Value + '" は予期しない値。T列ヘッダー追加をスキップ');
        }
        // 既存シートの移行処理: U/V列(21-22) → W/X列(23-24)へのデータ移行（べき等・安全条件付き）
        // 条件: W1が空 AND U1=='使えるタグ名' のときのみ移行実行
        // 旧U列開始位置 (TAG_LIST_START_COL が 21→23 に変更される前の値)。移行完了後はこの定数は使われない。
        var OLD_UV_START_COL = 21;
        var w1Value = String(sheet.getRange(1, 23).getValue() || '').trim();
        var u1Value = String(sheet.getRange(1, OLD_UV_START_COL).getValue() || '').trim();
        if (w1Value === '' && u1Value === '使えるタグ名') {
          var uvLastRow = sheet.getLastRow();
          if (uvLastRow >= 1) {
            // U列→W列、V列→X列にコピー
            var uvData = sheet.getRange(1, OLD_UV_START_COL, uvLastRow, 2).getValues();
            sheet.getRange(1, 23, uvLastRow, 2).setValues(uvData);
            // U/V列をクリア
            sheet.getRange(1, OLD_UV_START_COL, uvLastRow, 2).clearContent();
            Logger.log('[ensureTagShippingSheet_] U/V列(21-22)をW/X列(23-24)へ移行しました (行数=' + uvLastRow + ')');
          }
        } else if (w1Value === '使えるタグ名') {
          Logger.log('[ensureTagShippingSheet_] W列(23)は既に移行済み。U/V→W/X移行をスキップ (no-op)');
        } else if (u1Value !== '使えるタグ名' && u1Value !== '') {
          Logger.log('[ensureTagShippingSheet_] WARNING: U1="' + u1Value + '" は旧タグ一覧ヘッダーではない。U/V→W/X移行をスキップ');
        }
        // 既存シートの移行処理: W1セルが空ならタグ一覧を初回出力（TAG_LIST_START_COL=23）
        var tagListCol = CONFIG.TAG_SHIPPING.TAG_LIST_START_COL;
        var tagListW1 = sheet.getRange(1, tagListCol).getValue();
        if (!tagListW1 || String(tagListW1).trim() === '') {
            writeTagListToSheet_(sheet);
            Logger.log('[ensureTagShippingSheet_] 既存TagShippingシートにタグ一覧を出力しました');
        }
        // バリデーション適用
        applyTagShippingValidations_(sheet);
        return sheet;
    }

    // 新規作成
    sheet = ss.insertSheet(sheetName);
    var headers = CONFIG.TAG_SHIPPING.HEADERS;

    // ヘッダー行を出力
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.getRange(1, 1, 1, headers.length)
        .setFontWeight('bold')
        .setBackground(CONFIG.TAG_SHIPPING.HEADER_BG_COLOR)
        .setFontColor(CONFIG.TAG_SHIPPING.HEADER_FONT_COLOR)
        .setHorizontalAlignment('center');

    // 列幅設定
    sheet.setColumnWidth(1, 180);  // タグ名
    sheet.setColumnWidth(2, 100);  // EP送料
    sheet.setColumnWidth(3, 100);  // CE送料
    sheet.setColumnWidth(4, 120);  // CF/CD送料
    sheet.setColumnWidth(5, 200);  // 参考eBay ID
    sheet.setColumnWidth(6, 100);  // SKU略称
    sheet.setColumnWidth(7, 160);   // G: テンプレート名
    sheet.setColumnWidth(8, 180);   // H: 送料上限カテゴリ
    sheet.setColumnWidth(9, 80);    // I: 利益率
    sheet.setColumnWidth(10, 80);   // J: 広告費率
    sheet.setColumnWidth(11, 80);   // K: 手数料率
    sheet.setColumnWidth(12, 100);  // L: 低価格配送
    sheet.setColumnWidth(13, 100);  // M: 高価格配送
    sheet.setColumnWidth(14, 120);  // N: 送料切替基準
    sheet.setColumnWidth(15, 100);  // O: 想定関税閾値
    sheet.setColumnWidth(16, 100);  // P: 商品状態
    sheet.setColumnWidth(17, 160);  // Q: 翻訳プロンプト
    sheet.setColumnWidth(18, 100);  // R: DDP/DDU設定
    sheet.setColumnWidth(19, 160);  // S: 利益方法
    sheet.setColumnWidth(20, 160);  // T: 送料方法

    // B〜D列を数値書式に設定（2行目以降）
    var maxRows = sheet.getMaxRows();
    if (maxRows > 1) {
      sheet.getRange(2, 2, maxRows - 1, 3).setNumberFormat('#,##0');
    }

    // シートを右端に配置（最後のシートの後ろ）
    Logger.log('[ensureTagShippingSheet_] TagShippingシートを新規作成しました');

    // タグ名一覧をW-X列（タグ参照リスト）に出力
    writeTagListToSheet_(sheet);

    // バリデーション適用
    applyTagShippingValidations_(sheet);

    // 新規作成時もO列設定（想定関税閾値）を追加
    var o1ValueNew = sheet.getRange(1, 15).getValue();
    if (!o1ValueNew || String(o1ValueNew).trim() === '') {
      sheet.getRange(1, 15).setValue('想定関税閾値')
        .setFontWeight('bold')
        .setBackground(CONFIG.TAG_SHIPPING.HEADER_BG_COLOR)
        .setFontColor(CONFIG.TAG_SHIPPING.HEADER_FONT_COLOR);
    }
    var tsLastRowNew = Math.max(sheet.getLastRow(), 50);
    var oFormulasNew = [];
    for (var rr = 2; rr <= tsLastRowNew; rr++) {
      oFormulasNew.push(['=IF(H' + rr + '="","",IFERROR(VALUE(REGEXEXTRACT(H' + rr + ',"\\$([0-9]+)")),""))']);
    }
    if (oFormulasNew.length > 0) {
      sheet.getRange(2, 15, oFormulasNew.length, 1).setFormulas(oFormulasNew);
    }

    return sheet;
}

/**
 * TagShippingシートのQ-R列（タグ参照リスト）に使えるタグ名一覧を出力する
 * Q列: タグ名、R列: 翻訳プロンプト名
 * PROMPT_TAG_MAPPINGからカテゴリ別にグループ化して表示
 * @param {Sheet} sheet - TagShippingシート
 */
function writeTagListToSheet_(sheet) {
  if (!sheet) return;
  var startCol = CONFIG.TAG_SHIPPING.TAG_LIST_START_COL;

  // Q-R列をクリア
  var lastRow = sheet.getLastRow();
  if (lastRow > 0) {
    sheet.getRange(1, startCol, Math.max(lastRow, 1), 2).clearContent();
  }

  var rows = [];

  // ヘッダー
  rows.push(['使えるタグ名', '翻訳プロンプト']);

  // 説明行
  rows.push(['※ スペースで補足追加可', '']);
  rows.push(['例: フィギュア 3000', '']);
  rows.push(['', '']);

  // PROMPT_TAG_MAPPINGからカテゴリ別に出力
  for (var category in PROMPT_TAG_MAPPING) {
    if (!PROMPT_TAG_MAPPING.hasOwnProperty(category)) continue;
    var tags = PROMPT_TAG_MAPPING[category];
    // カテゴリ見出し行
    rows.push(['【' + category + '】', '']);
    for (var i = 0; i < tags.length; i++) {
      rows.push([tags[i], category]);
    }
  }

  // 一括書き込み
  if (rows.length > 0) {
    sheet.getRange(1, startCol, rows.length, 2).setValues(rows);
  }

  // ヘッダー行のスタイル
  sheet.getRange(1, startCol, 1, 2)
    .setFontWeight('bold')
    .setBackground('#4285F4')
    .setFontColor('#FFFFFF')
    .setHorizontalAlignment('center');

  // 説明行のスタイル（2-3行目をグレー斜体に）
  sheet.getRange(2, startCol, 2, 2)
    .setFontStyle('italic')
    .setFontColor('#888888');

  // カテゴリ見出し行を太字にする
  for (var r = 5; r <= rows.length; r++) {
    var val = rows[r - 1][0];
    if (val && val.charAt(0) === '【') {
      sheet.getRange(r, startCol, 1, 2)
        .setFontWeight('bold')
        .setBackground('#E8F0FE');
    }
  }

  // 列幅設定
  sheet.setColumnWidth(startCol, 200);      // Q列
  sheet.setColumnWidth(startCol + 1, 140); // R列
}

/**
 * TagShippingの各列にデータ検証と書式を適用する
 * @param {Sheet} sheet
 */
function applyTagShippingValidations_(sheet) {
  if (!sheet) return;
  var ss = sheet.getParent();
  var lastRow = Math.max(sheet.getLastRow(), 50);
  var dataRows = lastRow - 1;
  if (dataRows < 1) return;

  // G列: テンプレート名（Policy_Masterから動的取得）
  try {
    var policyMaster = ss.getSheetByName('Policy_Master');
    if (policyMaster) {
      var pmLastRow = policyMaster.getLastRow();
      var templateNames = [];
      var pmData = policyMaster.getRange(1, 1, pmLastRow, 2).getValues();
      for (var i = 0; i < pmData.length; i++) {
        var name = String(pmData[i][1] || '');
        if (name.indexOf('Template_') === 0) {
          var match = name.match(/^Template_(.+?)_(?:new|used)_(?:eco|xp)$/);
          if (match && match[1] && templateNames.indexOf(match[1]) === -1) {
            templateNames.push(match[1]);
          }
        }
      }
      if (templateNames.length > 0) {
        var templateRule = SpreadsheetApp.newDataValidation()
          .requireValueInList(templateNames, true)
          .setAllowInvalid(true)
          .build();
        sheet.getRange(2, 7, dataRows, 1).setDataValidation(templateRule);
      }
    }
  } catch (e) {
    console.log('Policy_Master未作成のためテンプレートドロップダウンをスキップ: ' + e.message);
  }

  // H列: 送料上限カテゴリ
  var categories = [
    '汎用（上限なし）',
    'Video Games（$20）',
    'Books（$20）',
    'Movies & TV（$20）',
    'Music（$25）',
    'Game Consoles（$50）'
  ];
  var catRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(categories, true)
    .setAllowInvalid(true)
    .build();
  sheet.getRange(2, 8, dataRows, 1).setDataValidation(catRule);

  // I列: 利益率（0%〜45%）
  var profitRates = [];
  for (var p = 0; p <= 45; p++) { profitRates.push(p + '%'); }
  var profitRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(profitRates, true)
    .setAllowInvalid(true)
    .build();
  sheet.getRange(2, 9, dataRows, 1).setDataValidation(profitRule);

  // J列: 広告費率（0%〜15%）
  var adRates = [];
  for (var a = 0; a <= 15; a++) { adRates.push(a + '%'); }
  var adRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(adRates, true)
    .setAllowInvalid(true)
    .build();
  sheet.getRange(2, 10, dataRows, 1).setDataValidation(adRule);

  // K列: 手数料率（13%〜25%）
  var feeRates = [];
  for (var f = 13; f <= 25; f++) { feeRates.push(f + '%'); }
  var feeRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(feeRates, true)
    .setAllowInvalid(true)
    .build();
  sheet.getRange(2, 11, dataRows, 1).setDataValidation(feeRule);

  // L列: 低価格配送（EP/CE/NONE）
  var lowRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(['EP', 'CE', 'NONE'], true)
    .setAllowInvalid(true)
    .build();
  sheet.getRange(2, 12, dataRows, 1).setDataValidation(lowRule);

  // M列: 高価格配送（CF/CD/EL）
  var highRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(['CF', 'CD', 'EL'], true)
    .setAllowInvalid(true)
    .build();
  sheet.getRange(2, 13, dataRows, 1).setDataValidation(highRule);

  // N列: 送料切替基準（数値書式）
  sheet.getRange(2, 14, dataRows, 1).setNumberFormat('#,##0');

  // P列: 商品状態（新品/中古/AI）
  var conditionRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(['新品', '中古', 'AI'], true)
    .setAllowInvalid(true)
    .build();
  sheet.getRange(2, 16, dataRows, 1).setDataValidation(conditionRule);

  // Q列: 翻訳プロンプト（オプション・空許可。GPT_Promptsシートから動的取得）
  try {
    var qPromptIds = getAllPromptIds();
    if (qPromptIds && qPromptIds.length > 0) {
      var qPromptRule = SpreadsheetApp.newDataValidation()
        .requireValueInList(qPromptIds, true)
        .setAllowInvalid(true)
        .build();
      sheet.getRange(2, 17, dataRows, 1).setDataValidation(qPromptRule);
    }
  } catch (e) {
    console.log('Q列プロンプトドロップダウン設定をスキップ: ' + e.message);
  }

  // R列: DDP/DDU設定 ドロップダウン
  // DDP_TF_<帯>（免除DDP）は、R列に既にある帯 と Import_Policies の eco_used_taxfree_<4桁> から帯ごとに選択肢を自動生成。無ければ DDP/DDU のみ
  var ddpChoices = ['DDP', 'DDU'];
  var ddpHelp = 'DDP (関税込み) または DDU (関税別) を選択';
  try {
    var tfBands = [];
    var rColVals = sheet.getRange(2, 18, dataRows, 1).getValues();
    for (var rv = 0; rv < rColVals.length; rv++) {
      var rBand = parseTaxfreeTagMode_(rColVals[rv][0]);
      if (rBand !== null && tfBands.indexOf(rBand) === -1) tfBands.push(rBand);
    }
    var ipSheetTf = ss.getSheetByName('Import_Policies');
    if (ipSheetTf && ipSheetTf.getLastRow() >= 2) {
      var ipNames = ipSheetTf.getRange(2, 2, ipSheetTf.getLastRow() - 1, 1).getValues();
      for (var ip = 0; ip < ipNames.length; ip++) {
        var pBand = parseTaxfreePolicyName_(ipNames[ip][0]);
        if (pBand !== null && tfBands.indexOf(pBand) === -1) tfBands.push(pBand);
      }
    }
    if (tfBands.length > 0) {
      tfBands.sort();
      for (var tb = 0; tb < tfBands.length; tb++) {
        ddpChoices.push(CONFIG.TAXFREE_POLICY.TAG_PREFIX + tfBands[tb]);
      }
      ddpHelp = ddpHelp + '／DDP_TF_xxxx=日本郵便エコノミー(EP)×中古の行だけ免除DDP（関税0）。xxxxは重量帯';
    }
  } catch (eTf) {
    console.log('R列DDP_TF可視判定をスキップ: ' + eTf.message);
  }
  var ddpRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(ddpChoices, true)
    .setAllowInvalid(false)
    .setHelpText(ddpHelp)
    .build();
  sheet.getRange(2, 18, Math.max(sheet.getLastRow(), 100) - 1, 1).setDataValidation(ddpRule);

  // S列(19): 利益方法 ドロップダウン（手入力を物理ブロック）
  // R列パターン(最小100行)に揃えて将来タグ追加時のドロップダウン UX を確保
  var mv = CONFIG.TAG_SHIPPING.METHOD_VALUES;
  var stDataRows = Math.max(sheet.getLastRow(), 100) - 1;
  var profitMethodRule = SpreadsheetApp.newDataValidation()
    .requireValueInList([mv.PROFIT_RATE, mv.PROFIT_AMOUNT], true)
    .setAllowInvalid(false)
    .setHelpText('タグ別利益率 または 利益額（Profit_Amounts参照）を選択')
    .build();
  sheet.getRange(2, 19, stDataRows, 1).setDataValidation(profitMethodRule);

  // T列(20): 送料方法 ドロップダウン（手入力を物理ブロック）
  var shippingMethodRule = SpreadsheetApp.newDataValidation()
    .requireValueInList([mv.SHIPPING_TAG, mv.SHIPPING_FIXED], true)
    .setAllowInvalid(false)
    .setHelpText('タグ別送料 または 固定金額（Profit_Amounts参照）を選択')
    .build();
  sheet.getRange(2, 20, stDataRows, 1).setDataValidation(shippingMethodRule);
}

/**
 * メニューから呼ばれるタグ一覧更新関数
 */
function updateTagList() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(CONFIG.TAG_SHIPPING.SHEET_NAME);
  if (!sheet) {
    SpreadsheetApp.getUi().alert('TagShippingシートが見つかりません。先に初期設定を実行してください。');
    return;
  }
  writeTagListToSheet_(sheet);
  SpreadsheetApp.getUi().alert('タグ一覧を更新しました。');
}

// 【技術的負債】AQ/AR/AS 列は 1-3 行目 (既存設定: AQ=配送式, AR=ラベル, AS=プロンプトID/自動選択モード)
// と 4 行目以降 (本機能: 利益・送料計算補助) で用途が分断されている。
// 将来フェーズで「設定値を別シートに分離」して列を一本化することを推奨。
// 関連: HANDOVER.md 2026-05-26 夜, Sprint Contract v3.1 §13-G
/**
 * AQ4/AR4/AS4ヘッダーを冪等に設定する（V5モード専用）
 * 1-3行目は書かない（引数が4行目固定）
 * @param {SpreadsheetApp.Sheet} sheet
 */
function ensureAuxHeaders_(sheet) {
  var AQ_COL = 43, AR_COL = 44, AS_COL = 45;
  var HEADER_VALUES = ['適用利益率', '適用利益額', '適用送料'];
  var cols = [AQ_COL, AR_COL, AS_COL]; // AQ, AR, AS
  for (var i = 0; i < cols.length; i++) {
    var cell = sheet.getRange(4, cols[i]);
    var cur = String(cell.getValue() || '').trim();
    if (cur === HEADER_VALUES[i]) continue;
    if (cur !== '') {
      throw new Error('作業シート 4 行目 ' + cols[i] + ' 列 に予期しない値: "' + cur + '". 中断します。');
    }
    cell.setValue(HEADER_VALUES[i]);
  }
}

/**
 * AQ/AR/AS列（5行目以降）に補助計算式をシードする（V5モード専用）
 * 3重防御:
 *   Layer 1: getRange(5,...) 物理ガード（1-3行目は絶対に渡さない）
 *   Layer 2: ensureAuxHeaders_で4行目ヘッダーの冪等確認済み
 *   Layer 3: 書き込み前後に1-3行目スナップショットを比較して意図しない変更を検出
 * @param {SpreadsheetApp.Sheet} sheet
 * @param {number} lastRow
 * @param {string} profitCalc 'RATE' or 'AMOUNT'
 * @param {number|null} paValidLastRow
 * @param {string} adRateRef (署名互換のため受け取るが現在未使用)
 */
function seedAuxColumns_(sheet, lastRow, profitCalc, paValidLastRow, adRateRef) {
  var AQ_COL = 43, AR_COL = 44, AS_COL = 45;
  if (lastRow < 5) return;
  var numRows = lastRow - 4;

  // Layer 3前スナップショット（1-3行目 AQ/AR/AS列）
  var snapBefore = JSON.stringify(sheet.getRange(1, AQ_COL, 3, 3).getValues());

  // AS列（適用送料）: V5モード全体で常にシード
  sheet.getRange(5, AS_COL, numRows, 1).setFormulas(buildASFormulas_(numRows, 5, paValidLastRow));

  if (profitCalc === 'RATE') {
    sheet.getRange(5, AQ_COL, numRows, 1).setFormulas(buildAQFormulas_(numRows, 5));
    sheet.getRange(5, AR_COL, numRows, 1).setFormulas(buildARFormulas_(numRows, 5, paValidLastRow));
  } else {
    // AMOUNTモード: AQ/AR列をクリア（誤参照リスク排除）
    sheet.getRange(5, AQ_COL, numRows, 2).clearContent();
  }

  // Layer 3後スナップショット検証
  var snapAfter = JSON.stringify(sheet.getRange(1, AQ_COL, 3, 3).getValues());
  if (snapBefore !== snapAfter) {
    throw new Error('[SAFETY] seedAuxColumns_: AQ/AR/AS列1-3行目への意図しない書き込みを検出。処理中断。before=' + snapBefore);
  }
  console.log('seedAuxColumns_ 完了: 5-' + lastRow + '行, profitCalc=' + profitCalc);
}

/**
 * AQ1:AS3を「GAS実行ユーザーのみ編集可」の保護範囲に設定（編集ブロック、べき等）
 * 既存設定値（AQ=配送式, AR=ラベル, AS=プロンプトID/自動選択モード）の誤上書きを防止
 * @param {SpreadsheetApp.Sheet} sheet
 */
function applyAuxColumnsProtection_(sheet) {
  var AQ_COL = 43;
  // AQ1:AS3 を「GAS実行ユーザーのみ編集可」の保護範囲に設定 (べき等)
  var DESC = 'AQ1:AS3 既存設定値・式の保護 (1-3行目)';
  var existingProtections = sheet.getProtections(SpreadsheetApp.ProtectionType.RANGE);
  for (var i = 0; i < existingProtections.length; i++) {
    if (existingProtections[i].getDescription() === DESC) {
      return;
    }
  }
  var protection = sheet.getRange(1, AQ_COL, 3, 3).protect(); // AQ1:AS3
  protection.setDescription(DESC);
  var me = Session.getEffectiveUser();
  protection.addEditor(me);
  protection.setWarningOnly(false); // 編集ブロック（警告のみ不可）
}

/**
 * 🆕 計算式ARRAYFORMULAを作業シートに適用
 * @param {string} sheetName - シート名
 * @param {Object} settings - 設定オブジェクト
 * @return {Object} 適用結果
 */
function applyCalculationFormulas(sheetName, settings, v5Mode) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(sheetName);
    if (!sheet) {
      return { success: false, error: 'シート "' + sheetName + '" が見つかりません' };
    }

    var profitCalc = settings.profitCalc;  // 'RATE' or 'AMOUNT'
    var shippingCalc = settings.shippingCalcMethod;  // 'TABLE' or 'FIXED'

    // タグ自動判定 前処理
    var fullSettings = getSettings();

    // V5 モード: tagOverride* を全 true で強制上書き（ユーザー設定に依存しない）
    if (v5Mode) {
      var v5ShippingFixed = (shippingCalc === 'FIXED');
      fullSettings = Object.assign({}, fullSettings || {}, {
        tagOverrideShipping:         !v5ShippingFixed,
        tagOverrideThreshold:        !v5ShippingFixed,
        tagOverrideLowShipping:      !v5ShippingFixed,
        tagOverrideHighShipping:     !v5ShippingFixed,
        tagOverrideShippingCategory: true,
        tagOverrideCondition: true,
        tagOverrideDdpMode: true,
        tagOverrideAdRate: true,
        tagOverrideFeeRate: true,
        tagOverrideProfitRate: true,
        tagOverrideTemplate: true
      });
    }
    // 【2層防御 Layer 2+1】Profit_Amounts 構造検証 + 有効最終行の算出
    var _useShipping = (shippingCalc === 'FIXED');
    var _useProfit = (profitCalc === 'AMOUNT');
    var paValidLastRow = null;
    var _maxA = null;
    if (_useShipping || _useProfit) {
      var _paResult = validateProfitAmounts_(ss, _useShipping, _useProfit);
      if (!_paResult.ok) {
        throw new Error('[Profit_Amounts検証エラー] ' + _paResult.error);
      }
      paValidLastRow = _paResult.lastRow; // null = COUNTA fallback
      _maxA = _paResult.maxA;            // 正規データ最大仕入値（超過警告用）
    }
    // V5固定モード: J1/H1 フォールバック存在チェック
    if (v5Mode) {
      if (shippingCalc === 'FIXED') {
        var _j1Val = sheet.getRange('J1').getValue();
        if ((_j1Val === '' || _j1Val == null) && paValidLastRow === null) {
          throw new Error('[V5固定モード] J1(送料)が空で、Profit_Amountsにも有効な送料データがありません。J1に送料を入力するかProfit_Amountsを設定してください。');
        }
      }
      if (profitCalc === 'AMOUNT') {
        var _h1Val = sheet.getRange('H1').getValue();
        if ((_h1Val === '' || _h1Val == null) && paValidLastRow === null) {
          throw new Error('[V5固定モード] H1(利益額)が空で、Profit_Amountsにも有効な利益データがありません。H1に利益額を入力するかProfit_Amountsを設定してください。');
        }
      }
    }
    var tagMap = buildTagOverrideMap_(ss, fullSettings);
    // DDP_TF_<帯>（免除DDP）ゲート: DDPフラグ有効かつ、DDP_TF_xxxxタグが1つ以上ある場合のみ新ロジックを式に含める
    var tfGate = false;
    if (fullSettings && fullSettings.tagOverrideDdpMode && tagMap) {
      for (var _tfTag in tagMap) {
        if (tagMap[_tfTag] && parseTaxfreeTagMode_(tagMap[_tfTag].ddpMode) !== null) { tfGate = true; break; }
      }
    }
    // 免除DDP(DDP_TF)ゲート時の列確保: 作業シートへ式・値を書くより前に、末尾へ追加するだけで一度だけ行う。
    // （式を書いた後に挿入すると、Sheetsが既存式内のAY等の参照をずらす事故(O列がBB参照になる)を防ぐ。既存列の途中には挿入しない）
    if (tfGate) {
      var tfNeedCols = 53; // BA列(AZ/BA固定費セルまで)。AY(51)も含む
      var tfMaxCols = sheet.getMaxColumns();
      if (tfMaxCols < tfNeedCols) {
        sheet.insertColumnsAfter(tfMaxCols, tfNeedCols - tfMaxCols);
      }
    }
    var effectiveShippingCalc = shippingCalc;
    if (fullSettings && fullSettings.tagOverrideShipping && tagMap) {
      effectiveShippingCalc = 'TAG_SHIPPING';
    }
    var tagValues = null;
    function getTagVal_(rowNum, field) {
      if (!tagMap || !tagValues) return null;
      var tag = String(tagValues[rowNum - 5][0] || '').split(/[\s\u3000]/)[0].trim();
      var entry = tagMap[tag];
      return entry ? entry[field] : null;
    }

    // ========================================
    // E列・O列・R列～AG列（5行目以降）を全てクリア（AE列は除外）
    // ARRAYFORMULAがエラーにならないよう、既存データを削除
    // ========================================
    var lastRow = sheet.getLastRow();
    if (lastRow >= 5) {
      var clearRowCount = lastRow - 4; // 5行目からlastRowまで
      // E列（5列目）をクリア
      sheet.getRange(5, 5, clearRowCount, 1).clearContent();
      // O列（15列目）をクリア
      sheet.getRange(5, CONFIG.COLUMNS.SHIPPING_POLICY, clearRowCount, 1).clearContent();
      // R列(18)からAD列(30)まで = 13列（AE列の直前まで）
      sheet.getRange(5, CONFIG.COLUMNS.PRICE, clearRowCount, 13).clearContent();
      // AE列(31): tagOverrideCondition=OFFの場合はクリア（残留数式を除去）
      if (!(fullSettings && fullSettings.tagOverrideCondition && tagMap)) {
        sheet.getRange(5, CONFIG.COLUMNS.CONDITION, clearRowCount, 1).clearContent();
      }
      // AF列(32)からAG列(33)まで = 2列（AE列の直後から）
      sheet.getRange(5, CONFIG.COLUMNS.BASE_SHIPPING, clearRowCount, 2).clearContent();
      // TAG_SHIPPINGモード時はF列（参考eBay ID）もクリアして式を再出力できるようにする
      // 他モードに切り替えた場合も古い式を除去する
      if (effectiveShippingCalc === 'TAG_SHIPPING') {
        sheet.getRange(5, CONFIG.COLUMNS.REF_EBAY, clearRowCount, 1).clearContent();
        console.log('F列（参考eBay ID）もクリアしました（TAG_SHIPPINGモード）');
      }
      console.log('E列・O列・R列～AD列・AF列～AG列（5～' + lastRow + '行）をクリアしました（AE列は保持）');
    }

    // 参照先シートを先に読み込んでキャッシュさせる（該当なし問題の対策）
    SpreadsheetApp.flush();
    var templateSheet = ss.getSheetByName('Import_Templates');
    var policySheet = ss.getSheetByName('Import_Policies');
    if (templateSheet) templateSheet.getDataRange().getValues();
    if (policySheet) policySheet.getDataRange().getValues();

    // 🆕 dataLastRowを先に取得（全ての列で使用）
    // シートに存在する全ての行に式を適用
    var dataLastRow = sheet.getMaxRows();
    if (dataLastRow < 5) {
      dataLastRow = 50; // 最低50行は確保
    }
    
    // タグ列の値（D列）を事前取得
    if (tagMap && dataLastRow >= 5) {
      tagValues = sheet.getRange(5, CONFIG.COLUMNS.TAG, dataLastRow - 4, 1).getValues();
    }

    // デフォルト値の事前取得
    var tsName = CONFIG.TAG_SHIPPING.SHEET_NAME;
    var defaultAdRate = Number(sheet.getRange('F2').getValue()) || 0;
    var defaultFeeRate = sheet.getRange('F1').getValue();
    var defaultProfitRate = sheet.getRange('H2').getValue();
    var defaultLowMethod = String(sheet.getRange('AQ2').getValue() || '');
    var defaultHighMethod = String(sheet.getRange('AQ3').getValue() || '');
    var defaultThreshold = Number(sheet.getRange('AJ4').getValue() || 0);

    // R列: 販売価格（個別行の式）
    // タグ判定ON: 広告費率をTagShipping J列からINDEX/MATCH、フォールバック: $F$2
    sheet.getRange('R4').setValue('販売価格');
    var adRateRef = '$F$2';
    if (fullSettings && fullSettings.tagOverrideAdRate && tagMap) {
      adRateRef = 'IFERROR(VALUE(SUBSTITUTE(INDEX(' + tsName + '!J:J,MATCH(D{row},' + tsName + '!A:A,0)),"%",""))/100,$F$2)';
    }

    // ========================================
    // 🆕 V5モード: AQ/AR/AS補助列シード（3重防御）
    // AS→T→R→U の依存順序を守るため、R/T/U式より前に実行する
    // ========================================
    if (v5Mode) {
      var _v5Validation = validateTagShippingMethods_(ss);
      if (!_v5Validation.ok) {
        throw new Error('[V5検証エラー] ' + _v5Validation.message + ' — TagShipping S/T列を確認してください');
      }
      var _outerSnapBefore = JSON.stringify(sheet.getRange(1, 43, 3, 3).getValues());
      ensureAuxHeaders_(sheet);
      seedAuxColumns_(sheet, dataLastRow, profitCalc, paValidLastRow, adRateRef);
      applyAuxColumnsProtection_(sheet);
      var _outerSnapAfter = JSON.stringify(sheet.getRange(1, 43, 3, 3).getValues());
      if (_outerSnapBefore !== _outerSnapAfter) {
        throw new Error('[SAFETY] applyCalculationFormulas V5ブロック: AQ/AR/AS列1-3行目への意図しない書き込みを検出。処理中断。before=' + _outerSnapBefore);
      }
      console.log('V5補助列AQ/AR/AS シード完了 (5-' + dataLastRow + '行)');
    }

    var priceFormulas = [];
    for (var row = 5; row <= dataLastRow; row++) {
      var adRef = adRateRef.replace(/\{row\}/g, String(row));
      var formula = '';
      if (v5Mode && profitCalc === 'RATE') {
        // V5 タグ別利益計算: TagShipping S列で行ごとにRATE/AMOUNTを分岐
        var _mvR = CONFIG.TAG_SHIPPING.METHOD_VALUES;
        formula = '=IF(I' + row + '="","",ROUND(IF(IFERROR(INDEX(' + tsName + '!S:S,MATCH(D' + row + ',' + tsName + '!A:A,0)),"' + _mvR.PROFIT_RATE + '")="' + _mvR.PROFIT_AMOUNT + '",(I' + row + '+AS' + row + '+AR' + row + ')/(1-(V' + row + '+' + adRef + '+$Z$2))/$C$2,(I' + row + '+AS' + row + ')/(1-(V' + row + '+AQ' + row + '+' + adRef + '+$Z$2))/$C$2)*100)/100)';
      } else if (profitCalc === 'RATE') {
        formula = '=IF(I' + row + '="","",ROUND(((I' + row + '+T' + row + ')/(1-(V' + row + '+W' + row + '+' + adRef + '+$Z$2))/$C$2)*100)/100)';
      } else {
        formula = '=IF(I' + row + '="","",ROUND(((I' + row + '+T' + row + '+U' + row + ')/(1-(V' + row + '+' + adRef + '+$Z$2))/$C$2)*100)/100)';
      }
      priceFormulas.push([formula]);
    }
    if (priceFormulas.length > 0) {
      sheet.getRange(5, CONFIG.COLUMNS.PRICE, priceFormulas.length, 1).setFormulas(priceFormulas);
    }

    // S列: 関税込み価格（ARRAYFORMULA）
    sheet.getRange('S4').setFormula('=ARRAYFORMULA(IF(ROW(S4:S)=4,"関税込み価格",IF(R4:R="","",ROUND(R4:R+AD4:AD,2))))');

    // E列: テンプレートID（Import_TemplatesのC列を使用したINDEX/MATCH）
    try {
      sheet.getRange('E4').setValue('テンプレート');
      // タグ判定ON: テンプレート名をTagShipping G列からINDEX/MATCH、フォールバック: $O$2
      var tplRef = '$O$2';
      var addD5Guard = false;
      if (fullSettings && fullSettings.tagOverrideTemplate && tagMap) {
        tplRef = 'IFERROR(INDEX(' + tsName + '!G:G,MATCH(D{row},' + tsName + '!A:A,0)),$O$2)';
        addD5Guard = true;
      }
      var templateFormulas = [];
      for (var row = 5; row <= dataLastRow; row++) {
        var rowTplRef = tplRef.replace(/\{row\}/g, String(row));
        var guards = [];
        if (addD5Guard) {
          guards.push('D' + row + '=""');
        }
        guards.push('ISBLANK(' + rowTplRef + ')');
        guards.push('ISBLANK(AE' + row + ')');
        guards.push('ISBLANK(X' + row + ')');
        var formula = '=IF(OR(' + guards.join(',') + '),"",IFERROR(INDEX(Import_Templates!$A$2:$A$50,MATCH("Template_"&' + rowTplRef + '&"_"&IF(AE' + row + '="新品","new","used")&"_"&IF(X' + row + '="EP","eco",IF(X' + row + '="CE","eco","xp")),Import_Templates!$C$2:$C$50,0)),"該当なし"))';
        templateFormulas.push([formula]);
      }
      if (templateFormulas.length > 0) {
        sheet.getRange(5, 5, templateFormulas.length, 1).setFormulas(templateFormulas);
        console.log('E列（テンプレートID）設定完了（5～' + dataLastRow + '行）[INDEX/MATCH版]');
      }
    } catch (eTemplate) {
      console.error('E列（テンプレート）設定エラー: ' + eTemplate.message);
      // エラーが発生してもスキップして続行
    }

    // O列: シッピングポリシーID（初期設定用・Import_Policies参照版）
    try {
      sheet.getRange('O4').setValue('シッピングポリシー');
      // タグ判定ON: 送料上限カテゴリをTagShipping H列からINDEX/MATCH、フォールバック: $O$1
      var catRef = '$O$1';
      var addD5GuardPolicy = false;
      if (fullSettings && fullSettings.tagOverrideShippingCategory && tagMap) {
        catRef = 'IFERROR(INDEX(' + tsName + '!H:H,MATCH(D{row},' + tsName + '!A:A,0)),$O$1)';
        addD5GuardPolicy = true;
      }
      // タグ判定ON: 想定関税閾値をTagShipping O列からINDEX/MATCH、空セル時は$AP$3にフォールバック
      var threshRef = '$AP$3';
      if (fullSettings && fullSettings.tagOverrideShippingCategory && tagMap) {
        threshRef = 'LET(___thr,IFERROR(INDEX(' + tsName + '!O:O,MATCH(D{row},' + tsName + '!A:A,0)),""),IF(___thr="",$AP$3,___thr))';
      }
      var policyFormulas = [];
      for (var row = 5; row <= dataLastRow; row++) {
        var rowCatRef = catRef.replace(/\{row\}/g, String(row));
        var rowThreshRef = threshRef.replace(/\{row\}/g, String(row));
        var guards = [];
        if (addD5GuardPolicy) {
          guards.push('D' + row + '=""');
        }
        guards.push('ISBLANK(' + rowCatRef + ')');
        guards.push('ISBLANK(AD' + row + ')');
        guards.push('ISBLANK(AE' + row + ')');
        guards.push('ISBLANK(X' + row + ')');
        var dduCall = 'GET_SHIPPING_POLICY_FROM_IMPORT(' + rowCatRef + ',IF(AND($AP$2="ON",AD' + row + '>=' + rowThreshRef + '),' + rowThreshRef + ',AD' + row + '),AE' + row + ',X' + row + ')';
        var shippingTypeExpr = 'IF(OR(X' + row + '="EP",X' + row + '="CE"),"eco",IF(OR(X' + row + '="CF",X' + row + '="CD",X' + row + '="EL",X' + row + '="EMS"),"xp",""))';
        var conditionExpr = 'IF(AE' + row + '="新品","new",IF(AE' + row + '="中古","used",""))';
        var ddpCall = 'IFERROR(INDEX(Policy_Master!A:A,MATCH("*"&' + shippingTypeExpr + '&"_"&' + conditionExpr + '&"_free",Policy_Master!B:B,0)),"該当なし")';
        var formula = '=IF(OR(' + guards.join(',') + '),"",IF(UPPER(TRIM(AX' + row + '))="DDP",' + ddpCall + ',' + dduCall + '))';
        if (tfGate) {
          // 免除DDP行(AY="TF_xxxx")は eco_used_taxfree_xxxx ポリシーを参照。未発見は「該当なし」（DDUへフォールバックしない）
          var tfCall = 'IFERROR(INDEX(Policy_Master!A:A,MATCH("*' + CONFIG.TAXFREE_POLICY.NAME_PREFIX + '"&RIGHT(AY' + row + ',4),Policy_Master!B:B,0)),"該当なし")';
          formula = '=IF(OR(' + guards.join(',') + '),"",IF(LEFT(AY' + row + ',' + CONFIG.TAXFREE_POLICY.FLAG_PREFIX.length + ')="' + CONFIG.TAXFREE_POLICY.FLAG_PREFIX + '",' + tfCall + ',IF(UPPER(TRIM(AX' + row + '))="DDP",' + ddpCall + ',' + dduCall + ')))';
        }
        policyFormulas.push([formula]);
      }
      if (policyFormulas.length > 0) {
        sheet.getRange(5, CONFIG.COLUMNS.SHIPPING_POLICY, policyFormulas.length, 1).setFormulas(policyFormulas);
        console.log('O列（シッピングポリシーID）設定完了（5～' + dataLastRow + '行）[Import_Policies参照版]');
      }
    } catch (ePolicy) {
      console.error('O列（シッピングポリシー）設定エラー: ' + ePolicy.message);
      // エラーが発生してもスキップして続行
    }

    // AF列: 基本送料（VLOOKUPでShipping_Ratesから取得）
    // テーブル計算モードまたはゲーム・トレカモード（高額商品で参照が必要）で出力
    if (shippingCalc === 'TABLE' || shippingCalc === 'GAME_CARD') {
      // EPは実重量(Y列)、他は課金重量(AC列)をそのまま使用
      // VLOOKUPの近似一致がWeight_Fromの範囲で自動的に正しい行を見つける
      var baseCostFormula = '=ARRAYFORMULA(IF(ROW(AF4:AF)=4,"基本送料",IF(AC4:AC="","",IF(ISNUMBER(AC4:AC),IF(X4:X="EP",VLOOKUP(Y4:Y,Shipping_Rates!$A$3:$H,3,TRUE),IF(X4:X="CE",VLOOKUP(AC4:AC,Shipping_Rates!$A$3:$H,4,TRUE),IF(X4:X="EMS",VLOOKUP(AC4:AC,Shipping_Rates!$A$3:$H,5,TRUE),IF(X4:X="CF",VLOOKUP(AC4:AC,Shipping_Rates!$A$3:$H,6,TRUE),IF(X4:X="CD",VLOOKUP(AC4:AC,Shipping_Rates!$A$3:$H,7,TRUE),IF(X4:X="EL",VLOOKUP(AC4:AC,Shipping_Rates!$A$3:$H,8,TRUE),"")))))),""))))';
      sheet.getRange('AF4').setFormula(baseCostFormula);
    } else {
      sheet.getRange('AF4').clearContent();
    }

    // TAG_SHIPPING以外のモードに切り替えた場合、F列の古いTAG_SHIPPING式を除去する
    // 注意: F5にINDEX(TagShipping!...)式がある場合のみクリア。手動入力の値は保護される
    if (effectiveShippingCalc !== 'TAG_SHIPPING' && lastRow >= 5) {
      var f5 = sheet.getRange(5, CONFIG.COLUMNS.REF_EBAY);
      if (f5.getFormula() !== '') {
        sheet.getRange(5, CONFIG.COLUMNS.REF_EBAY, lastRow - 4, 1).clearContent();
        console.log('F列の古いTAG_SHIPPING式をクリアしました');
      }
    }

    // T列: 送料（Formula Factoryで式を生成）
    sheet.getRange('T4').setValue('送料');
    // SKU自動生成のため、送料モードに関係なく常にTagShippingシートを確保
    ensureTagShippingSheet_(ss);
    var shippingFormulas = [];
    var refFormulas = [];
    var hasRefFormulas = false;
    for (var row = 5; row <= dataLastRow; row++) {
      if (v5Mode) {
        // V5モード: T列はAS列（適用送料補助列）を参照（buildShippingFormulas_は非V5モード専用）
        shippingFormulas.push(['=IF(I' + row + '="","",AS' + row + ')']);
        refFormulas.push(['=IF($F$4="参考eBay ID",IFERROR(INDEX(TagShipping!E:E,MATCH(D' + row + ',TagShipping!A:A,0)),""),IF($F$4="カテゴリーID",IFERROR(INDEX(v5インポート!F:F,MATCH(H' + row + ',v5インポート!H:H,0)),IFERROR(INDEX(タグカテゴリ!B:B,MATCH(D' + row + ',タグカテゴリ!A:A,0)),"")),""))']);
        hasRefFormulas = true;
      } else {
        var formulas = buildShippingFormulas_(row, shippingCalc, paValidLastRow);
        shippingFormulas.push([formulas.shippingFormula]);
        if (formulas.refEbayFormula) {
          refFormulas.push([formulas.refEbayFormula]);
          hasRefFormulas = true;
        } else {
          refFormulas.push(['']);
        }
      }
    }
    if (shippingFormulas.length > 0) {
      sheet.getRange(5, CONFIG.COLUMNS.SHIPPING, shippingFormulas.length, 1).setFormulas(shippingFormulas);
    }
    if (hasRefFormulas && refFormulas.length > 0) {
      sheet.getRange(5, CONFIG.COLUMNS.REF_EBAY, refFormulas.length, 1).setFormulas(refFormulas);
    }

    // U列: 利益
    sheet.getRange('U4').setValue('利益');
    if (v5Mode && profitCalc === 'RATE') {
      // V5 タグ別利益計算: TagShipping S列で行ごとにRATE/AMOUNTを分岐
      // AMOUNT行: U=AR（Profit_Amounts C列の値）
      // RATE行: U=R*C2*(1-V-adRef-Z2)-I-AS（実送料にASを使用）
      var _mvU = CONFIG.TAG_SHIPPING.METHOD_VALUES;
      var uFormulas = [];
      for (var row = 5; row <= dataLastRow; row++) {
        var uAdRef = adRateRef.replace(/\{row\}/g, String(row));
        uFormulas.push(['=IF(R' + row + '="","",IF(IFERROR(INDEX(' + tsName + '!S:S,MATCH(D' + row + ',' + tsName + '!A:A,0)),"' + _mvU.PROFIT_RATE + '")="' + _mvU.PROFIT_AMOUNT + '",AR' + row + ',ROUND(R' + row + '*$C$2*(1-(V' + row + '+' + uAdRef + '+$Z$2))-I' + row + '-AS' + row + ',0)))']);
      }
      if (uFormulas.length > 0) {
        sheet.getRange(5, CONFIG.COLUMNS.PROFIT, uFormulas.length, 1).setFormulas(uFormulas);
      }
    } else if (profitCalc === 'RATE') {
      // タグ判定ON時はARRAYFORMULAが使えない（行ごとに広告費率が異なる場合）
      if (fullSettings && fullSettings.tagOverrideAdRate && tagMap) {
        // タグ判定ON: 行ごとの数式（広告費率をINDEX/MATCHで参照）
        var uFormulas = [];
        for (var row = 5; row <= dataLastRow; row++) {
          var uAdRef = adRateRef.replace(/\{row\}/g, String(row));
          uFormulas.push(['=IF(R' + row + '="","",ROUND(R' + row + '*$C$2*(1-(V' + row + '+' + uAdRef + '+$Z$2))-I' + row + '-T' + row + ',0))']);
        }
        if (uFormulas.length > 0) {
          sheet.getRange(5, CONFIG.COLUMNS.PROFIT, uFormulas.length, 1).setFormulas(uFormulas);
        }
      } else {
        // 従来: ARRAYFORMULA
        var profitFormula = '=ARRAYFORMULA(IF(ROW(U4:U)=4,"利益",IF(R4:R="","",ROUND(R4:R*$C$2*(1-(V4:V+$F$2+$Z$2))-I4:I-T4:T,0))))';
        sheet.getRange('U4').setFormula(profitFormula);
      }
    } else {
      // 利益額モード：個別行の式を設定（手動変更可能にする）
      var paCRange = paValidLastRow
        ? 'Profit_Amounts!$A$2:$C$' + paValidLastRow
        : 'Profit_Amounts!$A$2:INDEX(Profit_Amounts!$C:$C,COUNTA(Profit_Amounts!$A:$A))';
      var profitFormulas = [];
      for (var row = 5; row <= dataLastRow; row++) {
        var formula = '=IF(I' + row + '="","",IF($H$1<>"", $H$1, VLOOKUP(I' + row + ',' + paCRange + ',3,TRUE)))';
        profitFormulas.push([formula]);
      }
      if (profitFormulas.length > 0) {
        sheet.getRange(5, CONFIG.COLUMNS.PROFIT, profitFormulas.length, 1).setFormulas(profitFormulas);
      }
    }

    // V列: 手数料率（ヘッダーのみ、個別行の値はsetFormulasで設定）
    sheet.getRange('V4').setValue('手数料率');

    // W列: 利益率（ヘッダーのみ、個別行の値はsetFormulasで設定）
    if (profitCalc === 'RATE') {
      sheet.getRange('W4').setValue('利益率');
    } else {
      // 利益額モードの場合はW列全体をクリア
      var lastRow = sheet.getLastRow();
      if (lastRow >= 4) {
        sheet.getRange('W4:W' + lastRow).clearContent();
      }
    }

    // 🆕 デフォルト値列に式を一括設定（5行目以降）
    // dataLastRowは既に上で定義済み

    if (dataLastRow >= 5) {
      // V列: 手数料率（タグ判定ON: TagShippingのK列からINDEX/MATCH、フォールバック: $F$1）
      if (fullSettings && fullSettings.tagOverrideFeeRate && tagMap) {
        var vFormulas = [];
        for (var i = 5; i <= dataLastRow; i++) {
          vFormulas.push(['=IFERROR(VALUE(SUBSTITUTE(INDEX(' + tsName + '!K:K,MATCH(D' + i + ',' + tsName + '!A:A,0)),"%",""))/100,$F$1)']);
        }
        sheet.getRange(5, CONFIG.COLUMNS.FEE, dataLastRow - 4, 1).setFormulas(vFormulas);
      } else {
        var vFormulas = [];
        for (var i = 5; i <= dataLastRow; i++) {
          vFormulas.push(['=$F$1']);
        }
        sheet.getRange(5, CONFIG.COLUMNS.FEE, dataLastRow - 4, 1).setFormulas(vFormulas);
      }

      // W列: 利益率（タグ判定ON: TagShippingのI列からINDEX/MATCH、フォールバック: $H$2）
      if (profitCalc === 'RATE') {
        if (fullSettings && fullSettings.tagOverrideProfitRate && tagMap) {
          var wFormulas = [];
          for (var i = 5; i <= dataLastRow; i++) {
            wFormulas.push(['=IFERROR(VALUE(SUBSTITUTE(INDEX(' + tsName + '!I:I,MATCH(D' + i + ',' + tsName + '!A:A,0)),"%",""))/100,$H$2)']);
          }
          sheet.getRange(5, CONFIG.COLUMNS.RATE, dataLastRow - 4, 1).setFormulas(wFormulas);
        } else {
          var wFormulas = [];
          for (var i = 5; i <= dataLastRow; i++) {
            wFormulas.push(['=$H$2']);
          }
          sheet.getRange(5, CONFIG.COLUMNS.RATE, dataLastRow - 4, 1).setFormulas(wFormulas);
        }
      }

      // AE列: 商品状態（タグ判定ON: TagShippingのP列からINDEX/MATCH、フォールバック: $P$2）
      if (fullSettings && fullSettings.tagOverrideCondition && tagMap) {
        // 既存のバリデーション（allowInvalid=false）をクリアしてから数式を設定
        sheet.getRange(5, CONFIG.COLUMNS.CONDITION, dataLastRow - 4, 1).clearDataValidations();
        var condFormulas = [];
        for (var i = 5; i <= dataLastRow; i++) {
          condFormulas.push(['=IF(D' + i + '="","",IFERROR(LET(cond,INDEX(' + tsName + '!P:P,MATCH(D' + i + ',' + tsName + '!A:A,0)),IF(OR(cond="AI",cond=""),$P$2,cond)),$P$2))']);
        }
        sheet.getRange(5, CONFIG.COLUMNS.CONDITION, dataLastRow - 4, 1).setFormulas(condFormulas);
      }

      // Y列: 重量 = $J$2
      var yFormulas = [];
      for (var i = 5; i <= dataLastRow; i++) {
        yFormulas.push(['=$J$2']);
      }
      sheet.getRange(5, CONFIG.COLUMNS.WEIGHT, dataLastRow - 4, 1).setFormulas(yFormulas);

      // Z列、AA列、AB列: データ入力規則とドロップダウンをクリア
      sheet.getRange(5, CONFIG.COLUMNS.LENGTH, dataLastRow - 4, 1).clearDataValidations();
      sheet.getRange(5, CONFIG.COLUMNS.WIDTH, dataLastRow - 4, 1).clearDataValidations();
      sheet.getRange(5, CONFIG.COLUMNS.HEIGHT, dataLastRow - 4, 1).clearDataValidations();

      // Z列: 長さ = $L$2（整数形式）
      var zFormulas = [];
      for (var i = 5; i <= dataLastRow; i++) {
        zFormulas.push(['=$L$2']);
      }
      var zRange = sheet.getRange(5, CONFIG.COLUMNS.LENGTH, dataLastRow - 4, 1);
      zRange.setFormulas(zFormulas);
      zRange.setNumberFormat('0'); // 整数形式

      // AA列: 幅 = $M$2（整数形式）
      var aaFormulas = [];
      for (var i = 5; i <= dataLastRow; i++) {
        aaFormulas.push(['=$M$2']);
      }
      var aaRange = sheet.getRange(5, CONFIG.COLUMNS.WIDTH, dataLastRow - 4, 1);
      aaRange.setFormulas(aaFormulas);
      aaRange.setNumberFormat('0'); // 整数形式

      // AB列: 高さ = $N$2（整数形式）
      var abFormulas = [];
      for (var i = 5; i <= dataLastRow; i++) {
        abFormulas.push(['=$N$2']);
      }
      var abRange = sheet.getRange(5, CONFIG.COLUMNS.HEIGHT, dataLastRow - 4, 1);
      abRange.setFormulas(abFormulas);
      abRange.setNumberFormat('0'); // 整数形式

      // X列: 配送方法（タグ判定ON: TagShippingのL/M/N列からINDEX/MATCH数式、フォールバック: AQ2/AQ3/AJ4）
      if (fullSettings && tagMap && (fullSettings.tagOverrideLowShipping || fullSettings.tagOverrideHighShipping || fullSettings.tagOverrideThreshold)) {
        var xFormulas = [];
        for (var i = 5; i <= dataLastRow; i++) {
          // LET関数でタグ行を1回だけMATCHし、L/M/N列から値を取得。未設定時はAQ2/AQ3/AJ4にフォールバック
          var formula = '=IF(D' + i + '="","",' +
            'LET(idx,MATCH(D' + i + ',' + tsName + '!A:A,0),' +
            'low,IF(ISERROR(idx),$AQ$2,IF(INDEX(' + tsName + '!L:L,idx)="",$AQ$2,INDEX(' + tsName + '!L:L,idx))),' +
            'high,IF(ISERROR(idx),$AQ$3,IF(INDEX(' + tsName + '!M:M,idx)="",$AQ$3,INDEX(' + tsName + '!M:M,idx))),' +
            'thresh,IF(ISERROR(idx),$AJ$4,IF(INDEX(' + tsName + '!N:N,idx)="",$AJ$4,INDEX(' + tsName + '!N:N,idx))),' +
            'IF(OR(low="NONE",I' + i + '>=thresh),high,low)))';
          xFormulas.push([formula]);
        }
        sheet.getRange(5, CONFIG.COLUMNS.METHOD, dataLastRow - 4, 1).setFormulas(xFormulas);
      } else {
        // 従来の数式
        var xFormulas = [];
        for (var i = 5; i <= dataLastRow; i++) {
          xFormulas.push(['=IF(OR($AQ$2="NONE",I' + i + '>=$AJ$4),$AQ$3,$AQ$2)']);
        }
        sheet.getRange(5, CONFIG.COLUMNS.METHOD, dataLastRow - 4, 1).setFormulas(xFormulas);
      }
    }

    // AC列: 容積重量（ARRAYFORMULA）
    // CE（Cpass-Economy）の場合は÷8、それ以外は÷5で計算、最小値200g
    sheet.getRange('AC4').setFormula('=ARRAYFORMULA(IF(ROW(AC4:AC)=4,"容積重量",IF(Z4:Z="","",IF(X4:X="CE",IF(ROUND((Z4:Z*AA4:AA*AB4:AB)/8)>200,ROUND((Z4:Z*AA4:AA*AB4:AB)/8),200),IF(ROUND((Z4:Z*AA4:AA*AB4:AB)/5)>200,ROUND((Z4:Z*AA4:AA*AB4:AB)/5),200)))))');

    // AA2: 実際の関税率（ユーザー入力）
    // 空の場合のみデフォルト値を設定（既存の値を上書きしない）
    var aa2Value = sheet.getRange('AA2').getValue();
    if (aa2Value === '' || aa2Value === null || aa2Value === undefined) {
      sheet.getRange('AA2').setValue(0.15); // デフォルト15%
    }

    // AF2: 調整後の関税率（式）
    // AA2=実際の関税率, F1=手数料率, F2=広告費率
    // DDP価格に対してeBay手数料・広告費が課されるため、関税率を調整
    // 調整式: 実際の関税率 ÷ (1 - 手数料率 - 広告費率) × 1.03（3%安全係数）
    sheet.getRange('AF2').setFormula('=$AA$2/(1-$F$1-$F$2)*1.03');

    // 免除DDP(DDP_TF): 固定費セル AZ2(Zonos固定手数料USD) / BA2(ラベル代円)。ゲート時のみ、空のときだけ初期値設定
    if (tfGate) {
      // 列確保は applyCalculationFormulas 冒頭で実施済み
      if (sheet.getRange('AZ1').getValue() === '') sheet.getRange('AZ1').setValue('Zonos固定手数料(USD)');
      if (sheet.getRange('AZ2').getValue() === '') sheet.getRange('AZ2').setValue(CONFIG.TAXFREE_POLICY.DEFAULT_ZONOS_USD);
      if (sheet.getRange('BA1').getValue() === '') sheet.getRange('BA1').setValue('ラベル代(円)');
      if (sheet.getRange('BA2').getValue() === '') sheet.getRange('BA2').setValue(CONFIG.TAXFREE_POLICY.DEFAULT_LABEL_YEN);
    }

    // AD列: 想定関税（ARRAYFORMULA）
    // 計算式: 関税額 + 関税処理手数料 + (米国通関処理手数料円 ÷ 為替) + MPF$ + (EU送料差額円 ÷ 為替)
    // 関税額 = 販売価格 × 関税率
    // 関税処理手数料 = (販売価格 × 関税率 × 関税処理手数料率) + (販売価格 × VAT率 × 関税処理手数料率)
    // つまり: 販売価格 × 関税率 × (1 + 関税処理手数料率) + 販売価格 × VAT率 × 関税処理手数料率 + その他
    // AF2=調整後関税率, AE2=VAT率, AG2=関税処理手数料率, AE1=米国通関処理手数料(円)※将来用, AB2=CE用通関手数料(円), AH2=MPF($), AC2=EU送料差額(円), C2=為替レート
    // CE（Cpass-Economy）の場合のみAB2の通関手数料を適用、それ以外のクーリエは0
    var adFormulaStr = '=ARRAYFORMULA(IF(ROW(AD4:AD)=4,"想定関税",IF(R4:R="","",ROUND(R4:R*$AF$2*(1+$AG$2)+R4:R*$AE$2*$AG$2+IF(X4:X="CE",$AB$2/$C$2,0)+$AH$2+$AC$2/$C$2,2))))';
    if (tfGate) {
      // 免除行(AY="TF_xxxx"): (Zonos固定+ラベル代/為替) ÷ (1-手数料率-広告費率-Z2)。分母<=0はNA()（IFERRORで黙らせない）
      var tfZonos = 'IF(ISNUMBER($AZ$2),$AZ$2,' + CONFIG.TAXFREE_POLICY.DEFAULT_ZONOS_USD + ')';
      var tfLabel = 'IF(ISNUMBER($BA$2),$BA$2,' + CONFIG.TAXFREE_POLICY.DEFAULT_LABEL_YEN + ')';
      var tfFlagCond = 'LEFT(AY4:AY,' + CONFIG.TAXFREE_POLICY.FLAG_PREFIX.length + ')="' + CONFIG.TAXFREE_POLICY.FLAG_PREFIX + '"';
      var tfDen = '(1-$F$1-$F$2-$Z$2)';
      adFormulaStr = '=ARRAYFORMULA(IF(ROW(AD4:AD)=4,"想定関税",IF(R4:R="","",IF(' + tfFlagCond + ',IF(' + tfDen + '<=0,NA(),ROUND((' + tfZonos + '+' + tfLabel + '/$C$2)/' + tfDen + ',2)),ROUND(R4:R*$AF$2*(1+$AG$2)+R4:R*$AE$2*$AG$2+IF(X4:X="CE",$AB$2/$C$2,0)+$AH$2+$AC$2/$C$2,2)))))';
    }
    sheet.getRange('AD4').setFormula(adFormulaStr);

    // AH列: 実際の関税額（ARRAYFORMULA）
    // AD列（想定関税）と同じ計算式だが、AF2（調整関税率）ではなくAA2（実際の関税率）を使用
    // これにより実際に支払う関税額がわかり、正確な利益計算ができる
    var ahFormulaStr = '=ARRAYFORMULA(IF(ROW(AH4:AH)=4,"実際の関税額",IF(R4:R="","",ROUND(R4:R*$AA$2*(1+$AG$2)+R4:R*$AE$2*$AG$2+IF(X4:X="CE",$AB$2/$C$2,0)+$AH$2+$AC$2/$C$2,2))))';
    if (tfGate) {
      // 免除行(AY="TF_xxxx")の実費: Zonos固定 + ラベル代/為替（関税0・手数料率の割戻しなし）
      var tfFlagCondAh = 'LEFT(AY4:AY,' + CONFIG.TAXFREE_POLICY.FLAG_PREFIX.length + ')="' + CONFIG.TAXFREE_POLICY.FLAG_PREFIX + '"';
      var tfZonosAh = 'IF(ISNUMBER($AZ$2),$AZ$2,' + CONFIG.TAXFREE_POLICY.DEFAULT_ZONOS_USD + ')';
      var tfLabelAh = 'IF(ISNUMBER($BA$2),$BA$2,' + CONFIG.TAXFREE_POLICY.DEFAULT_LABEL_YEN + ')';
      ahFormulaStr = '=ARRAYFORMULA(IF(ROW(AH4:AH)=4,"実際の関税額",IF(R4:R="","",IF(' + tfFlagCondAh + ',ROUND(' + tfZonosAh + '+' + tfLabelAh + '/$C$2,2),ROUND(R4:R*$AA$2*(1+$AG$2)+R4:R*$AE$2*$AG$2+IF(X4:X="CE",$AB$2/$C$2,0)+$AH$2+$AC$2/$C$2,2)))))';
    }
    sheet.getRange('AH4').setFormula(ahFormulaStr);

    // AG列: DDU調整後価格（AP2:AP3のセル参照を使用）
    // AP3は想定関税の閾値、想定関税がAP3以上の場合にDDP価格から想定関税を引く
    sheet.getRange('AG4').setValue('DDU調整後価格');
    if (dataLastRow >= 5) {
      // AP2=ON/OFF, AP3=想定関税閾値
      // タグ判定ON時はTagShipping!O:Oの閾値に置換（空セルは$AP$3にフォールバック）
      var threshRef = '$AP$3';
      if (fullSettings && fullSettings.tagOverrideShippingCategory && tagMap) {
        threshRef = 'LET(___thr,IFERROR(INDEX(' + tsName + '!O:O,MATCH(D{row},' + tsName + '!A:A,0)),""),IF(___thr="",$AP$3,___thr))';
      }
      var dduFormulas = [];
      for (var row = 5; row <= dataLastRow; row++) {
        var rowThreshRef = threshRef.replace(/\{row\}/g, String(row));
        var formula = '=IF($AP$2="ON",IF(AD' + row + '>=' + rowThreshRef + ',S' + row + '-' + rowThreshRef + ',""),"")';
        dduFormulas.push([formula]);
      }
      sheet.getRange(5, CONFIG.COLUMNS.DDU_ADJUSTED_PRICE, dduFormulas.length, 1).setFormulas(dduFormulas);
    }

    // ========================================
    // 🆕 ドロップダウン（データ入力規則）の設定
    // ========================================
    if (dataLastRow >= 5) {
      // E列: テンプレートID（Import_TemplatesシートのA列を参照）
      var templateValidation = SpreadsheetApp.newDataValidation()
        .requireValueInRange(ss.getSheetByName('Import_Templates').getRange('A2:A50'), true)
        .setAllowInvalid(true)
        .setHelpText('テンプレートIDを選択してください')
        .build();
      sheet.getRange(5, 5, dataLastRow - 4, 1).setDataValidation(templateValidation);

      // G列: 仕入先（参照データシートのD列を参照）
      var supplierValidation = SpreadsheetApp.newDataValidation()
        .requireValueInRange(ss.getSheetByName('参照データ').getRange('D2:D35'), true)
        .setAllowInvalid(true)
        .setHelpText('仕入先を選択してください')
        .build();
      sheet.getRange(5, 7, dataLastRow - 4, 1).setDataValidation(supplierValidation);

      // X列: 配送方法（EP, CE, CF, CD, EL, AM）
      var shippingMethodValidation = SpreadsheetApp.newDataValidation()
        .requireValueInList(['EP', 'CE', 'CF', 'CD', 'EL', 'AM'], true)
        .setAllowInvalid(true)
        .setHelpText('配送方法を選択してください（式による自動設定も可）')
        .build();
      sheet.getRange(5, CONFIG.COLUMNS.METHOD, dataLastRow - 4, 1).setDataValidation(shippingMethodValidation);

      // AE列: 商品状態（新品、中古）
      // タグ自動判定でコンディションONの場合は数式が入るためバリデーションを緩和
      var condAllowInvalid = (fullSettings && fullSettings.tagOverrideCondition && tagMap) ? true : false;
      var conditionValidation = SpreadsheetApp.newDataValidation()
        .requireValueInList(['新品', '中古'], true)
        .setAllowInvalid(condAllowInvalid)
        .setHelpText('商品状態を選択してください')
        .build();
      sheet.getRange(5, CONFIG.COLUMNS.CONDITION, dataLastRow - 4, 1).setDataValidation(conditionValidation);
    }

    // ========================================
    // 🆕 設定セル（O1, O2, P2, F1, F2, H2）のドロップダウン設定
    // ========================================

    // O1: カテゴリー（送料上限カテゴリー）
    var categories = [
      '汎用（上限なし）',
      'Video Games（$20）',
      'Books（$20）',
      'Movies & TV（$20）',
      'Music（$25）',
      'Game Consoles（$50）'
    ];
    var o1Rule = SpreadsheetApp.newDataValidation()
      .requireValueInList(categories, true)
      .setAllowInvalid(false)
      .build();
    sheet.getRange('O1').setDataValidation(o1Rule);
    // O1のデフォルト値が空の場合のみ設定
    if (!sheet.getRange('O1').getValue()) {
      sheet.getRange('O1').setValue('汎用（上限なし）');
    }

    // O2: テンプレート名（Policy_Masterから取得）
    try {
      var policyMaster = ss.getSheetByName('Policy_Master');
      if (policyMaster) {
        var lastRow = policyMaster.getLastRow();
        var templateNames = [];
        var data = policyMaster.getRange(1, 1, lastRow, 2).getValues();

        for (var i = 0; i < data.length; i++) {
          var name = String(data[i][1] || '');
          // Templates セクションのテンプレート標準名から名前部分を抽出
          if (name.indexOf('Template_') === 0) {
            var match = name.match(/^Template_(.+?)_(?:new|used)_(?:eco|xp)$/);
            if (match && match[1] && templateNames.indexOf(match[1]) === -1) {
              templateNames.push(match[1]);
            }
          }
        }

        if (templateNames.length > 0) {
          var o2Rule = SpreadsheetApp.newDataValidation()
            .requireValueInList(templateNames, true)
            .setAllowInvalid(false)
            .build();
          sheet.getRange('O2').setDataValidation(o2Rule);
          // O2のデフォルト値が空の場合のみ設定
          if (!sheet.getRange('O2').getValue()) {
            sheet.getRange('O2').setValue(templateNames[0]);
          }
        }
      }
    } catch (ePolicyMaster) {
      console.log('Policy_Master未作成のため、O2ドロップダウンをスキップ: ' + ePolicyMaster.message);
    }

    // P2: 商品状態モード
    var p2Rule = SpreadsheetApp.newDataValidation()
      .requireValueInList(['新品', '中古', 'AI'], true)
      .setAllowInvalid(false)
      .build();
    sheet.getRange('P2').setDataValidation(p2Rule);
    // P2のデフォルト値が空の場合のみ設定
    if (!sheet.getRange('P2').getValue()) {
      sheet.getRange('P2').setValue('AI');
    }

    // F1: 手数料率（13%～25%、1%単位）
    var feeRates = [];
    for (var i = 13; i <= 25; i++) {
      feeRates.push(i + '%');
    }
    var f1Rule = SpreadsheetApp.newDataValidation()
      .requireValueInList(feeRates, true)
      .setAllowInvalid(true)
      .build();
    sheet.getRange('F1').setDataValidation(f1Rule);
    // デフォルト値は設定しない（既存値を保持）

    // F2: 広告比率（0%～15%、1%単位）
    var adRates = [];
    for (var j = 0; j <= 15; j++) {
      adRates.push(j + '%');
    }
    var f2Rule = SpreadsheetApp.newDataValidation()
      .requireValueInList(adRates, true)
      .setAllowInvalid(true)
      .build();
    sheet.getRange('F2').setDataValidation(f2Rule);
    // デフォルト値は設定しない（既存値を保持）

    // H2: 利益率（0%～45%、1%単位）
    var profitRates = [];
    for (var k = 0; k <= 45; k++) {
      profitRates.push(k + '%');
    }
    var h2Rule = SpreadsheetApp.newDataValidation()
      .requireValueInList(profitRates, true)
      .setAllowInvalid(true)
      .build();
    sheet.getRange('H2').setDataValidation(h2Rule);
    // デフォルト値は設定しない（既存値を保持）

    // L2, M2: サイズ値（10～60、5刻み）
    var sizeValues = [];
    for (var s = 10; s <= 60; s += 5) {
      sizeValues.push(s);
    }
    var sizeRule = SpreadsheetApp.newDataValidation()
      .requireValueInList(sizeValues, true)
      .setAllowInvalid(true)
      .build();
    sheet.getRange('L2').setDataValidation(sizeRule);
    sheet.getRange('M2').setDataValidation(sizeRule);
    // デフォルト値は設定しない（既存値を保持）

    // N2: サイズ値（1, 2, 3, 5, 8, 10～60の5刻み）
    var heightValues = [1, 2, 3, 5, 8];
    for (var h = 10; h <= 60; h += 5) {
      heightValues.push(h);
    }
    var heightRule = SpreadsheetApp.newDataValidation()
      .requireValueInList(heightValues, true)
      .setAllowInvalid(true)
      .build();
    sheet.getRange('N2').setDataValidation(heightRule);
    // デフォルト値は設定しない（既存値を保持）

    // R1: 送料計算用配送方法
    var shippingOptions = [
      '自動選択',
      'ePacket',
      'Cpass-Economy',
      'Cpass-FedEx',
      'Cpass-DHL',
      'eLogistics',
      'EMS'
    ];
    var r1Rule = SpreadsheetApp.newDataValidation()
      .requireValueInList(shippingOptions, true)
      .setAllowInvalid(false)
      .setHelpText('送料計算に使用する配送方法を選択してください')
      .build();
    sheet.getRange('R1').setDataValidation(r1Rule);
    // デフォルト値は設定しない（既存値を保持）

    console.log('設定セル（O1, O2, P2, F1, F2, H2, L2, M2, N2, R1）のドロップダウンを設定しました');

    // AX列(CONFIG.COLUMNS.DDP_MODE): DDPフラグ（タグ別関税モード ON 時のみ数式生成）
    sheet.getRange(4, CONFIG.COLUMNS.DDP_MODE).setValue('DDPフラグ');
    if (fullSettings && fullSettings.tagOverrideDdpMode && tagMap) {
      // ON: AX列に行ごとのINDEX/MATCH式（UPPER/TRIMで値ブレ許容）
      var axFormulas = [];
      var ayFormulas = [];
      for (var axRow = 5; axRow <= dataLastRow; axRow++) {
        var axFormula = '=IFERROR(' +
          'IF(OR(UPPER(TRIM(INDEX(' + tsName + '!R:R,MATCH(D' + axRow + ',' + tsName + '!A:A,0))))="DDP",' +
          'UPPER(TRIM(INDEX(' + tsName + '!R:R,MATCH(D' + axRow + ',' + tsName + '!A:A,0))))="DDU"),' +
          'UPPER(TRIM(INDEX(' + tsName + '!R:R,MATCH(D' + axRow + ',' + tsName + '!A:A,0)))),' +
          '"DDU"),' +
          '"DDU")';
        if (tfGate) {
          // DDP_TF_xxxx: 配送EP かつ 状態=中古 の行だけ "DDP"、それ以外は "DDU"（AXは常にDDP/DDUの2値）
          var tfTagPre = CONFIG.TAXFREE_POLICY.TAG_PREFIX;
          axFormula = '=IFERROR(LET(t,UPPER(TRIM(INDEX(' + tsName + '!R:R,MATCH(D' + axRow + ',' + tsName + '!A:A,0)))),' +
            'IF(OR(t="DDP",t="DDU"),t,IF(AND(REGEXMATCH(t,"^' + tfTagPre + '[0-9]{4}$"),X' + axRow + '="EP",AE' + axRow + '="中古"),"DDP","DDU"))),"DDU")';
          // AY: 免除行の印（AX=DDP かつ タグR列=DDP_TF_xxxx → "TF_xxxx"）
          ayFormulas.push(['=IFERROR(LET(t,UPPER(TRIM(INDEX(' + tsName + '!R:R,MATCH(D' + axRow + ',' + tsName + '!A:A,0)))),' +
            'IF(AND(AX' + axRow + '="DDP",REGEXMATCH(t,"^' + tfTagPre + '[0-9]{4}$")),"' + CONFIG.TAXFREE_POLICY.FLAG_PREFIX + '"&RIGHT(t,4),"")),"")']);
        }
        axFormulas.push([axFormula]);
      }
      if (axFormulas.length > 0) {
        sheet.getRange(5, CONFIG.COLUMNS.DDP_MODE, axFormulas.length, 1).setFormulas(axFormulas);
      }
      if (tfGate && ayFormulas.length > 0) {
        // 列確保は applyCalculationFormulas 冒頭で実施済み（ここでは挿入しない）
        sheet.getRange(4, CONFIG.COLUMNS.TAXFREE_FLAG).setValue('免除フラグ');
        sheet.getRange(5, CONFIG.COLUMNS.TAXFREE_FLAG, ayFormulas.length, 1).setFormulas(ayFormulas);
        console.log('AY列(免除フラグ) DDP_TFゲートON: 式を' + ayFormulas.length + '行に設定しました');
      }
      console.log('AX列(DDPフラグ) tagOverrideDdpMode=ON: INDEX/MATCH式を' + axFormulas.length + '行に設定しました');
    } else {
      // OFF: 既存セルが式である場合のみクリア（ユーザー手動入力の値は保護）
      if (dataLastRow >= 5) {
        var axRangeOff = sheet.getRange(5, CONFIG.COLUMNS.DDP_MODE, dataLastRow - 4, 1);
        var axFormulasExisting = axRangeOff.getFormulas();
        for (var axI = 0; axI < axFormulasExisting.length; axI++) {
          if (axFormulasExisting[axI][0] && String(axFormulasExisting[axI][0]).indexOf('=') === 0) {
            sheet.getRange(5 + axI, CONFIG.COLUMNS.DDP_MODE).clearContent();
          }
        }
      }
      console.log('AX列(DDPフラグ) tagOverrideDdpMode=OFF: 式のみクリア（手動値は保護）');
    }

    // AY列(免除フラグ): ゲート偽(OFF含む)のときは、このライブラリが生成した免除フラグ式(目印: "TF_"&RIGHT)だけをクリア。他の式・手動値には一切触れない
    if (!tfGate && dataLastRow >= 5 && sheet.getMaxColumns() >= CONFIG.COLUMNS.TAXFREE_FLAG) {
      var ayFormulasExisting = sheet.getRange(5, CONFIG.COLUMNS.TAXFREE_FLAG, dataLastRow - 4, 1).getFormulas();
      for (var ayI = 0; ayI < ayFormulasExisting.length; ayI++) {
        if (isTaxfreeFlagFormula_(ayFormulasExisting[ayI][0])) {
          sheet.getRange(5 + ayI, CONFIG.COLUMNS.TAXFREE_FLAG).clearContent();
        }
      }
    }

    // 最大仕入超過カウント（_maxAがnullの場合はスキップ）
    var _overMaxCount = 0;
    var _overMaxRows = [];
    if (_maxA !== null && dataLastRow >= 5) {
      var _iColVals = sheet.getRange(5, CONFIG.COLUMNS.COST_YEN, dataLastRow - 4, 1).getValues();
      for (var _oi = 0; _oi < _iColVals.length; _oi++) {
        var _iVal = _iColVals[_oi][0];
        if (typeof _iVal === 'number' && !isNaN(_iVal) && _iVal > _maxA) {
          _overMaxCount++;
          if (_overMaxRows.length < 3) _overMaxRows.push(_oi + 5);
        }
      }
    }

    return { success: true, overMaxCount: _overMaxCount, maxA: _maxA, overMaxRows: _overMaxRows };

  } catch (e) {
    return { success: false, error: e.message };
  }
}

function saveIntegratedDuplicateCheckSettings(duplicateData) {
  try {
    var docProps = PropertiesService.getDocumentProperties();

    // 基本設定の保存（DocumentPropertiesに保存）
    docProps.setProperty('DUPLICATE_CHECK_ENABLED', 'true');
    docProps.setProperty('DUPLICATE_CHECK_SOURCE_SHEET', duplicateData.sourceSheet);
    docProps.setProperty('DUPLICATE_CHECK_SOURCE_COLUMN', duplicateData.sourceColumn);
    docProps.setProperty('DUPLICATE_CHECK_TARGET_SHEETS', JSON.stringify(duplicateData.targetSheets));
    
    // 出力設定（オプション）
    if (duplicateData.applyToSheet) {
      // 重複チェック式をシートに直接適用
      var formData = {
        sourceSheet: duplicateData.sourceSheet,
        sourceColumn: duplicateData.sourceColumn,
        targetSheets: duplicateData.targetSheets,
        outputSheet: duplicateData.outputSheet,
        outputColumn: duplicateData.outputColumn,
        outputStartRow: duplicateData.outputStartRow,
        outputRange: duplicateData.outputRange
      };
      
      // 既存の重複チェック保存関数を呼び出し
      return saveDuplicateCheckSettings(formData);
    }
    
    return { success: true, message: '重複チェック設定を保存しました' };
  } catch (e) {
    return { success: false, error: e.message };
  }
}
/**
 * カテゴリー選択HTMLダイアログを表示（修正版）
 * @return {string|null} 選択されたカテゴリー、キャンセル時はnull
 */
function showCategorySelectionDialog() {
  try {
    var html;
    try {
      // まず .html ファイルを探す（ユーザーシート用）
      html = HtmlService.createHtmlOutputFromFile('CategorySelectionDialog');
    } catch (_) {
      // なければ HtmlTemplates.gs から取得（ライブラリ用）
      html = createHtmlFromTemplate('CategorySelectionDialog');
    }
    if (!html) {
      showAlert('CategorySelectionDialog.html が見つかりません', 'error');
      return null;
    }
    html.setWidth(480).setHeight(400);
    SpreadsheetApp.getUi().showModalDialog(html, 'カテゴリー選択');

    // ダイアログ結果を待つ（非同期処理のため、別の仕組みが必要）
    return null; // この戻り値は使用されない

  } catch (e) {
    console.error('カテゴリー選択ダイアログエラー: ' + e.message);
    showAlert('カテゴリー選択ダイアログの表示に失敗: ' + e.message, 'error');
    return null;
  }
}


/**
 * 🆕 選択行のR～AG列の計算式を再出力
 * V～AB列を直接入力して式が消えた場合に使用
 */
function reapplyCalculationFormulasToSelectedRows() {
  try {
    var settings = getSettings();
    if (!settings) return;

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(settings.sheetName);
    if (!sheet) {
      showAlert("作業シート「" + settings.sheetName + "」が見つかりません", "error");
      return;
    }

    // V5 シートかどうかを B1 セルで判定
    var v5Mode = isV5WorkSheet_(sheet);

    var profitCalc, shippingCalc;
    if (v5Mode) {
      // V5 時: profitCalc は docProps から取得、shippingCalc はシートの AJ5 から取得
      // （AJ5 が「ゲーム・トレカ」の場合は GAME_CARD になるため docProps では読めない）
      var docPropsR = PropertiesService.getDocumentProperties();
      var v5ProfitRaw = docPropsR.getProperty('V5_PROFIT_METHOD') || 'RATE';
      profitCalc = (['RATE', 'AMOUNT'].indexOf(v5ProfitRaw) !== -1) ? v5ProfitRaw : 'RATE';
      shippingCalc = getShippingCalcMethodFromLabel_(sheet);
    } else {
      // 非 V5 時: 従来通り AL2/AJ5 から読み取る
      var profitCalcText = sheet.getRange('AL2').getValue(); // "利益率" or "利益額"
      profitCalc = (profitCalcText === '利益額') ? 'AMOUNT' : 'RATE';
      shippingCalc = getShippingCalcMethodFromLabel_(sheet);
    }

    // applyCalculationFormulas関数を呼び出して初期設定と同じ処理を実行
    var result = applyCalculationFormulas(settings.sheetName, {
      profitCalc: profitCalc,
      shippingCalcMethod: shippingCalc
    }, v5Mode);

    if (!result.success) {
      showAlert("計算式の再出力エラー: " + result.error, "error");
      return;
    }

    // 完了ダイアログは表示しない

  } catch (e) {
    showAlert("計算式の再出力エラー: " + e.message, "error");
  }
}

/*━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  GPT_PromptsシートE列にタグマッピングを書き込み
  初期設定時に呼び出し、どのプロンプトがどのタグに対応するか可視化する
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━*/
function writePromptTagMapping_() {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sh = ss.getSheetByName('GPT_Prompts');
    if (!sh) return;

    var lastRow = sh.getLastRow();
    if (lastRow < 2) return;

    // A列（プロンプトID）を一括読み込み
    var ids = sh.getRange(2, 1, lastRow - 1, 1).getValues();

    // E列ヘッダーが無ければ追加
    var header = sh.getRange(1, 5).getValue();
    if (!header) {
      sh.getRange(1, 5).setValue('対象タグ');
    }

    // 逆引きマップを構築: タグ→プロンプトIDの重複チェック用ではなく、
    // ID→タグリストをE列に書き込む
    var eValues = [];
    for (var i = 0; i < ids.length; i++) {
      var id = (ids[i][0] || '').toString().trim();
      var tags = PROMPT_TAG_MAPPING[id];
      eValues.push([tags ? tags.join(', ') : '']);
    }

    // E列に一括書き込み
    sh.getRange(2, 5, eValues.length, 1).setValues(eValues);

  } catch (e) {
    console.log('writePromptTagMapping_ エラー: ' + e.message);
  }
}
