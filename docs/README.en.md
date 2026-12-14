<div align="center">

<img src="./assets/readme_hero_banner.svg" alt="JOI SIMULATOR — Nightly 22:00 Memory Recharge Project" width="100%" />

<p>
  <a href="../README.md">简体中文</a> ·
  <strong>English</strong> ·
  <a href="./README.ja.md">日本語</a> ·
  <a href="./README.ko.md">한국어</a> ·
  <a href="./README.fr.md">Français</a>
</p>

<p>
  <a href="https://joi-simulator.tcrn-platform.com"><strong>▶ Play Online Beta (v0.5.0-beta.1)</strong></a> ·
  <a href="#core-design-philosophy">Design Philosophy</a> ·
  <a href="#pixel-stage-and-character-gallery">Pixel Gallery</a> ·
  <a href="#gameplay-loop-and-architecture">Mechanics</a> ·
  <a href="#10-scene-procedural-web-audio-soundscape">Soundscape</a> ·
  <a href="#local-development-and-verification">Development</a> ·
  <a href="#license-and-rights">License</a>
</p>

<p>
  <code>v0.5.0-beta.1</code> ·
  <code>186 Story Cards</code> ·
  <code>558 Real Danmaku</code> ·
  <code>12 Reality Bosses</code> ·
  <code>24 Studio Devices</code> ·
  <code>100% Pure SVG</code> ·
  <code>Procedural Web Audio</code>
</p>

</div>

---

> **Live Beta**: **https://joi-simulator.tcrn-platform.com**
>
> An unofficial, free fan-made strategy roguelike dedicated to VirtuaReal VTuber **Joi** — zero backend, zero ads, zero monetization, with all run progress and codex data saved locally in your browser.

---

## Core Design Philosophy

**JOI SIMULATOR** is built around one central question—every stage layout, character stance, and cut-in rule follows it:

> **"Drawing strength from a VTuber's late-night companionship to face everyday life."**

| Design Pillar | Why It Exists | How It Plays |
|---|---|---|
| **The 22:00 Energy Station** | Companionship belongs to the late-night broadcast hour; real-world pressure arrives tomorrow morning | Every broadcast screen anchors at **22:00**: start in the studio (`S0`), pick a starter cassette (`S1`), and return at `22:00` between floors (`S4`) for letters and upgrades |
| **Pokémon-Style Reality Stance** | Real-world obstacles have to be overcome by the viewer themselves—the streamer is never a stationary frontline shield | Battles (`S3`) use a **45° over-the-shoulder stance**: standing at the frontline is fan mascot **Zhouxin** holding a cheering lightstick, **not Joi** |
| **Conditional 22:00 Flashbacks** | Memories carry weight only when they remain rare; popping up on every card turns emotion into noise | Strictly capped at **0–3 flashbacks per fight** (no pity floor, no forced fill), triggered only on rare highlights, big hits, shield reflects, first armor break, or finishers—with automatic BGM ducking |
| **Random Tower Over 2 Years of VODs** | Real challenges escalate unpredictably; a run should never lock cards to a single stream replay | Curated **186 story cards × 558 same-window danmaku** drawn from 100 public VODs form a unified random pool across an infinite climbing tower with **12 tiered bosses** and anti-repeat rules |
| **One Card, One Illustration, One VFX** | Reusing a single character portrait with text tags ruins identity at 186 cards; each memory deserves its own scene | Zero AI bitmap generation—**281+ hand-crafted pure vector SVGs**; every story card has its own scene illustration (Joi & Zhouxin appear only when context fits) and **10 weapon × 6 crest** bespoke combat effects |
| **Verbatim Quotes & O6 Provenance** | Real stream transcripts and askbox submissions deserve strict attribution boundaries and fan privacy | Uses unedited continuous **`verbatim_quote`** lines; enforces **O6 jump permissions** (timestamped Bilibili VOD links open only for streamer self-statements, never askbox replies), with all 411 fan nicknames stripped offline |

---

## Pixel Stage and Character Gallery

Every visual element is rendered via **100% pure vector pixel SVGs** (zero embedded `<image>` bitmaps, zero external image hosts). Both official skins—**Library** (Midnight Study) and **Flowers** (Flower Loft)—share a unified pixel broadcast condenser microphone (AKG C214) so stage hardware feels consistent across outfits.

### Studio Cast, Shared Microphone & 45° Battle Stance

