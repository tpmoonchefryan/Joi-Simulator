<div align="center">

<img src="./assets/readme_hero_banner.svg" alt="軸伊シミュレーター JOI SIMULATOR — 毎晩 22:00 思い出チャージ企画" width="100%" />

<p>
  <a href="../README.md">简体中文</a> ·
  <a href="./README.en.md">English</a> ·
  <strong>日本語</strong> ·
  <a href="./README.ko.md">한국어</a> ·
  <a href="./README.fr.md">Français</a>
</p>

<p>
  <a href="https://joi-simulator.tcrn-platform.com"><strong>▶ オンライン Beta 版をプレイ (v0.5.0-beta.1)</strong></a> ·
  <a href="#コアデザイン理念">デザイン理念</a> ·
  <a href="#ピクセルステージとキャラクターギャラリー">ピクセルギャラリー</a> ·
  <a href="#ゲームサイクルとシステム設計">システム</a> ·
  <a href="#10-シーン-web-audio-リアルタイム合成サウンド">サウンド</a> ·
  <a href="#ローカル開発と検証ゲート">開発と検証</a> ·
  <a href="#ライセンスと権利表示">ライセンス</a>
</p>

<p>
  <code>v0.5.0-beta.1</code> ·
  <code>実録カード 186 枚</code> ·
  <code>同期弾幕 558 件</code> ·
  <code>現実ボス 12 体</code> ·
  <code>配信機材 24 種</code> ·
  <code>100% ピュア SVG</code> ·
  <code>Web Audio リアルタイム合成</code>
</p>

</div>

---

> **オンライン体験（Beta）**：**https://joi-simulator.tcrn-platform.com**
>
> VirtuaReal 所属 VTuber **軸伊 Joi（Joi）** 非公式・無料ファンメイド戦略ローグライク。バックエンド不要・広告なし・課金なし・セーブデータはブラウザ内にのみ保存されます。

---

## コアデザイン理念

**《軸伊シミュレーター》（JOI SIMULATOR）**は単なる数値デッキシミュレーターではなく、ひとつの核となるテーマからすべての画面構図・配置・演出を設計しています。

> **「VTuber の深夜配信の思い出から、明日の現実と向き合うエネルギーをもらう。」**

| デザインの柱 | 設計意図 | ゲーム内での表現 |
|---|---|---|
| **22:00 のエネルギー補給所** | 配信の温もりは夜の定時に訪れ、現実の悩みは翌朝に押し寄せます | タイトル（`S0`）、カセット選択（`S1`）、階層間の手紙＆補給（`S4`）まで、配信時間を常に **22:00** に統一 |
| **ポケモン式・現実対峙スタンス** | 現実の壁に立ち向かうのは最終的にリスナー自身であり、ライバーは前線の身代わりではありません | 現実バトル（`S3`）は **45° 斜め後ろ視点**を採用。ペンライトを握って戦うのは **「軸芯（Zhouxin）」** であり、**軸伊本人は常駐しません** |
| **条件付き 22:00 フラッシュバック** | 毎カード発動しては視覚ノイズになります。本当に流れを変える一瞬こそ、あの言葉が蘇ります | 1 戦 **0〜3 回**（最低保証・後出し補填なし）に厳選。高レア・大ダメージ・盾カウンター・初ブレイク・トドメ時のみ `22:00` 配信カットインが発生し BGM を自動で下げます |
| **2 年分のアーカイブ全プール＆無限タワー** | 現実の試練は予測不能であり、思い出のカードも特定の 1 配信枠だけに縛られるべきではありません | 過去 2 年間 100 配信から抽出した **186 枚 × 558 弾幕** を統合プール化し、**12 体の 3 階層ボス** ＆ 連続重複防止つき無限タワーを実現 |
| **1 カード 1 イラスト 1 エフェクト** | 186 枚規模で同じ立ち絵を使い回すと記憶が平板化します。すべての思い出に固有の風景を与えました | AI 画像生成を一切使わず **281 以上の純ベクター SVG** を制作。186 枚すべてに事件ごとの専用背景を描き、**10 種武器 × 6 種紋章** の個別エフェクトを割り当てました |
| **逐語引用と O6 ソース境界** | 実際の配信発言とマシュマロ投稿への敬意から、改変なき連続発話と厳格なリンク権限を徹底しています | 要約や改変を排した **連続原文（`verbatim_quote`）** を使用。**O6 権限分離**により、本人発言のみ秒単位の Bilibili 元動画ジャンプを開放し、411 名の視聴者ニックネームを完全隔離しています |

