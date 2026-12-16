/******************************************************
 * Config.gs - 設定と定数
 * - CONFIG定数
 * - 設定の保存・読み込み
 * - 価格表示モード管理
 ******************************************************/

/*━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  CONFIG / 定数
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━*/
var CONFIG = {
  API_TIMEOUT: 60000,
  BATCH_SIZE: 5,
  SLEEP_BETWEEN_API_CALLS: 1500,
  SLEEP_BETWEEN_BATCHES: 3000,
  MAX_RETRIES: 3,
  CONTINUATION_INTERVAL_MINUTES: 1,
  PARALLEL_REQUESTS: 10,   // 1バッチで同時に投げるAIリクエスト数

  // 免除DDP(DDP_TF_<4桁帯>)用の名前規約。ポリシー名・タグ値・AYフラグの組み立ては全てここと下のヘルパー経由
  //   TagShipping R列: DDP_TF_0500 / Policy名: ..._eco_used_taxfree_0500 / AY列: TF_0500
  TAXFREE_POLICY: {
    NAME_PREFIX: 'eco_used_taxfree_',  // Policy名末尾 = NAME_PREFIX + 4桁帯
    TAG_PREFIX: 'DDP_TF_',             // R列の値 = TAG_PREFIX + 4桁帯
    FLAG_PREFIX: 'TF_',                // AY列の値 = FLAG_PREFIX + 4桁帯
    SHIPPING_TYPE: 'eco_tf',           // DDPキャッシュ上の shippingType
    CONDITION: 'used',                 // DDPキャッシュ上の condition
    DEFAULT_ZONOS_USD: 1.69,           // AZ2(Zonos固定手数料USD)の既定値・数値でないときのフォールバック
    DEFAULT_LABEL_YEN: 50              // BA2(ラベル代円)の既定値・数値でないときのフォールバック
  },

  // 列番号（1-based）
  COLUMNS: {
    // A-I列: 基本情報
    DATE: 1,           // A列: 日付
    PERSON: 2,         // B列: 担当
    LABEL: 3,          // C列: label
    TAG: 4,            // D列: タグ
    TEMPLATE: 5,       // E列: テンプレ
    REF_EBAY: 6,       // F列: 参考Ebay
    SUPPLIER: 7,       // G列: 仕入先
    SUPPLIER_CODE: 8,  // H列: 仕入先コード
    COST_YEN: 9,       // I列: 仕入価格

    // J-N列: 商品情報
    JP_TITLE: 10,      // J列: 日本語タイトル
    JP_DESC: 11,       // K列: 商品説明
    SELLER_ID: 12,     // L列: セラーID
    EN_TITLE: 13,      // M列: Title（英語タイトル）
    EN_DESC: 14,       // N列: Condition/Description

    // O-W列: 出品情報
    SHIPPING_POLICY: 15,      // O列: シッピングポリシー
    TITLE_LENGTH: 16,         // P列: タイトル文字数
    DESC_LENGTH: 17,          // Q列: 説明文文字数
    PRICE: 18,                // R列: 販売価格
    TAX_INCLUDED_PRICE: 19,   // S列: 関税込み価格
    SHIPPING: 20,             // T列: 送料
    PROFIT: 21,               // U列: 利益
    FEE: 22,                  // V列: 手数料率
    RATE: 23,                 // W列: 利益率

    // X-AC列: 配送情報
    METHOD: 24,        // X列: 配送方法
    WEIGHT: 25,        // Y列: 実重量
    LENGTH: 26,        // Z列: 長さ (cm)
    WIDTH: 27,         // AA列: 幅 (cm)
    HEIGHT: 28,        // AB列: 高さ (cm)
    VOLUME: 29,        // AC列: 容積重量

    // AD-AG列: 関税・状態・送料
    ESTIMATED_TAX: 30,        // AD列: 想定関税
    CONDITION: 31,            // AE列: 状態
    BASE_SHIPPING: 32,        // AF列: 基本送料
    DDU_ADJUSTED_PRICE: 33,   // AG列: DDU調整後価格

    ACTUAL_TAX: 34,           // AH列: 実際の関税額

    // AT列: チェック
    DUPLICATE_CHECK: 46,      // AT列: 重複チェック

    // AU列: 使用プロンプト（翻訳時に自動記録）
    USED_PROMPT: 47,         // AU列: 使用プロンプトID
    // AV列: 交通整理バックアップ
    JP_DESC_BACKUP: 48,      // AV列: 商品説明バックアップ
    EN_DESC_SANITIZED: 49,   // AW列: 交通整理英語版
    DDP_MODE: 50,            // AX列: DDP/DDUフラグ (タグ別関税モード)
    TAXFREE_FLAG: 51         // AY列: 免除DDP補助フラグ ("TF_<帯>"=DDP_TF_<帯>タグ×EP×中古の免除行)
  },

  // 交通整理: カテゴリ判定は IS_TAG_TO_CATEGORY（Config_IS.gs）に統合済み

  // 料金・見積
  RATES: {
    PLATFORMS: {
      openai: {
        models: {
          'gpt-6-luna':  { input: 0.0001, output: 0.0005 },   // 2026-12-15 追加（1000トークンあたりUSD）
          'gpt-5-nano':  { combined: 0.0003 },
          'gpt-5-mini':  { combined: 0.0006 },
          'gpt-4o-mini': { combined: 0.0006 },
          'gpt-4o':      { combined: 0.015  },
          'gpt-4-turbo': { combined: 0.03   }
        }
      },
      claude: {
        models: {
          'claude-haiku-5-5':          { input: 0.0001, output: 0.0005 },   // 2026-12-15 追加（1000トークンあたりUSD）
          'claude-sonnet-5-5':         { input: 0.002,  output: 0.01   },
          'claude-opus-5-5':           { input: 0.004,  output: 0.02   },
          'claude-3-haiku-20240307':   { combined: 0.0015 },
          'claude-3-sonnet-20240229':  { combined: 0.015  },
          'claude-3-opus-20240229':    { combined: 0.075  }
        }
      },
      gemini: {
        models: {
          'gemini-3.5-flash-lite': { input: 0.0003,  output: 0.0025  },   // 2026-12-15 追加（1000トークンあたりUSD）
          'gemini-3.8-flash':      { input: 0.00075, output: 0.00375 },   // 2027-01-01 から input 0.0015 / output 0.0075 に値上げ予定
          'gemini-1.5-flash': { combined: 0.0008 },
          'gemini-1.5-pro':   { combined: 0.0035 },
          'gemini-pro':       { combined: 0.005  }
        }
      }
    }
  },

  PRICE_DISPLAY_MODE: {
    DEFAULT_MODE: 'NORMAL',
    MODES: {
      NORMAL: 'NORMAL',
      TAX_INCLUDED: 'TAX_INCLUDED'
    }
  },

  SHIPPING_METHODS: {
    EP:  { name: 'ePacket',        group: 'Economy', weightLimit: 2000, sizeLimit: 90,   calcType: 'actual'     },
    CE:  { name: 'Cpass-Economy',  group: 'Economy', weightLimit: 68000, sizeLimit: 0,   calcType: 'volumetric' },
    EMS: { name: 'EMS',            group: 'Express', weightLimit: 30000, sizeLimit: 1500, calcType: 'actual'     },
    CF:  { name: 'Cpass-FedEx',    group: 'Express', weightLimit: 68000, sizeLimit: 0,   calcType: 'volumetric' },
    CD:  { name: 'Cpass-DHL',      group: 'Express', weightLimit: 68000, sizeLimit: 0,   calcType: 'volumetric' },
    EL:  { name: 'eLogistics',     group: 'Express', weightLimit: 68000, sizeLimit: 0,   calcType: 'volumetric' },
    AM:  { name: 'Airmail',        group: 'Economy', weightLimit: 2000, sizeLimit: 0,   calcType: 'actual' }
  },

  SHIPPING_METHOD_OPTIONS: {
    lowPrice: {
      'EP': {
        name: 'ePacket',
        displayName: 'eパケット（重量・サイズ制限あり）',
        weightLimit: 2000,
        sizeLimit: 90
      },
      'CE': {
        name: 'Cpass-Economy',
        displayName: 'Cpass Economy（重量制限なし）',
        weightLimit: null,
        sizeLimit: null
      },
      'NONE': {
        name: 'なし',
        displayName: 'なし（高価格配送のみ使用）',
        weightLimit: null,
        sizeLimit: null
      }
    },
    highPrice: {
      'CF': {
        name: 'Cpass-FedEx',
        displayName: 'Cpass FedEx（燃油・割引・追加料金あり）',
        weightLimit: 68000
      },
      'CD': {
        name: 'Cpass-DHL',
        displayName: 'Cpass DHL（燃油・割引・追加料金あり）',
        weightLimit: 68000
      },
      'EL': {
        name: 'eLogistics',
        displayName: 'eLogistics（追加料金なし）',
        weightLimit: 68000
      }
    }
  },

  SHIPPING_RATE_COLUMNS: {
    EP: 3, CE: 4, EMS: 5, CF: 6, CD: 7, EL: 8
  },

  CONDITION_OPTIONS: ["新品", "中古", "エラー"],

  EBAY_CATEGORIES: [
    "Cell Phones & Smartphones", "Video Games", "Video Game Consoles", "Cameras & Photo",
    "Computer Components", "Consumer Electronics", "Audio Equipment", "Clothing", "Shoes",
    "Handbags & Purses", "Jewelry", "Watches", "Fashion Accessories", "Home Decor",
    "Kitchen & Dining", "Garden & Outdoor", "Tools & Hardware", "Action Figures",
    "Trading Cards", "Model Kits", "Other Toys", "Sports Equipment", "Outdoor Gear",
    "Fitness Equipment", "Books", "Movies & TV", "Music", "Video Games Software",
    "Skincare", "Makeup", "Health Supplements", "Office Supplies", "Industrial Equipment",
    "Car Parts", "Motorcycle Parts", "String Instruments", "Electronic Instruments",
    "Other Instruments", "Collectibles", "Antiques", "Art", "Other"
  ],

  SHIPPING_POLICY_CATEGORIES: {
    'Video Games': { limit: 20, display: 'Video Games (上限$20)' },
    'Video Game Consoles': { limit: 50, display: 'Video Game Consoles (上限$50)' },
    'Video Game Accessories': { limit: 25, display: 'Video Game Accessories (上限$25)' },
    'Books': { limit: 20, display: 'Books (上限$20)' },
    'Movies & TV': { limit: 20, display: 'Movies & TV (上限$20)' },
    'Music': { limit: 25, display: 'Music (上限$25)' },
    'Other': { limit: null, display: 'その他（上限なし）' }
  },

  DDU_PRICE_ADJUSTMENT: {
    DEFAULT_ENABLED: false,
    DEFAULT_THRESHOLD: 500,
    DEFAULT_ADJUSTMENT: 200,
    HIGHLIGHT_COLOR: '#ffe0b3'
  },

  // タグ別送料管理
  TAG_SHIPPING: {
    SHEET_NAME: 'TagShipping',
    HEADERS: ['タグ名', 'EP送料', 'CE送料', 'CF/CD送料', '参考eBay ID', 'SKU略称',
              'テンプレート名', '送料上限カテゴリ', '利益率', '広告費率', '手数料率',
              '低価格配送', '高価格配送', '送料切替基準', '想定関税閾値', '商品状態',
              '翻訳プロンプト', 'DDP/DDU設定', '利益方法', '送料方法'],
    TAG_LIST_START_COL: 23,
    METHOD_VALUES: Object.freeze({
      PROFIT_RATE:    'タグ別利益率',
      PROFIT_AMOUNT:  '利益額（Profit_Amounts参照）',
      SHIPPING_TAG:   'タグ別送料',
      SHIPPING_FIXED: '固定金額（Profit_Amounts参照）'
    }),
    HEADER_BG_COLOR: '#4285F4',
    HEADER_FONT_COLOR: '#FFFFFF'
  }
};