<table>
  <tr>
    <td align="center" width="20%">
      <img src="../web/src/battle/assets/joi_library/joi_front_happy.svg" width="96" alt="Joi Library" /><br />
      <strong>Joi · Library</strong><br />
      <sub>Midnight Study Skin</sub>
    </td>
    <td align="center" width="20%">
      <img src="../web/src/battle/assets/joi_flowers/joi_flowers_front_happy.svg" width="96" alt="Joi Flowers" /><br />
      <strong>Joi · Flowers</strong><br />
      <sub>Flower Loft Skin</sub>
    </td>
    <td align="center" width="20%">
      <img src="../web/src/battle/assets/mic/studio_mic_akg_c214.svg" width="76" alt="Shared Studio Mic" /><br />
      <strong>Studio Mic</strong><br />
      <sub>Unified Across Skins</sub>
    </td>
    <td align="center" width="20%">
      <img src="../web/src/battle/assets/zhouxin/zhouxin_call.svg" width="84" alt="Zhouxin Studio Call" /><br />
      <strong>Zhouxin · Studio</strong><br />
      <sub>22:00 Lightstick Cheer</sub>
    </td>
    <td align="center" width="20%">
      <img src="../web/src/battle/assets/zhouxin/zhouxin_battle_guard.svg" width="84" alt="Zhouxin 45deg Battle Guard" /><br />
      <strong>Zhouxin · Battle</strong><br />
      <sub>45° Back &amp; Bottle Shield</sub>
    </td>
  </tr>
</table>

### Event-Specific Card Art Samples (4 of 186 Pure SVG Cards)

<table>
  <tr>
    <td align="center" width="25%">
      <img src="../web/src/battle/assets/cards_186/art_story_01.svg" width="170" alt="Standup Awkwardness" /><br />
      <strong>Standup Awkwardness</strong><br />
      <sub>Guard · Stage Spotlight</sub>
    </td>
    <td align="center" width="25%">
      <img src="../web/src/battle/assets/cards_186/art_story_02.svg" width="170" alt="Gossip Daydream" /><br />
      <strong>Gossip Daydream</strong><br />
      <sub>Amp · Zoning Out Cue</sub>
    </td>
    <td align="center" width="25%">
      <img src="../web/src/battle/assets/cards_186/art_story_08.svg" width="170" alt="Winter Sale Dilemma" /><br />
      <strong>Winter Sale Dilemma</strong><br />
      <sub>Barrage · -75% Popup</sub>
    </td>
    <td align="center" width="25%">
      <img src="../web/src/battle/assets/cards_186/art_story_27.svg" width="170" alt="Sleepyhead Joi" /><br />
      <strong>Sleepyhead Joi</strong><br />
      <sub>Barrage · Zzz Dream Cloud</sub>
    </td>
  </tr>
</table>

---

## Gameplay Loop and Architecture

```mermaid
flowchart LR
    S0["S0 · 22:00 Broadcast Stage<br/>(Dual Skins &amp; 186 Codex)"] --> S1["S1 · Starter Cassette 1-of-3<br/>(4 Random Archetypes · 0 Preselect)"]
    S1 -->|"Diagonal Shutter Wipe"| S2["S2 · Prep Lobby &amp; Order Workshop<br/>(On-Demand Boss Intel · 6-Slot Drag)"]
    S2 -->|"Enter With Memories"| S3["S3 · Reality Battle<br/>(2 Rounds × 6 Slots · 0–3 Flashbacks)"]
    S3 -->|"Armor Broken / Victory"| S4["S4 · 22:00 Supply<br/>(3-Pick-1 Swap · +1 Upgrade · 24 Devices)"]
    S4 -->|"Climb Higher Floors"| S2
    S3 -->|"Defeat"| S5D["S5 · Causal Diagnosis<br/>(Re-order Retry or Atomic Rollback)"]
    S5D -->|"Same-Seed Supply Re-pick"| S4
```

### Thoughtful Interaction & Replay Integrity

- **Decoupled Reconnaissance & Spacious Decking**: `S2` separates the **Prep Lobby** from the dedicated **Order Workshop**—boss stat panels open on demand rather than crowding the 6-slot drag grid, while the workshop pairs top card-swipe inspection with pointer drag-and-drop and full keyboard reordering.
- **Centered Shutter Transition & Dual-Layer VFX**: Screen wipes close around a centered status plaque; combat animations blend **L1 archetype trajectories** with **L2 card-specific visual constructs**, extending flashback dwell time so quotes and floating danmaku stay readable.
- **Causal Diagnosis & Atomic Rollback**: Defeats identify the exact stalled slot and allow instant re-ordering—or lossless **atomic rollback** to the previous floor's `22:00` supply pool with locked PRNG cursor and identical candidates.

---

## Four Archetypes & 24 Studio Devices

All 186 cards maintain exact symmetry across **Library** (`93`) and **Flowers** (`93`) (`110` Normal / `52` Rare / `24` High-Rarity), paired with **24 Studio Devices** (4 specialists per archetype + 8 cross-archetype hybrid synergies; max 2 equipped slots with full-slot replacement):

