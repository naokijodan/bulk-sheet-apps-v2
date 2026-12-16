/******************************************************
 * AI.gs - AI API呼び出し関連
 * - プロンプト生成・応答解析
 * - トークンコスト計算
 * - AI API呼び出し (OpenAI, Claude, Gemini)
 * - 並列・リトライ処理
 ******************************************************/

function createAIPrompt(fullText, promptId) {
  // promptIdが指定されていない場合は、DocumentPropertiesから取得（後方互換性）
  if (!promptId) {
    var docProps = PropertiesService.getDocumentProperties();
    promptId = docProps.getProperty('PROMPT_ID') || 'EBAY_FULL_LISTING_PROMPT';
  }

  var tmpl = getPromptContent(promptId);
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

    // プロンプトの末尾に追加する方法に変更
    tmpl = tmpl + additionalInstructions;
  }

  // カメラ関連キーワード検出時にカメラ用翻訳補足を動的注入
  var cameraKeywords = ['カメラ', 'デジカメ', '一眼レフ', 'ミラーレス', 'レンズ',
    'Canon', 'Nikon', 'Sony', 'Fujifilm', 'Olympus', 'Pentax', 'Leica', 'Contax',
    'Mamiya', 'Hasselblad', 'Bronica', 'Minolta', 'Ricoh', 'Yashica', 'Kodak',
    'Rollei', 'Voigtlander', 'Panasonic', 'LUMIX', 'GoPro', 'DJI'];
  var fullTextLower = fullText.toLowerCase();
  var isCamera = false;
  for (var ci = 0; ci < cameraKeywords.length; ci++) {
    if (fullTextLower.indexOf(cameraKeywords[ci].toLowerCase()) !== -1) {
      isCamera = true;
      break;
    }
  }
  if (isCamera && tmpl.indexOf('CAMERA TRANSLATION') === -1) {
    var cameraTranslationHints = [
      '',
      '### CAMERA TRANSLATION HINTS',
      'This appears to be a camera product. Apply these rules:',
      '- Series names: Canon EOS, PowerShot, IXY, Kiss(=Rebel). Nikon D, Z, FM, FE, F. Sony Alpha, Cyber-shot, RX, NEX. Fujifilm X, GFX, FinePix, Klasse. Olympus OM-D, PEN, OM, μ(Mju). Pentax K, 645, LX, MX. Leica M, R, Q, SL. Contax G, T, RTS, Aria. Mamiya RB67, RZ67, 645, 7. Hasselblad 500, H, X.',
      '- Lens Mount: Canon FD/EF/EF-S/RF, Nikon F/Z, Sony A/E, Micro Four Thirds, Fujifilm X/G, Pentax K/M42/645/67, Leica M/R/L, Minolta SR/MC/MD/A, Contax/Yashica(C/Y), M42.',
      '- Type: Digital SLR, Mirrorless Interchangeable Lens, Compact, Film SLR, Rangefinder, TLR, Medium Format, Point & Shoot, Folding, Action, Instant.',
      '- Battery: Modern digital → Lithium-Ion. Mechanical film (no meter) → N/A. Film SLR with meter → Button Cell or CR123A. Compact film → CR123A/CR2.',
      '- Maximum Resolution: Format as "XX.X MP". 万画素 ÷ 100 = MP.',
      '- Keep model numbers exact (do not translate or modify: EOS 5D Mark IV, FM2, α7III, X-T5, etc.).',
      '- シャッター回数 → "Shutter Count: XXXX". Include in description if available.',
      '- 付属レンズ → Include lens details (focal length, aperture) in description.'
    ].join('\n');
    tmpl = tmpl + cameraTranslationHints;
  }

  // ビデオゲーム関連キーワード検出時に誤訳しやすいタイトル辞書を動的注入
  var gameKeywords = ['ゲーム', 'ゲームソフト', 'テレビゲーム', 'Switch', 'PS5', 'PS4', 'PS3', 'PS2',
    'Xbox', 'ファミコン', 'スーファミ', 'ゲームボーイ', 'Nintendo', 'PlayStation',
    'バイオハザード', 'ロックマン', '逆転裁判', '悪魔城', '龍が如く'];
  var isGame = false;
  for (var gi = 0; gi < gameKeywords.length; gi++) {
    if (fullTextLower.indexOf(gameKeywords[gi].toLowerCase()) !== -1) {
      isGame = true;
      break;
    }
  }
  if (isGame && tmpl.indexOf('GAME TITLE TRANSLATION') === -1) {
    var gameTranslationHints = [
      '',
      '### GAME TITLE TRANSLATION HINTS',
      'This appears to be a video game product. These Japanese game titles have DIFFERENT English names:',
      '- バイオハザード = Resident Evil (NOT "Biohazard")',
      '- ロックマン = Mega Man (NOT "Rockman")',
      '- 逆転裁判 = Ace Attorney / Phoenix Wright: Ace Attorney',
      '- 悪魔城ドラキュラ = Castlevania',
      '- 龍が如く = Yakuza / Like a Dragon',
      '- MOTHER = EarthBound (MOTHER 2 = EarthBound)',
      '- 聖剣伝説 = Mana / Secret of Mana / Trials of Mana',
      '- 幻想水滸伝 = Suikoden',
      '- ロマンシング サガ = Romancing SaGa',
      '- ゼノブレイド = Xenoblade Chronicles',
      '- デビルメイクライ = Devil May Cry',
      '- モンスターハンター = Monster Hunter',
      '- ペルソナ = Persona',
      '- 桃太郎電鉄 = Momotaro Dentetsu (keep Japanese title)',
      '- ときめきメモリアル = Tokimeki Memorial (keep Japanese title)',
      '- パワフルプロ野球 = Power Pro Baseball',
      '- 電車でGO! = Densha de Go!',
      '- グラディウス = Gradius',
      '- ツインビー = TwinBee',
      '- パロディウス = Parodius',
      '- IMPORTANT: Use the ENGLISH title for eBay listings. Keep "NTSC-J" or "Japan Import" in title for region identification.'
    ].join('\n');
    tmpl = tmpl + gameTranslationHints;
  }

  // トレーディングカード関連キーワード検出時にカード用翻訳辞書を動的注入
  // IS_TAG_TO_CATEGORY の Trading Cards タグと同期すること
  var cardKeywords = ['ポケカ', 'ポケモンカード', 'トレカ', 'トレーディングカード',
    '遊戯王', 'MTG', 'マジックザギャザリング', 'デュエマ', 'デュエルマスターズ',
    'ワンピースカード', 'ヴァイスシュヴァルツ', 'ヴァンガード',
    'バトスピ', 'バトルスピリッツ', 'ドラゴンボールカード',
    'BBM', 'ベースボールカード', '野球カード', '大相撲カード',
    'PSA', 'BGS', 'CGC', 'SGC',
    'Pokemon', 'Yu-Gi-Oh', 'Duel Masters', 'Weiss Schwarz'];
  var isCard = false;
  var detectedGame = '';
  for (var ki = 0; ki < cardKeywords.length; ki++) {
    if (fullTextLower.indexOf(cardKeywords[ki].toLowerCase()) !== -1) {
      isCard = true;
      break;
    }
  }
  // 英語形式Baseball Cards入力の検出（BBC prefix対応: 'Sport: Baseball' / 'Category: Baseball Cards'）
  // K列に英語構造化データが入っている場合、Japanese cardキーワードが含まれないためisCardがfalseになる問題を修正
  if (!isCard && (fullTextLower.indexOf('sport: baseball') !== -1 || fullTextLower.indexOf('category: baseball cards') !== -1)) {
    isCard = true;
    detectedGame = 'Baseball';
  }

  if (isCard && tmpl.indexOf('TRADING CARD TRANSLATION') === -1) {
    // ゲーム判定（翻訳辞書の絞り込み用）
    if (fullTextLower.indexOf('ポケモン') !== -1 || fullTextLower.indexOf('ポケカ') !== -1 || fullTextLower.indexOf('pokemon') !== -1) {
      detectedGame = 'Pokemon';
    } else if (fullTextLower.indexOf('遊戯王') !== -1 || fullTextLower.indexOf('yu-gi-oh') !== -1) {
      detectedGame = 'Yu-Gi-Oh';
    } else if (fullTextLower.indexOf('mtg') !== -1 || fullTextLower.indexOf('マジック') !== -1) {
      detectedGame = 'MTG';
    } else if (fullTextLower.indexOf('ワンピース') !== -1 || fullTextLower.indexOf('one piece') !== -1) {
      detectedGame = 'One Piece';
    } else if (fullTextLower.indexOf('bbm') !== -1 || fullTextLower.indexOf('ベースボール') !== -1 || fullTextLower.indexOf('野球') !== -1) {
      detectedGame = 'Baseball';
    } else if (fullTextLower.indexOf('大相撲') !== -1 || fullTextLower.indexOf('力士') !== -1) {
      detectedGame = 'Sumo';
    } else if (fullTextLower.indexOf('デュエマ') !== -1 || fullTextLower.indexOf('デュエルマスターズ') !== -1 || fullTextLower.indexOf('duel masters') !== -1) {
      detectedGame = 'Duel Masters';
    } else if (fullTextLower.indexOf('ヴァイスシュヴァルツ') !== -1 || fullTextLower.indexOf('weiss schwarz') !== -1) {
      detectedGame = 'Weiss Schwarz';
    } else if (fullTextLower.indexOf('ヴァンガード') !== -1 || fullTextLower.indexOf('vanguard') !== -1) {
      detectedGame = 'Vanguard';
    } else if (fullTextLower.indexOf('バトスピ') !== -1 || fullTextLower.indexOf('バトルスピリッツ') !== -1) {
      detectedGame = 'Battle Spirits';
    } else if (fullTextLower.indexOf('ドラゴンボール') !== -1 || fullTextLower.indexOf('dragon ball') !== -1) {
      detectedGame = 'Dragon Ball';
    } else if (fullTextLower.indexOf('デジモン') !== -1 || fullTextLower.indexOf('digimon') !== -1) {
      detectedGame = 'Digimon';
    }

    var cardHints = [
      '',
      '### TRADING CARD TRANSLATION HINTS',
      'This is a trading card product. Apply these rules:',
      '- Translate set names using the official English names from the dictionary below.',
      '- Translate character/Pokemon/monster names using the official English names.',
      '- Keep card numbers exactly as-is (e.g., 201/165, SV2a-123).',
      '- Rarity codes: keep the code as-is (SR, UR, SAR, AR, HR, RR, C, UC).',
      '- Grading: PSA 10 = "GEM MINT", BGS 9.5 = "GEM MINT", keep numeric grade.',
      '- Do NOT translate proper names of cards/characters - use official English names only.',
      ''
    ];

    // ゲーム別辞書をプロンプトに注入（buildCardTranslationDict_はCardPatterns.gsで定義）
    if (detectedGame && typeof buildCardTranslationDict_ === 'function') {
      var dictText = buildCardTranslationDict_(detectedGame);
      if (dictText) {
        cardHints.push('### Translation Dictionary (' + detectedGame + ')');
        cardHints.push(dictText);
      }
    }

    tmpl = tmpl + cardHints.join('\n');
  }

  // Baseball Cards まとめ売り(Lot)用 VERIFICATION 緩和ヒント注入
  // 'Sale Type: Lot' / 'Player Names:' / 'まとめ' を検出した場合のみ注入
  // 他カテゴリ（Watches/ポケカ等）には影響しない（detectedGame==='Baseball'が条件）
  if (detectedGame === 'Baseball' && tmpl.indexOf('LOT LISTING OVERRIDE') === -1) {
    var isBaseballLot = fullTextLower.indexOf('sale type: lot') !== -1
      || fullTextLower.indexOf('player names:') !== -1
      || fullTextLower.indexOf('まとめ') !== -1;
    if (isBaseballLot) {
      var lotOverride = [
        '',
        '### LOT LISTING OVERRIDE (Baseball Cards Lot — overrides conflicting VERIFICATION rules below)',
        'This input represents a multi-card lot. Apply these MODIFIED rules instead of standard single-card VERIFICATION:',
        '- VERIFICATION Rule 7 RELAXED: Year at title start is OPTIONAL for lot listings.',
        '  If Season/Year is "NA" or missing, start title with "Japanese" or the Set/Brand name.',
        '- VERIFICATION Rule 6 RELAXED: Use the first listed player name only.',
        '  For multiple players use "[Player] & Others" or "Mixed Players".',
        '- VERIFICATION Rule 10 RELAXED: Card Number is NOT required in lot title.',
        '- Title format examples for lots:',
        '  "[Year] [Brand] [Player] & Others [N] Cards Lot Japanese [Condition]"',
        '  "Japanese [Brand] Baseball Cards [N] Cards Lot NM" (when Year is NA)',
        '- CRITICAL: Do NOT leave Title empty. Always generate the best-effort title that satisfies as many rules as possible.',
        ''
      ].join('\n');
      tmpl = tmpl + lotOverride;
    }
  }

  // コレクティブル・ヴィンテージ関連キーワード検出時に年号変換ヒントを動的注入
  var collectibleKeywords = ['アンティーク', 'ヴィンテージ', '骨董', '昭和', '大正', '明治',
    '当時物', 'レトロ', 'ブリキ', 'ソフビ', 'ノベルティ', '非売品', 'デッドストック',
    'ミリタリー', '鉄道', '記念', '戦前', '戦後'];
  var isCollectible = false;
  for (var ci = 0; ci < collectibleKeywords.length; ci++) {
    if (fullTextLower.indexOf(collectibleKeywords[ci].toLowerCase()) !== -1) {
      isCollectible = true;
      break;
    }
  }
  if (isCollectible && tmpl.indexOf('ERA TRANSLATION') === -1) {
    var eraHints = [
      '',
      '### ERA TRANSLATION HINTS',
      'This appears to be a vintage/antique collectible. Apply these Japanese era conversions:',
      '- 明治 = Meiji Era (1868-1912)',
      '- 大正 = Taisho Era (1912-1926)',
      '- 昭和 = Showa Era (1926-1989). 昭和初期 = Early Showa/Pre-war. 昭和中期 = Mid Showa/Post-war 1950s-60s. 昭和後期 = Late Showa 1970s-80s.',
      '- 平成 = Heisei Era (1989-2019)',
      '- 戦前 = Pre-war (before 1945). 戦後 = Post-war (after 1945).',
      '- 当時物 = Original/Period piece (not a reproduction). Use "Original" or "Period" in description.',
      '- デッドストック = Dead Stock / NOS (New Old Stock). Unused vintage item.',
      '- Include era/decade in title for SEO: "Vintage Showa 1960s" or "Antique Meiji Era".',
      '- MATERIAL TERMS: ブリキ=Tin/Tin Plate, ホーロー=Enamel, 真鍮=Brass, 鋳物=Cast Iron/Cast Metal, セルロイド=Celluloid, ベークライト=Bakelite.',
      '- ソフビ = Sofubi / Soft Vinyl (keep "Sofubi" as it is a recognized collector term).'
    ].join('\n');
    tmpl = tmpl + eraHints;
  }

  // 箱なし・付属品なしルール（全カテゴリ共通で注入）
  if (tmpl.indexOf('MISSING ACCESSORIES RULE') === -1) {
    var noBoxRule = [
      '',
      '### MISSING ACCESSORIES RULE (MANDATORY - applies to ALL categories)',
      'If input contains (NO_BOX) marker:',
      '  - Title MUST end with "No Box"',
      '  - Description MUST mention "Original box is not included"',
      'If input contains (NO_ACCESSORIES) marker:',
      '  - Title MUST end with "No Accessories"',
      '  - Description MUST mention "No accessories included"',
      'If BOTH (NO_BOX) and (NO_ACCESSORIES) markers are present:',
      '  - Title MUST end with "No Box/Accessories"',
      '  - Description MUST mention "Original box and accessories are not included"',
      'If title exceeds max length with these additions, abbreviate: No Box -> NB, No Accessories -> NA, No Box/Accessories -> NB/NA',
      ''
    ].join('\n');
    tmpl = tmpl + noBoxRule;
  }

  // AIに渡す前に日本語ソーステキストから不要情報を除去
  fullText = sanitizeInputJP_(fullText);

  return tmpl.replace('${fullText}', fullText);
}