// 交通整理キーワードカテゴリ（レガシー互換・拡張用）
// 既存コードを壊さないよう、存在すれば拡張、なければ新規作成のみ行う
if (typeof SANITIZE_CATEGORIES === 'undefined') {
  var SANITIZE_CATEGORIES = {};
}

// 既存のcard定義の直後に追加する想定の拡張（存在しなくても追加のみ）
// game: ゲーム機本体関連
SANITIZE_CATEGORIES.game = {
  keywords: ['ゲーム機', 'ゲーム本体', 'コンソール', 'ファミコン', 'スーファミ',
    'ゲームボーイ', 'プレステ', 'PlayStation', 'PS5', 'PS4', 'PS3', 'PS2', 'PS1',
    'Switch', 'Wii', 'Xbox', 'ドリームキャスト', 'サターン', 'メガドライブ',
    'PCエンジン', 'ネオジオ', 'ゲームキューブ', 'Nintendo 64', 'N64',
    'DS', '3DS', 'PSP', 'PSVita', 'Steam Deck']
};

// reel: 釣り用リール
SANITIZE_CATEGORIES.reel = {
  keywords: ['リール', 'スピニングリール', 'ベイトリール', 'フライリール',
    '釣り', 'フィッシング', '両軸リール', '電動リール']
};

