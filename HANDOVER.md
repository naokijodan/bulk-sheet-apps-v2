# 一括シートV3 引き継ぎ文

> **Last updated**: 2026-12-16 (共有ライブラリ HEAD の AI モデル移行を clasp push・コミット済み。同日、中井さん外注シート3枚〔版110・Ver.42直書き×2〕を利用者別に修正)。前回: 2026-10-19 (免除DDP「DDP_TF_<帯>」追加: 米国関税免除品をEP×中古の行だけ関税0のDDPで出品。コミット cdc9571 / 9222e0b、clasp push 済み。前回: 2026-10-15 (入口判定で飛ばした行を「引き継ぎ実行」で もう一方のスキルが処理する方式に変更、指示文に「混在行の引き継ぎ」欄、生成ボタンに「生成中…」表示。BulkToolsLib clasp push 済み・GitHub push 済み 7dcab65 / 手元 8834f99 / 0fdee35。前回: 2026-10-13 午後 (通常翻訳スキル3版（Claude版・Codex版・配布版）を91項目で精査して揃え、書込開始行を「最終使用行の次」に統一。手元スキル4本はコミット済み、BulkToolsLib clasp push 済み（pull 前後照合で27ファイル一致）・GitHub push 済み a2335cb / 9480f64、手元 890ebfe / 8205522。午前分: 翻訳指示文ダイアログ初期値「通常」固定＋行ごとの入口判定は push済み 03aa7bd / f3fd61d / 5727d80)
> **次セッションへ最優先で**: 下記「2026-06-12」セクションを読む → 新V5刷新（案A/B）の続きから
> **2026-12-15 OpenAI モデル終了（gpt-5 / 5-mini / 5-nano が 12-11 終了）への利用者ごとの修正**: 手順書 `~/Desktop/ツール開発/一括シート関連ツール/モデル終了対応_道具_20261214/README_対応手順書.md`（開発ログ `開発ログ/一括シートV3_OpenAIモデル終了対応.md` も同じ内容）。V3 の利用者は、その人の版をシートに埋め込み、モデル部分だけを直す（共有ライブラリは触らない）。済み: 瀬戸井さん Ver.28・V3(版32)、山田さん(版90)、桜田さん(版124)。**2026-12-16: V5(HEAD) の共有ライブラリは修正・clasp push 済み（GPT-5 系は全部 GPT-6 へ読み替え、Claude/Gemini も新モデルへ）。Chrome 拡張機能も移行済み。済み: 横山さん V4（版97・8枚、12-15）、中井さん外注シート3枚（12-16）、リポジトリへのコミット（12-16）。未確認: GPT-6 での実翻訳。版ごとの違いは手順書18章、引き継ぎは同フォルダの HANDOVER.md。詳細は開発ログの 2026-12-16 の節。**。問い合わせが来たら、まず手順書の4章（判定表）を読む。
> **唯一の設計基準 (プロンプト改修系)**: [`docs/PROMPT_DESIGN_PRINCIPLE.md`](docs/PROMPT_DESIGN_PRINCIPLE.md) **v1.1** (commit 48cab87)
> **過去の Sprint Contract / 旧設計書は物理削除済み**。参照しないこと。
> **進捗**: priority 1-38 完遂、TagShipping S/T 列追加 完了

---

## 重要警告（必読）

**過去の設計書を「探してきて」はいけない。** 過去の Sprint Contract と古い docs/ 設計書は物理削除済み。

設計判断は **`docs/PROMPT_DESIGN_PRINCIPLE.md` v1.1 のみ** を根源基準とする。

---

## 2026-12-30: 翻訳スキル本文から古いモデル名（GPT-5.5）を外す（clasp push 済み）

- 受講生の Codex（GPT-6.2 Sol）が「スキルは GPT-5.5 を指定」と読んで翻訳前に停止した。通常版・モータース版の「翻訳に使う AI」の Codex の行を「Codex 本体 (いま動いているモデル。モデル名・版は問わない) で翻訳」へ変更。翻訳ルールの変更なし。
- 変更履歴を各1件追加、版は 2026-12-30。モータースの base は 2026-10-15 のまま（通常版 11-23 の 3XL〜5XL ルールはモータース本文に未反映のため）。
- clasp push 前の pull で差は EbayTranslationSkill のみ、push 後の pull で27ファイル一致。独立レビュー済み。Codex 実機での動作は未確認。
- 既にスキルを登録済みの利用者には自動では届かない（入れ直し、または行の修正が必要）。版固定の V3 利用者にも届かない。

---

## 2026-10-19: 免除DDP（DDP_TF_<帯>）追加

### 目的（Fact）
- 米国関税免除品（本・CD・非ゲームカード 4911.99.6000 等）を、日本郵便エコノミー（EP）×中古の行だけ関税0のDDPで出品する。

### 仕組み（Fact）
- TagShipping R列に DDP_TF_0500 / 1000 / 1500 / 2000 を指定する（Import_Policies の eco_used_taxfree_NNNN から選択肢を自動生成）。
- 作業シート: AY列=TF_<帯>、O列=eco_used_taxfree_<帯>（未登録帯は「該当なし」）。
- AD=(AZ2 Zonos 1.69USD + BA2 ラベル代50円/C2)/(1-F1-F2-Z2)、AH=AZ2+BA2/C2、関税0・MPF0。
- CE／クーリエ／新品は従来のDDU。
- DDP_TFタグが無いシートは式が従来と完全同一（安全装置）。
- R列で選んだ後は「初期設定」保存が必要（1回）。

### コミット（Fact）
- cdc9571（本体、clasp 版123を事前保存）。
- 9222e0b（列確保を書き込み前の末尾追加へ変更。O列式のAY参照がBBにずれる不具合を修正、版124を事前保存）。
- 両方 clasp push・pull 前後27ファイル一致。

### 実機確認（Fact、本人シート V5 1uLTVB…、10-19）
- Policy_Master DDP専用に4本、TagShipping 7〜25行 R=DDP_TF_0500・L=EP。
- 作業シート 5〜15行で照合 NG 0（TF 7行 AD=2.95 / AH=2.01 / O=325319705011、仕入1万円以上CFと未設定タグはDDU）。

### ポリシー（eBayメイン）
- eco_used_taxfree_0500=325319705011（Europe/FR $23、米国 Standard(EMS) $17）。
- _1000=325319732011（$25/$20）。_1500=325319733011（$25/$22）。_2000=325319739011（$37/$25）。
- 米国 EconomyShippingFromOutsideUS $0、SpeedPAK 2つ削除、他は eco_used_free と同じ。
- 根拠: 米国=国際エアパケット基準、欧州=SpeedPAK基準（郵便不可5か国 DE/AT/BE/CZ/PT の最大）。€3(555円×1.021)+UHF€2+(SpeedPAK×1.12−米国エアパケット) を帯内最大とし、EMS=(EMS−エアパケット) を帯上限として、÷0.75÷150円 切上げ。
- 新品は構想外。

### 次にやること（順番）
1. 別件・既存不具合の調査: P4 applyUnifiedSettingsBatch_ で、通常DDP行が findDdpPolicyIdFromCache_ の呼称不一致（エコノミー/中古 vs eco/used）により常にDDUへ無音フォールバックする。他ユーザーにも影響するため、単独で設計・承認を得る。
2. 注意点: トレカのまとめ売りは500g超の可能性。ポケモン・遊戯王等ゲーム用カードは米国 9504.40 で免除外の可能性（CBP N352819 / N359352）。
3. 既存の懸念: applyCalculationBatch_ が AD に旧個別式を書く。setUnifiedSettingsToRow が AX/AY を見ない（未使用）。

### その他
- テスト用 Apps Script プロジェクト 1ScJloRCd356r0TYPOkP5ySdiPytxRaOX3nGB-ZQd3GOli0IyrLBONPXi（不要なら削除可、本人判断）。

---

## 2026-10-15: 入口判定で飛ばした行を「引き継ぎ実行」で処理する方式に変更＋指示文に「混在行の引き継ぎ」欄＋生成ボタンの「生成中…」表示（BulkToolsLib clasp push 済み・GitHub push 済み）

### 経緯（Fact）
- 本人が Codex で実運用し、片方だけ翻訳して、もう片方はスキップして完了する。終わったら切り替えてもう一つのスキルを発動して翻訳しないとダメ、と指摘した（10-15）。

### 変更（Fact）
- 変更① スキル本文6本（~/.claude・~/.codex の ebay-translation / ebay-motors-translation、.gs 埋め込みの通常・Motors）: 入口判定の節の最後を次の内容に変更した。
  - 飛ばした行は控えておき、自分の担当範囲の書込・QA 後に、引き継ぎ実行として もう一方のスキル（通常→ebay-motors-translation、Motors→ebay-translation）を発動し、飛ばした行だけを対象行範囲で処理する。
  - 呼び出し時に「引き継ぎ実行」と明記する。パラメータは指示文と同じ。指示文末尾の「混在行の引き継ぎ」欄があれば優先する。
  - 引き継ぎ実行では受け取った側は入口判定をしない（行き来防止）。
  - 最終報告は両方終了後に1回、引き継いだ行の結果も列挙する。
  - もう一方のスキルを読み込めない時だけ従来の流し直し案内にする。
  - 通常の実行モード節の例外文、Motors の実行モード節の同趣旨文も合わせて修正した。
  - 変更履歴 2026-10-15、版表示 2026-10-15（Motors は base: ebay-translation 2026-10-15）。文言の原本は本セッションの scratchpad handoff_text.md（セッション限り）。
- 変更② .gs `buildEbayTranslationInstruction_`: 指示文の末尾に「混在行の引き継ぎ (入口判定で対象外にした行がある場合):」欄を両モード共通で追加した。
  - 通常モード: もう一方のスキル名（MOTORS_SKILL_NAME 設定値、既定 ebay-motors-translation）＋カテゴリ参照 URL＋アイテムスペシフィック参照ベース URL。
  - Motors モード: もう一方のスキル名（通常用）。URL は既存の motorsRefLines と重複させない。
  - モータース用3シート名が登録済みで通常用と異なる時だけシート名行を出す（逆方向も同様）。
  - 新しい設定キーは追加していない。
- 変更③（10-13 夜〜10-15、同じ流れ）: 「生成」ボタンに「生成中…」表示と二重クリック防止を追加（10a9a27、push 済み）。

### 検証（Fact）
- 手元4本は編集前との差が各10行（＋修正2行）。通常の入口判定節は Claude 版と配布版が完全一致。配布版 Motors 本文は手元 Claude 版と完全一致。node --check 合格。ルート/Library ミラー cmp 同一。
- 指示文はスタブ実行で両モードの欄を確認した。
- 独立レビュー（code-reviewer）で要修正1件（Motors 手元の変更履歴のスキル名）・警告1件（呼び出し時の明記）。修正して再検証した。
- clasp push 前の pull で差は EbayTranslationSkill のみ。push 後の pull で27ファイル一致。
- コミット/push: apps_v3 7dcab65、~/.claude/skills 8834f99、~/.codex/skills 0fdee35。すべて push 済み。
- 未確認: 実データでの実機確認（通常で流して部品行が Motors へ引き継がれ、1回で報告されること。行は本人が選ぶ）。

### 次にやること
1. 実機確認（通常・Motors を1回ずつ、混在行あり、行は本人が選ぶ）
2. 必要なら文言調整

### 2026-10-15 午後: 手元翻訳スキルに「出品まで」節を追加（手元版のみ・push 済み）

- 手元2本（~/.claude・~/.codex の ebay-translation/SKILL.md）に「## 出品まで」節を追加。torikomi-screening の Step 5後半・6・7・8（未解決の解消と日付化確認、作業シート H列/C列 値のみ貼付=関門3、EAGLE 一括登録=関門4、最終報告・記録）を移植した。
- 動く条件: 指示文またはユーザーの依頼に「出品まで」「EAGLE登録まで」と明示されたときだけ。torikomi-screening 経由・「引き継ぎ実行」では動かない。引き継いだ行は対象外。
- 順序: 担当範囲の翻訳・QA、引き継ぎ実行（あれば）、出品まで、最終報告1回。
- 設定: EAGLE アカウントは ~/Desktop/とりこみ君絞り込み/ common.md「送信先」をスプレッドシート ID で逆引き（無ければ1問）。SKU略称は D列タグ→TagShipping F列。追加パラメータは作業シート名・v5出品シート名。
- 検査・送信は ~/.claude/skills/torikomi-screening/scripts/eagle_tools.py を絶対パス参照。「カテゴリID × SKU略称」でまとめ、関門4は1表で1回、NG が出たら残りも送らない。
- 既存の絶対ルール3か所（作業シートに書かない／RAW 禁止／途中承認は聞かない）に例外を明記。
- 配布版（.gs）・モータース・torikomi-screening・eagle_tools.py は無変更。配布版に入れないのは、各自PCの設定フォルダと EAGLE トークン依存で「個人ローカル依存禁止」に反するため（意図的な差）。
- 独立レビュー1回目 FAIL（既存ルールとの衝突）、修正後2回目 PASS。push: ~/.claude/skills 3d8ed59、~/.codex/skills 6dcf148。
- 実機確認 (2026-10-15): 本人が Codex で「出品まで」を流して成功（関門3・4 の途中承認あり）。「引き継ぎ実行」の実機確認はまだ。
- 同日、新節に「事前一括承認」を追加: 依頼時に「最後まで任せる」「一気に」と明示があれば関門3・4 を聞かずに進む（表は報告として出す）。検査違反・読み戻し不一致・重複・EAGLE NG・通信エラーでは止まる。未解決（タグ空欄・categoryId 空欄・IS 10未満）の1問確認は省かない。実行モード行・変更履歴にも追記。独立レビュー PASS。push: ~/.claude/skills 44ee459、~/.codex/skills b07d21e。
- 配布版（.gs）は無変更（grep で「出品まで」「事前一括承認」0件、ミラー一致を実測）。

- 未解決 (2026-10-15 終了時): 本人報告「貼り付け時に Codex がチャットで『貼ってよいか』と聞いてきた」(=スキルの関門3)。その実行の依頼文に「最後まで任せる」「一気に」が入っていたか、事前一括承認の追加(44ee459/b07d21e)より前の実行かは Unknown。次回、依頼文に「最後まで任せる」を入れて流し、それでも聞くなら新節「事前一括承認」の文言を直す。

#### 次にやること
1. 「出品まで」は実機確認済み（Codex、関門あり）。次は「最後まで任せる」を添えた一気通しの確認と、「引き継ぎ実行」の実機確認
2. 10-15 午前の「引き継ぎ実行」の実機確認（上記の節）も未了

---

## 2026-10-13 (午後): 通常翻訳スキル3版（Claude版・Codex版・配布版）を項目ごとに精査して揃えた＋書込開始行を「最終使用行の次」に統一（BulkToolsLib clasp push 済み・GitHub push 済み）

### 経緯（Fact）
- 通常翻訳スキルの3版（A=Claude版 ~/.claude、B=Codex版 ~/.codex、C=配布版 .gs 内の本文）の差分を91項目に分解した（集計表: scratchpad の review_table.md）。
- 91項目の内訳: A のみ12、B のみ27、C のみ3、AB のみ3、AC のみ26、BC のみ1、3本とも別内容6、AB同・C別4、AC同・B別9、BC同・A別0。
- 見立ての内訳: A と B の間の揃え漏れの疑い47、A/B→C 取り込み候補17、C→A/B 取り込み候補3、配布専用で A/B に不要6、本人専用で C に不要5、判断材料不足13。
- 重要8件を本人が1つずつ決定。残り77件を区分①〜⑥で扱い、⑥（判断材料不足）12件は事実調査（Taxonomy API 実測を含む）の上で決定した。決定の全記録は scratchpad の decisions.md。

### 決定の要点
- 決定1 年の表記: 単年のみ。配布版のカンマ列挙を撤回（西暦4桁1年のみ、カンマ列挙も不可）。
- 決定2 J/K列: 参照式を Codex版にも入れ、参照式禁止文を外した。
- 決定3 M/N列: 文字数の機械実測規定を Codex版に入れた。
- 決定4 推測時の warnings 抜け道: 廃止版に Codex版を揃えた。
- 決定5 末尾空行注意＋開始行の二重検証: Claude版・配布版に組み込んだ。
- 決定6 カテゴリID: タグとは独立軸で3本とも統一（Codex版のタグ起点の判定文も含む）。4ID固定の発動条件も「カード系タグの商品」から「カード商品（D列タグに関係なく商品の実態で判定）」に改めた。
- 決定7-① 書込開始行: H列の最終使用行の次に3本とも統一。途中に空欄があっても穴埋めしない。
- 決定7-② 集約バッチサイズ: 3本とも例は5（Claude版の「例: 20」を5へ）。
- 決定7-③ Item Specifics 10項目未満: 「最低10フィールドを目標」「10未満の行は完了報告で理由付き報告」を Codex版に入れた。推測で埋めない絶対ルールは維持。
- 決定7-④ categoryId 空欄時: 空欄で放置しない。候補JSON(buckets)に合う末端が無ければ、公開の全件末端カテゴリJSON（https://raw.githubusercontent.com/naokijodan/ebay-category-finder/HEAD/data/categories.json、leaves 18,076件、US 15,111・Motors 2,965、2026-09-26生成）を翻訳前に1回取得し、tree=US のみを使って探す（ファイル保存して検索し、文脈に読み込まない）。JSONにも無ければ空欄にして完了報告で理由を知らせる。Codex版の Excel 参照2本と Web 検索手順は削除。
- 決定7-⑤ 専用genre例外: 例外なし（4ID固定）。配布版の「専用 genre が buckets にあるカードはその候補に従ってよい」を外した。
- 決定8 Codex版に無かった節（第0ルール・心構え・実行体制・実行運用）: Codex版に入れて揃えた。
- ⑥の扱い: No.31 商品ID照合を A・C にも入れる／No.36 v5出品は読み取りのみを A に入れる（C には入れない）／No.58 カード系タグの使い分け＋代替を A・C に入れる／No.73 C の「(Age Level 欄と一致させない)」を外し80字制限内に収める文へ揃える／No.11, 12, 38, 57, 71, 91 は変更なし。
- No.41 Card Condition: 183455（まとめ売り）だけに公式推奨値（確実な根拠が無ければ Heavily Played）を書く。1枚物（183454・261328）には書かない。Condition Notes は書かない。実測 Fact（Taxonomy API）: 183454 と 261328 に Card Condition の項目は無く、183455 にはあり（FREE_TEXT、推奨値 Excellent / Lightly Played (Excellent) / Moderately Played (Very Good) / Heavily Played (Poor) / Damaged）。Condition Notes はどのカテゴリにも無い。
- No.43 状態表現: 「新品、未使用」→ Used/stored condition（未開封は Sealed package, handled as used/stored collectible）、「未使用に近い」→ Used/stored condition with very minimal signs of use。3本とも Codex版に揃えた。本人談: メルカリ表記は当てにならない、特にカード。カードの一段控えめルール（No.42）も A・C に入れた。DESCRIPTION 規定の例 `Pre-owned, unused` も `Pre-owned, used/stored condition` / `Pre-owned, sealed and unopened` に置換。
- 計画要確認への親判断: Brand 不明は書籍・漫画なら版元、それ以外は Unbranded（Various 不可）／ミニカー単品は D列タグに関係なく 180506、Type 例に Collectible Model Car を併記／Year は全商品で西暦4桁の単年のみ（トレカの詳細例は残す）／IS左詰めは対象1行分に限り行全体の書き直し可／画像保存は doGet 取得を範囲一括、画像ファイル保存だけ1行ずつ／No.40 は C に A の中古前提を入れ、B は used/stored 基調のまま／全件JSONはファイル保存して検索／「例 1回 4〜21行」は B へ入れず A も変更しない。
- 7-① の波及（本人承認 10-13「その方が確実で安全なら」）: 次も「H列の最終使用行の次の行を毎バッチ再取得。途中に空欄があっても穴埋めしない」に揃えた。.gs の翻訳指示文（ダイアログ生成の指示文、1行）／モータース本文3本（構造スキャンの「H列が空の最初の行」は「H列の最終使用行」に）／再出品スキル2本（getRelistingImportSkillContent と getRelistingTranslationSkillContent、各1行。親判断、報告済み）／入口判定の「H列の空き行も消費せず」6本は「次の書込行も消費せず」に。

### 変更ファイル
- ~/.claude/skills と ~/.codex/skills の ebay-translation と ebay-motors-translation（計4本、各リポジトリにコミット済み）。
- EbayTranslationSkill.gs（ルートと Library は同一内容）: 通常本文62ブロック、指示文1行、Motors 5行＋変更履歴、再出品2関数各1行＋変更履歴。再出品2本の版表示は変更履歴連動で 2026-10-13 に上がった。

### 検証（Fact）
- 計画（edit_plan）を独立レビュー2回: 1回目 FAIL 8件 → 修正 → 2回目 PASS（軽微1件のみ残り、実害なし）。
- 実装を独立レビュー: 条件付き PASS。残滓1件＝モータース3本（~/.claude と ~/.codex の motors SKILL.md、.gs）と再出品翻訳の `Pre-owned, unused` は、通常スキルの決定対象外のため未変更。
- A/B は再現結果（sim）と diff 0。C は .gs から生成した本文が再現結果と一致（変更履歴の表現形式による2行目の差のみ）。
- node --check 合格、ルートと Library の .gs は cmp 同一、PII grep 0件。

### 未実施
- 実機確認。

### 次にやること
1. clasp push 完了（pull 前後照合で27ファイル一致）。
2. git push 完了（apps_v3 a2335cb, 9480f64／~/.claude/skills 890ebfe／~/.codex/skills 8205522）。
3. Obsidian ノート追記・Discord 通知 完了。
4. 実機確認（通常・モータースを1回ずつ、行は本人が選ぶ。開始行が「最終使用行の次」になることも確認）。
5. 完了: モータース3本・再出品翻訳の `Pre-owned, unused`・「Unused 自体は可」を外し、通常版と同じ `Pre-owned, used/stored condition` に統一（New は従来どおり禁止。本人「任せるが、Newだけは使わないで」）。clasp push・git push 済み。
6. 完了: 翻訳指示文ダイアログの「生成」ボタンに「生成中…」表示（回転マーク・無効化で二重クリック防止、成功・失敗で復帰）を追加（10a9a27、clasp push 済み・pull 前後27ファイル一致、GitHub push 済み）。本日出た「設定保存失敗: ストレージからの読み取り中にサーバーエラー INTERNAL」は PropertiesService 側の Google 一時エラーで、再度「生成」で回復。

---

## 2026-10-13: 翻訳指示文ダイアログの初期値を「通常」固定＋通常・モータース両スキルに「行ごとの入口判定」を追加（BulkToolsLib clasp push済み・HEAD一致を clasp pull で実測）

### 経緯（Fact）
- ユーザー報告: モータースで翻訳した後、次回ダイアログを開くと「モータース」が選ばれたままになり、切り替え忘れで通常商品をモータース指示文で流してしまい翻訳が止まる。
- 原因: `buildEbayTranslationGeneratorHtml()` がラジオの初期選択に DocumentProperties の `INSTRUCTION_MODE`（前回「生成」時に保存した値）を使っていた。

### 変更（ルート＋Library の EbayTranslationSkill.gs、同一内容。`buildEbayTranslationGeneratorHtml()` のみ）
- ラジオ初期値を固定: `modeNormal` に常に checked、`modeMotors` は未選択。
- 初期選択専用だったローカル変数 `instructionMode`（`getEbayTranslationSetting_` 呼び出し）を削除。
- 「生成」時に選択モードを `saveEbayTranslationSettings` で保存→`generateEbayTranslationInstruction` が `INSTRUCTION_MODE` を読む流れは変更なし。スキル本文（`getEbayTranslationSkillContent` 等）は変更なし。

### 変更②: 行ごとの入口判定（6本の本文に追加。.gs はルート＋Library 同一）
- 対象: 配布版 .gs の getEbayTranslationSkillContent / getEbayMotorsTranslationSkillContent、手元版 ~/.claude/skills と ~/.codex/skills の ebay-translation / ebay-motors-translation（計6本）。各本文に合わせた文言で個別に挿入。本文の他の差異（手元版と配布版の違い）は触っていない。
- 挿入内容（6本共通の意味）: 「書込位置のルール」直後に新節「対象行の入口判定」。翻訳前に各行を「実車に取り付ける／実車で使う部品・アクセサリーか」で判定。通常側は部品行を対象外（何も書かず・H列空き行も消費せず・バッチ出力から除く）、迷う行は通常処理。モータース側は部品でない行（玩具・ミニカー・プラモ・カード・フィギュア・書籍・ゲーム・車と無関係の衣類雑貨）を対象外、「保留の確認」にも detection.held にも乗せない。迷う行はカテゴリ参照に末端カテゴリがあるかで決める。ライダー用ヘルメット・ウェア・グローブ、カーナビ・ドラレコ・洗車用品・車載工具、自動車ブランドのグッズは参照データに末端カテゴリがあるため部品扱い（参照 JSON で実測）。完成車両・作業サービス・卸ロットは飛ばさず従来どおり categoryId 空欄＋理由。
- 最終報告: 飛ばした行を「行番号・日本語タイトル・理由」で列挙し「指示文の種類を『モータース』／『通常』にして、この行だけ流し直してください」と案内。無ければ「対象外の行なし」。通常側の「完了報告は原則1行」に例外を明記。モータース側は保留行一覧より先に出す。
- 付随: 動作手順ステップ1直後に入口判定の副項目、QA の H 列順に「(入口判定で飛ばした行は除く)」、通常C/通常G の「画像は要所のみ」にタイトル・説明で明らかなら画像不要の一文、変更履歴 2026-10-13、手書きの版表示を 2026-10-13 に更新（通常G は CHANGELOG 先頭から自動生成）。

### 検証
- 独立レビュー用サブ（code-reviewer）6項目 PASS＋親確認。`node --check` 合格、ルート版と Library 版の一致。
- clasp push 前に配布先を scratch フォルダへ clasp pull し、手元との差が EbayTranslationSkill の5行だけであることを確認。push 後に再度 clasp pull し、27 ファイルすべて手元と一致。
- 実機（シートでダイアログを開いて「通常」が選ばれていること）は 10-13 にユーザーが実機で確認済み。
- 入口判定: 実装前に6本の挿入位置・衝突ルール・文言案を下書き（gate_plan）→親が確認→適用。元ファイルとの diff が挿入と指定の1行編集のみであることを機械確認。node --check 合格、ルート版と Library 版一致、模C と模X は3行目（description の引用符）のみ差。埋め込み本文を node で生成し、変更前の生成結果との差が挿入分のみであることを確認。独立レビュー（code-reviewer）7項目 PASS、指摘2件（ヘルメット等の誤スキップ・車用品の範囲）を参照 JSON で実測して反映。
- clasp push 前に配布先を scratch へ clasp pull し差が EbayTranslationSkill のみを確認、push 後に再取得し 27 ファイル一致。
- 実機（実データで通常・モータースを1回ずつ流し、混在行が飛ばされ報告に載ること）は未確認。

### 次にやること
1. 実機確認: 実データで通常・モータースを1回ずつ流し、混在行が「何も書かれず」「最終報告に行番号つきで載る」ことを確認する（検証対象の行はユーザーが選ぶ）。
2. 手元版（~/.claude・~/.codex）と配布版（.gs 埋め込み）の本文を項目ごとに両方向で精査し、取り込む点を1つずつユーザーが決める（差があること自体は意図的。不具合扱いしない）。本セッションで差分の仕分けは一度済み（配布版のみ: 10-04 Windows版Codex・メルカリShops URL非加工・QA の D/F 独立の明文／手元版のみ: 年は単年・中古前提・体数換算表・カード枚数の曖昧値禁止・タグとカテゴリIDの軸分離・画像はURLのみ、ほか）。
3. git push（3リポジトリ 03aa7bd / f3fd61d / 5727d80）・Obsidianノート（開発ログ/ebay-translation_スキル運用ルール.md）は 10-13 完了。

### 注意（本人からの訂正 10-13）
- 手元の ~/.claude・~/.codex のスキルは本人専用にカスタマイズしたもので、配布版（.gs 埋め込み本文）と内容が違うのは意図どおり。差分を不具合扱い・一方向の同期提案をしない。ただし「配布版にあって手元版に無い良い点」「その逆」はあり得るので、改修が一段落した最後に両方向で項目ごとに精査し、取り込みは本人が1つずつ決める。

## 2026-10-04: 翻訳スキル本文に画像 URL 使用時の手順と Windows 版 Codex での取得方法を追記（commit 7027e03、BulkToolsLib clasp push済み・HEAD一致を clasp pull で実測）

### 経緯（Fact）
- Windows + Codex の利用者が、配布版スキルで翻訳を実行できなかった（利用者からの報告）。事象は2段階。
  1. doGet の `safeImages` が空で `mercariUrls` の URL に進み、画像取得が全件 HTTP 404。対象はメルカリ Shops の画像（URL 末尾が `.jpg@jpg`）。こちらの実測で、この形の URL はそのままなら 200、`@` を `%40` に変えると 404。
  2. curl は `SEC_E_NO_CREDENTIALS`、PowerShell は `Authentication failed` で HTTPS 通信が失敗。サンドボックス外実行は利用者環境で許可されなかった。
- 2 は Windows 版 Codex のサンドボックスの既知の不具合（openai/codex issue #17459 / #50582 / #46726）。Schannel を使う通信が失敗し、Node.js と Python は影響を受けない。
- 利用者のスキルを「Node.js または Python で取得、URL を加工しない」に書き換えたところ、2 件の翻訳が完了まで通った（Codex 同梱の Node.js v24 / Python 3.12 が入っていた）。

### 変更（ルート＋Library の EbayTranslationSkill.gs、同一内容。`getEbayTranslationSkillContent` のみ）
- 「画像入力」の章の「使い方 (行ごと)」に 3 行追加: URL 使用時はファイルへダウンロードして読む／URL を加工しない（`@` を `%40` にしない）／個別 URL が 404 等のときは加工して再試行せず「失敗時の最小ハンドリング」に従う。
- 同章に「HTTPS 取得の方法」の項目を追加: Windows 版 Codex では curl と PowerShell を使わず Node.js（`fetch`）または Python（`urllib.request`）で取得、保存先は OS の一時フォルダ、通信が全く通らない場合は報告して停止。
- 「必要な接続」「カテゴリ参照 JSON の取得」「base64 をモデル文脈に通さない」の 3 か所に、Windows 版 Codex での方法を一言追記。
- CHANGELOG 先頭に 2026-10-04 を追加（版 2026-10-04）。
- base64 優先（`safeImages` があればそれだけ使う）の方式は変更なし。最終チェック・再出品取り込み・再出品翻訳・モータース翻訳の各スキル本文は変更なし（生成本文の前後一致を機械確認）。

### 検証
- 2 者レビュー PASS（独立レビュー用サブ＋親）。指摘 3 件のうち 2 件を反映（停止とスキップの書き分け、一時フォルダの表記）。
- `node --check` 合格、ルート版と Library 版の一致、他スキル 4 本の生成本文の前後一致を機械確認。
- clasp push 前に配布先を clasp pull し、手元との差が今回の修正分だけであることを確認。push 後に再度 clasp pull し、27 ファイルすべて手元と一致。

### 未確認（Unknown）
- 修正後の配布版スキル本文そのものを Windows 実機で通した確認はしていない（利用者環境で通ったのは、同趣旨の指示文を手作業で入れた版）。
- `safeImages`（base64）が返る行を、Windows 版 Codex が Node.js / Python で復号する流れは実機未確認。
- 404 の原因が実際に `%40` への変換だったかは未確認（実測できたのは「`%40` にすると 404 になる」まで）。
- 設定は「セル内画像 1 枚」なのに、メルカリ Shops の行で 1 枚目も `=IMAGE(URL)` 式になっていた理由は未調査。

### 触らないもの（ユーザー指示 2026-10-04）
- モータース翻訳スキル本文は触らない。curl 前提の記述が残っているが、対応しない。

## 2026-09-09: 翻訳指示文に「着手前の約束」を追加（commit aaf816d、BulkToolsLib clasp push済み・HEAD一致を clasp pull で実測）

### 経緯（Fact）
- ebay-translation 実行時に AI がスキル本文を読まず独自スクリプトで動き、v5インポートの空き行を確認せずに既存データを上書きした事故があった（ユーザー報告）。
- スキル本文には第0ルール（スキル記述最優先）・H列毎バッチ再取得・上書き厳禁が既にあったが、指示文側には遵守や空き行確認への言及がなかった。

### 変更（ルート＋Library の EbayTranslationSkill.gs、同一内容）
- `buildEbayTranslationInstruction_()` の return 配列末尾に「【着手前の約束（必読）】」＋5項目を追加: ①スキル全文を読む（読まなくてよい・守らなくてよいルールは無い）②手順どおり実行、独自スクリプト・別方式・追加作業禁止 ③書込先シート（targetSheet 変数）の H 列を実データで再取得し空き行を正確に把握、上書き・飛ばし禁止 ④書込後に連続行・既存データ不変を機械的に確認 ⑤着手前に遵守を一言宣言。
- スキル本文（getEbayTranslationSkillContent）と CHANGELOG は未変更（版 2026-09-04 のまま）。
- 2者レビュー PASS（code-reviewer サブ＋親）。Library を clasp push 後、別フォルダに clasp pull して EbayTranslationSkill が手元と一致することを diff で実測。

### 同日追加: 商品状態の判断ルール2項目＋既存行修正（commit 6be6855、BulkToolsLib clasp push済み・HEAD一致を clasp pull で実測）
- 背景（Fact、LINE サポートログ `~/Desktop/[LINE]秋場史康さんRoyalサポート（ebay）.txt` 2026-09-03/09-09）: 利用者の中古時計が新品として出品され、バイヤーから「中古なのに新品表示」「新品未使用・箱と保証付きのはずが無い」とクレーム。利用者の TagShipping には「時計 中古」のような状態別タグがある。
- 仕組み（Fact、コード確認）: V5作業シートのタグ判定ONでは AE列(状態) = TagShipping P列をD列タグで INDEX/MATCH（PがAI/空なら$P$2）。つまり新品/中古はタグ経由で決まる。ソースシートに状態専用列は無い（説明文と画像から読む）。スキル本文は「タグは配送カテゴリで選ぶ・画像不使用」だったため、状態別タグがあると状態を見ずに選ぶ構造だった（Inference）。
- 変更（指示文のみ）: 着手前の約束に ⑥状態（新品/中古/傷・汚れ・欠品）はソース原文と画像を見て1行ずつ判断、中古を新品扱いしない（新品=箱・保証書付きと解釈される） ⑦状態で分かれたタグは状態判断に基づいて選ぶ、を追加。既存行「タグ判定 (画像は使わない)」を「基本は配送カテゴリで選ぶ。状態で分かれたタグがある場合のみ、上記の状態判断を使う」に修正。
- 2者レビュー PASS。レビュワー指摘: スキル本文側（getEbayTranslationSkillContent）に「タグ判定は配送カテゴリ／画像不要／画像はタグ判定に使わない」が4箇所（実行運用ステップ3・タグ判定・画像の役割・タグ(D列)セクション）残っており指示文と食い違う。**次セッションでスキル本文側を同期する（CHANGELOG 追加・版更新・SKILL.md 2箇所も同期）。**
- 未確認（Unknown）: 利用者側の TagShipping P列/P2 の実設定。9/3 の件が P列設定起因か AI のタグ誤選択起因かは未特定。

### 未確認（Unknown）
- 実機ダイアログ「📋 選択行の翻訳指示文を作成」で生成した指示文の末尾表示は未確認。次回スキル実行時に確認する。

---

## 2026-09-04: 製造国に China を使わないルールを配布スキル本文へ追加

（commit 6d7c832、BulkToolsLib clasp push済み・HEAD一致を clasp pull で実測）

### 経緯（Fact）
- ebay-translation 実行中（ソース 244〜270 → v5インポート L244〜L270）、中国ブランド TOPTOY の Country/Region of Manufacture を China と書いたところ、ユーザー指示「中国は絶対使うな。日本にしなさい」。
- スキル本文・claude-rules-ref・CLAUDE.md のどこにも China 禁止は書かれていなかった（規則は「ブランド国で判定、辞書外は Japan」のみ）。口頭ルールが未反映だった。

### 変更（ルート＋Library の EbayTranslationSkill.gs、同一内容）
- `getEbayTranslationSkillContent()`: 製造国判定の箇条書き末尾に「China は絶対に使わない。中国ブランド (TOPTOY 等)・中国製でも Japan。Description に Made in China も書かない。書込後 QA で China を機械検索」を追加。CHANGELOG 先頭に 2026-09-04 を追加（版は元から 2026-09-04）。
- `getRelistingTranslationSkillContent()`: 製造国対応表に「中国ブランド・中国製 → Japan」行を追加。
- 同じ1行を `~/.claude/skills/ebay-translation/SKILL.md` と `~/.codex/skills/ebay-translation/SKILL.md` にも追加（版 2026-09-04）。

### 未同期の差分（Fact、今回は触っていない）
- 配布本文の CHANGELOG には「eBay 公式サイズ標準化ガイドとの照合（2026-09-04、S/M 等複合表記を全カテゴリ不可）」があるが、手元の Claude/Codex 用 SKILL.md にはこの変更が入っていない。次に SKILL.md を触るときに揃えること。

---

## 2026-09-04: 為替自動更新の前日値取得を修正（commit 9696adc、BulkToolsLib clasp push済み）

### 症状
- 5シート中2シート（例: 「DPJ 一般」）で作業シート C2（使用為替）が前日値 159.088772 のまま。正常シートは 156.019704。

### 原因（Fact、実機ログ＋API直叩きで確認）
- コード・ライブラリ版は全シート同一（Apps Script API で取得して比較）。コード差ではない。
- 毎日9時トリガーが 09:02:25 JST に実行され、API（open.er-api.com）の日次更新 09:02:31 JST の6秒前だった → 前日値を取得。次回更新予告は 09:21 JST で日によりずれる。
- API は Cloudflare 経由で `cache-control: public, max-age=3600`。切替直後は最大1時間古い値が返り得る。
- 9/2→9/3 で USD/JPY が 159.6→156.0 と急変したため表面化。普段は差が小さく気づかなかった。

### 修正（ルート＋Library の Utils.gs / コード_Part3、計4ファイル）
1. `updateExchangeRate`: URL に `?_=Date.now()` を付与し `Cache-Control: no-cache` ヘッダー送信。`time_last_update_utc` をログ出力。
2. `setupExchangeRateUpdateTrigger`: `atHour(9)` → `atHour(11)`。
3. メニュー文言・状態確認文言・ログ文言を「毎日午前11時」に統一（誤記「1時間ごと」も修正）。
- 2者レビュー PASS（code-reviewer サブ＋親）。push 後に Apps Script API で HEAD を再取得し、27ファイル全一致を実測。

### 追加修正: トリガー時刻の自動移行（同日、Library/Utils.gs、BulkToolsLib push済み・HEAD 27ファイル一致を実測）
- 背景: 利用者は30〜40人、全員が BulkToolsLib を HEAD 参照。トリガー時刻は登録時に固定されるため、コード変更だけでは既存9時トリガーは変わらない。全員にアナウンスせず反映するため自動移行を実装。
- 仕組み: `updateExchangeRateAutomatically` 冒頭で `migrateExchangeRateTriggerIfNeeded_()` を呼ぶ。DocumentProperties `FX_TRIGGER_HOUR` が現行値（定数 `FX_TRIGGER_HOUR_`=11）でなければ、新11時トリガー作成 → 記録 → 旧トリガー削除（新トリガーは getUniqueId で除外）。作成失敗時は削除に到達せず翌日再試行。関数自体は例外を外に出さない。
- `setupExchangeRateUpdateTrigger` は記録を書き、`removeExchangeRateUpdateTrigger` は記録を消す。
- 使用サービスは既存と同じ（ScriptApp / PropertiesService / Logger）で新規スコープなし → 利用者に再認可プロンプトは出ない（Library/appsscript.json は oauthScopes 明示なし＝自動検出）。
- 期待動作: 翌日9時台の実行で各シートが自ら11時へ移行。その日1日分は前日値の可能性が残るが、翌々日以降は当日値。
- 既知の限界（レビュー指摘）: 1シートに複数ユーザーが個別にトリガー登録している場合、最初に発火した1人分しか移行されない（他人のトリガーは見えない仕様＋記録がドキュメント共有のため）。レート更新の欠落や無限増殖は起きない。
- 2者レビュー PASS（code-reviewer サブ＝Warning付きPASS、親 PASS）。
- 確認方法: 翌日、任意のシートの Apps Script「実行数」で updateExchangeRateAutomatically のログに「為替トリガーを11時へ自動移行しました」が出る → 翌々日 11時台に実行され C2 が当日値。

### ユーザー側の残作業
- なし（自動移行）。急いで当日値にしたいシートだけ、初期設定の保存 または 翻訳/価格計算の実行。

### 未実施
- なし（GitHub push 済み: 9696adc / 998f6d1 / 5cee073 / bec5e9c）。翌日以降の実機確認（自動移行ログ→翌々日 C2 当日値）のみ。

---

## 2026-06-12: V5タグ自動判定 自動ON修正 完了 + 新V5刷新の企画（途中）

### 完了（commit 5cba599、BulkToolsLib clasp push済・GitHub push済）

- **問題**: ユーザーには設定ダイアログで「V5ルート」のチェックだけを案内していたため、「タグ自動判定 > 商品状態」が未保存のシートでは `clearSelectedRowsOnly` でAE列（商品状態）の数式が消えていた（DocumentProperties `TAG_OVERRIDE_CONDITION` 未設定のシートはAE列がクリア対象になる仕様だった）。
- **修正**（ルート+Library 計8ファイル: Config.gs / Translation.gs / コード_Part1 / コード_Part3）:
  1. 設定保存時、V5有効なら TAG_OVERRIDE_* 全12キーを 'true' で強制保存（コード_Part3 saveIntegratedSettings、isV5ブロック内）
  2. 実行時、B1='V5 ON'（isV5WorkSheet_）なら保存値に関わらずON扱い（Config.gs getSettings の v5AllOn / コード_Part1 clearSelectedRowsValues / Translation.gs Step6）→ 再保存不要で既存V5ユーザーも救済
  3. clearSelectedRowsOnly の確認ダイアログ文言を実動作（keepAE 判定）と連動
- 2者レビューPASS（code-reviewerサブ＋親）。push後に clasp pull で再取得し、デプロイ反映をマーカー文字列で実測確認済み。

### 未解決1: TagShipping S1/T1ヘッダー問題（実機確認待ち）

- 報告: V5選択時にS/T列ドロップダウンは入るが、S1=利益方法 / T1=送料方法 のヘッダーが書かれないシートがある。
- 調査済みFact: デプロイ済みBulkToolsLib HEADと手元コードは全26ファイル完全一致（clasp pullで実測）。コード上は `ensureTagShippingSheet_`（コード_Part3）がヘッダー書込→ドロップダウン適用を同一関数内で必ず両方実行する。ヘッダーだけ欠ける経路は見つからず。S1/T1に別の値が入っている場合のみスキップ（Apps Scriptログに警告が残る仕様）。
- 次の一手: 該当シートのURLをもらい、S1/T1の実値とログを実機確認。

### 未解決2: 新V5刷新の企画（次回ここから再開）

- ユーザー意向: 今までの機能（旧翻訳など）を外し、**V5の機能だけの新しい一括シートを作りたい**。既存版は今まで通り使う人のために**残す**。
- 提示済みの選択肢（ユーザー回答待ち）:
  - 案A（推奨として提示）: 新ライブラリを別GASプロジェクトとして新規作成。既存BulkToolsLib無影響でリスクゼロ。共通修正は2か所メンテになる。
  - 案B: 既存ライブラリ内に新V5モードを同居。メンテ1か所だが、修正のたびに既存ユーザーへの影響リスク。
- 方式決定後、着手前に「V5の機能の正確な範囲」（新版に残す機能一覧）の洗い出しが必要。

### 既知の小課題（今回未対応）

- ルート `Config.gs` とLibrary `Config.gs` にタグ辞書の未同期差分（ルート側にのみ「音楽CD」「映像作品」等が存在、Library未反映）。同期ルール違反状態。扱いは次回ユーザーに確認。

---

## 2026-05-27: TagShipping S/T列追加 — 全段階完了 (harness-20260526-233054)

> **状態**: 全段階完了。commit 5 件 main push 済み (`899d11a..b2a2f9d`)、Library clasp push 2 回完了 (27 files)、椛島さん実機 OK。

### 完了 commit (5 件)

| Hash | 内容 |
|---|---|
| `678f913` | feat(TagShipping): S/T列(利益方法/送料方法)追加 + U/V→W/X列マイグレーション (段階1) |
| `f967ad8` | feat(setup): V5 利益計算方法ラジオを「タグ別利益計算/利益額計算」に変更 (段階2、Option A=value 継続) |
| `07b4da5` | feat(pricing): AQ/AR/AS補助列+TagShipping S/T列で行ごと利益・送料切替+1-3行目ガード3重防御+保護範囲+フェイルセーフ (段階3) |
| `f93b231` | fix(stage3): E-02 round1指摘修正 (技術的負債コメント + 外側snapshot bracket + JSDoc + 定数化) |
| `b2a2f9d` | fix(stage3): applyAuxColumnsProtection_ から setUnprotectedRanges([]) 削除 (Range Protection API 仕様) |

### 実装範囲

- **Config.gs**: HEADERS 18→20 (S=利益方法, T=送料方法), TAG_LIST_START_COL 21→23, METHOD_VALUES 定数 (Object.freeze)
- **コード_Part3 ensureTagShippingSheet_**: S/T ヘッダー追加 + U/V→W/X 移行 (べき等、OLD_UV_START_COL=21 定数化)
- **コード_Part3 applyTagShippingValidations_**: S/T 列ドロップダウン (setAllowInvalid=false), stDataRows=Math.max(100)-1
- **Utils.gs buildTagOverrideMap_**: 列数 18→20, profitMethod/shippingMethod (NFKC normalize) 追加
- **SetupDialog.txt + Library/HtmlTemplates.gs**: V5 利益ラジオラベルを「タグ別利益計算/利益額計算」に変更 (value=RATE/AMOUNT 継続=Option A)
- **Utils.gs**: validateTagShippingMethods_, buildAQFormulas_, buildARFormulas_, buildASFormulas_ 新規
- **コード_Part3**: ensureAuxHeaders_, seedAuxColumns_, applyAuxColumnsProtection_, applyCalculationFormulas V5 ブロック (3 重防御)

### 3 重防御 (赤字直結対応、Sprint Contract v3.1 §6 完全準拠)

| Layer | 内容 | 実装場所 |
|---|---|---|
| Layer 1 物理ガード | getRange(5, AQ_COL, n, 1) のみ書き込み | seedAuxColumns_ |
| Layer 2 ヘッダーべき等 | 4 行目に想定外値 → throw | ensureAuxHeaders_ |
| Layer 3 snapshot 検証 | 1-3 行目 JSON.stringify 前後比較 → throw | seedAuxColumns_ (内側) + applyCalculationFormulas (外側、二重) |

### 保護範囲 AQ1:AS3 (Range Protection)

- `getRange(1, AQ_COL, 3, 3).protect()` + `setWarningOnly(false)` + `addEditor(Session.getEffectiveUser())` + description で idempotent
- ⚠️ **`setUnprotectedRanges([])` は Sheet Protection 専用 API。Range Protection で呼ぶと例外。** (Hotfix b2a2f9d で削除済み、再発防止)

### E-02 検察官レビュー結果

| 段階 | round1 | round2 | findings |
|---|---|---|---|
| 段階1 | PASS_WITH_MINORS (M1+L1) | PASS | 修正 2 件 (OLD_UV_START_COL + stDataRows) |
| 段階2 | PASS (findings ゼロ) | (skip) | - |
| 段階3 | FAIL (M2+L2) | PASS | 修正 4 件 (技術的負債 + 外側 snapshot + JSDoc + 定数化) |

### 技術的負債 (Sprint Contract v3.1 §13-G、4 ファイル冒頭コメント追記済)

AQ/AR/AS 列は **1-3 行目 (既存設定: AQ=配送式, AR=ラベル, AS=プロンプトID/自動選択モード)** と **4 行目以降 (本機能: 利益・送料計算補助)** で用途が分断されている。将来フェーズで「設定値を別シートに分離」して列を一本化することを推奨。

### 既知の追加課題 (次回改修時に検討)

- `writeTagListToSheet_` 内の「Q-R 列をクリア」コメントが TAG_LIST_START_COL=23 変更後と乖離 (今回スコープ外、コード自体は正常)
- W 列 (作業シート) の利益額モード行の表示が紛らわしい (計算には使われない、将来フェーズで整理推奨)

### バックワード互換性

- value 属性 RATE/AMOUNT 継続 (Option A) で既存 DocumentProperties (`V5_PROFIT_METHOD='RATE'`) そのまま動作
- TagShipping S/T 列が空のタグはフォールバック (「タグ別利益率」「タグ別送料」)
- AQ2/AQ3 既存 X 列絶対参照は不変、AR2/AR3/AS2/AS3 既存値は保護範囲で物理ブロック

### 学習 / 教訓

- **GAS API 仕様は実機で必ず検証**: setUnprotectedRanges([]) の挙動を確認せず Sprint Contract pseudocode をそのまま実装した結果、初期設定で実機エラー発生 → 1 行削除 hotfix で復旧
- **child-a の独断 commit 防止**: 段階3 で child-a が独断 commit (07b4da5)。今後 child は親指示まで commit しない (Sprint Contract v3.1 §9 のレビューサイクル準拠)
- **child-c 検察官レビューは 2 周必要**: 段階3 round1 で 4 件 (M2+L2) 検出、round2 で全解消確認 → PASS。椛島さん方針「LOW パス禁止」厳守
- **Option A の有効性**: value 属性継続でラベルだけ変更 → 既存 DocumentProperties そのまま動作 (移行コード不要、互換性完全)

---

## 2026-05-26 夜: TagShipping S/T列追加 — 設計確定 + 依存検索完了（履歴）

> **状態**: 設計フェーズ完了 (harness-20260526-151218)。本セッション (harness-20260526-233054) で実装完了 → 上記「2026-05-27」セクション参照。

### このセッションで完了したこと（commit/push なし、設計確定のみ）

1. **要件確定 (椛島さんとの対話)**:
   - V5 利益計算ラジオを「タグ別利益計算 / 利益額計算」に変更
   - V5 送料計算ラジオは「タグ別送料 / 固定金額」維持
   - 「タグ優先」チェック新規追加は **不要** (V5 ラジオで完結)
   - TagShipping S列「利益方法」(タグ別利益率 / 利益額（Profit_Amounts参照）)
   - TagShipping T列「送料方法」(タグ別送料 / 固定金額（Profit_Amounts参照）)
   - TagShipping U/V → W/X 列移行 (1-3 行目は触らない、視覚的区切り)
   - 行ごと混在 OK (R 列に IF 分岐)、タグ別モード時は H1/J1 を空にする
2. **3 者協議 (GPT-5 + Gemini + Claude) 2 ラウンド**:
   - Round 1: HIGH リスク 3 点 (R 列 800文字, IFERROR 赤字フォールバック, 中間状態リスク) → 補助列方式採用
   - Round 2: 3 補助列分離案合意、AW 使用中 → 椛島さん指示で AQ/AR/AS の 4 行目以降採用
   - v3.1 追加: ドライラン、依存検索、保護範囲、冪等性、サンプリング監査、技術的負債明示
3. **依存検索 (Read-only ドライラン) 完了**:
   - 総合リスク: **LOW** (設計通り 4 行目以降のみ操作なら問題なし)
   - 新発見: X 列 (配送方法) 全行が `$AQ$2` `$AQ$3` を絶対参照 → **AQ2/AQ3 絶対書込み禁止**
   - 新発見: `Translation.gs:103/116` / `コード_Part1:1318/1894/3226` が `AS2/AS3/AQ2/AQ3` を `getValue()` → 触らなければ OK
   - 既存物理保護範囲・条件付き書式・他シート参照 ゼロ件 (LOW リスク確認)

### 次セッションで読むべきファイル (フルパス・必読)

> ⚠️ ハーネスセッション (`harness-20260526-151218`) は終了済の可能性あり。下記ファイルは保管されている。

| 種類 | パス |
|---|---|
| **Sprint Contract v3.1 (設計確定書)** | `/Users/naokijodan/.tmux-harness/sessions/harness-20260526-151218-dc88b44b/contracts/master-tag-shipping-method.md` |
| child-a 報告: 列移動・既存式・Profit_Amounts 構造 | `/Users/naokijodan/.tmux-harness/sessions/harness-20260526-151218-dc88b44b/reports/child-a-task02a-20260526-160000.json` |
| child-b 報告: 依存検索ドライラン結果 | `/Users/naokijodan/.tmux-harness/sessions/harness-20260526-151218-dc88b44b/reports/child-b-task03b-20260526-231056.json` |
| child-c 報告: Obsidian + 実シート初回確認 | `/Users/naokijodan/.tmux-harness/sessions/harness-20260526-151218-dc88b44b/reports/child-c-task01c-20260526-152053.json` |
| child-a 報告: 初回コード調査 | `/Users/naokijodan/.tmux-harness/sessions/harness-20260526-151218-dc88b44b/reports/child-a-task01a-20260526-153000.json` |
| child-b 報告: tagOverride* パターン | `/Users/naokijodan/.tmux-harness/sessions/harness-20260526-151218-dc88b44b/reports/child-b-task01b-20260526-152102.json` |

これらを読めば、設計の全貌・Fact・絶対遵守ルールがすべて分かる。

### 実装フェーズ (段階1〜3、各段階で commit、clasp push は段階3 後一括)

**段階1: TagShipping 列構造変更**
- `Config.gs` / `Library/Config.gs`: HEADERS 18→20 (S=利益方法, T=送料方法 追加), TAG_LIST_START_COL 21→23, METHOD_VALUES 定数追加
- `コード_Part3_メニュー・設定関連.gs` / `Library/`: ensureTagShippingSheet_ に S/T 移行 + U/V→W/X 移行処理を追加、applyTagShippingValidations_ に S/T ドロップダウン追加
- `Utils.gs` / `Library/Utils.gs`: buildTagOverrideMap_ 列数 18→20、profitMethod/shippingMethod フィールド追加
- コミット: `feat(TagShipping): S/T列(利益方法/送料方法)追加 + U/V→W/X列マイグレーション (段階1)`

**段階2: SetupDialog V5 利益ラジオ改修**
- `SetupDialog.txt`: V5 利益計算方法ラジオを「タグ別利益計算 / 利益額計算」に変更
- `Library/HtmlTemplates.gs`: convert_html_to_gs.py で再生成
- 既存の前回値保持ロジック (V5 ラベル) を新ラベルにマッピング
- コミット: `feat(setup): V5 利益計算方法ラジオを「タグ別利益計算/利益額計算」に変更 (段階2)`

**段階3: 補助列 AQ/AR/AS + 計算式 + 1-3 行目ガード + 保護範囲 + フェイルセーフ**
- `コード_Part3` / `Library/`:
  - `seedAuxColumns_(sheet, lastRow)` 新規: 5 行目以降に AQ/AR/AS の式を seed (1-3 行目を物理参照しない)
  - `ensureAuxHeaders_(sheet)` 新規: 4 行目に「適用利益率」「適用利益額」「適用送料」をべき等設定
  - `applyAuxColumnsProtection_(sheet)` 新規: `AQ1:AS3` 保護範囲 (管理者+GAS のみ編集可) 設定
  - `applyCalculationFormulas` 改修: スナップショット検証 → ヘッダー → 補助列 seed → R/U/T 列の式変更
- `Utils.gs` / `Library/`:
  - `validateTagShippingMethods_(sheet)` 新規: S/T 列の値検証 throw
  - `buildShippingFormulas_` 改修: T 列の式を AS 参照に変更
- コミット: `feat(pricing): AQ/AR/AS補助列+TagShipping S/T列で行ごと利益・送料切替+1-3行目ガード3重防御+保護範囲+フェイルセーフ (段階3)`

**リリース** (段階3 完了後、一括 clasp push):
1. clasp push 前に椛島さんに報告 → 承認
2. `cd Library && yes | clasp push -f`
3. Main.js 不変なのでユーザーシート再 push 不要
4. 椛島さん実機確認

### 絶対遵守ルール (赤字直結リスク、新セッションは必読)

1. **作業シート AQ2/AQ3 に絶対書込み禁止**: X 列全行が `$AQ$2` `$AQ$3` を絶対参照しているため、変更すると全行 X 列 (配送方法) が破壊される
2. **作業シート AS2/AS3 に絶対書込み禁止**: `Translation.gs` / `コード_Part1` が `getValue()` で読む (プロンプトID, 自動選択モード)
3. **作業シート AR2/AR3 に絶対書込み禁止**: 静的ラベル ("使用プロンプト", "プロンプト選択")。初期設定実行時のみ書き換え、通常運用では不変
4. **1-3 行目への書き込みを 3 重防御で物理的に防ぐ**:
   - 防御1: GAS で `getRange(5, col, n, 1)` のみ使う (1-3 行目を物理参照しない)
   - 防御2: 4 行目ヘッダーべき等チェック (既存値があれば throw)
   - 防御3: seed 前後で 1-3 行目スナップショット → diff != 0 で throw
5. **AQ4/AR4/AS4 ヘッダー + AQ5+/AR5+/AS5+ の式 seed のみが許可される**
6. **検証は実シート `1uLTVBPb1tRzjiEHg-clDwHGs8YHuZkVyGA6TaR3jhC0` (V5 ワークブック、gid 1116471535 = 作業シート)。配布用 `1p3gC...` や旧シート `10AXSED...` と取り違え禁止**
7. **git add -A 禁止、ファイル明示**
8. **ライブラリ同期必須 (ルート + `Library/`)**、`ScriptProperties` 禁止 (DocumentProperties のみ)

### 教訓 (このセッションの認識ミス、再発防止)

- AT 列を空きと誤認 (実は ARRAYFORMULA で重複チェック使用中) → **列の用途は実シートで FORMULA 取得して Fact 確認すること**
- 「作業シート」と「v5インポート」を混同 → **シート名は spreadsheet タイトル + シート名 (gid) で常に明示する**
- シート ID `10AXSED...` と `1uLTV...` の混同 → **作業対象 spreadsheet ID は明示的に Fact 確認する**

### Profit_Amounts シート構造 (Fact 確認済、Sprint Contract 参照)

`1uLTVBPb1tRzjiEHg-clDwHGs8YHuZkVyGA6TaR3jhC0` の Profit_Amounts シート:
- A = Cost Range (Min) — 仕入価格閾値下限 (VLOOKUP TRUE の検索対象)
- B = Cost Range (Max) — 範囲上限 (未使用)
- **C = Profit Amount (JPY)** — 利益額
- **D = 想定送料** — 送料額
- E = 説明 — コメント欄

---

## 2026-05-26: V5固定設定・生成ボタンUX・Profit_Amounts堅牢化

> 一連の改修。詳細は Obsidian 開発ログ参照。

### 完了内容
- **V5固定設定（課題A）**: `0b65f20` V5ルートで送料・利益の固定設定を可能に（V5設定に2選択追加・固定時は配送系タグ判定を除外しFIXED式・フェイルセーフ）。
- **生成ボタンクリック感**: `dd9db77` 翻訳指示文生成ダイアログの生成ボタンに :hover/:active/transition を追加。
- **Profit_Amounts 堅牢化（課題B）**: 次のコミット
  - 数式: GASが正規最終行を算出し `$A$2:$C$<n>` を埋め込み（残骸を除外）。
  - validateProfitAmounts_: A列の数値・厳密昇順、C/D列の数値・非負を検証し違反なら throw で価格計算停止。
  - 最大超過警告（B案）: 仕入が正規最大を超えた件数を完了メッセージに `⚠ N件` 表示＋Logger。
  - 背景: ユーザー実シートで「正規データ(A2-A742, 2,507,000まで)＋空行＋下に古い残骸(74000円台 約1000行)」があり COUNTA=1742 に膨らみ VLOOKUP TRUE が昇順崩壊で誤動作する事故が発生。残骸削除＋堅牢化で解決。
- **V5前回値保持**: 次のコミット
  - SetupDialog の V5ラジオを scriptlet 化（`<?= currentV5ProfitMethod === 'RATE' ? 'checked' : '' ?>` 等）。
  - コード_Part1 で `currentV5ProfitMethod`/`currentV5ShippingMethod` を docProps から template に設定。

### 重要な学び
- 配布製品では Profit_Amounts の設計がユーザーごとに完全にバラバラ（ARRAYFORMULA自動生成・99円刻み1742行など）。3者協議で「数式の正規範囲限定＋GAS検証で異常時停止」の2層防御を採用。
- 検証で配布用シート(1p3gC…)とユーザー実シート(10AXSED…)を取り違えた反省。今後は**実シートで検証**する。

---

## 2026-05-25: route② サイドパネル翻訳のデッドロック修正

> route②(司令塔方式サイドパネルバッチ翻訳)で「開始もキャンセルもできない」デッドロックを解消。

### 症状
サイドパネルが固まり、開始ボタンは「既に翻訳ジョブが実行中です」で拒否、キャンセルボタンは disabled で押せない。前回のジョブ(例:331-332行 running)がブラウザ/パネルを閉じた後も DocumentProperties キー EBAPI_SB_JOB に running のまま残ることが発端。

### 原因(Fact・実コード確認)
- サーバー ebApiSbStart(EbayTranslationApi.gs 1904-1906): status==='running' を無条件拒否。
- クライアント initState(CommandSidebar.txt): running 検出時に案内ログのみ。setRunningUi も再開も呼ばず、キャンセルボタン(HTML初期disabled)を有効化しない。

### 修正(CommandSidebar.txt のみ・サーバー不変)
「再開待ち(pendingResume)」状態を新設。既存の開始ボタンを流用しラベルを「再開」に切替(ボタン新設はしない)。

1. initState: running 検出で pendingResume=true、開始(再開)・キャンセル両ボタン有効化、入力欄disabled(自動再開はしない)。
2. onStart: pendingResume 時は ebApiSbStart を呼ばず runNext を直接再開(job.nextRow から継続)。
3. onCancel: ebApiSbCancel でジョブ削除→通常状態へ。失敗時は stopLoop せず再操作可能を維持。
4. onStartSuccess: {ok:false} 時に initState() で自己同期(別経路のデッドロック防止)。
5. initState 成功ハンドラ冒頭に if(isRunning) return(非同期競合防止)。

### レビュー・反映
- 2者レビュー(Claude親 + Gemini検察官)で両者PASS。Gemini指摘 HIGH2/MEDIUM2/LOW1 + 再レビューHIGH1 を全反映。
- ライブラリ clasp push 済(Pushed 27 files、scriptId 1GjyV4kQ...)。Main.js不変のためユーザーシートpush不要。
- 動作確認(実機): キャンセル(リセット)→新規開始→完了 OK。「再開」ボタンでの続き処理は実機未検証(コードレビューでは整合確認済)。

---

## 2026-05-23: eBay カテゴリID の AI判定方針＋絞り込み参照リスト（新タスク）

> 旧 HANDOVER の「カテゴリID＝タグとのマッチングでプログラム化（公式ID参照シート）」は**廃止**し本方針に置換。詳細 memory: `project_bulksheet_category_ai.md`。

**方針（確定）**: カテゴリID は AI に判定させる。参照リストを用意するが **AI はライブラリ/シートを自分では読めない**（見えるのはプロンプト＋web検索のみ）。よって GAS コードが商品ごとに「関係ジャンル分だけ」を参照リストから抜き出してプロンプトに渡す（スライス投入）／または AI出力IDをコードが許可リストで検証する。元データはライブラリにハードコード（配布製品なので全ユーザーに自動配布・一括更新）。

**成果物（~/Desktop/）**:
- `ebay-categories-curated.csv` / `.xlsx` … 絞り込み済み **4,895件**（列: categoryId, department, fullPath）。15,111→4,895。
- `category-curation-rules.md` … 全34部門の絞り込みルール（再生成の仕様書）。
- `ebay-departments-overview.md` … 全部門のサブ枝マップ（件数・Other-ID 付き）。
- `ebay-categories-full.csv` … 絞り込み前 全15,111件。

**全件取得元（Fact）**: eBay Manager（~/Desktop/ebay-manager）の本番OAuth＋Taxonomy API `getCategoryTree`（EBAY_US, treeId 0, treeVersion 134）。

**粒度原則**: 詳細は Item Specifics が持つのでカテゴリは粗くてよい。コア（トレカ/アニメ/フィギュア/時計/カメラ/骨董/コイン等）のみ全残、周辺は Other 代表に畳む。

**安全（web検索）**: web検索は OpenAI 側で実行され自アカウントは無関係。仕入れ元URLをAIに渡さず一般/公式確認に限定すれば一括でも可。タイトル補助にも有効。

**次の実装（未着手）**:
1. route② の AI 呼び出しコード（OpenAI Responses API か等）とタグ→部門対応を調査。
2. 4,895件をライブラリにハードコード（元データ）。
3. 商品ごとにジャンル分をスライスしプロンプト投入する処理を Codex で実装 → Claude+Codex レビュー → 承認後 push（ライブラリ同期・コミット前チェックリスト厳守）。

### ✅ 実装完了（2026-05-23 同日）

実装・反映済み（ライブラリ clasp push 済。テスト: **API翻訳=動作確認OK** / CLI翻訳=確認済）。

- **対応表**: `CategoryBuckets.gs`（root+Library、67ジャンル→公式候補）。`gen_category_buckets.py` が `~/Desktop/ebay-categories-curated.csv` から生成（**手編集禁止**）。treeVersion 134 / EBAY_US。
- **絞り込みリスト穴埋め**: 釣り(リール/竿/釣具)・ゴルフ・テニスが Sporting Goods 畳みすぎで欠落していたため、全件から **36件補充**（4,895→**4,931**）。`~/Desktop/category-curation-rules.md` に記録。
- **API翻訳(route②)**: `EbayTranslationApi.gs` で 許可タグ→ジャンル→候補(union)をプロンプト注入し、AI出力 categoryId を候補IDで**検証して F列**へ。候補が空なら従来通り F列空（既存動作不変）。route①(translateRows) と route②(ebApiSb*) 両対応。
- **CLI翻訳**: `SKILL.md`(~/.claude/skills/ebay-translation/) と `EbayTranslationSkill.gs`(getEbayTranslationSkillContent) が **GitHub公開JSONを HTTP 取得**して同様に判定。配布製品なのでローカルファイル依存にしないこと。
  - 公開リポジトリ: https://github.com/naokijodan/bulksheet-ebay-categories
  - 参照URL: https://naokijodan.github.io/bulksheet-ebay-categories/ebay-category-buckets.json
- **E-02**: Gemini検察官レビューで **プロトタイプ汚染(HIGH)** 修正（idSet等を `Object.create(null)`）。node ローカル検証 13項目 PASS。
- **更新運用**: `python3 gen_category_buckets.py` → `CategoryBuckets.gs`(ライブラリ用) と `ebay-category-buckets.json`(CLI用) を同時生成 → ①ライブラリ clasp push ②`bulksheet-ebay-categories` リポジトリへ push。両者は同一生成物で整合。
- **既知の穴（優先度低）**: 関数電卓0件 / 電子辞書1件 / 石鹸2件（curated に該当が薄い。扱いが増えたら curation 再生成）。
- **別タスク指示書**: `~/Desktop/ebay-category-finder_拡張機能_指示文.md`（手動出品用カテゴリID検索ブラウザ拡張。全15,111件。未着手）。

---

## 2026-05-22〜23: route② サイドパネル司令塔方式バッチ翻訳（別軸の新機能）

> ブランチ `feature/ebapi-sidebar-batch`（main 未マージ）。設計書 `docs/ebApi-sidebar-batch-design.md`。

### このセッションで完了（すべて実機反映済み = clasp push 済）
| 内容 | commit |
|---|---|
| 段階1: 状態管理・チャンク処理・一括書き込み | `0f4848e` |
| 段階2: サイドパネル本体・窓口・メニュー追加 | `820f0db` |
| 選択範囲の自動反映（インポート用シートの選択行を取り込む） | `aefdbaf` |
| 旧翻訳メニュー5項目を廃止（サイドパネルに一本化） | `dd1402b` |
| 翻訳プロンプトをスキル版に揃える（categorySuggestions廃止・画像記述修正） | `5a7ccea` |
| A: スキル版(SKILL.md + getEbayTranslationSkillContent)を統合版に揃える | `a9e80fd` |
| B: 翻訳プロンプト編集機能（専用シート「翻訳プロンプト」A2・編集優先・旧GPT_Promptsと完全分離） | `948e21a` |

- 機能: メニュー「🌐 eBay 翻訳 (AI)」→「🔑 サイドパネルでバッチ翻訳」。インポート用シートの選択行を翻訳し v5インポートへ。runNext 再帰でチャンク処理（6分制限回避）、runId で二重ループ防止、選択範囲の自動取り込み。
- 入出力: `SHEET_INPUT='インポート用'`、`OUTPUT_SHEET='v5インポート'`、`ROW_START=3`。
- 廃止した旧メニュー（関数本体は残置）: 選択行翻訳/全行翻訳/続きを処理/自動再開を停止/現在の処理状態を確認。

### 次にやること（route② は完了。残りは将来課題と本流タスク）
- **A・B はともに完了済み**（上の完了テーブル `a9e80fd` / `948e21a` 参照）。当初ここに「次にやること」として書いていた A（スキル版を統合版に揃える）・B（翻訳プロンプト編集機能）は、2026-05-22〜23 セッションで実装・実機反映まで完了し、ブランチ `feature/ebapi-sidebar-batch` を **main にマージ・push 済み**（2026-05-23）。
- route② の残り = 下記「将来課題」セクションのみ（急ぎではない）。
- **プロジェクト本流の次タスクは priority 39「和楽器」以降**（下記「残タスク（priority 39 以降）」セクション）。

### 重要な決定事項
- 新システム（サイドパネル翻訳）のプロンプト管理は**完全分離**（旧 GPT_Prompts と混ぜない、新しい場所・新しい編集機能）
- GAS版 SYSTEM_PROMPT とスキル版を**統合版**（スキル版コア5キー＋GAS有用ルール）に揃える。GAS版は完了、スキル版がタスクA
- **categorySuggestions（AIカテゴリID推測）廃止**。F列は空。将来カテゴリIDは**タグとのマッチングでプログラム化**（公式ID参照シート、別タスク）

### 将来課題
- カテゴリID = タグとのマッチングでプログラム化
- description の ASCII クリーンアップ（スマートクォート混入対策、Gemini E-02 指摘 MEDIUM）
- 将来タグマッチング時の表記ゆれ正規化（小文字化・記号除去）

### clasp 反映手順（このプロジェクトの運用）
- clasp: `/Users/naokijodan/.npm-global/bin/clasp`（PATH非登録、フルパス必須）
- ライブラリ: `cd Library && yes | clasp push -f`（scriptId `1GjyV4kQPkdXbAriCCa7VvA969s3WhKuovNp8u2wixcFWT1hndh2tLQOP`、Pushed 26 files）
- ユーザーシート（4つ、すべて椛島さん本人のシート）: `UserSheet/.clasp.json` の scriptId を順に書換→`clasp push -f`→既定値へ復元
  - 4 scriptId: `1xd0BXi87Y7HgNMAw6AjyGjM2VaxsEipjcunA5X4-n2brHjWtqTmVd0l1`（既定/復元先） / `1YeOEuoJ0P-zOUVEb6gE8VIMUsaS6xwA1VbumeO3niJPU56AODiOXsUXt` / `1ZvW33uAOH9dtAh4sMo7qjFupmpeEds9MsEYyea1aWRtYgxdix0pgJKM3` / `1kcJPtn4CBJ4Z9hKIM4FvW2yJE89kJOX85vhQtmlBpX4CFIk0VZSsXED3`
- **Main.js 変更時は4シート全部、ライブラリ(.gs/プロンプト/メニュー)のみ変更時はライブラリpushだけでOK**（ユーザーシートは developmentMode:true で HEAD 即反映）

---

## 2026-04-30〜05-01: DDP 完全対応（最新コミット `afd4ac5`）

### 状態
- **最新コミット**: `afd4ac5`（Named Range 案の revert）
- O 列 DDP 式: `INDEX(Policy_Master!A:A, MATCH("*"&shippingType&"_"&condition&"_free", Policy_Master!B:B, 0))` で運用
- DDU 無音フォールバック: 復活（DDP 未発見 → DDU にフォールバック）
- Policy_Master A-C 下部に DDP 専用セクション、E-G 列に手動選択用セクション（構造維持）
- AX 列 (DDP_MODE=50) / TagShipping R 列ドロップダウン / ラッパー Utils.gs:L1224 は維持
- Named Range `DDP_POLICY_RANGE` は不採用
- 詳細は Obsidian ノート `開発ログ/一括シートV3_DDP完全対応.md` 参照

---

## 2026-04-29〜04-30 セッションの進捗

### 完了内容

#### Phase A: SOT v1.1 整備（commit `48cab87`）
PROMPT_DESIGN_PRINCIPLE.md v1.0 → v1.1 で `§4.4 ALLOWED SYMBOLS` を明文化。
- §4.4.1 共通許容: `& / : - . ,`、カテゴリ固有 `# ' +`
- §4.4.2 明示禁止: `* $ ~ ^ @ ! ? ™ ( ) [ ] { } " _ % = | \ < > ;`
- §4.4.3 デフォルト禁止ルール
- §4.4.4 出典 (2026-03-16 椛島さん eBay 調査結果 + eBay 公式)
- §4.4.5 退化防止
- §9.2 退化防止チェック / §10 禁止記述リスト 拡充

GPT-5 + Gemini 3者協議 + child-c E-02 検察官レビュー承認済み。

#### Phase B: priority 1〜11 §4.4 最小修正（記号修正のみ）
記号違反のみ修正（§6 改善は実施せず）。1 カテゴリずつ deploy ルール違反で一括 commit してしまったが、後追い E-02 で 8/10 PASS、ベースボール/大相撲 §4.4.5 違反は個別 fix で deploy 済。

| priority | カテゴリ | version | commit |
|---|---|---|---|
| 1 | 時計用 | v52 → v54 | `0e6a6bd` (時計だけ過剰改修。反省) |
| 2 | カメラ | v51 → v52 | `5d109a5` |
| 3〜7 | リール/釣竿/釣具汎用/ゴルフ/ジュエリー | 各 +1 | `0ead95a` (ルール違反、一括) |
| 8〜11 | ポケカ/MTG/ベースボール/大相撲 | 各 +1 | `03f0060` (ルール違反、一括) |
| - | ベースボール v48 → v49 fix | §4.4.5 CRITICAL | `618e07b` |
| - | 大相撲 v48 → v49 fix | §4.4.5 CRITICAL | `224827b` |

#### Phase C: priority 12〜18 V2.0.1 改修完成（弾薬充実 + §4.4 準拠）
priority 13 以降は本来の V2.0.1 改修に戻る方針。child-a/b/c 並列 C0 → child-a C4 → child-c E-02 → deploy のフルワークフロー。1 カテゴリずつ厳守。

| priority | カテゴリ | version | E-02 | deploy commit |
|---|---|---|---|---|
| 12 | 遊戯王 | v47 → v50 | PASS | `850b555` |
| 13 | ワンピースカード | v48 → v49 | PASS_WITH_MINORS | `4c10ed0` |
| 14 | ドラゴンボールカード | v46 → v48 | PASS_WITH_MINORS (v47 §4.1 違反 → v48 rework で解消) | `4a5e839` |
| 15 | ヴァイスシュヴァルツ | v45 → v46 | PASS_WITH_MINORS | `7186806` |
| 16 | デジモンカード | v46 → v47 | PASS_WITH_MINORS | `d8777a0` |
| 17 | ガンダムカード | v43 → v44 | PASS_WITH_MINORS | `2a18f50` |
| 18 | トレカ汎用 | v45 → v46 | PASS_WITH_MINORS (source_bound EXCELLENT) | `8c13364` |

---

## 完了済み追加（2026-05-01〜02 セッション harness-20260501-* / harness-20260502-093617）

| priority | カテゴリ | version | E-02 | deploy commit |
|---|---|---|---|---|
| 19 | ゲーム用 | V2.0.1 | PASS | `3ff9e0e` |
| 20 | ゲーム機 | V2.0.1 | PASS | `5e25b6e` |
| 21 | コレクティブル | V2.0.1 → v46 | PASS | `67553d0` |
| 22 | フィギュア | v51 | PASS (regression resolved) | `41c0e46` / `d3a9876` |
| 23 | アニメ | v2→v3 | PASS | `ed5d78c` |
| 24 | 漫画 | v22→v23 | PASS | `f1f43f3` |
| 25 | オーディオ・家電 | v1.0→v23→v24 | PASS | `8468077` / 整合 `6439826` |
| 26 | 楽器 | v1.0→v23→v24 | PASS | `1f8e8e1` / 整合 `6439826` |
| 27 | 楽器_ギター | v1.0→v23 | PASS | `ddf817b` |
| 28 | 楽器_アンプ | v1.0→v23 | PASS | `28b7fed` |
| 29 | RC・模型 | v1.0→v23 | PASS（HIGH 0/M 0/L 0 完璧） | `fcbeac1` |
| 30 | メカプラモ | v1.0→v23 | spot-fix 後 PASS（Category ID 衝突修正済） | `5c33191` |
| 31 | レコード | v1.0→v23 | PASS | `d47326f` |
| 32 | 万年筆・筆記具 | v1.0→v23 | PASS | `1f2fe0d` |
| - | 整合性負債清算 | priority 25/26 Pro Audio 境界 + Country dict +Mexico (v23→v24) | PASS | `6439826` |
| 33 | 日本刀 | v44→v45（Safety Classifier 最上流配置） | PASS | `c467459` |
| 34 | 陶磁器 | v37→v38（Evidence & Export Gate） | PASS | `290548e` |
| 35 | 茶道具 | v37→v38（Object Routing + 4 attribution 階層） | PASS | `f67bcec` |
| 36 | 鉄瓶 | v37→v38（Function Gate + Workshop W1-W6 + Ashiya 8 点 + Nambu 商標） | PASS | `22d39ed` |
| 37 | 盆栽 | v37→v38（Live Plant Safety Gate 最上位 + Maker M0-M6 + Tool Brand + Suiseki/Daiza） | PASS | `899b7a0` |
| 38 | 包丁 | v39→v40（Safety/Marketplace Gate + Brand B1-B6 + Function/Condition Gate） | PASS | `216e1b2` |

## 残タスク（priority 39 以降）

改修順序 priority に従って残り 30 カテゴリ:

- **39 和楽器** ← 次（C0 未着手）
- 35 茶道具
- 36 鉄瓶
- 37 盆栽
- 38 包丁
- 39 和楽器
- 40 日本人形
- 41 書籍・雑誌
- 42 パソコン周辺機器
- 43 パソコン本体
- 44 電子辞書
- 45 関数電卓
- 46 ボードゲーム
- 47 アート
- 48 掛軸
- 49 版画
- 50 着物
- 51 仏教美術
- 52 日本伝統・骨董
- 53 切手・コイン
- 54 野球
- 55 テニス
- 56 テーブルウェア
- 57 パイプ・喫煙具
- 58 石鹸
- 59 スノーグローブ
- 60 アパレル・ブランド品
- 61 日本ブランド
- 62 ドレスシューズ
- 63 スニーカー（priority 1〜11 タスクには入っていない、未確認）
- 64 レザーグッズ
- 65 サングラス（同上）
- 66 スポーツウェア
- 67 タイトル並べ替え（特殊機能）
- 68 一般商品・汎用

---

## 次セッションへの指示

### 1. 起動時
1. このファイル（`HANDOVER.md`）を読む
2. `docs/PROMPT_DESIGN_PRINCIPLE.md` v1.1 を読む（commit 48cab87）
3. `CLAUDE.md` （project）を読む
4. `~/.claude/CLAUDE.md` （global）+ `~/.claude/rules/tmux-harness.md` を読む

### 2. ワークフロー（priority 39 和楽器 から開始）
各カテゴリで **1 カテゴリずつ厳守**:

1. **状態確認**: `wc -l` + `grep -nE "Allowed symbols|Forbidden|68-75|target [0-9]|SOFT CHAR"` で §4.1/§4.4 違反確認
2. **C0 並列**: child-a/b/c に C0 (existing/market/ammo) を 3 並列で送信
3. **GPT-5 白紙協議**: 自分の方針を前提に出さず批判依頼（mcp__openai-bridge__ask_gpt）— 日本刀で実証、HIGH 8 件の見落としが顕在化
4. **C4 Sprint Contract**: 親直接起草、設計書 §3-§10 + child-c FINDING 1-10 反映
5. **C4 implement**: child-a に直接 Edit/Write 実装依頼（Codex MCP 不使用）
6. **親監査**: 行数 / 構文 / 退化 grep / diff=0 / IS / 境界 / クロスプロンプト整合
7. **E-02 review**: child-c に独立検察官レビュー依頼。**§4.4.5 隠れ違反（VERIFICATION の `, . - '` 禁止記述）+ BOOTLEG MUST と VERIFICATION 語彙 diff=0 を必ず確認**
8. **spot-fix**: HIGH/MEDIUM/LOW 全修正、LOW パス禁止
9. **deploy**: git commit + push + clasp push + feature.json passing + Discord + Obsidian の 1 カテゴリずつ完全サイクル

### 3. 重要な学習（priority 23-38 + 整合性負債清算セッションの反省）

**特殊カテゴリの構造パターン（再利用可能）**:
- 日本刀型: Safety Classifier 4 値（CANNOT_LIST/NEEDS_LEGAL_REVIEW/NEEDS_EVIDENCE/LISTABLE）+ Mei 6 段階（VERY HIGH 偽銘 Smith 二重証拠必須）
- 陶磁器型: Evidence & Export Gate（CANNOT_LIST/NEEDS_EXPORT_REVIEW/NEEDS_AUTHENTICATION_EVIDENCE/LISTABLE）+ Maker 6 段階 + attribution-language exception
- 茶道具型: Object Routing Gate 最上流 + 4 独立 attribution（Maker/Authority Inscription/Tea Master 9 段階/Chashaku Inscription Claim）+ 大徳寺箱書き string trigger
- 鉄瓶型: Function Gate（鉄瓶 vs 鉄急須 vs 茶釜 vs 装飾）+ Workshop W1-W6（Lid vs Body 分離）+ Ashiya 8 点固有名 trigger + Nambu 商標制約
- 盆栽型: Live Plant Safety Gate 最上位（文字列+写真 evidence 両方）+ Maker M0-M6 + Tool Brand Gate + Suiseki/Daiza 独立 + REGULATED_ORGANIC_REVIEW
- 包丁型: Safety/Marketplace Gate（PROHIBITED_KNIFE_TYPE / WEAPON_MARKETING）+ Brand B1-B6 + Function/Condition Gate + Honyaki claim 階層

**追加教訓（priority 34-38 セッション）**:
- 「passing 記録」を信頼しない、grep で実態確認（priority 25 / 38 で発覚）
- byte-match 検証は厳密 decode ロジック（apostrophe double-escape リスク、茶道具 spot-fix 教訓）
- VERY HIGH counterfeit ブランド（堺一文字光秀/正本/有次/木屋/龍文堂/亀文堂/般若勘渓 等）には Title 表現で `By` ではなく `marked` を強制
- 商標登録（南部鉄器=第 5102662 号）の false origin 防止
- Live Plant カテゴリは L1 注記ではなく Safety Gate 最上位（文字列 + 写真両方トリガー）
- Object Routing Gate は複数カテゴリ境界カテゴリで必須（茶道具・盆栽・鉄瓶）
- Function Gate は機能物カテゴリで必須（鉄瓶: 湯沸かし可否、包丁: 片刃両刃・刃渡り・研ぎ減り）
- 茶人 attribution は 9 段階に拡張（made by / inscribed by / named by / owned by / attributed to / in the style of / associated with / school of / utsushi）
- Maker と Authority Inscription を分離（Tomobako = maker confirmed の短絡防止）

**従来の教訓**:
- **改修の本質はパフォーマンス強化（弾薬充実）**、捏造防止取り締まりは付随。守りに偏らない
- **GPT-5 白紙協議の威力**: 自分の方針を前提に出さず批判依頼することで HIGH 多数の見落としが顕在化（日本刀で実証）
- **数値 Category ID は eBay 公式 API 確定値 inline 埋込必須**、未確定は「要再確認」マーク（メカプラモ衝突教訓）
- **child-a 不調が 1 度でも出たら即「実装専任 / レポート系は b・c」分業**（レコード/万年筆/日本刀 の 3 連続教訓）
- **整合性負債を「次回」に飛ばさない**、同 deploy 内で解消（priority 25/26 Pro Audio 境界整合性負債が残った教訓）
- **Sprint Contract に diff=0 検証コマンドを明示**（VERIFICATION と BOOTLEG MUST の語彙整合）
- **VERIFICATION 項目数固定禁止**（manga 流の「項目数を固定値として強制しない」記述）
- **Brand 名は ABSOLUTE BAN list に絶対入れない**、DICTIONARY の「source 明記時のみ」に隔離（tools パターン推奨）
- **特殊カテゴリ（日本刀型）は Safety Classifier 最上流配置**: CANNOT_LIST / NEEDS_LEGAL_REVIEW / NEEDS_EVIDENCE / LISTABLE 4 値、設計書 §6 12 要素の上位
- **VERIFICATION の隠れ違反**（`, . - '` 禁止リストや `60-79`/`30-59` の数値範囲違反）を E-02 で必ず探す
- **数値表記 `N/M` 禁止**（日付混同回避）。「N 件 / 全 M 件」「40%」明示
- **要約に頼らず原典を直接 Read**（feedback_read_notes_not_summaries.md）
- **「選択肢 A/B/C？」を 2 回連続で出したら自分で決める**（判断逃げ禁止）

### 4. 既知の弱点 / 別 Phase 課題
- ヴァイスシュヴァルツ F-01 (公式作品名 Love Live!/SPY x FAMILY 等の `! @ ?` 文字構造的課題)
- ガンダム NF-01 (L345 '30 chars' SEO positioning guideline)
- 各 TCG カテゴリの動的辞書注入機構 (CardPatterns.gs CARD_*) 拡張
- 一部カテゴリの CATEGORY ROUTING numeric eBay ID 確定

---

## 環境メモ

- Library push: `cd Library && npx -y @google/clasp push`
- byte-match 検証: `Python re.subn lambda` 必須（I-01 防止）
- セッション: harness-20260428-002258（このセッション、現在 kill 予定）

---

## 参照リンク

- 設計書: [`docs/PROMPT_DESIGN_PRINCIPLE.md`](docs/PROMPT_DESIGN_PRINCIPLE.md) v1.1
- 進捗 feature.json: [`docs/feature.json`](docs/feature.json)
- 完成済 Obsidian ノート: `~/Library/Mobile Documents/iCloud~md~obsidian/Documents/開発ログ/一括シートV3_*.md`