/**
 * 日本語ソーステキストのPre-process
 * AIに渡す前に、不要な情報を含む文を除去・変換する
 * AIが見なければ、warranty/shipping/new等を出力しようがない
 */
function sanitizeInputJP_(text) {
  if (!text) return '';
  text = String(text);

  // === 1. 変換（付属品・状態情報は概念を変えて残す） ===
  // 保証書系 → 「付属:書類あり」（warrantyという概念を消す）
  text = text.replace(/保証書付[きけ]?/g, '付属:書類あり');
  text = text.replace(/保証書あり/g, '付属:書類あり');
  text = text.replace(/ギャランティ[ー]?カード?付?/g, '付属:書類あり');
  text = text.replace(/証明書付[きけ]?/g, '付属:書類あり');
  text = text.replace(/鑑定書付[きけ]?/g, '付属:書類あり');
  // 箱系 → 「付属:箱あり」
  text = text.replace(/箱付[きけ]?/g, '付属:箱あり');
  text = text.replace(/化粧箱付[きけ]?/g, '付属:箱あり');
  text = text.replace(/元箱付[きけ]?/g, '付属:箱あり');
  // 電池系 → 概念を変換（newを消す）
  text = text.replace(/電池新品/g, '電池交換済み');
  text = text.replace(/電池[はを]?新しく/g, '電池交換済み');
  // ベルト・バンド系
  text = text.replace(/ベルト新品/g, 'ベルト交換済み');
  text = text.replace(/バンド新品/g, 'バンド交換済み');
  text = text.replace(/ストラップ新品/g, 'ストラップ交換済み');
  // ジュエリー固有: 新品仕上げ → 研磨仕上げ済み（新品の汎用変換より前に）
  text = text.replace(/新品仕上げ済[みめ]?/g, '研磨仕上げ済み');
  text = text.replace(/新品仕上げ/g, '研磨仕上げ済み');
  // 「新品」→「未使用」に正規化（AIがNewと翻訳する元を消す）
  text = text.replace(/新品未使用/g, '未使用');
  text = text.replace(/新品同様/g, '未使用に近い状態');
  text = text.replace(/新品/g, '未使用');

  // === 1.4 配送関連の文を統一文言に変換 ===
  // 日にちは絶対に入れない。全て「丁寧な梱包で発送します。」に統一
  text = text.replace(/緩衝材でしっかり保護し[、]?防水梱包で[^。]*。?/g, '丁寧な梱包で発送します。');
  text = text.replace(/簡易包装にて[^。]*。?/g, '丁寧な梱包で発送します。');
  text = text.replace(/プチプチで梱包[^。]*。?/g, '丁寧な梱包で発送します。');
  text = text.replace(/緩衝材で[しっかり]*保護[^。]*。?/g, '丁寧な梱包で発送します。');
  text = text.replace(/防水梱包[^。]*。?/g, '丁寧な梱包で発送します。');
  text = text.replace(/梱包して発送[^。]*。?/g, '丁寧な梱包で発送します。');
  text = text.replace(/丁寧に梱包[^。]*。?/g, '丁寧な梱包で発送します。');
  text = text.replace(/発送いたします/g, '丁寧な梱包で発送します。');
  text = text.replace(/発送します/g, '丁寧な梱包で発送します。');
  text = text.replace(/発送致します/g, '丁寧な梱包で発送します。');
  // 重複した「丁寧な梱包で発送します。」を1つに
  text = text.replace(/(丁寧な梱包で発送します。)+/g, '丁寧な梱包で発送します。');

  // === 1.6 箱なし・付属品なしマーカー（タイトル反映用） ===
  // 注意: 長いパターンから先にマッチさせること（「箱・付属品なし」→「箱なし」の順）
  text = text.replace(/箱・付属品[なは]し/g, '(NO_BOX)(NO_ACCESSORIES)');
  text = text.replace(/箱・付属品無し/g, '(NO_BOX)(NO_ACCESSORIES)');
  text = text.replace(/外箱[なは]し/g, '(NO_BOX)');
  text = text.replace(/外箱無し/g, '(NO_BOX)');
  text = text.replace(/箱[なは]し/g, '(NO_BOX)');
  text = text.replace(/箱無し/g, '(NO_BOX)');
  text = text.replace(/箱欠品/g, '(NO_BOX)');
  text = text.replace(/付属品[なは]し/g, '(NO_ACCESSORIES)');
  text = text.replace(/付属品無し/g, '(NO_ACCESSORIES)');
  text = text.replace(/付属品欠品/g, '(NO_ACCESSORIES)');
  text = text.replace(/本体のみ/g, '(NO_BOX)(NO_ACCESSORIES)');
  // 交通整理後の構造化データ対応（K列が「付属品: なし」等の場合）
  text = text.replace(/付属品:\s*なし/g, '(NO_ACCESSORIES)');
  text = text.replace(/付属品:\s*無し/g, '(NO_ACCESSORIES)');
  text = text.replace(/付属品:\s*特になし/g, '(NO_ACCESSORIES)');
  text = text.replace(/付属品:\s*箱なし/g, '(NO_BOX)');
  // 重複マーカーの除去
  text = text.replace(/(\(NO_BOX\))+/g, '(NO_BOX)');
  text = text.replace(/(\(NO_ACCESSORIES\))+/g, '(NO_ACCESSORIES)');

  // === 1.5 故障・不具合の英語マーカー付加（AIの誤訳防止） ===
  text = text.replace(/操作できず/g, '操作できず(DEFECT: not operational)');
  text = text.replace(/操作不可/g, '操作不可(DEFECT: not operational)');
  text = text.replace(/設定不可/g, '設定不可(DEFECT: setting not possible)');
  text = text.replace(/調整できません/g, '調整できません(DEFECT: adjustment not possible)');
  text = text.replace(/調整不可/g, '調整不可(DEFECT: adjustment not possible)');
  text = text.replace(/切り替えできず/g, '切り替えできず(DEFECT: switching not possible)');
  text = text.replace(/切り替え不可/g, '切り替え不可(DEFECT: switching not possible)');
  text = text.replace(/動かない/g, '動かない(DEFECT: not running)');
  text = text.replace(/不動/g, '不動(DEFECT: not running)');
  text = text.replace(/故障/g, '故障(DEFECT: malfunction)');
  text = text.replace(/壊れ/g, '壊れ(DEFECT: broken)');
  text = text.replace(/ジャンク/g, 'ジャンク(DEFECT: for parts)');

  // === 2. 禁止ワードをテキストから直接除去 ===
  // 文単位削除ではなく、禁止ワードだけをピンポイントで除去する
  // 文を壊さず、商品スペック情報を保持しつつ不要情報だけ消す
  var bannedJP = [
    // 配送系
    '送料無料', '送料込み', '送料別', '送料', '配送料', '着払い',
    '匿名配送', 'らくらくメルカリ便', 'ゆうゆうメルカリ便',
    'ネコポス', '宅急便コンパクト', 'クリックポスト', '定形外',
    'レターパック', 'ゆうパック',
    // 返品・ポリシー系
    '返品不可', '返品', '返金不可', '返金',
    'ノークレーム', 'ノーリターン', 'クレームお断り', '3N',
    // 購入・売り手系
    '購入時期', '購入場所', '購入価格', '定価', '参考価格', '元値',
    'リサイクルショップ', '質屋', '中古ショップ',
    // プラットフォーム・指示系
    '即購入OK', 'コメントなし購入OK', 'プロフ必読', '値下げ不可', '値下げ交渉',
    'いいねした方', '様専用', '専用出品', '専用ページ', '取り置き',
    '神経質な方はご遠慮ください', '神経質な方', 'ご遠慮ください',
    '転載禁止', '無断転載禁止',
    // 保証系（変換されなかった残り）
    '保証期間', '保証はありません', '保証対象外',
    '防水の保証はいたしません', '防水についての保証', '防水性能の保証',
    // 配送関連（bannedJPで除去するもの：日にち、方法名等）
    '基本的にご購入から1-2日以内に発送しております',
    '基本的にご購入から1～2日以内に発送しております',
    '1～3日程度で発送いたします', '1～3日程度で発送します',
    '1-2日以内に発送', '1～2日以内に発送',
    '海外発送の都合上',
    '配送中に時計の稼働が停止する恐れがあります',
    '発送予定', '発送について', '発送方法',
    'ご了承ください', 'ご理解ください', 'ご確認ください',
    // 売り手指示・写真確認系
    '画像をご確認ください', '写真をご確認ください', '画像でご確認ください',
    '画像をご覧ください', '写真をご覧ください', '画像で判断',
    '写真にてご確認', '画像にてご確認', '写真を見て',
    'お気軽にコメント', 'コメントください', 'コメントでご質問',
    'コメントにてお問い合わせ', 'お問い合わせください', '質問ください',
    'ご質問ください', 'ご不明な点', '不明な点は',
    '入札前に', '落札後', '購入前に', '購入後',
    'ご購入ください', 'お願いいたします', 'お願い致します',
    'ご検討ください', 'よろしくお願い', 'フォロー割', 'おまとめ割',
    '画像が全て', '写真が全て', '自己紹介', 'プロフィール',
    '真贋', '鑑定済み', '鑑定済', '正規品', '本物',
    '新品仕上げ済み', '新品仕上げ', '磨き直し',
    'クリーニング済み', 'クリーニング済'
  ];

  // 長いフレーズから順にマッチさせるためソート（降順）
  bannedJP.sort(function(a, b) { return b.length - a.length; });

  for (var i = 0; i < bannedJP.length; i++) {
    // グローバルに全出現を除去
    var idx = text.indexOf(bannedJP[i]);
    while (idx !== -1) {
      text = text.substring(0, idx) + text.substring(idx + bannedJP[i].length);
      idx = text.indexOf(bannedJP[i]);
    }
  }

  // クリーンアップ: 連続する句読点・スペースを整理
  text = text.replace(/[。、]{2,}/g, '。');
  text = text.replace(/\s{2,}/g, ' ');
  text = text.trim();

  // === 製造国フィルタ v2 (Sprint Contract FIX-TRANSLATION-COUNTRY-FILTER-V2-20260413) ===
  // α1: Description 部分のみ対象 (Japanese Title 部分は G1 保護)
  // 実データ format: スペース区切り単一行 (Sanitize.gs parseSanitizedFields_ の parts.join(' '))
  // 境界検出: lookahead で「半角スペース + 日本語フィールド名 + コロン + 半角スペース」or 文字列末尾
  // 検証: /tmp/translation-filter-test.js で 8 テストケース全 PASS (Node v22.18.0)
  var descMarker = '\nJapanese Description: ';
  var descIdx = text.indexOf(descMarker);
  if (descIdx !== -1) {
    var titlePart = text.substring(0, descIdx + descMarker.length);
    var descPart = text.substring(descIdx + descMarker.length);
    descPart = descPart.replace(/\s*製造国[:：][^\n]*?(?=\s+[一-龥ぁ-んァ-ヶー・]+[:：]\s|$)/g, '');
    descPart = descPart.replace(/  +/g, ' ').trim();
    text = titlePart + descPart;
  }
  // === 製造国フィルタ v2 ここまで ===

  return text;
}