// lure: ルアー・釣具
SANITIZE_CATEGORIES.lure = {
  keywords: ['ルアー', 'ミノー', 'クランクベイト', 'ワーム', 'メタルジグ',
    'エギ', 'スプーン', 'ジグ', 'トップウォーター', 'ソフトベイト',
    'スピナーベイト', 'バイブレーション', 'フロッグ', 'タックル']
};

/*━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  プロンプト⇔タグ マッピング（翻訳プロンプト自動選択用）
  キー: GPT_PromptsシートのA列プロンプトID
  値:   D列タグとの完全一致候補リスト
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━*/
var PROMPT_TAG_MAPPING = {
  '時計用': ['時計','腕時計','ウォッチ','懐中時計','置き時計','時計パーツ','ウォッチパーツ','時計部品'],
  'カメラ': ['カメラ','デジカメ','一眼レフ','ミラーレス','レンズ'],
  'リール': ['リール', '電動リール', 'スピニングリール', 'ベイトリール', '両軸リール', 'フライリール', 'フィッシングリール'],
  '釣竿': ['釣竿','ロッド','竿', 'ジギングロッド', 'エギングロッド', 'テンカラ', 'シーバスロッド', 'アユロッド', '渓流竿'],
  '釣具汎用': ['ルアー','ルアーミノー','ルアークランクベイト','ルアーワーム','ルアーメタルジグ','ルアーエギ','ルアースプーン','ルアージグ','ルアートップウォーター','ルアーソフトベイト','ルアースピナーベイト','ルアーバイブレーション','ルアーフロッグ','ルアータックル'],
  'ゴルフ': ['ゴルフ','ゴルフクラブ','ゴルフヘッド','ドライバー','アイアン','パター','ウェッジ'],
  'ジュエリー': ['ネックレス','リング','指輪','リング・指輪','ペンダント','チェーン','ブレスレット','バングル','ピアス','イヤリング','ピアス・イヤリング','ブローチ','カフリンクス','カフリンク','カフスボタン','チャーム','ペンダントトップ'],
  'ポケカ': ['ポケカ','ポケモンカード'],
  'MTG': ['MTG','マジックザギャザリング'],
  'ベースボールカード': ['ベースボールカード','野球カード','BBM'],
  '大相撲カード': ['大相撲カード'],
  '遊戯王': ['遊戯王'],
  'ワンピースカード': ['ワンピースカード'],
  'ドラゴンボールカード': ['ドラゴンボールカード'],
  'ヴァイスシュヴァルツ': ['ヴァイスシュヴァルツ'],
  'デジモンカード': ['デジモン','デジモンカード'],
  'ガンダムカード': ['ガンダムカード','ガンダムウォー','アーセナルベース','ガンダムクロスウォー','カードダス'],
  'トレカ汎用': ['ヴァンガード','デュエマ','デュエルマスターズ','バトスピ','バトルスピリッツ','トレカ','カード','トレーディングカード','PSA','BGS','CGC','SGC'],
  'ゲーム用': ['ゲーム','ゲームソフト','テレビゲーム','ゲームソフトPS5','ゲームソフトPS4','ゲームソフトPS3','ゲームソフトPS2','ゲームソフトSwitch','ゲームソフトXbox','ゲームソフトファミコン','ゲームソフトスーファミ','ゲームソフトゲームボーイ','ゲームソフトNintendo','ゲームソフトPlayStation'],
  'ゲーム機': ['ゲーム機','ゲーム本体','コンソール','プレステ','PS1','Wii','ドリームキャスト','サターン','メガドライブ','PCエンジン','ネオジオ','ゲームキューブ','Nintendo 64','N64','DS','3DS','PSP','PSVita','Steam Deck','ゲーム機PS5','ゲーム機PS4','ゲーム機PS3','ゲーム機PS2','ゲーム機Switch','ゲーム機Xbox','ゲーム機ファミコン','ゲーム機スーファミ','ゲーム機ゲームボーイ','ゲーム機Nintendo','ゲーム機PlayStation','コントローラー','ジョイスティック','メモリーカード','ゲーム周辺機器','アーケードスティック','ゲームパッド','AVケーブル','HDMIケーブル'],
  'コレクティブル': ['アンティーク','ヴィンテージ','骨董品','コレクティブル','昭和レトロ','レトロ','当時物','ブリキ','ソフビ','ノベルティ','非売品','デッドストック','景品','ピンバッジ','ミリタリー','鉄道グッズ','記念品','紙もの','けん玉','ケンダマ','剣玉','独楽','コマ','こま'],
  'フィギュア': ['フィギュア','アクションフィギュア','ドール','ぬいぐるみ','人形','テディベア','プーリップ','ブライス','ドルフィー','BJD','バービー','リカちゃん','ベアブリック','シュタイフ','ジェリーキャット','スクイッシュマロ','モンチッチ','スタチュー'],
  'アニメ': ['アニメ','アニメグッズ','アクスタ','缶バッジ','タペストリー','クリアファイル','色紙','ラバスト','ポスター','セル画','原画','ブロマイド','キーホルダー'],
  '漫画': ['漫画','マンガ','コミック','単行本','文庫本','全巻セット','初版','同人誌','画集'],
  'スニーカー': ['スニーカー'],
  'ドレスシューズ': ['靴','シューズ','ブーツ','サンダル','パンプス','ローファー'],
  'アパレル・ブランド品': ['衣類','服','トップス','ボトムス','ジャケット','コート','ドレス','スカート','パンツ','帽子','キャップ','ハット','ビーニー','バケットハット','スナップバック','ベースボールキャップ','トラッカーハット','ニット帽','ベレー帽','フェドーラ','パナマハット','キャスケット','ハンチング','ダッドハット','サンバイザー','スカーフ','マフラー','ストール','ショール','バンダナ','スヌード','ネックウォーマー','ベルト','レザーベルト','メッシュベルト','ベルトバックル','バックル','ネクタイ','蝶ネクタイ','ボウタイ','アスコットタイ','ネクタイピン','タイピン','タイバー','スカーフリング','ハンカチ','ポケットチーフ','タオルハンカチ','ヘアアクセサリー','バレッタ','かんざし','髪飾り'],
  'レザーグッズ': ['バッグ','ハンドバッグ','ショルダーバッグ','トートバッグ','リュック','ボストンバッグ','クラッチバッグ','財布','長財布','二つ折り財布','三つ折り財布','ミニ財布','コインケース','カードケース','キーケース','パスケース','マネークリップ','札入れ','がま口','手帳カバー','キーリング','チャームキーホルダー'],
  'オーディオ・家電': ['オーディオ','家電','ヘッドホン','イヤホン','スピーカー','電子機器','オーディオアンプ','AVアンプ','レシーバー','レコードプレーヤー','カセットデッキ','ウォークマン','DAP','ポータブルプレーヤー','炊飯器','掃除機','ドライヤー','美顔器','電気ケトル','空気清浄機','プロジェクター','ラジオ'],
  '楽器': ['楽器','バイオリン','フルート','サックス','トランペット','ドラム','ハーモニカ','キーボード','シンセサイザー','シンセ','電子ピアノ','ワークステーション','サンプラー','ドラムマシン','グルーヴボックス','DJコントローラー','ターンテーブル','ミキサー','CDJ','管楽器','スネア','シンバル','パーカッション','クラリネット','トロンボーン','チェロ','ビオラ','コントラバス','ウッドベース'],
  '楽器_ギター': ['ギター','エレキギター','アコースティックギター','クラシックギター','ベース','エレキベース','ウクレレ'],
  '楽器_アンプ': ['アンプ','ギターアンプ','ベースアンプ','チューブアンプ','エフェクター','ストンプボックス','マルチエフェクター','ペダル','オーバードライブ','ディストーション','ファズ','ディレイ','リバーブ','コーラス','コンプレッサー','ワウ','ルーパー','ブースター'],
  'RC・模型': ['ラジコン','RC','模型','プラモデル','ミニ四駆','鉄道模型','モデルカー','スケールモデル','戦車','戦闘機'],
  'メカプラモ': ['ガンプラ','HGUC','MG','RG','PG','SD','BB戦士','プレバン','ゾイド','フレームアームズ','メカプラモ','ロボットプラモ'],
  'レコード': ['レコード','LP','EP','CD','カセット'],
  'サングラス': ['サングラス','メガネ','眼鏡'],
  '万年筆・筆記具': ['万年筆','ボールペン','ペン','シャープペンシル','筆記具','メカニカルペンシル'],
  'テニス': ['テニス','テニスラケット','ラケット'],
  '野球': ['野球','グローブ','グラブ','バット','ミット'],
  'スポーツウェア': ['ユニフォーム','ジャージ','トレーニングウェア','ゴルフウェア','スキーウェア','水着'],
  '着物': ['着物','和装','振袖','留袖','訪問着','浴衣','帯','袴','小紋','紬','付下げ','羽織','色無地','反物','草履','下駄','名古屋帯','袋帯','半幅帯'],
  '日本刀': ['日本刀','刀','脇差','短刀','太刀','刀装具','鍔','目貫','拵え','縁頭','小柄','笄'],
  '陶磁器': ['陶磁器','陶器','磁器','焼物','香炉','花瓶','壺','茶碗','有田焼','伊万里','古伊万里','九谷焼','備前焼','萩焼','信楽焼','瀬戸焼','美濃焼','唐津焼','京焼','清水焼','織部','志野','薩摩焼','陶器急須'],
  '茶道具': ['茶道具','茶入','棗','茶杓','水指','建水','風炉','釜','蓋置','香合','花入','茶筅','柄杓','菓子器','炉縁'],
  '鉄瓶': ['鉄瓶','南部鉄器','銀瓶','銅瓶','茶釜','鉄瓶急須'],
  '仏教美術': ['仏像','仏具','仏教美術','神具','木彫','銅像','観音','如来','数珠','木魚'],
  '盆栽': ['盆栽','盆栽鉢','盆器','水石','盆栽道具','盆栽ハサミ','飾台','卓','水盤'],
  '包丁': ['包丁','出刃包丁','刺身包丁','柳刃包丁','三徳包丁','牛刀','菜切包丁','ペティナイフ','和包丁','薄刃包丁'],
  'アート': ['絵画','油絵','水彩画','日本画','水墨画','墨絵','アクリル画','パステル画'],
  '掛軸': ['掛軸','掛け軸','床掛け'],
  '版画': ['浮世絵','版画','木版画','リトグラフ','シルクスクリーン','エッチング','銅版画','新版画','創作版画'],
  'パイプ・喫煙具': ['パイプ','喫煙パイプ','煙管','キセル','パイプ・喫煙具'],
  'テーブルウェア': ['皿','プレート','食器','カップ','グラス','ワイングラス','クリスタル','カトラリー','スプーン','フォーク','切子','ボウル','マグカップ','ティーカップ','ソーサー','ティーポット','鉢','ガラス細工','江戸切子','薩摩切子','デキャンタ','ペーパーウェイト','銀食器','シルバーカトラリー'],
  '和楽器': ['三味線','尺八','琴','太鼓','和太鼓','篠笛','琵琶','鼓','和楽器','雅楽'],
  '切手・コイン': ['切手','記念切手','普通切手','コイン','古銭','硬貨','紙幣','メダル'],
  '石鹸': ['石鹸','せっけん','ソープ','石けん'],
  '日本人形': ['こけし','日本人形','博多人形','市松人形','雛人形','五月人形','木目込み人形','御所人形','伏見人形','からくり人形','土人形','文楽人形','だるま','達磨','ダルマ','招き猫','まねきねこ','招福猫'],
  'スノーグローブ': ['スノードーム','ガラスドーム','スノーグローブ','ウォータードーム'],
  '書籍・雑誌': ['書籍','雑誌','小説','写真集','フォトブック','アートブック','図録','MOOK','ムック','専門誌','文庫','新書','絵本','洋書'],
  '一般商品・汎用': ['ジュエリーボックス','時計ケース','ウォッチボックス','宝石箱','アクセサリーケース','コレクションケース','ディスプレイケース','ベビー','ベビーシューズ','ラトル','ベビー用品','ガラガラ','櫛','くし','コーム','つげ櫛','ヘアコーム'],
  'ボードゲーム': ['将棋','将棋セット','将棋盤','将棋駒','麻雀','麻雀セット','麻雀牌','マージャン','囲碁','囲碁セット','碁盤','碁石','いご','ボードゲーム','卓上ゲーム','アナログゲーム','テーブルゲーム','チェス','バックギャモン','オセロ','リバーシ','ダーツ'],
  'パソコン周辺機器': ['パソコン周辺機器'],
  'パソコン本体': ['パソコン本体'],
  '電子辞書': ['電子辞書'],
  '関数電卓': ['関数電卓'],
  '手工具': ['手工具','カンナ','かんな','鉋','のみ','ノミ','鑿','コテ','こて','鏝','玄能','げんのう','ゲンノウ','鋸','のこぎり','ノコギリ','スパナ','墨壺','すみつぼ','スミツボ','曲尺','かねじゃく','さしがね','プライヤー','ノギス','ヤスリ','やすり','鑢','砥石','といし','トイシ'],
  '電動工具': ['電動工具','インパクト','ドリル','丸ノコ']
};

