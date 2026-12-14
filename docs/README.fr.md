<div align="center">

<img src="./assets/readme_hero_banner.svg" alt="JOI SIMULATOR — Projet de Recharge Nocturne 22:00" width="100%" />

<p>
  <a href="../README.md">简体中文</a> ·
  <a href="./README.en.md">English</a> ·
  <a href="./README.ja.md">日本語</a> ·
  <a href="./README.ko.md">한국어</a> ·
  <strong>Français</strong>
</p>

<p>
  <a href="https://joi-simulator.tcrn-platform.com"><strong>▶ Jouer à la Bêta en ligne (v0.5.0-beta.1)</strong></a> ·
  <a href="#philosophie-de-conception">Philosophie</a> ·
  <a href="#galerie-pixel-art">Galerie Pixel</a> ·
  <a href="#boucle-de-jeu-et-architecture">Mécaniques</a> ·
  <a href="#paysage-sonore-web-audio-en-10-scènes">Audio Synth</a> ·
  <a href="#développement-local">Développement</a> ·
  <a href="#licence-et-droits">Licences</a>
</p>

<p>
  <code>v0.5.0-beta.1</code> ·
  <code>186 Cartes Souvenirs</code> ·
  <code>558 Danmaku Réels</code> ·
  <code>12 Boss de Réalité</code> ·
  <code>24 Équipements Studio</code> ·
  <code>100% Pur SVG</code> ·
  <code>Synthèse Web Audio</code>
</p>

</div>

---

> **Bêta en ligne** : **https://joi-simulator.tcrn-platform.com**
>
> Jeu de stratégie roguelike fan-made non officiel et gratuit dédié à la VTuber **Joi (VirtuaReal)** — sans serveur, sans publicité, sans achat intégré, avec sauvegarde strictement locale dans votre navigateur.

---

## Philosophie de conception

**JOI SIMULATOR** n'est pas un simple calculateur de deck : chaque écran, posture et transition découle d'une même intention fondatrice :

> **« Puiser dans les souvenirs nocturnes d'une streameuse virtuelle l'énergie d'affronter la vie réelle. »**

| Pilier de design | Pourquoi ce choix | Traduction en jeu |
|---|---|---|
| **La station d'énergie de 22:00** | Le réconfort arrive à l'heure du live nocturne ; la pression du réel commence le lendemain matin | Chaque scène de studio reste ancrée à **22:00** : accueil (`S0`), sélection de cassette (`S1`) et ravitaillement inter-étages (`S4`) |
| **Posture Pokémon face au réel** | C'est au spectateur lui-même de surmonter ses épreuves : la streameuse ne sert jamais de bouclier permanent | Le combat (`S3`) adopte une vue **45° de dos** : au front, bâton lumineux en main, se tient la mascotte des fans **Zhouxin**, et **non Joi en personne** |
| **Flashbacks conditionnels de 22:00** | Une réminiscence n'a d'impact que si elle reste rare ; tout afficher en boucle diluerait l'émotion | Plafonné à **0–3 flashbacks par combat** (sans minimum garanti), déclenchés uniquement lors de coups décisifs, parades ou ruptures d'armure avec atténuation automatique de la BGM |
| **Tour infinie sur 2 ans d'archives** | Les imprévus du quotidien s'intensifient sans fin ; aucune carte ne doit être enfermée dans un seul live | **186 cartes × 558 danmaku** tirés de 100 rediffusions forment un réservoir aléatoire unique face à **12 boss à 3 paliers** dotés d'une règle anti-répétition |
| **Une carte, un dessin, un effet** | Réutiliser un portrait unique avec de simples étiquettes aplatirait une collection de 186 cartes | Zéro génération bitmap par IA — **281+ SVG vectoriels purs** ; chaque carte possède son illustration dédiée et des effets **10 armes × 6 emblèmes** |
| **Citations textuelles & contrôle O6** | Les extraits réels et la vie privée des spectateurs exigent une attribution rigoureuse sans réécriture | Citations continues **`verbatim_quote`** intactes ; permissions **O6** ouvrant le lien horodaté Bilibili uniquement pour les propos de la streameuse, et isolation totale des 411 pseudonymes |