---

## ピクセルステージとキャラクターギャラリー

全ビジュアルを **100% ピュアベクター SVG** で描画（`<image>` ビットマップ埋め込み・外部画像読込ゼロ）。2 つの公式衣装 **Library（深夜の書斎）** と **Flowers（花のアトリエ）** は共通のリアルなコンデンサーマイク（AKG C214 ピクセル版）を共有し、配信空間の一貫性を保っています。

### 配信スタジオ・統一マイク＆ 45° バトルスタンス

<table>
  <tr>
    <td align="center" width="20%">
      <img src="../web/src/battle/assets/joi_library/joi_front_happy.svg" width="96" alt="軸伊 Library" /><br />
      <strong>軸伊 · Library</strong><br />
      <sub>深夜の書斎スキン</sub>
    </td>
    <td align="center" width="20%">
      <img src="../web/src/battle/assets/joi_flowers/joi_flowers_front_happy.svg" width="96" alt="軸伊 Flowers" /><br />
      <strong>軸伊 · Flowers</strong><br />
      <sub>花のアトリエスキン</sub>
    </td>
    <td align="center" width="20%">
      <img src="../web/src/battle/assets/mic/studio_mic_akg_c214.svg" width="76" alt="統一コンデンサーマイク" /><br />
      <strong>配信コンデンサーマイク</strong><br />
      <sub>両スキン共通仕様</sub>
    </td>
    <td align="center" width="20%">
      <img src="../web/src/battle/assets/zhouxin/zhouxin_call.svg" width="84" alt="軸芯 スタジオ応援" /><br />
      <strong>軸芯 · スタジオ</strong><br />
      <sub>22:00 応援コール</sub>
    </td>
    <td align="center" width="20%">
      <img src="../web/src/battle/assets/zhouxin/zhouxin_battle_guard.svg" width="84" alt="軸芯 45度迎撃" /><br />
      <strong>軸芯 · 45° 迎撃</strong><br />
      <sub>シームレスマフラー＆水瓶盾</sub>
    </td>
  </tr>
</table>

### ストーリー別専用カードアート例（186 枚から抜粋）

<table>
  <tr>
    <td align="center" width="25%">
      <img src="../web/src/battle/assets/cards_186/art_story_01.svg" width="170" alt="スタンダップ気まずい空気" /><br />
      <strong>脱口秀替人尴尬</strong><br />
      <sub>盾反 · ステージスポットライト</sub>
    </td>
    <td align="center" width="25%">
      <img src="../web/src/battle/assets/cards_186/art_story_02.svg" width="170" alt="雑談中のうっかり相槌" /><br />
      <strong>聊八卦走神了</strong><br />
      <sub>蓄力 · 意識飛び相槌</sub>
    </td>
    <td align="center" width="25%">
      <img src="../web/src/battle/assets/cards_186/art_story_08.svg" width="170" alt="ウィンターセールの誘惑" /><br />
      <strong>冬季特卖买点啥</strong><br />
      <sub>弾幕 · -75% ストア画面</sub>
    </td>
    <td align="center" width="25%">
      <img src="../web/src/battle/assets/cards_186/art_story_27.svg" width="170" alt="おねむ軸伊" /><br />
      <strong>轴伊爱睡觉</strong><br />
      <sub>弾幕 · Zzz 夢弾幕</sub>
    </td>
  </tr>
</table>

---

## ゲームサイクルとシステム設計

```mermaid
flowchart LR
    S0["S0 · 22:00 配信メインステージ<br/>(2 スキン切替 / 186 図鑑)"] --> S1["S1 · スターターカセット 3 択<br/>(4 アーキタイプ抽選 · 初期未選択)"]
    S1 -->|"斜めシャッター遷移"| S2["S2 · 待機ロビー＆専用編成工房<br/>(ボス情報オンデマンド · 6 枠入替)"]
    S2 -->|"思い出を携えて挑戦"| S3["S3 · 現実バトル対決<br/>(2 ラウンド × 6 枠 · 0〜3 回フラッシュバック)"]
    S3 -->|"現実装甲突破 / 勝利"| S4["S4 · 22:00 配信室補給<br/>(3 択入替 · 強化 +1 · 外設 24 種)"]
    S4 -->|"さらなる階層へ"| S2
    S3 -->|"敗北"| S5D["S5 · 敗因診断＆巻き戻し<br/>(並び替え再戦 / 前階層補給へ原子ロールバック)"]
    S5D -->|"同シード候補を再選択"| S4
```