/*━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  設定の取得
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━*/
function getSettings() {
  // すべての永続設定はDocumentPropertiesから取得（スプレッドシートに紐づく、ライブラリ更新で消えない）
  var docProps = PropertiesService.getDocumentProperties();
  var platform = docProps.getProperty('AI_PLATFORM') || 'openai';
  var model = normalizeModelByPlatform_(platform, docProps.getProperty('AI_MODEL'));
  var apiKey = (platform==='openai') ? docProps.getProperty('OPENAI_API_KEY') :
               (platform==='claude') ? docProps.getProperty('CLAUDE_API_KEY') :
               (platform==='gemini') ? docProps.getProperty('GEMINI_API_KEY') : '';

  // V5ルートは設定1種類のため、タグ自動判定は保存値に関わらず常に全ON扱い
  var v5AllOn = false;
  try {
    var wsName = docProps.getProperty('SHEET_NAME');
    var ws = wsName ? SpreadsheetApp.getActiveSpreadsheet().getSheetByName(wsName) : null;
    v5AllOn = isV5WorkSheet_(ws);
  } catch (e) {
    v5AllOn = false;
  }

  var settings = {
    platform: platform,
    model: model,
    apiKey: apiKey,
    sheetName: docProps.getProperty('SHEET_NAME'),
    profitCalculationMethod: docProps.getProperty('PROFIT_CALC_METHOD'),
    promptId: docProps.getProperty('PROMPT_ID') || 'EBAY_FULL_LISTING_PROMPT',
    shippingThreshold: parseFloat(docProps.getProperty('SHIPPING_THRESHOLD')) || 5500,
    shippingCalculationMethod: docProps.getProperty('SHIPPING_CALC_METHOD') || 'TABLE',
    lowPriceShippingMethod: docProps.getProperty('LOW_PRICE_SHIPPING_METHOD') || 'NONE',
    highPriceShippingMethod: docProps.getProperty('HIGH_PRICE_SHIPPING_METHOD') || 'CF',

    // DDU設定
    dduAdjustmentEnabled: docProps.getProperty('DDU_ADJUSTMENT_ENABLED') === 'true',
    dduThreshold: parseFloat(docProps.getProperty('DDU_THRESHOLD')) || CONFIG.DDU_PRICE_ADJUSTMENT.DEFAULT_THRESHOLD,
    dduAdjustmentAmount: parseFloat(docProps.getProperty('DDU_ADJUSTMENT_AMOUNT')) || CONFIG.DDU_PRICE_ADJUSTMENT.DEFAULT_ADJUSTMENT,

    priceDisplayMode: docProps.getProperty('PRICE_DISPLAY_MODE') || 'NORMAL',

    duplicateCheckEnabled: docProps.getProperty('DUPLICATE_CHECK_ENABLED') === 'true',

    // タグ自動判定（V5ルートは常に全ON）
    tagOverridePrompt: v5AllOn || docProps.getProperty('TAG_OVERRIDE_PROMPT') === 'true',
    tagOverrideTemplate: v5AllOn || docProps.getProperty('TAG_OVERRIDE_TEMPLATE') === 'true',
    tagOverrideShippingCategory: v5AllOn || docProps.getProperty('TAG_OVERRIDE_SHIPPING_CATEGORY') === 'true',
    tagOverrideProfitRate: v5AllOn || docProps.getProperty('TAG_OVERRIDE_PROFIT_RATE') === 'true',
    tagOverrideAdRate: v5AllOn || docProps.getProperty('TAG_OVERRIDE_AD_RATE') === 'true',
    tagOverrideFeeRate: v5AllOn || docProps.getProperty('TAG_OVERRIDE_FEE_RATE') === 'true',
    tagOverrideShipping: v5AllOn || docProps.getProperty('TAG_OVERRIDE_SHIPPING') === 'true',
    tagOverrideLowShipping: v5AllOn || docProps.getProperty('TAG_OVERRIDE_LOW_SHIPPING') === 'true',
    tagOverrideHighShipping: v5AllOn || docProps.getProperty('TAG_OVERRIDE_HIGH_SHIPPING') === 'true',
    tagOverrideThreshold: v5AllOn || docProps.getProperty('TAG_OVERRIDE_THRESHOLD') === 'true',
    tagOverrideCondition: v5AllOn || docProps.getProperty('TAG_OVERRIDE_CONDITION') === 'true',
    tagOverrideDdpMode: v5AllOn || docProps.getProperty('TAG_OVERRIDE_DDP_MODE') === 'true'
  };

  var missing = [];
  if (!settings.platform) missing.push('AIプラットフォーム');
  if (!settings.model) missing.push('AIモデル');
  if (!settings.sheetName) missing.push('作業シート名');
  if (!settings.profitCalculationMethod) missing.push('利益計算方法');
  if (!settings.promptId) missing.push('プロンプトID');
  if (isNaN(settings.shippingThreshold)) missing.push('送料計算切替基準金額');
  if (!settings.shippingCalculationMethod) missing.push('送料計算方法');
  if (!settings.lowPriceShippingMethod) missing.push('低価格商品配送方法');
  if (!settings.highPriceShippingMethod) missing.push('高価格商品配送方法');

  if (missing.length > 0) {
    showAlert('設定不足:\n\n• ' + missing.join('\n• ') + '\n\n「初期設定」を実行してください。',"error");
    return null;
  }
  return settings;
}