function parseAIResponseToFields(content) {
  var result = {
    title: "",
    description: "",
    productName: "",
    category: "",
    condition: "",      // 新規追加
    ebayCategory: ""    // 新規追加
  };
  try {
    var text = String(content || '');
    var mFence = text.match(/```json([\s\S]*?)```/i);
    var jsonStr = mFence ? mFence[1] : null;
    if (!jsonStr) {
      var first = text.indexOf('{');
      var last  = text.lastIndexOf('}');
      if (first !== -1 && last !== -1 && last > first) jsonStr = text.substring(first, last+1);
    }
    if (jsonStr) {
      var obj = JSON.parse(jsonStr);
     result.title       = String(obj.Title || obj.title || "");
      result.description = String(obj.Description || obj.description || "");
      result.productName = String(obj.ProductName || obj.productName || "");
      result.category    = String(obj.Category || obj.category || "");
      result.condition   = String(obj.Condition || obj.condition || "");           // 新規追加
      result.ebayCategory = String(obj.EbayCategory || obj.ebayCategory || "");    // 新規追加
      result = postProcessListingFields_(result);
      return result;
    }
  } catch (_) {}

  function grab(label) {
  // 先頭に「(空白)(数字).(空白)」が任意で付いても良いようにする
  // 例: "1. Title: ..." や "Title: ..."
  var re = new RegExp('^(?:\\s*\\d+\\.?\\s*)?' + label + '\\s*:\\s*(.+)$', 'im');
  var m = String(content || '').match(re);
  return m ? m[1].trim() : "";
}

 result.title       = grab('Title');
  result.description = grab('Description');
  result.productName = grab('ProductName');
  result.category    = grab('Category');
  result.condition   = grab('Condition');           // 新規追加
  result.ebayCategory = grab('EbayCategory');       // 新規追加
  result = postProcessListingFields_(result);
  return result;
}