---

## Galerie Pixel Art

L'ensemble du rendu repose sur du **SVG pixel vectoriel à 100 %** (zéro balise `<image>`, zéro requête externe). Les deux tenues officielles **Library** (Cabinet nocturne) et **Flowers** (Atelier floral) partagent un micro de studio unifié (AKG C214 pixelisé).

### Équipe du studio, micro partagé & posture 45°

<table>
  <tr>
    <td align="center" width="20%">
      <img src="../web/src/battle/assets/joi_library/joi_front_happy.svg" width="96" alt="Joi Library" /><br />
      <strong>Joi · Library</strong><br />
      <sub>Tenue Cabinet nocturne</sub>
    </td>
    <td align="center" width="20%">
      <img src="../web/src/battle/assets/joi_flowers/joi_flowers_front_happy.svg" width="96" alt="Joi Flowers" /><br />
      <strong>Joi · Flowers</strong><br />
      <sub>Tenue Atelier floral</sub>
    </td>
    <td align="center" width="20%">
      <img src="../web/src/battle/assets/mic/studio_mic_akg_c214.svg" width="76" alt="Micro Studio Unifié" /><br />
      <strong>Micro Studio</strong><br />
      <sub>Identique entre tenues</sub>
    </td>
    <td align="center" width="20%">
      <img src="../web/src/battle/assets/zhouxin/zhouxin_call.svg" width="84" alt="Zhouxin Studio" /><br />
      <strong>Zhouxin · Studio</strong><br />
      <sub>Encouragement 22:00</sub>
    </td>
    <td align="center" width="20%">
      <img src="../web/src/battle/assets/zhouxin/zhouxin_battle_guard.svg" width="84" alt="Zhouxin Posture 45°" /><br />
      <strong>Zhouxin · Combat</strong><br />
      <sub>Vue 45° &amp; Bouclier Bouteille</sub>
    </td>
  </tr>
</table>

### Extraits de cartes illustrées par événement (sur 186 cartes SVG)

<table>
  <tr>
    <td align="center" width="25%">
      <img src="../web/src/battle/assets/cards_186/art_story_01.svg" width="170" alt="Malaise de Stand-up" /><br />
      <strong>脱口秀替人尴尬</strong><br />
      <sub>Garde · Scène sous projecteurs</sub>
    </td>
    <td align="center" width="25%">
      <img src="../web/src/battle/assets/cards_186/art_story_02.svg" width="170" alt="Esprit ailleurs" /><br />
      <strong>聊八卦走神了</strong><br />
      <sub>Ampli · Relance distraite</sub>
    </td>
    <td align="center" width="25%">
      <img src="../web/src/battle/assets/cards_186/art_story_08.svg" width="170" alt="Soldes d'hiver" /><br />
      <strong>冬季特卖买点啥</strong><br />
      <sub>Barrage · Fenêtre -75%</sub>
    </td>
    <td align="center" width="25%">
      <img src="../web/src/battle/assets/cards_186/art_story_27.svg" width="170" alt="Joi somnolente" /><br />
      <strong>轴伊爱睡觉</strong><br />
      <sub>Barrage · Nuage Zzz</sub>
    </td>
  </tr>
</table>

---

## Boucle de jeu et Architecture

```mermaid
flowchart LR
    S0["S0 · Scène 22:00<br/>(2 Tenues &amp; Codex 186)"] --> S1["S1 · Cassette de départ 1/3<br/>(4 Archétypes · 0 Présélection)"]
    S1 -->|"Volets Diagonaux"| S2["S2 · Hall &amp; Atelier de formation<br/>(Infos Boss sur demande · Tri 6 emplacements)"]
    S2 -->|"Entrée avec souvenirs"| S3["S3 · Combat de Réalité<br/>(2 Tours × 6 Cartes · 0–3 Flashbacks)"]
    S3 -->|"Armure brisée / Victoire"| S4["S4 · Ravitaillement 22:00<br/>(Échange 1/3 · Amélioration +1 · 24 Objets)"]
    S4 -->|"Étages suivants"| S2
    S3 -->|"Défaite"| S5D["S5 · Diagnostic Causal<br/>(Réessayer ou Retour Atomique)"]
    S5D -->|"Même graine de ravitaillement"| S4
```