function apiKeyMissingMessage_() {
  return 'APIキーが未設定です。AI機能を使うには「設定メニュー →（いつでも変更可）初期設定」でAPIキーを入力してください。価格計算やテンプレートなど他の機能はAPIキー無しで使えます。翻訳のサイドパネル(🌐 eBay 翻訳 (AI))は専用のAPIキーを使います。';
}

/*━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  価格表示モード管理
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━*/
function getPriceDisplayMode() {
  var docProps = PropertiesService.getDocumentProperties();
  var mode = docProps.getProperty('PRICE_DISPLAY_MODE');
  return (mode === 'TAX_INCLUDED') ? 'TAX_INCLUDED' : 'NORMAL';
}

function setPriceDisplayMode(mode, showMessage) {
  var docProps = PropertiesService.getDocumentProperties();
  var validMode = (mode === 'TAX_INCLUDED') ? 'TAX_INCLUDED' : 'NORMAL';
  docProps.setProperty('PRICE_DISPLAY_MODE', validMode);

  if (showMessage === true) {
    var modeNames = {
      'NORMAL': '販売価格（通常）',
      'TAX_INCLUDED': '関税込み価格'
    };

    showAlert('価格表示モードを「' + modeNames[validMode] + '」に設定しました。', 'success');
  }
}