// 後処理: タイトル・説明の文言整形と不要表現の除去
function postProcessListingFields_(result) {
  try {
    var processedTitle = sanitizeListingText_(String(result && result.title || ''), false);
    var processedDesc  = sanitizeListingText_(String(result && result.description || ''), true);
    result.title = processedTitle;
    result.description = processedDesc;
  } catch (e) {
    // 失敗時は元の値を返す
  }
  return result;
}

// テキスト共通整形ヘルパー（GAS ES5対応）
function sanitizeListingText_(text, isDescription) {
  try {
    text = String(text || '');

    // 1. 保証書系 → "includes papers"
    text = text.replace(/warranty\s+card/gi, 'includes papers');
    text = text.replace(/warranty\s+certificate/gi, 'includes papers');
    text = text.replace(/warranty\s+booklet/gi, 'includes papers');
    text = text.replace(/warranty\s+book/gi, 'includes papers');
    text = text.replace(/\bbooklet\s+with\s+warranty\b/gi, 'includes papers');
    text = text.replace(/\bwith\s+warranty\b/gi, 'includes papers');
    text = text.replace(/guarantee\s+card/gi, 'includes papers');
    text = text.replace(/certificate\s+of\s+authenticity/gi, 'includes papers');
    text = text.replace(/\ba\s+certificate\b/gi, 'papers');
    text = text.replace(/\bcertificate\b/gi, 'papers');
    text = text.replace(/showa\s+\d+\s+warranty/gi, 'includes papers');
    // 単独の "warranty" を削除（前後が空白/文頭末想定）
    text = text.replace(/(^|\s)warranty(\s|$)/gi, function(match, p1, p2){ return (p1 && p1.length ? ' ' : '') + (p2 && p2.length ? ' ' : ''); });

    // 2. 条件系（Description のみ）
    if (isDescription) {
      text = text.replace(/new\s+battery/gi, 'Battery Replaced');
      text = text.replace(/fresh\s+battery/gi, 'Battery Replaced');
      text = text.replace(/new\s+stock/gi, 'Unused');
    }

    // 2.5 「new」関連はTitle/Description共通で変換
    text = text.replace(/\bnew\s+battery\b/gi, 'Battery Replaced');
    text = text.replace(/\bbattery\s+is\s+new\b/gi, 'Battery Replaced');
    text = text.replace(/\breplaced\s+with\s+a\s+new\s+cell\b/gi, 'Battery Replaced');
    text = text.replace(/\bnew\s+cell\b/gi, 'Battery Replaced');
    text = text.replace(/\bnew\s+external\s+strap\b/gi, 'replacement strap');
    text = text.replace(/\bnew\s+aftermarket\b/gi, 'aftermarket replacement');
    text = text.replace(/\bnew\s+strap\b/gi, 'replacement strap');
    text = text.replace(/\bnew\s+band\b/gi, 'replacement band');
    text = text.replace(/\bbelt\s+is\s+new\b/gi, 'belt replaced');
    text = text.replace(/\bstrap\s+is\s+new\b/gi, 'strap replaced');
    text = text.replace(/\bband\s+is\s+new\b/gi, 'band replaced');

    // 3. 配送系 → 完全削除
    text = text.replace(/prior\s+to\s+shipping/gi, '');
    text = text.replace(/before\s+shipping/gi, '');
    text = text.replace(/for\s+shipping/gi, '');
    text = text.replace(/careful\s+packaging/gi, '');
    text = text.replace(/original\s+packaging/gi, '');
    text = text.replace(/packaging\s+will/gi, '');
    text = text.replace(/packed\s+in\s+a\s+bag/gi, '');
    text = text.replace(/packed\s+in\s+bag/gi, '');
    text = text.replace(/before\s+dispatch/gi, '');
    text = text.replace(/cleaned\s+before\s+dispatch/gi, '');

    // 3.5 配送系追加（ワード単位）
    text = text.replace(/\bafter\s+shipping\b/gi, '');
    text = text.replace(/\bduring\s+shipping\b/gi, '');
    text = text.replace(/\bin\s+shipping\b/gi, '');

    // 3.6 配送文の統一変換（文単位）
    // 配送関連の文は全て「Carefully packed for safe transit.」に変換。日にちは入れない。
    var shippingReplacement = 'Carefully packed for safe transit.';
    text = text.replace(/\bShips?\b[^.!?]*\bwithin\s+\d[^.!?]*[.!?]?/gi, shippingReplacement);
    text = text.replace(/\bShipped\b[^.!?]*\bwithin\s+\d[^.!?]*[.!?]?/gi, shippingReplacement);
    text = text.replace(/\bdispatched?\b[^.!?]*\bwithin\s+\d[^.!?]*[.!?]?/gi, shippingReplacement);
    text = text.replace(/\bShips?\s+(?:securely|quickly|carefully|well|fast|in\s+protective|with\s+protective|with\s+sturdy|protected)\b[^.!?]*[.!?]?/gi, shippingReplacement);
    text = text.replace(/\bShipped\s+(?:with\s+protective|in\s+a\s+bag|removed)\b[^.!?]*[.!?]?/gi, shippingReplacement);
    text = text.replace(/\bShipment\b[^.!?]*[.!?]?/gi, shippingReplacement);
    text = text.replace(/\bships?\s+after\s+(?:purchase|payment|order)\b[^.!?]*[.!?]?/gi, shippingReplacement);
    text = text.replace(/\bwithin\s+\d+-?\d*\s+days?\s+(?:of|after)\s+(?:purchase|payment|order)\b[^.!?]*[.!?]?/gi, shippingReplacement);
    text = text.replace(/\bShips?\s+in\s+\d+-?\d*\s+days?\b[^.!?]*[.!?]?/gi, shippingReplacement);
    // 重複した変換文を1つに
    var shippingEscaped = shippingReplacement.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    text = text.replace(new RegExp('(' + shippingEscaped + '\\s*)+', 'gi'), shippingReplacement + ' ');

    // 4. 防水保証系 → 完全削除
    text = text.replace(/water\s+resistance\s+not\s+guaranteed/gi, '');
    text = text.replace(/waterproof\s+not\s+guaranteed/gi, '');
    text = text.replace(/water\s+resistance\s+is\s+not\s+guaranteed/gi, '');
    text = text.replace(/\bno\s+guarantees?\s+on\b[^.!?\r\n]*/gi, '');
    text = text.replace(/\bnot\s+guaranteed\b/gi, '');
    text = text.replace(/\bno\s+waterproof\s+warranty\b/gi, '');
    text = text.replace(/\bwaterproof\s+warranty\b/gi, '');

    // 5. 返品系 → 完全削除
    text = text.replace(/no\s+returns\s+accepted/gi, '');
    text = text.replace(/no\s+returns/gi, '');
    text = text.replace(/buyer\s+accepts\s+no\s+returns/gi, '');
    text = text.replace(/\breturns?\s+not\s+offered\b/gi, '');
    text = text.replace(/\breturns?\s+not\s+accepted\b/gi, '');
    text = text.replace(/as-is/gi, '');
    text = text.replace(/\bas\s+is\b/gi, '');
    text = text.replace(/\bsold\s+as\s+is\b/gi, '');

    // 5.5 表現の重複軽減（例: "includes papers included" → "includes papers"）
    text = text.replace(/\bincludes\s+papers\s+included\b/gi, 'includes papers');

    // 5.6 追加パターン1: 「new」の文脈別変換（Descriptionのみ）
    if (isDescription) {
      // 既存: /\bnew battery\b/gi → Battery Replaced（確認済み）
      text = text.replace(/\bnew\s+band\b/gi, 'replacement band');
      text = text.replace(/\bnew\s+one\b/gi, 'replaced');
      text = text.replace(/\bnew\s+strap\b/gi, 'replacement strap');
      text = text.replace(/\bnew\s+unused\b/gi, 'Unused');
      text = text.replace(/\bpurchased\s+new\b/gi, '');
      text = text.replace(/\bbought\s+new\b/gi, '');
    }

    // 5.7 追加パターン2: 購入履歴・使用履歴の削除（Title/Description）
    // 文末（. ! ? または改行/終端）までを対象にし過剰削除を防ぐ
    text = text.replace(/\bpurchased\s+(?:in|at|from|on)\s+[^.!?\r\n]*/gi, '');
    text = text.replace(/\bbought\s+(?:in|at|from|on)\s+[^.!?\r\n]*/gi, '');
    text = text.replace(/\bused\s+(?:a\s+few|several|a\s+couple\s+of|only\s+a\s+few)\s+times\b/gi, '');
    text = text.replace(/\bworn\s+(?:a\s+few|several|only)\s+times\b/gi, '');
    text = text.replace(/\bsourced\s+from\b[^.!?\r\n]*\bshops?\b/gi, '');
    text = text.replace(/\bfrom\s+a\s+recycle\s+shop\b/gi, '');
    text = text.replace(/\bfrom\s+a\s+secondhand\s+shop\b/gi, '');
    text = text.replace(/\bfrom\s+a\s+thrift\s+shop\b/gi, '');
    text = text.replace(/\bfrom\s+(?:a\s+)?major\s+recycle\b[^.!?\r\n]*/gi, '');

    // 5.8 追加パターン3: guarantee の削除（Title/Description）
    text = text.replace(/\bdoes\s+not\s+guarantee\b/gi, '');
    // 既存: /\bnot guaranteed\b/gi（確認済み）
    text = text.replace(/\bguaranteed?\b/gi, '');

    // 5.9 追加パターン4: 配送系（Title/Description）
    text = text.replace(/\bpacked\b/gi, '');
    // 既存: /packaging/系（確認）。単語としての "packaging" も除去
    text = text.replace(/\bpackaging\b/gi, '');
    text = text.replace(/\bdelivery\b/gi, '');
    // 既存: /before dispatch/（確認済み）。冗長だが安全のため再掲
    text = text.replace(/\bbefore\s+dispatch\b/gi, '');
    text = text.replace(/\bfor\s+safe\s+handling\b/gi, '');
    text = text.replace(/\bafter\s+delivery\b/gi, '');
    text = text.replace(/\bexchanges\s+after\b[^.!?\r\n]*\bpolicy\b/gi, '');

    // 5.10 追加パターン5: 売り手のポリシー・意見の削除（Title/Description）
    text = text.replace(/\bper\s+seller\s+policy\b/gi, '');
    text = text.replace(/\bseller\s+(?:states?|mentions?|notes?|describes?)\b/gi, '');
    text = text.replace(/\bplease\s+replace\b[^.!?\r\n]*\byourself\b/gi, '');
    text = text.replace(/\bplease\s+confirm\b[^.!?\r\n]*\bimages\b/gi, '');
    text = text.replace(/\bprivate\s+sale\b[^.!?\r\n]*/gi, '');
    text = text.replace(/\bno\s+claims?\s+(?:or\s+)?returns?\b/gi, '');
    text = text.replace(/\bdescribed\s+as\s+new\b/gi, '');

    // 5.11 主観系・条件系禁止ワード → 使っていいワードに変換（文破損防止）
    text = text.replace(/\bin\s+excellent\s+condition\b/gi, 'in pre-owned condition');
    text = text.replace(/\bin\s+good\s+condition\b/gi, 'in pre-owned condition');
    text = text.replace(/\bin\s+great\s+condition\b/gi, 'in pre-owned condition');
    text = text.replace(/\bexcellent\s+condition\b/gi, 'pre-owned condition');
    text = text.replace(/\bgood\s+condition\b/gi, 'pre-owned condition');
    text = text.replace(/\bgreat\s+condition\b/gi, 'pre-owned condition');
    text = text.replace(/\bexcellent\b/gi, 'clean');
    text = text.replace(/\bperfect\b/gi, 'clean');
    text = text.replace(/\bbeautiful\b/gi, 'well-kept');
    text = text.replace(/\bgorgeous\b/gi, 'well-kept');
    text = text.replace(/\bstunning\b/gi, 'notable');
    text = text.replace(/\bamazing\b/gi, 'notable');
    text = text.replace(/\bnear\s+mint\b/gi, 'Very Good');
    text = text.replace(/\bmint\s+condition\b/gi, 'Very Good');
    text = text.replace(/\bpristine\s+condition\b/gi, 'Very Good');
    text = text.replace(/\bpristine\b/gi, 'Very Good');

    // 5.115 "Japan Made" / "Made in Japan" → "Japan" に変換
    text = text.replace(/\bJapan\s+Made\b/gi, 'Japan');
    text = text.replace(/\bMade\s+in\s+Japan\b/gi, 'Japan');

    // 5.12 禁止ワード漏れ補完（V10検証で発見されたパターン）
    // "new and unused" / "condition: new" 等 → "Unused"
    text = text.replace(/\bcondition[:\s]+new\s+and\s+unused\b/gi, 'Unused');
    text = text.replace(/\bcondition[:\s]+new\b/gi, 'Unused');
    text = text.replace(/\bnew\s+and\s+unused\b/gi, 'Unused');
    // "nearly new" / "like new" → 削除（状態としてのnew）
    text = text.replace(/\bnearly\s+new\b/gi, '');
    text = text.replace(/\blike\s+new\b/gi, '');
    // "shipping" 単独出現の除去（配送系文脈）
    text = text.replace(/\bdue\s+to\s+(?:international\s+)?shipping\b/gi, '');
    text = text.replace(/\bfrom\s+shipping\b/gi, '');
    text = text.replace(/\bshipping\b/gi, '');
    // "warranty" の追加パターン（"expired warranty" 等）
    text = text.replace(/\bexpired\s+warranty\b/gi, '');
    text = text.replace(/\bwith\s+expired\s+warranty\b/gi, '');
    text = text.replace(/\bincludes?\s+(?:manual,?\s+)?warranty(?:,?\s+and\s+box)?\b/gi, function(m) {
      // "includes manual, warranty, and box" → "includes manual and box"
      return m.replace(/,?\s*warranty,?\s*/gi, ' ').replace(/\s{2,}/g, ' ');
    });

    // 5.13 Display type exact phrase正規化（Description限定）
    if (isDescription) {
      // "display is digital" → "digital display"
      text = text.replace(/\bdisplay\s+is\s+digital\b/gi, 'digital display');
      // "display is analog" → "analog display"
      text = text.replace(/\bdisplay\s+is\s+analog\b/gi, 'analog display');
      // "display is analog and digital" → "analog and digital display"
      text = text.replace(/\bdisplay\s+is\s+analog\s+and\s+digital\b/gi, 'analog and digital display');
      // "digital and analog display" → "analog and digital display"（語順修正）
      text = text.replace(/\bdigital\s+and\s+analog\s+display\b/gi, 'analog and digital display');
      // "analog digital display" → "analog and digital display"（and欠落補完）
      text = text.replace(/\banalog\s+digital\s+display\b/gi, 'analog and digital display');
    }

    // 5.13 追加ブラックリスト（汎用フレーズの削除）
    // 既存パターンを壊さないよう配列で追加のみ
    var blacklist = [
      'nice condition', 'nice',
      'ships quickly', 'ships fast', 'ships with care',
      'please request', 'please ask', 'please question',
      'please contact', 'feel free to ask',
      'before purchase', 'before bidding',
      'ask any questions', 'any questions before',
      'additional photos'
    ];
    // 長いもの優先で削除
    blacklist.sort(function(a,b){ return b.length - a.length; });
    for (var bi = 0; bi < blacklist.length; bi++) {
      var phrase = blacklist[bi].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      var re = new RegExp('(?:^|\\s)'+ phrase + '(?=\\s|[.!?,]|$)', 'gi');
      text = text.replace(re, function(m, offset){ return offset === 0 ? '' : ' '; });
    }

    // 6. CJK文字除去（非ASCIIを全除去）
    text = text.replace(/[^\x00-\x7F]/g, '');

    // 7. 壊れた文の残骸除去（禁止ワード除去後に残る不完全な文）
    // 7.1 孤立したセミコロンの除去
    text = text.replace(/\s*;\s*/g, ' ');
    // 7.2 前置詞・冠詞・be動詞で終わる不完全な文の除去
    //   例: "covered by any." "waterproofing is." "The item is."
    text = text.replace(/[A-Z][^.]*?\b(?:is|are|was|were|by|with|for|from|of|to|in|on|at|an?|the|any|and|or)\s*\./gi, function(m) {
      // 3語以下の文なら残骸とみなして除去
      var words = m.replace(/\./g, '').trim().split(/\s+/);
      return words.length <= 3 ? '' : m;
    });
    // 7.3 動詞だけで終わる孤立した文の除去
    //   例: "Includes." "Contains."
    text = text.replace(/\b(?:Includes?|Contains?|Features?|Offers?|Provides?)\s*\./gi, '');

    // 8. クリーンアップ
    text = text.replace(/ \/\./g, '.');     // ピリオド前の空白を除去（先に）
    text = text.replace(/\.{2,}/g, '.');     // 連続ピリオドを1つに
    // 7.5 壊れた文末の修復（Post-processの副作用対策）
    // 文末に孤立した前置詞・接続詞が残った場合を除去
    text = text.replace(/\s+(?:in|at|on|with|and|or|from|for|by|to)\s*\./g, '.');
    // "Condition:." や "Condition:," のような空のラベルを除去
    text = text.replace(/\b(?:Condition|Color|Country)\s*:\s*[.,]\s*/gi, '');
    // "Please." のような孤立した単語+ピリオドを除去
    text = text.replace(/(?:^|\.\s*)(?:Please|Also|And|Or|But)\s*\.\s*/gi, function(m, offset){ return offset === 0 ? '' : '. '; });
    // 文頭のピリオドを除去
    text = text.replace(/^\.\s*/g, '');
    text = text.replace(/\s{2,}/g, ' ');     // 連続スペースを1つに
    text = text.replace(/\s+\./g, '.');     // 念のため再度ピリオド前空白
    text = text.replace(/^\s+|\s+$/g, '');  // trim

    return text;
  } catch (e) {
    return String(text || '');
  }
}