| Archetype | Cards | Combat Identity | Signature Devices (Pure SVG) |
|---|---|---|---|
| **Barrage** (弹幕连射) | `47` | Stacks **armor-piercing danmaku** & early Icebreakers to build hit volume and push room hype above `1.0×` | <img src="../web/src/battle/assets/device_icons/dev_01.svg" width="20" /> Unfiltered Mic · <img src="../web/src/battle/assets/device_icons/dev_07.svg" width="20" /> Blue-Switch Pad · <img src="../web/src/battle/assets/device_icons/dev_08.svg" width="20" /> Dual Danmaku Prompter |
| **Echo** (复读回响) | `47` | Re-triggers adjacent, edge, or slot-#1 core cards cleanly without wasting self-trigger caps | <img src="../web/src/battle/assets/device_icons/dev_02.svg" width="20" /> Echo Reverb · <img src="../web/src/battle/assets/device_icons/dev_10.svg" width="20" /> Dual-Deck Tape · <img src="../web/src/battle/assets/device_icons/dev_11.svg" width="20" /> Starlight Bookmark |
| **Amp** (倍率蓄力) | `46` | Banks mood multipliers and shared charge damage into late-slot finishers for massive armor-breaking bursts | <img src="../web/src/battle/assets/device_icons/dev_03.svg" width="20" /> Teleprompter Memo · <img src="../web/src/battle/assets/device_icons/dev_13.svg" width="20" /> Warm Nightlight · <img src="../web/src/battle/assets/device_icons/dev_15.svg" width="20" /> Studio Clapperboard |
| **Guard** (稳场盾反) | `46` | Generates Water-Bottle Shields to absorb boss disruptions, reflect true damage, and protect accumulated charge | <img src="../web/src/battle/assets/device_icons/dev_04.svg" width="20" /> Canned Laugh Button · <img src="../web/src/battle/assets/device_icons/dev_16.svg" width="20" /> Giant Thermos · <img src="../web/src/battle/assets/device_icons/dev_17.svg" width="20" /> Orange Plush Cushion |
| **Hybrid Synergies** | `8` Devices | Bridges `4+2` dual-route builds, head-tail resonance, barrage-echo loops, and shield-to-charge engines | <img src="../web/src/battle/assets/device_icons/dev_05.svg" width="20" /> Spare Battery · <img src="../web/src/battle/assets/device_icons/dev_06.svg" width="20" /> Silent Danmaku Pool · <img src="../web/src/battle/assets/device_icons/dev_19.svg" width="20" /> 22:00 Neon Sign |

---

## 12 Three-Tier Reality Bosses

Progression follows **Shallow (Floors 1–2) → Deep Gatekeeper (Floor 3 / 7+) → Mid Armored (Floors 4–6) → Endless Scaling** with anti-repeat selection:

<table>
  <tr>
    <td align="center" width="25%">
      <img src="../web/src/battle/assets/bosses/boss1_monday8am_cold_air.svg" width="68" alt="Monday 8AM Cold Front" /><br />
      <strong>Monday 8AM Cold Front</strong><br />
      <sub>Shallow · Quiet Slot-1 Chill</sub>
    </td>
    <td align="center" width="25%">
      <img src="../web/src/battle/assets/bosses/boss2_3am_sleep_god.svg" width="68" alt="3AM Sleep God" /><br />
      <strong>3AM Sleep God</strong><br />
      <sub>Shallow · Shield Reflect Check</sub>
    </td>
    <td align="center" width="25%">
      <img src="../web/src/battle/assets/bosses/boss_6.svg" width="68" alt="99+ Notification Phantom" /><br />
      <strong>99+ Notification Phantom</strong><br />
      <sub>Mid · 65% Reality Armor</sub>
    </td>
    <td align="center" width="25%">
      <img src="../web/src/battle/assets/bosses/boss3_thesis_golem.svg" width="68" alt="Thesis Defense Golem" /><br />
      <strong>Thesis Defense Golem</strong><br />
      <sub>Deep · Armor Mitigation Test</sub>
    </td>
  </tr>
</table>

| Tier | Boss Lineup | Mechanical Challenge |
|---|---|---|
| **Shallow (Floors 1–2)** | `Monday 8AM Cold Front` · `3AM Sleep God` · `Rush-Hour Metro Crowd` · `Rainy Commute Puddle` | Rewards slot-1 Icebreak openers, early shield coverage, and Round-1 barrage tempo |
| **Mid (Floors 4–6)** | `99+ Notification Phantom` · `Friday Revision Fiend` · `Month-End Bill Croc` · `Infinite Loading Spinner` | Introduces **65% Reality Armor**, punishing unshielded disruption hits and slow setups |
| **Deep (Floor 3 / 7+)** | `Thesis Defense Golem` · `Awkward Banquet Spectre` · `Sunday Night Anxiety Vortex` · `Year-End KPI Monolith` | Combines high armor walls with anti-spam/route-order constraints to test synergy ceilings |