/**
 * 出品用シートの価格式を価格表示モードに応じて更新
 * @param {string} workSheetName - 作業シート名
 * @param {string} priceDisplayMode - 価格表示モード ('NORMAL' or 'TAX_INCLUDED')
 */
function updateListingSheetPriceFormula(workSheetName, priceDisplayMode) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var listingSheet = ss.getSheetByName('出品用シート');

    if (!listingSheet) {
      console.log('出品用シートが見つかりません。価格式の更新をスキップします。');
      return;
    }

    var formula;
    var ws = workSheetName;
    if (priceDisplayMode === 'TAX_INCLUDED') {
      // グローバルDDP(関税込み)モード → AG手動上書き > S列(全行)
      formula = '={"出品価格";ARRAYFORMULA(IF(\'' + ws + '\'!R5:R="","",' +
        'IF((NOT(ISBLANK(\'' + ws + '\'!AG5:AG)))*(ISNUMBER(\'' + ws + '\'!AG5:AG)),\'' + ws + '\'!AG5:AG,\'' + ws + '\'!S5:S)))}';
    } else {
      // NORMAL(DDU)モード → AG手動上書き > AX="DDP"ならS列 > R列 (per-row切替)
      formula = '={"出品価格";ARRAYFORMULA(IF(\'' + ws + '\'!R5:R="","",' +
        'IF((NOT(ISBLANK(\'' + ws + '\'!AG5:AG)))*(ISNUMBER(\'' + ws + '\'!AG5:AG)),\'' + ws + '\'!AG5:AG,' +
        'IF(UPPER(TRIM(\'' + ws + '\'!AX5:AX))="DDP",\'' + ws + '\'!S5:S,\'' + ws + '\'!R5:R))))}';
    }

    listingSheet.getRange('H2').setFormula(formula);
    console.log('出品用シートの価格式を更新しました: ' + (priceDisplayMode === 'TAX_INCLUDED' ? 'DDP' : 'DDU') + 'モード');

  } catch (e) {
    console.error('出品用シート価格式更新エラー: ' + e.message);
  }
}