/*━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  料金見積（USD）
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━*/
function estimateTokenCostUSD(platform, model, promptTokens, completionTokens) {
  try {
    var p = CONFIG.RATES.PLATFORMS[platform];
    if (!p) return 0;
    var m = p.models[model];
    if (!m) return 0;
    if (m.input || m.output) {
      var inUsd  = (promptTokens     / 1000) * (m.input  || m.combined || 0);
      var outUsd = (completionTokens / 1000) * (m.output || m.combined || 0);
      return inUsd + outUsd;
    }
    return ((promptTokens + completionTokens) / 1000) * (m.combined || 0);
  } catch (e) { return 0; }
}

function calculateTokenCostUSD(platform, model, totalPrompt, totalCompletion) {
  return estimateTokenCostUSD(platform, model, totalPrompt, totalCompletion);
}

/* 互換: 旧 calculateTokenCost → 新しいUSD見積のラッパー */
function calculateTokenCost(platform, model, tokens) {
  return estimateTokenCostUSD(platform, model, tokens||0, 0);
}

/*━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  AI 呼び出し（リトライ制御）
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━*/
function callAIWithRetry(jpTitle, jpDesc, quantity, costYen, settings, retryCount, startMs) {
  if (!settings || !settings.apiKey || !String(settings.apiKey).trim()) {
    return { success:false, error: apiKeyMissingMessage_() };
  }
  if (typeof retryCount === 'undefined') retryCount = 0;
  if (typeof startMs === 'undefined') startMs = Date.now();
  if ((Date.now() - startMs) > CONFIG.API_TIMEOUT) {
    return { success:false, error: 'API_TIMEOUT 超過', tokens:0 };
  }
  try {
    var result = callAI(jpTitle, jpDesc, quantity, costYen, settings);
    return { success: true, data: result };
  } catch (error) {
    if (retryCount < CONFIG.MAX_RETRIES) {
      var base = 1500 + (retryCount * 500);
      var jitter = Math.floor(Math.random()*400);
      Utilities.sleep(base + jitter);
      return callAIWithRetry(jpTitle, jpDesc, quantity, costYen, settings, retryCount+1, startMs);
    }
    return { success: false, error: error.message };
  }
}