---

## 4 大アーキタイプ＆ 24 種の配信機材（外設）

186 枚のカードは `Library`（93 枚）と `Flowers`（93 枚）で完全対称（通常 `110` / レア `52` / 高レア `24`）。全 **24 種** の機材（各アーキタイプ専用 4 種 ＋ 複合シナジー 8 種、最大 2 枠装備・満枠時入替可）と連携します。

| アーキタイプ | カード数 | コアメカニクス | 代表機材（純 SVG アイコン） |
|---|---|---|---|
| **弾幕連射（Barrage）** | `47` 枚 | **装甲貫通の確定弾幕**を高速で重ね、序盤の「アイスブレイク」で空気倍率を引き上げる手数型 | <img src="../web/src/battle/assets/device_icons/dev_01.svg" width="20" /> 直連麦 · <img src="../web/src/battle/assets/device_icons/dev_07.svg" width="20" /> 青軸テンキー · <img src="../web/src/battle/assets/device_icons/dev_08.svg" width="20" /> デュアル弾幕モニター |
| **復読反響（Echo）** | `47` 枚 | 前枠・末尾・1 番枠の主力カードを再発動させ、自身の発動上限を消費せず効果を倍増させる連鎖型 | <img src="../web/src/battle/assets/device_icons/dev_02.svg" width="20" /> エコーリバーブ · <img src="../web/src/battle/assets/device_icons/dev_10.svg" width="20" /> W カセットデッキ · <img src="../web/src/battle/assets/device_icons/dev_11.svg" width="20" /> 星光ブックマーク |
| **倍率蓄力（Amp）** | `46` 枚 | 前半枠で心理倍率と共有チャージ池を溜め込み、終盤の高レアカードで特大ブレイクを叩き込む一撃型 | <img src="../web/src/battle/assets/device_icons/dev_03.svg" width="20" /> プロンプターメモ · <img src="../web/src/battle/assets/device_icons/dev_13.svg" width="20" /> オレンジ常夜灯 · <img src="../web/src/battle/assets/device_icons/dev_15.svg" width="20" /> カチンコ |
| **堅牢盾反（Guard）** | `46` 枚 | 水瓶シールドでボスの妨害を無効化し、装甲貫通カウンターとチャージ保護を両立する安定型 | <img src="../web/src/battle/assets/device_icons/dev_04.svg" width="20" /> 缶笑いボタン · <img src="../web/src/battle/assets/device_icons/dev_16.svg" width="20" /> 大容量水筒 · <img src="../web/src/battle/assets/device_icons/dev_17.svg" width="20" /> 軸芯クッション |
| **ハイブリッドシナジー** | `8` 種 | 「4+2 二刀流」「先頭・末尾共鳴」「弾幕×反響」「盾→蓄力変換」などの複合戦術を開拓 | <img src="../web/src/battle/assets/device_icons/dev_05.svg" width="20" /> 予備バッテリー · <img src="../web/src/battle/assets/device_icons/dev_06.svg" width="20" /> 静音弾幕プール · <img src="../web/src/battle/assets/device_icons/dev_19.svg" width="20" /> 22:00 ネオン看板 |

---

## 3 階層・12 体の現実ボス

<table>
  <tr>
    <td align="center" width="25%">
      <img src="../web/src/battle/assets/bosses/boss1_monday8am_cold_air.svg" width="68" alt="月曜朝8時の寒気団" /><br />
      <strong>周一早八冷气压</strong><br />
      <sub>浅層 · 1枠目冷却干渉</sub>
    </td>
    <td align="center" width="25%">
      <img src="../web/src/battle/assets/bosses/boss2_3am_sleep_god.svg" width="68" alt="午前3時の眠り神" /><br />
      <strong>凌晨三点睡神</strong><br />
      <sub>浅層 · 盾反射チェック</sub>
    </td>
    <td align="center" width="25%">
      <img src="../web/src/battle/assets/bosses/boss_6.svg" width="68" alt="99+未読通知モンスター" /><br />
      <strong>连环消息红点怪</strong><br />
      <sub>中層 · 65% 現実アーマー</sub>
    </td>
    <td align="center" width="25%">
      <img src="../web/src/battle/assets/bosses/boss3_thesis_golem.svg" width="68" alt="卒論予審ゴーレム" /><br />
      <strong>论文预答辩魔像</strong><br />
      <sub>深層 · アーマー貫通検証</sub>
    </td>
  </tr>