/*━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  価格セルのハイライト設定
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━*/
function setPriceCellHighlight(sheet, row) {
  // ハイライト機能を無効化
  return;
}

/**
 * 免除DDPのR列値(大文字化・trim済み想定)から4桁帯を返す。該当しなければ null
 * 例: 'DDP_TF_0500' → '0500'
 * @private
 */
function parseTaxfreeTagMode_(v) {
  var m = /^DDP_TF_(\d{4})$/.exec(String(v || '').trim().toUpperCase());
  return m ? m[1] : null;
}

/**
 * 免除DDPポリシー名から4桁帯を返す。該当しなければ null
 * 例: 'xxx_eco_used_taxfree_0500' → '0500'
 * @private
 */
function parseTaxfreePolicyName_(name) {
  var m = /eco_used_taxfree_(\d{4})$/.exec(String(name || '').trim());
  return m ? m[1] : null;
}

/**
 * 渡された式が、免除DDP用にこのライブラリが生成したAY列の式か判定する（目印: "TF_"&RIGHT(...)）。
 * ゲート偽時のクリア対象を自分の式だけに限定するために使う
 * @private
 */
function isTaxfreeFlagFormula_(formula) {
  return String(formula || '').indexOf('"' + CONFIG.TAXFREE_POLICY.FLAG_PREFIX + '"&RIGHT(') !== -1;
}