/*━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  AI 呼び出し（各社）
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━*/
function callAI(jpTitle, jpDesc, quantity, costYen, settings) {
  if (!settings || !settings.apiKey || !String(settings.apiKey).trim()) {
    throw new Error(apiKeyMissingMessage_());
  }
  var fullText = 'Japanese Title: ' + jpTitle + '\nJapanese Description: ' + jpDesc;
  var prompt = createAIPrompt(fullText, settings.promptId);
  if (settings.platform === 'openai') return callOpenAI(prompt, settings);
  if (settings.platform === 'claude') return callClaude(prompt, settings);
  if (settings.platform === 'gemini') return callGemini(prompt, settings);
  throw new Error('サポート外プラットフォーム: ' + settings.platform);
}

function callOpenAI(prompt, settings) {
  var primary = normalizeOpenAIModel_(settings.model || 'gpt-6-luna');
  var isGpt5 = /^gpt-[56]/i.test(primary || '');
  var usedModel = primary;
  var fallbackUsed = false;

  function invokeResponses(model) {
    var payload = {
      model: model,
      input: [{
        role: "user",
        content: [{ type: "input_text", text: prompt }]
      }],
      // GPT-5 は temperature 非対応。reasoning を抑え、十分な出力枠を確保
      reasoning: { effort: "low" },
      max_output_tokens: 4096
    };
    var options = {
      method: "POST",
      contentType: "application/json",
      headers: { "Authorization": "Bearer " + settings.apiKey, "User-Agent": "GoogleAppsScript/1.0" },
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    };
    return UrlFetchApp.fetch("https://api.openai.com/v1/responses", options);
  }

  function invokeChat(model) {
    var payload = {
      model: model,
      messages: [{ role: "user", content: prompt }],
      temperature: 0.2,
      max_tokens: 1000
    };
    var options = {
      method: "POST",
      contentType: "application/json",
      headers: { "Authorization": "Bearer " + settings.apiKey, "User-Agent": "GoogleAppsScript/1.0" },
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    };
    return UrlFetchApp.fetch("https://api.openai.com/v1/chat/completions", options);
  }

  // 実呼び出し
  var response = isGpt5 ? invokeResponses(usedModel) : invokeChat(usedModel);

  // フォールバック（最小限）
  if (response.getResponseCode() !== 200) {
    // 2026-12-15: gpt-5系・gpt-4o系はOpenAIで終了済み/終了予定のため、予備はgpt-6-lunaのみ
    var fallbacks = (primary === 'gpt-6-luna') ? [] : ['gpt-6-luna'];
    for (var i = 0; i < fallbacks.length; i++) {
      usedModel = fallbacks[i];
      try {
        response = /^gpt-[56]/i.test(usedModel) ? invokeResponses(usedModel) : invokeChat(usedModel);
        if (response.getResponseCode() === 200) { fallbackUsed = true; break; }
      } catch (_) {}
    }
  }

  if (response.getResponseCode() !== 200) {
    throw new Error('OpenAI API Error: ' + response.getResponseCode() + ' - ' + response.getContentText());
  }

  var text = response.getContentText();
  var data = {};
  try { data = JSON.parse(text); } catch (e) { throw new Error('Invalid JSON from OpenAI'); }

  // --- 出力テキスト抽出（Responses / Chat 両対応）---
  var content = '';
  var usage = data.usage || {};
  if (typeof data.output_text === 'string' && data.output_text) {
    content = data.output_text;
  } else if (Array.isArray(data.output) && data.output.length) {
    // Responses API: output[*].content[*].type === 'output_text'
    outer: for (var oi = 0; oi < data.output.length; oi++) {
      var item = data.output[oi];
      var arr = item && item.content;
      if (arr && arr.length) {
        for (var pi = 0; pi < arr.length; pi++) {
          var part = arr[pi];
          if (part && part.type === 'output_text' && (part.text || part.string_value)) {
            content = part.text || part.string_value;
            break outer;
          }
        }
      }
    }
  } else if (data.choices && data.choices[0] && data.choices[0].message) {
    // Chat Completions
    content = data.choices[0].message.content || '';
  } else {
    throw new Error('Invalid OpenAI response shape: ' + text.slice(0, 160));
  }

  // usage 正規化
  var prompt_tokens     = usage.input_tokens      || usage.prompt_tokens     || 0;
  var completion_tokens = usage.output_tokens     || usage.completion_tokens || 0;
  var total_tokens      = usage.total_tokens      || (prompt_tokens + completion_tokens);

  // あなたの既存パーサでフィールド抽出
  var fields  = parseAIResponseToFields(content);

  // Part 1のcallOpenAI()関数の最後の部分を修正
return {
  title:       fields.title,
  description: fields.description,
  productName: fields.productName,
  category:    fields.category,
  condition:   fields.condition,      // 追加
  ebayCategory: fields.ebayCategory,  // 追加
  usage: {
    prompt_tokens: prompt_tokens,
    completion_tokens: completion_tokens,
    total_tokens: total_tokens
  },
  model_used: usedModel,
  model_fallback: fallbackUsed
};
}