</table>

- **浅層（1〜2 階）**：`周一早八冷气压`・`凌晨三点睡神`・`早高峰挤铁沙丁怪`・`暴雨没带伞水洼兽`
- **中層（4〜6 階）**：`连环消息红点怪`・`周五临下班改稿魔`・`月底账单巨鳄`・`断网转圈加载幽灵`（全種 **65% 現実アーマー**装備）
- **深層（3 階 / 7 階〜）**：`论文预答辩魔像`・`社恐聚餐圆桌魅影`・`周日夜晚焦虑漩涡`・`年终考核KPI巨塔`（連続出現防止＆無限スケーリング）

---

## 10 シーン Web Audio リアルタイム合成サウンド

外部音声ファイル（`.mp3` / `.wav` / `.ogg`）を **一切読み込まず**、ブラウザ標準 **Web Audio API** のみでマルチトラック BGM とバトル SE を生成します：

- **10 シーン専用 BGM（`BattleAudioSynth`）**：`Library 深夜ジャズ`・`Flowers ワルツ`・準備グルーヴ・浅/中/深 3 段階バトル曲・`22:00` 補給・図鑑アーカイブ・勝利・敗北を自動切替し、フラッシュバック演出時は BGM を自動でダッキングします。
- **10 武器 × 6 紋章 × 186 カード別 SFX**：各カードの武器種類と ID ハッシュに基づくペンタトニック音階により、発射・着弾・アーマー破壊・水瓶シールド割れ・3 階層ボス警報をリアルタイム合成します。

---

## ローカル開発と検証ゲート

必要環境：**Node.js 22+**

```bash
npm ci && npm run dev

# ビルド＆全量検証ゲート（test:e2e の前に build が必須）
npm run typecheck && npm run test:engine && npm run test:web && npm run build && npm run test:e2e
npm run check:hygiene
```

---

## 非商用二次創作・プライバシー声明

1. 本作は **軸伊 Joi（VirtuaReal）** の非公式・無料ファンゲームであり、営利目的の使用・広告・課金要素はありません。
2. ゲーム内のセリフおよび弾幕は公開アーカイブより自動補助ツールで抽出・照合されています（*スクリーニングは AI により実施されており、不正確な箇所が含まれる場合があります*）。本人発言カードには Bilibili 元配信の秒指定リンクを備えています。
3. 文字起こし全文・生 XML・マシュマロ原文および視聴者ニックネーム 411 件はオフラインで完全除外されており、本リポジトリおよびビルド成果物には一切含まれません。

---

## ライセンスと権利表示

本リポジトリは分類ライセンスを採用しています：

- ソースコード、シミュレーション・Web Audio ロジック、プロジェクト独自設定およびドキュメント本文は [MIT License](../LICENSE)；
- `web/src/battle/assets/` と `docs/assets/` のうち作者が適法に許諾できる独自のピクセル SVG ビジュアル貢献（双スキン立ち絵・軸芯・共通マイク・186 枚個別カードイラスト・12 体ボス・24 種機材アイコン・カード枠・バナー）は [CC BY-NC-SA 4.0](../LICENSE-ASSETS.md)（表示・非営利・継承）。

> [!WARNING]
> 両ライセンスは、メンテナーまたはコントリビューターが適法に許諾できる独自部分のみを対象とします。軸伊Joi の名称・キャラクターデザイン・設定・配信音声および発言、ならびに VirtuaReal、ビリビリその他第三者の名称・商標・素材・参考資料に関するいかなる権利も付与しません。

権利境界と引用範囲の全容は [`THIRD_PARTY_NOTICES.md`](../THIRD_PARTY_NOTICES.md) を参照してください。

---

<p align="center">
  <sub>Unofficial fan project · Code MIT · Original assets CC BY-NC-SA 4.0 · 🍊</sub>
</p>