/**
 * 2026-12-15 追加: 終了したAIモデル名を後継モデルへ読み替える。
 * 保存値（AI_MODEL）は書き換えず、使う時だけ読み替える。
 * 2026-12-16: GPT-5 系（5.1/5.4/5.5/mini/nano/pro/chat 等）はすべて GPT-6 へ読み替える（素通りしない）。
 * 後継は各社の公式ドキュメントの推奨に従う（OpenAI: Deprecations / Anthropic: Models・Deprecations / Google: Gemini API models）。
 */
function normalizeOpenAIModel_(model) {
  var m = String(model || '').trim();
  if (!m) return 'gpt-6-luna';
  var key = m.toLowerCase();
  if (/^gpt-5-nano/.test(key)) return 'gpt-6-luna';
  if (/^gpt-5-mini/.test(key)) return 'gpt-6.1-terra';
  if (/^gpt-4o-mini/.test(key)) return 'gpt-6-luna';
  if (/^gpt-4o/.test(key)) return 'gpt-6-luna';
  if (/^gpt-4\.1/.test(key)) return 'gpt-6-luna';
  if (key === 'gpt-5' || /^gpt-5-\d{4}-\d{2}-\d{2}$/.test(key)) return 'gpt-6.2-sol';
  if (/^gpt-5-pro/.test(key)) return 'gpt-6.2-sol';
  if (/^gpt-5/.test(key)) return 'gpt-6-luna'; // 2026-12-16: 終了予定の有無に関係なく GPT-5 系は全部 GPT-6 へ（本人の方針）
  return m;
}

function normalizeClaudeModel_(model) {
  var m = String(model || '').trim();
  if (!m) return 'claude-haiku-5-5';
  var key = m.toLowerCase();
  if (/^claude-(3|2|instant)/.test(key)) {
    if (key.indexOf('opus') !== -1) return 'claude-opus-5-5';
    if (key.indexOf('sonnet') !== -1) return 'claude-sonnet-5-5';
    return 'claude-haiku-5-5';
  }
  return m;
}

function normalizeGeminiModel_(model) {
  var m = String(model || '').trim();
  if (!m) return 'gemini-3.5-flash-lite';
  var key = m.toLowerCase();
  if (/^gemini-1\.5-flash/.test(key)) return 'gemini-3.5-flash-lite';
  if (/^gemini-1\.0/.test(key) || /^gemini-pro/.test(key) || /^gemini-1\.5-pro/.test(key)) return 'gemini-3.8-flash';
  return m;
}

/** プラットフォーム別に読み替える（platform: openai / claude / gemini）。空の保存値は各社の既定モデルになる */
function normalizeModelByPlatform_(platform, model) {
  if (platform === 'claude') return normalizeClaudeModel_(model);
  if (platform === 'gemini') return normalizeGeminiModel_(model);
  return normalizeOpenAIModel_(model);
}

/** Claude Messages API の応答から type==='text' のブロックだけを連結して返す（thinking ブロックは読み飛ばす） */
function extractClaudeText_(data) {
  var out = '';
  var blocks = (data && data.content) || [];
  for (var i = 0; i < blocks.length; i++) {
    var b = blocks[i];
    if (b && b.type === 'text' && typeof b.text === 'string') out += b.text;
  }
  return out;
}

/** Gemini generateContent の応答から text パートだけを連結して返す（thought: true のパートは読み飛ばす） */
function extractGeminiText_(data) {
  var out = '';
  var cand = data && data.candidates && data.candidates[0];
  var parts = (cand && cand.content && cand.content.parts) || [];
  for (var i = 0; i < parts.length; i++) {
    var p = parts[i];
    if (p && !p.thought && typeof p.text === 'string') out += p.text;
  }
  return out;
}