function callClaude(prompt, settings) {
  var payload = {
    model: normalizeClaudeModel_(settings.model),
    max_tokens: 1000,
    thinking: { type: 'disabled' },   // 2026-12-15: 最新モデルは思考が既定ON。temperatureは送らない（400になる）
    messages: [{ role: "user", content: prompt }]
  };
  var options = {
    method: "POST",
    contentType: "application/json",
    headers: {
      "x-api-key": settings.apiKey,
      "anthropic-version": "2023-06-01",
      "User-Agent": "GoogleAppsScript/1.0"
    },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  };
  var response = UrlFetchApp.fetch("https://api.anthropic.com/v1/messages", options);
  if (response.getResponseCode() !== 200) throw new Error('Claude API Error: ' + response.getResponseCode() + ' - ' + response.getContentText());

  var data = JSON.parse(response.getContentText());
  if (!data.content || !data.content[0]) throw new Error("Invalid Claude API response format");

  var content = extractClaudeText_(data);
  var fields  = parseAIResponseToFields(content);
  var usage   = data.usage || { input_tokens:0, output_tokens:0 };

  return {
    title:       fields.title,
    description: fields.description,
    productName: fields.productName,
    category:    fields.category,
    usage: {
      prompt_tokens: usage.input_tokens || 0,
      completion_tokens: usage.output_tokens || 0,
      total_tokens: (usage.input_tokens || 0) + (usage.output_tokens || 0)
    },
    model_used: settings.model,
    model_fallback: false
  };
}

function callGemini(prompt, settings) {
  var payload = {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: { maxOutputTokens: 8192 }   // 2026-12-15: temperature廃止。maxOutputTokensは思考トークンを含むため大きめ
  };
  var options = {
    method: "POST",
    contentType: "application/json",
    headers: { "User-Agent": "GoogleAppsScript/1.0" },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  };
  var url = "https://generativelanguage.googleapis.com/v1beta/models/" + normalizeGeminiModel_(settings.model) + ":generateContent?key=" + settings.apiKey;
  var response = UrlFetchApp.fetch(url, options);
  if (response.getResponseCode() !== 200) throw new Error('Gemini API Error: ' + response.getResponseCode() + ' - ' + response.getContentText());

  var data = JSON.parse(response.getContentText());
  if (!data.candidates || !data.candidates[0] || !data.candidates[0].content) throw new Error("Invalid Gemini API response format");

  var content = extractGeminiText_(data);
  var fields  = parseAIResponseToFields(content);
  var usage   = data.usageMetadata || { promptTokenCount:0, candidatesTokenCount:0 };

  return {
    title:       fields.title,
    description: fields.description,
    productName: fields.productName,
    category:    fields.category,
    usage: {
      prompt_tokens: usage.promptTokenCount || 0,
      completion_tokens: usage.candidatesTokenCount || 0,
      total_tokens: (usage.promptTokenCount || 0) + (usage.candidatesTokenCount || 0)
    },
    model_used: settings.model,
    model_fallback: false
  };
}

/*━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  並列AI処理用ヘルパー（統一版・完全版）
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━*/
function buildRequestForProvider_(settings, item) {
  var fullText = 'Japanese Title: ' + item.jpTitle + '\nJapanese Description: ' + item.jpDesc;
  var prompt = createAIPrompt(fullText, item.promptId || settings.promptId);

  var platform = settings.platform;
  var model = settings.model;
  var apiKey = settings.apiKey;

  // ---------- OpenAI ----------
  if (platform === 'openai') {
    model = normalizeOpenAIModel_(model || 'gpt-6-luna');
    var isGpt5 = /^gpt-[56]/i.test(model || '');

    if (isGpt5) {
      // GPT-5系 → Responses API
      var payload_resp = {
        model: model || 'gpt-6-luna',
        input: [{
          role: "user",
          content: [{ type: "input_text", text: prompt }]
        }],
        // GPT-5: temperatureは送らない
        reasoning: { effort: "low" },      // 推論トークンを抑制
        max_output_tokens: 4096            // 本文まで出力させる
      };
      return {
        url: "https://api.openai.com/v1/responses",
        method: "post",
        contentType: "application/json",
        headers: {
          "Authorization": "Bearer " + apiKey,
          "User-Agent": "GoogleAppsScript/1.0"
        },
        payload: JSON.stringify(payload_resp),
        muteHttpExceptions: true,
        followRedirects: true
      };
    } else {
      // GPT-4o/4系 → Chat Completions
      var payload_oa = {
        model: model || 'gpt-6-luna',
        messages: [{ role: "user", content: prompt }],
        temperature: 0.2,
        max_tokens: 1000
      };
      return {
        url: "https://api.openai.com/v1/chat/completions",
        method: "post",
        contentType: "application/json",
        headers: {
          "Authorization": "Bearer " + apiKey,
          "User-Agent": "GoogleAppsScript/1.0"
        },
        payload: JSON.stringify(payload_oa),
        muteHttpExceptions: true,
        followRedirects: true
      };
    }
  }

  // ---------- Claude ----------
  if (platform === 'claude') {
    var payload_cl = {
      model: normalizeClaudeModel_(model),
      max_tokens: 1000,
      thinking: { type: 'disabled' },
      messages: [{ role: "user", content: prompt }]
    };
    return {
      url: "https://api.anthropic.com/v1/messages",
      method: "post",
      contentType: "application/json",
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "User-Agent": "GoogleAppsScript/1.0"
      },
      payload: JSON.stringify(payload_cl),
      muteHttpExceptions: true,
      followRedirects: true
    };
  }

  // ---------- Gemini ----------
  if (platform === 'gemini') {
    var payload_ge = {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { maxOutputTokens: 8192 }
    };
    return {
      url: "https://generativelanguage.googleapis.com/v1beta/models/" + normalizeGeminiModel_(model) + ":generateContent?key=" + apiKey,
      method: "post",
      contentType: "application/json",
      headers: { "User-Agent": "GoogleAppsScript/1.0" },
      payload: JSON.stringify(payload_ge),
      muteHttpExceptions: true,
      followRedirects: true
    };
  }

  // ---------- Unknown platform ----------
  return {
    url: "about:blank",
    method: "get",
    muteHttpExceptions: true
  };
}