---

## Quatre archétypes & 24 équipements studio

Les 186 cartes sont rigoureusement équilibrées entre **Library** (`93`) et **Flowers** (`93`) (`110` Normales / `52` Rares / `24` Hautes), accompagnées de **24 équipements** (4 spécialistes par archétype + 8 synergies hybrides, jusqu'à 2 emplacements avec remplacement libre) :

| Archétype | Cartes | Mécanique centrale | Équipements phares (SVG) |
|---|---|---|---|
| **Barrage (弹幕连射)** | `47` | Accumule des **tirs danmaku perçant l'armure** et monte l'ambiance du salon au-delà de `1.0×` | <img src="../web/src/battle/assets/device_icons/dev_01.svg" width="20" /> Micro Brut · <img src="../web/src/battle/assets/device_icons/dev_07.svg" width="20" /> Pavé Switch Bleu · <img src="../web/src/battle/assets/device_icons/dev_08.svg" width="20" /> Double Prompteur |
| **Écho (复读回响)** | `47` | Redéclenche les cartes adjacentes, extrêmes ou le slot #1 sans consommer leur compteur propre | <img src="../web/src/battle/assets/device_icons/dev_02.svg" width="20" /> Réverb Écho · <img src="../web/src/battle/assets/device_icons/dev_10.svg" width="20" /> Double Cassette · <img src="../web/src/battle/assets/device_icons/dev_11.svg" width="20" /> Marque-page Étoile |
| **Ampli (倍率蓄力)** | `46` | Stocke multiplicateurs psychologiques et charge partagée pour déclencher des coups critiques finaux | <img src="../web/src/battle/assets/device_icons/dev_03.svg" width="20" /> Mémo Prompteur · <img src="../web/src/battle/assets/device_icons/dev_13.svg" width="20" /> Veilleuse Orange · <img src="../web/src/battle/assets/device_icons/dev_15.svg" width="20" /> Clap Studio |
| **Garde (稳场盾反)** | `46` | Génère des Boucliers Bouteille absorbant les malus de boss, renvoyant des dégâts perçants et protégeant la charge | <img src="../web/src/battle/assets/device_icons/dev_04.svg" width="20" /> Bouton Rire · <img src="../web/src/battle/assets/device_icons/dev_16.svg" width="20" /> Grande Gourde · <img src="../web/src/battle/assets/device_icons/dev_17.svg" width="20" /> Coussin Orange |
| **Synergies Hybrides** | `8` objets | Ouvre les compositions `4+2`, résonances début-fin, boucles barrage-écho et conversions bouclier→charge | <img src="../web/src/battle/assets/device_icons/dev_05.svg" width="20" /> Batterie Secours · <img src="../web/src/battle/assets/device_icons/dev_06.svg" width="20" /> Pool Silencieux · <img src="../web/src/battle/assets/device_icons/dev_19.svg" width="20" /> Néon 22:00 |

---

## 12 Boss de réalité en 3 paliers

<table>
  <tr>
    <td align="center" width="25%">
      <img src="../web/src/battle/assets/bosses/boss1_monday8am_cold_air.svg" width="68" alt="Froid du lundi 8h" /><br />
      <strong>周一早八冷气压</strong><br />
      <sub>Léger · Gel du Slot 1</sub>
    </td>
    <td align="center" width="25%">
      <img src="../web/src/battle/assets/bosses/boss2_3am_sleep_god.svg" width="68" alt="Sommeil de 3h du matin" /><br />
      <strong>凌晨三点睡神</strong><br />
      <sub>Léger · Test de Parade</sub>
    </td>
    <td align="center" width="25%">
      <img src="../web/src/battle/assets/bosses/boss_6.svg" width="68" alt="Spectre 99+ Notifs" /><br />
      <strong>连环消息红点怪</strong><br />
      <sub>Moyen · 65% Armure Réelle</sub>
    </td>
    <td align="center" width="25%">
      <img src="../web/src/battle/assets/bosses/boss3_thesis_golem.svg" width="68" alt="Golem de Soutenance" /><br />
      <strong>论文预答辩魔像</strong><br />
      <sub>Profond · Contrôle Perçage</sub>
    </td>
  </tr>
</table>

- **Léger (Étages 1–2)** : `周一早八冷气压` · `凌晨三点睡神` · `早高峰挤铁沙丁怪` · `暴雨没带伞水洼兽`
- **Moyen (Étages 4–6)** : `连环消息红点怪` · `周五临下班改稿魔` · `月底账单巨鳄` · `断网转圈加载幽灵` (**65 % d'Armure Réelle**)
- **Profond (Étage 3 / 7+)** : `论文预答辩魔像` · `社恐聚餐圆桌魅影` · `周日夜晚焦虑漩涡` · `年终考核KPI巨塔`

---

## Paysage sonore Web Audio en 10 scènes

Aucune ressource audio externe (`.mp3`/`.wav`/`.ogg`) n'est téléchargée : `BattleAudioSynth` génère l'intégralité de la bande-son via la **Web Audio API** native du navigateur :

- **10 thèmes BGM multi-voix** : basculés automatiquement via `[data-v5-bgm-scene]` (`Library` jazz électrique, `Flowers` valse, préparation, 3 paliers de combat, ravitaillement `22:00`, codex, victoire et défaite) avec atténuation automatique pendant les flashbacks.
- **10 armes × 6 emblèmes × gammes pentatoniques sur 186 cartes** : chaque carte produit une signature acoustique unique selon son arme visuelle et le hachage de son identifiant.

---

## Développement local

Prérequis : **Node.js 22+**.

```bash
npm ci && npm run dev

# Chaîne complète de vérification (build obligatoire avant test:e2e)
npm run typecheck && npm run test:engine && npm run test:web && npm run build && npm run test:e2e
npm run check:hygiene
```

---

## Mentions Fan-Made, Corpus & Confidentialité

1. **Œuvre de fans non commerciale** : création gratuite et non officielle dédiée à **Joi (VirtuaReal)**, sans publicité ni achats intégrés.
2. **Sélection assistée par IA** : les 186 citations et 558 danmaku proviennent d'archives publiques vérifiées par pipeline (*sélection effectuée par IA, des inexactitudes peuvent subsister*) avec liens Bilibili horodatés pour les déclarations de la streameuse.
3. **Vie privée** : les transcriptions complètes, XML bruts, messages originaux et 411 pseudonymes de spectateurs sont exclus hors ligne et absents du dépôt comme des builds.

---

## Licence et droits

Ce dépôt applique une licence différenciée :

- Le code source, la logique déterministe et Web Audio, la configuration originale du projet et les textes de documentation sont sous [licence MIT](../LICENSE) ;
- Les contributions visuelles originales de `web/src/battle/assets/` et `docs/assets/` que l'auteur est légalement en droit de licencier (100 % SVG vectoriels pixel : sprites double tenue, Zhouxin, microphone unifié, 186 scènes de cartes, 12 boss, 24 icônes d'équipement, cadres et bannière) sont sous [CC BY-NC-SA 4.0](../LICENSE-ASSETS.md) — attribution, usage non commercial, partage dans les mêmes conditions.

> [!WARNING]
> Les deux licences ne couvrent que les parties originales que le mainteneur ou les contributeurs peuvent légalement licencier. Elles ne confèrent aucun droit sur le nom, l'apparence, l'univers ou les propos de live de Joi, ni sur les noms, marques, ressources ou références de VirtuaReal, Bilibili ou de tout autre tiers.

Le périmètre complet des droits et des sources est documenté dans [`THIRD_PARTY_NOTICES.md`](../THIRD_PARTY_NOTICES.md).

---

<p align="center">
  <sub>Unofficial fan project · Code MIT · Original assets CC BY-NC-SA 4.0 · 🍊</sub>
</p>