---

## 10-Scene Procedural Web Audio Soundscape

To guarantee instant loading with **zero external `.mp3/.wav/.ogg` network requests**, `BattleAudioSynth` synthesizes all music and SFX in real time using browser-native **Web Audio API**:

- **10 Multi-Voice BGM Tracks**: Driven reactively by `[data-v5-bgm-scene]` across `s0_library` (warm electric Rhodes jazz), `s0_flowers` (pastel waltz), `prep_groove`, `battle_shallow`, `battle_mid`, `battle_deep`, `supply_2200`, `codex_archive`, `victory_afterglow`, and `defeat_reflect`, with automatic volume ducking during 22:00 Flashback cut-ins.
- **10 Weapons × 6 Impact Crests × 186-Card Pentatonic Pitch Hashing**: Every card triggers a distinct synthesis graph matching its bespoke SVG weapon (`prism_hyper_lance`, `orbital_comet_drop`, `zig_volt_lightning`, `glacial_spear_counter`, etc.), plus distinct cast cues, armor-shatter resonances, shield-pierce pops, 3-tier boss alarms, and 7 tactile UI chimes.

---

## Responsive Tokens & Engineering Highlights

- **CSS Container Queries (`cqi`) & 3-Tier Height Tokens**: `.battle-shell` acts as an `inline-size` containment root paired with three height density tiers (`<=750px`, `<=860px`, `>860px`), `scrollbar-gutter: stable`, and two-zone content stacks—eliminating vertical clipping from `375×667` phones and `729×1024` tablets to `1280×760` short laptop windows.
- **120fps Zero-Layout-Thrash Playback**: Direct cached DOM updates plus compositor-only `transform`/`opacity` animations keep `forcedSyncLayouts = 0` under high-load 120Hz frame tracing (`V-GATE-5A`).
- **Offline Deterministic Engine & PWA**: Pure `Mulberry32` seeded runs verified against offline simulation (`sim/`), paired with single-route `/` normalization and a `network-first` Service Worker deployed cleanly on Cloudflare Workers.

---

## Local Development and Verification

Requires **Node.js 22+**.

```bash
# Install dependencies & launch local dev server
npm ci
npm run dev

# Full local verification pipeline (build must precede test:e2e)
npm run typecheck
npm run test:engine
npm run test:web
npm run build
npm run test:e2e

# Public repository & build hygiene scan
npm run check:hygiene
```

---

## Fan-Work, Corpus & Privacy Notice

1. **Non-Commercial Fan Project**: Free, unofficial fan creation for VirtuaReal VTuber **Joi**, with zero ads, zero purchases, and zero commercial distribution.
2. **AI-Assisted Curation Notice**: All 186 story quotes and 558 danmaku come from public livestream VODs curated and verified via automated pipelines (*curation performed with AI assistance; inaccuracies may occur*). Eligible streamer self-statements include timestamped Bilibili VOD verification links.
3. **Viewer Privacy**: Raw transcripts, full danmaku XMLs, original askbox posts, and all fan nicknames are filtered offline and strictly excluded from this repository and production builds.

---

## License and Rights

This repository uses split licensing:

- Source code, simulation and Web Audio logic, project-authored configuration, and documentation text are licensed under the [MIT License](../LICENSE);
- Project-authored original visual contributions in `web/src/battle/assets/` and `docs/assets/` (100% hand-crafted pure vector pixel SVGs: dual-skin sprites, Zhouxin models, shared mic, 186 story card scenes, 12 boss sprites, 24 device icons, TCG frames, and banner) are licensed under [CC BY-NC-SA 4.0](../LICENSE-ASSETS.md) — attribution, non-commercial, share-alike.

> [!WARNING]
> Both licenses cover only original contributions the maintainer or contributors are legally entitled to license. They grant no rights in Joi's name, character design, settings, or livestream voice/quotes, nor in the names, trademarks, materials, or references of VirtuaReal, Bilibili, or any other third party.

The full rights and corpus boundaries are documented in [`THIRD_PARTY_NOTICES.md`](../THIRD_PARTY_NOTICES.md).

---

<p align="center">
  <sub>Unofficial fan project · Code MIT · Original assets CC BY-NC-SA 4.0 · 🍊</sub>
</p>