function parseProviderResponse_(platform, httpResp) {
  try {
    var code = httpResp.getResponseCode();
    var text = httpResp.getContentText('utf-8') || '';
    if (code !== 200) return { ok:false, error:'HTTP ' + code + ' ' + text.slice(0,200) };

    var data; try { data = JSON.parse(text); }
    catch (e) { return { ok:false, error:'JSON parse error: ' + (e && e.message ? e.message : e) }; }

    var content = '';
    var inTok = 0, outTok = 0;

    if (platform === 'openai') {
  var u = data.usage || {};

  // 1) トップレベルの output_text があれば最優先
  if (typeof data.output_text === 'string' && data.output_text) {
    content = data.output_text;

  // 2) output 配列を走査して、message/content 内の output_text を探す
  } else if (Array.isArray(data.output) && data.output.length > 0) {
    var found = '';
    for (var oi = 0; oi < data.output.length; oi++) {
      var item = data.output[oi];

      // item.content が配列なら、その中から type==="output_text" を優先
      if (item && item.content && item.content.length) {
        for (var pi = 0; pi < item.content.length; pi++) {
          var part = item.content[pi];
          if (part && part.type === 'output_text' && (part.text || part.string_value)) {
            found = part.text || part.string_value;
            break;
          }
        }
        if (found) break;
      }
    }
    content = found || '';

    // 3) 旧 Chat Completions (gpt-4 系)
  } else if (data.choices && data.choices[0] && data.choices[0].message) {
    content = data.choices[0].message.content || '';

  } else {
    return { ok:false, error:'Invalid OpenAI response: ' + (text ? text.slice(0,140) : '') };
  }

  // usage はどちらのAPIでもここで正規化
  inTok  = u.input_tokens      || u.prompt_tokens     || 0;
  outTok = u.output_tokens     || u.completion_tokens || 0;
    } else if (platform === 'gemini') {
      if (!data.candidates || !data.candidates[0] || !data.candidates[0].content)
        return { ok:false, error:'Invalid Gemini response' };
      content = extractGeminiText_(data);
      var ug = data.usageMetadata || {};
      inTok  = ug.promptTokenCount     || 0;
      outTok = ug.candidatesTokenCount || 0;

    } else if (platform === 'claude') {
      // 2026-12-15: 並列経路に claude 分岐が無く "Unsupported platform" で止まっていた不具合の修正
      if (!data.content || !Array.isArray(data.content))
        return { ok:false, error:'Invalid Claude response' };
      content = extractClaudeText_(data);
      var uc = data.usage || {};
      inTok  = uc.input_tokens  || 0;
      outTok = uc.output_tokens || 0;

    } else {
      return { ok:false, error:'Unsupported platform: ' + platform };
    }

    var fields = parseAIResponseToFields(content);
    return { ok:true, fields: fields, usage: { in: inTok, out: outTok } };

  } catch (e) {
    return { ok:false, error:(e && e.message) ? e.message : String(e) };
  }
}

function callAI_parallel_(items, settings) {
  try {
    if (!items || !items.length) return { results: [] };
    if (!settings || !settings.apiKey || !String(settings.apiKey).trim()) {
      var missingMessage = apiKeyMissingMessage_();
      var missingResults = [];
      for (var k = 0; k < items.length; k++) {
        missingResults.push({ ok:false, row: items[k].row, error: missingMessage });
      }
      return { results: missingResults };
    }

    // APIリクエストの準備
    var reqs = [];
    for (var i = 0; i < items.length; i++) {
      reqs.push(buildRequestForProvider_(settings, items[i]));
    }

    // 並列リクエスト実行
    var resps = UrlFetchApp.fetchAll(reqs);

    // 結果処理
    var out = [];
    for (var j = 0; j < resps.length; j++) {
      var parsed = parseProviderResponse_(settings.platform, resps[j]);
      if (parsed.ok) {
        out.push({
          ok: true,
          row: items[j].row,
          fields: parsed.fields,
          usage: parsed.usage
        });
      } else {
        out.push({
          ok: false,
          row: items[j].row,
          error: parsed.error
        });
      }
    }

    return { results: out };

  } catch (e) {
    // 全体エラー時 → 各行にエラーを返す
    var errs = [];
    for (var k = 0; k < (items ? items.length : 0); k++) {
      errs.push({
        ok: false,
        row: items[k].row,
        error: (e && e.message) ? e.message : String(e)
      });
    }
    return { results: errs };
  }
}

/*━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  自動再試行機能付き翻訳処理
  🔹 50行まとめて並列APIコールは維持
  🔹 エラー行のみを選択的に再試行
  🔹 翻訳結果の自動検証
  🔹 最大3回まで再試行
  🔹 シートへの書き込みは呼び出し元で実行
  🔹 処理状況をコンソールに表示
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━*/
function executeTranslationWithRetry_(items, settings, sheet, conditionMode, maxRetries) {
  if (!maxRetries) maxRetries = 3;

  var allSucceeded = [];
  var remainingItems = items.slice(); // 最初は全件
  var retryCount = 0;
  var retryLog = {}; // 行番号 -> エラー詳細のマップ
  var retryDetails = []; // リトライした行の詳細情報

  console.log('🔄 翻訳処理開始: ' + items.length + '件');

  while (remainingItems.length > 0 && retryCount < maxRetries) {
    if (retryCount === 0) {
      console.log('  📤 初回API呼び出し: ' + remainingItems.length + '件');
    } else {
      console.log('  🔁 再試行 ' + retryCount + '回目: ' + remainingItems.length + '件');
    }

    // 🔹 重要: 残りの件数をまとめて1回のAPIコールで並列実行
    var batchResult = callAI_parallel_(remainingItems, settings);

    var succeeded = [];
    var failed = [];

    for (var i = 0; i < batchResult.results.length; i++) {
      var res = batchResult.results[i];
      var item = remainingItems[i];

      if (res.ok) {
        // 翻訳成功 -> そのまま成功リストに追加
        succeeded.push({
          ok: true,
          row: res.row,
          fields: res.fields,
          usage: res.usage,
          retryCount: retryCount
        });
        if (retryCount > 0) {
          console.log('  ✅ 行' + res.row + ': 再試行' + retryCount + '回目で成功');
          retryDetails.push({
            row: res.row,
            attempts: retryCount + 1,
            status: '成功'
          });
        }
      } else {
        // AI APIエラー -> 再試行対象
        failed.push(item);
        retryLog[res.row] = {
          attempt: retryCount + 1,
          errors: ['API呼び出しエラー: ' + (res.error || '不明なエラー')]
        };
        console.error('  ❌ 行' + res.row + ': API失敗(試行' + (retryCount + 1) + '): ' + (res.error || '不明なエラー'));
      }
    }

    console.log('  ➡️ 成功: ' + succeeded.length + '件, 失敗: ' + failed.length + '件');

    allSucceeded = allSucceeded.concat(succeeded);
    remainingItems = failed;
    retryCount++;

    // 再試行が必要な場合は待機
    if (remainingItems.length > 0 && retryCount < maxRetries) {
      var waitTime = Math.pow(2, retryCount) * 1000; // 指数バックオフ: 2秒, 4秒, 8秒
      console.log('  ⏳ 再試行待機中... ' + (waitTime / 1000) + '秒');
      Utilities.sleep(waitTime);
    }
  }

  // 最終的に失敗した行をエラーとして記録
  var allFailed = [];
  for (var j = 0; j < remainingItems.length; j++) {
    var failedItem = remainingItems[j];
    var errorDetail = retryLog[failedItem.row] || { errors: ['不明なエラー'] };
    allFailed.push({
      ok: false,
      row: failedItem.row,
      error: '最大再試行回数到達 (' + maxRetries + '回): ' + errorDetail.errors.join(', '),
      retryLog: errorDetail
    });
    retryDetails.push({
      row: failedItem.row,
      attempts: maxRetries,
      status: '失敗'
    });
    console.error('  💀 行' + failedItem.row + ': ' + maxRetries + '回試行後も失敗');
  }

  console.log('✅ 翻訳処理完了: 成功' + allSucceeded.length + '件, 失敗' + allFailed.length + '件');

  return {
    results: allSucceeded.concat(allFailed),
    retryLog: retryLog,
    retryDetails: retryDetails
  };
}
