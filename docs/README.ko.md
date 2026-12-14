<div align="center">

<img src="./assets/readme_hero_banner.svg" alt="조이 시뮬레이터 JOI SIMULATOR — 매일 밤 22:00 추억 충전 프로젝트" width="100%" />

<p>
  <a href="../README.md">简体中文</a> ·
  <a href="./README.en.md">English</a> ·
  <a href="./README.ja.md">日本語</a> ·
  <strong>한국어</strong> ·
  <a href="./README.fr.md">Français</a>
</p>

<p>
  <a href="https://joi-simulator.tcrn-platform.com"><strong>▶ 온라인 Beta 플레이 (v0.5.0-beta.1)</strong></a> ·
  <a href="#핵심-디자인-철학">디자인 철학</a> ·
  <a href="#픽셀-무대-및-캐릭터-갤러리">픽셀 갤러리</a> ·
  <a href="#게임-루프-및-시스템-구조">시스템 구조</a> ·
  <a href="#10개-장면-web-audio-실시간-사운드스케이프">사운드</a> ·
  <a href="#로컬-개발-및-검증-게이트">개발 및 검증</a> ·
  <a href="#라이선스와-권리-고지">라이선스</a>
</p>

<p>
  <code>v0.5.0-beta.1</code> ·
  <code>스토리 카드 186장</code> ·
  <code>동기화 탄막 558개</code> ·
  <code>현실 보스 12종</code> ·
  <code>스튜디오 장비 24종</code> ·
  <code>100% 순수 SVG</code> ·
  <code>Web Audio 실시간 합성</code>
</p>

</div>

---

> **온라인 Beta 체험**: **https://joi-simulator.tcrn-platform.com**
>
> VirtuaReal 버추얼 스트리머 **조이 Joi(轴伊 Joi)** 비공식 무료 팬메이드 전략 로그라이크입니다. 백엔드·광고·인앱 결제가 전혀 없으며 모든 진행도와 도감은 브라우저 로컬에만 저장됩니다.

---

## 핵심 디자인 철학

**《조이 시뮬레이터》(JOI SIMULATOR)** 는 단순한 덱 수치 계산기가 아니라, 하나의 핵심 명제를 중심으로 모든 UI와 전투 구도를 설계했습니다.

> **“버추얼 스트리머의 심야 방송 추억에서 내일의 현실을 마주할 에너지를 얻는다.”**

| 설계 기둥 | 기획 의도 | 게임 내 구현 |
|---|---|---|
| **22:00 에너지 충전소** | 방송의 온기는 밤 10시에 찾아오고, 현실의 압박은 다음 날 아침 시작됩니다 | 메인(`S0`), 카세트 선택(`S1`), 층간 보급(`S4`)까지 모든 방송 시간을 **22:00** 에 고정해 리추얼을 강조했습니다 |
| **포켓몬 스타일 현실 대결 구도** | 현실의 벽은 결국 시청자 스스로 넘어야 하며, 스트리머가 전선에서 대신 맞아주는 구조여서는 안 됩니다 | 전투(`S3`)는 **45° 후방 대각선 시점**으로 진행됩니다. 응원봉을 쥐고 보스 앞에 서는 것은 팬 마스코트 **주심(轴芯)** 이며 **조이는 전장에 상주하지 않습니다** |
| **조건부 22:00 플래시백** | 매 카드마다 컷인이 뜨면 감동이 소음으로 변합니다. 진짜 판도를 뒤집는 순간에만 그 한마디가 떠오릅니다 | 판당 **0~3회** 로 엄격 제한(최소 보장 없음). 고희귀 카드, 고화력 돌파, 실드 반사, 첫 방어 관통 또는 피니셔 시에만 `22:00` 방송 플래시백이 재생되며 BGM을 자동으로 낮춥니다 |
| **2년치 아카이브 통합 랜덤 타워** | 현실의 어려움은 예측 불가능하게 겹쳐 오며, 카드도 특정 단일 방송에만 묶일 수 없습니다 | 2년간 100회 공개 방송에서 추출한 **186장 카드 × 558개 실제 탄막**을 단일 랜덤 풀로 통합해 연속 중복 방지 기능이 적용된 **12종 3계층 보스** 무한 등반을 구현했습니다 |
| **1카드 1일러스트 1이펙트** | 186장 규모에서 같은 스탠딩 일러스트에 라벨만 바꾸면 기억의 개성이 사라집니다 | AI 비트맵 생성을 배제하고 **281종 이상의 순수 벡터 SVG**를 제작했습니다. 186장 모두 사건에 맞춘 개별 픽셀 일러스트와 **10종 무기 × 6종 문장** 전용 이펙트를 갖춥니다 |
| **원문 그대로 인용 & O6 출처 경계** | 실제 방송 발화와 질문함 제보자의 프라이버시를 존중하여 임의 각색을 엄격히 금지합니다 | 수정 없는 연속 원문(**`verbatim_quote`**)만 사용하며, **O6 권한 분리**로 스트리머 본인 발화에만 Bilibili 원본 초 단위 링크를 제공하고 시청자 닉네임 411개는 오프라인에서 완전 격리합니다 |

---

## 픽셀 무대 및 캐릭터 갤러리

모든 그래픽은 **100% 순수 벡터 픽셀 SVG** 로 렌더링됩니다(`<image>` 비트맵 삽입 0건, 외부 이미지 요청 0건). 공식 2종 스킨 **Library(심야 서재)** 와 **Flowers(꽃공방 다락)** 모두 동일한 방송용 콘덴서 마이크(AKG C214 픽셀 버전)를 공유합니다.

### 스튜디오 출연진, 공용 마이크 & 45° 전투 태세

<table>
  <tr>
    <td align="center" width="20%">
      <img src="../web/src/battle/assets/joi_library/joi_front_happy.svg" width="96" alt="조이 Library" /><br />
      <strong>조이 · Library</strong><br />
      <sub>심야 서재 스킨</sub>
    </td>
    <td align="center" width="20%">
      <img src="../web/src/battle/assets/joi_flowers/joi_flowers_front_happy.svg" width="96" alt="조이 Flowers" /><br />
      <strong>조이 · Flowers</strong><br />
      <sub>꽃공방 다락 스킨</sub>
    </td>
    <td align="center" width="20%">
      <img src="../web/src/battle/assets/mic/studio_mic_akg_c214.svg" width="76" alt="공용 스튜디오 마이크" /><br />
      <strong>방송용 콘덴서 마이크</strong><br />
      <sub>스킨 공통 사양</sub>
    </td>
    <td align="center" width="20%">
      <img src="../web/src/battle/assets/zhouxin/zhouxin_call.svg" width="84" alt="주심 스튜디오 응원" /><br />
      <strong>주심 · 스튜디오</strong><br />
      <sub>22:00 응원 콜</sub>
    </td>
    <td align="center" width="20%">
      <img src="../web/src/battle/assets/zhouxin/zhouxin_battle_guard.svg" width="84" alt="주심 45도 방어 태세" /><br />
      <strong>주심 · 45° 출격</strong><br />
      <sub>이음매 없는 목도리 &amp; 물병 실드</sub>
    </td>
  </tr>
</table>

### 사건 기반 개별 카드 아트워크 샘플 (186종 중 발췌)

<table>
  <tr>
    <td align="center" width="25%">
      <img src="../web/src/battle/assets/cards_186/art_story_01.svg" width="170" alt="스탠드업 어색함" /><br />
      <strong>脱口秀替人尴尬</strong><br />
      <sub>실드 반사 · 무대 스포트라이트</sub>
    </td>
    <td align="center" width="25%">
      <img src="../web/src/battle/assets/cards_186/art_story_02.svg" width="170" alt="수다 중 딴생각" /><br />
      <strong>聊八卦走神了</strong><br />
      <sub>배율 충전 · 넋 나간 맞장구</sub>
    </td>
    <td align="center" width="25%">
      <img src="../web/src/battle/assets/cards_186/art_story_08.svg" width="170" alt="겨울 세일 고민" /><br />
      <strong>冬季特卖买点啥</strong><br />
      <sub>탄막 연사 · -75% 할인 창</sub>
    </td>
    <td align="center" width="25%">
      <img src="../web/src/battle/assets/cards_186/art_story_27.svg" width="170" alt="잠꾸러기 조이" /><br />
      <strong>轴伊爱睡觉</strong><br />
      <sub>탄막 연사 · Zzz 꿈결 탄막</sub>
    </td>
  </tr>
</table>

---

## 게임 루프 및 시스템 구조

```mermaid
flowchart LR
    S0["S0 · 22:00 방송 메인 무대<br/>(듀얼 스킨 / 186 도감)"] --> S1["S1 · 스타터 카세트 3택 1<br/>(4 유파 무작위 · 사전 선택 없음)"]
    S1 -->|"대각선 셔터 전환"| S2["S2 · 대기 로비 &amp; 전용 배치 공방<br/>(보스 정보 필요 시 열람 · 6슬롯 드래그)"]
    S2 -->|"추억 에너지로 출격"| S3["S3 · 현실 난관 대결<br/>(2라운드 × 6슬롯 · 0~3회 플래시백)"]
    S3 -->|"현실 장갑 돌파 / 승리"| S4["S4 · 22:00 방송실 보급<br/>(3택 1 교체 · +1 강화 · 장비 24종)"]
    S4 -->|"더 높은 층 등반"| S2
    S3 -->|"패배"| S5D["S5 · 원인 진단 &amp; 원자적 롤백<br/>(배치 재조정 재도전 또는 이전 층 보급 복귀)"]
    S5D -->|"동일 시드 후보 재선택"| S4
```

---

## 4대 유파 및 24종 스튜디오 장비

186장의 추억 카드는 `Library`(93장)와 `Flowers`(93장) 두 스킨 간 **유파 × 희귀도 × 스킨**이 완벽하게 대칭 균형(일반 `110` / 희귀 `52` / 고희귀 `24`)을 이루며, **24종 장비**(유파별 전용 4종 + 하이브리드 시너지 8종, 최대 2슬롯 장착)와 조합됩니다.

| 유파 | 카드 수 | 핵심 메커니즘 | 대표 장비 (순수 SVG 아이콘) |
|---|---|---|---|
| **탄막 연사 (Barrage)** | `47`장 | **방어 무시 고정 피해 탄막**과 초반 '아이스브레이킹'으로 타수와 방송 분위기 배율을 빠르게 끌어올립니다 | <img src="../web/src/battle/assets/device_icons/dev_01.svg" width="20" /> 노필터 직결 마이크 · <img src="../web/src/battle/assets/device_icons/dev_07.svg" width="20" /> 청축 키패드 · <img src="../web/src/battle/assets/device_icons/dev_08.svg" width="20" /> 듀얼 탄막 프롬프터 |
| **복독 메아리 (Echo)** | `47`장 | 앞·끝·1번 슬롯의 핵심 카드를 재발동해 자체 발동 제한을 소모하지 않고 딜과 파갑 효율을 복사합니다 | <img src="../web/src/battle/assets/device_icons/dev_02.svg" width="20" /> 에코 리버브 · <img src="../web/src/battle/assets/device_icons/dev_10.svg" width="20" /> 더블 카세트 데크 · <img src="../web/src/battle/assets/device_icons/dev_11.svg" width="20" /> 별빛 책갈피 |
| **배율 축적 (Amp)** | `46`장 | 앞 슬롯에서 심리 배율과 공용 축적 풀을 쌓아 후반 고희귀 마무리 카드의 방어 무시 폭딜로 연결합니다 | <img src="../web/src/battle/assets/device_icons/dev_03.svg" width="20" /> 프롬프터 메모장 · <img src="../web/src/battle/assets/device_icons/dev_13.svg" width="20" /> 오렌지 무드등 · <img src="../web/src/battle/assets/device_icons/dev_15.svg" width="20" /> 슬레이트 |
| **안정 실드 (Guard)** | `46`장 | 물병 실드로 보스의 방해 패턴을 막아 관통 반사 피해를 입히고 축적 배율 하락을 방지합니다 | <img src="../web/src/battle/assets/device_icons/dev_04.svg" width="20" /> 웃음 버튼 · <img src="../web/src/battle/assets/device_icons/dev_16.svg" width="20" /> 대형 보온 물통 · <img src="../web/src/battle/assets/device_icons/dev_17.svg" width="20" /> 주심 귤 쿠션 |
| **하이브리드 시너지** | `8`종 | `4+2` 2유파 혼합, 수미상관 공명, 탄막×메아리, 실드→축적 전환 등 복합 빌드를 완성합니다 | <img src="../web/src/battle/assets/device_icons/dev_05.svg" width="20" /> 예비 배터리 · <img src="../web/src/battle/assets/device_icons/dev_06.svg" width="20" /> 무음 탄막 풀 · <img src="../web/src/battle/assets/device_icons/dev_19.svg" width="20" /> 22:00 네온사인 |

---

## 3계층 12종 현실 보스

<table>
  <tr>
    <td align="center" width="25%">
      <img src="../web/src/battle/assets/bosses/boss1_monday8am_cold_air.svg" width="68" alt="월요일 아침 8시 한파" /><br />
      <strong>周一早八冷气压</strong><br />
      <sub>천층 · 1번 슬롯 냉각 체크</sub>
    </td>
    <td align="center" width="25%">
      <img src="../web/src/battle/assets/bosses/boss2_3am_sleep_god.svg" width="68" alt="새벽 3시 수면신" /><br />
      <strong>凌晨三点睡神</strong><br />
      <sub>천층 · 실드 반사 검정</sub>
    </td>
    <td align="center" width="25%">
      <img src="../web/src/battle/assets/bosses/boss_6.svg" width="68" alt="99+ 메시지 알림 괴물" /><br />
      <strong>连环消息红点怪</strong><br />
      <sub>중층 · 65% 현실 장갑</sub>
    </td>
    <td align="center" width="25%">
      <img src="../web/src/battle/assets/bosses/boss3_thesis_golem.svg" width="68" alt="논문 심사 골렘" /><br />
      <strong>论文预答辩魔像</strong><br />
      <sub>심층 · 전방위 방어 관통</sub>
    </td>
  </tr>
</table>

- **천층(1~2층)**: `周一早八冷气压`, `凌晨三点睡神`, `早高峰挤铁沙丁怪`, `暴雨没带伞水洼兽`
- **중층(4~6층)**: `连环消息红点怪`, `周五临下班改稿魔`, `月底账单巨鳄`, `断网转圈加载幽灵` (**65% 현실 장갑** 탑재)
- **심층(3층 / 7층+)**: `论文预答辩魔像`, `社恐聚餐圆桌魅影`, `周日夜晚焦虑漩涡`, `年终考核KPI巨塔` (연속 중복 출현 방지 & 무한 스케일링)

---

## 10개 장면 Web Audio 실시간 사운드스케이프

외부 오디오 파일(`.mp3` / `.wav` / `.ogg`) 요청 **0건**으로, 브라우저 네이티브 **Web Audio API** 를 통해 모든 배경음악과 효과음을 실시간 합성합니다:

- **10개 장면별 멀티 트랙 BGM (`BattleAudioSynth`)**: `[data-v5-bgm-scene]` 상태에 맞춰 `Library 심야 재즈`, `Flowers 왈츠`, 준비 그루브, 천/중/심 3단계 전투곡, `22:00` 보급, 도감 아카이브, 승리 여운, 패배 복기 트랙이 자동 전환되며 플래시백 재생 시 BGM 볼륨을 자동으로 낮춥니다.
- **10종 무기 × 6종 문장 × 186장 펜타토닉 음계 SFX**: 카드별 SVG 무기 특성과 ID 해시 음계를 조합해 시전·타격·방어구 파괴·물병 실드 파손·3계층 보스 경보·7종 UI 사운드를 합성합니다.

---

## 로컬 개발 및 검증 게이트

필수 환경: **Node.js 22+**

```bash
npm ci && npm run dev

# 전체 빌드 및 검증 파이프라인 (test:e2e 실행 전 build 필수)
npm run typecheck && npm run test:engine && npm run test:web && npm run build && npm run test:e2e
npm run check:hygiene
```

---

## 비영리 팬 게임 및 개인정보 보호 안내

1. 본 작품은 VirtuaReal **조이(Joi)** 의 비공식 무료 팬 창작물이며 광고·인앱 결제 및 상업적 이용을 일체 배제합니다.
2. 게임 내 186개 스토리 인용문과 558개 탄막은 공개 방송 아카이브에서 자동화 파이프라인을 보조로 선별·검증되었습니다(*선별은 AI에 의해 수행되어 부정확한 내용이 포함될 수 있습니다*). 본인 발화 카드는 Bilibili 원본 영상 초 단위 확인 링크를 제공합니다.
3. 전체 녹화 자막, 원본 탄막 XML, 질문함 원문 및 시청자 닉네임 411건은 오프라인에서 완전 분리되어 본 저장소와 빌드 산출물에 포함되지 않습니다.

---

## 라이선스와 권리 고지

본 저장소는 분류 라이선스를 사용합니다:

- 소스 코드, 시뮬레이션 및 Web Audio 로직, 프로젝트 고유 설정과 문서 텍스트는 [MIT License](../LICENSE);
- `web/src/battle/assets/`와 `docs/assets/` 중 작성자가 적법하게 허가할 수 있는 고유 순수 벡터 픽셀 SVG 기여물(듀얼 스킨 스프라이트, 저우신 모델, 공용 마이크, 186장 개별 카드 일러스트, 12종 보스, 24종 장비 아이콘, 카드 프레임, 배너)은 [CC BY-NC-SA 4.0](../LICENSE-ASSETS.md) — 저작자표시·비영리·동일조건변경허락.

> [!WARNING]
> 두 라이선스는 메인테이너 또는 기여자가 적법하게 허가할 수 있는 고유 부분만을 대상으로 합니다. 조이(Joi)의 이름·캐릭터 디자인·설정·방송 음성 및 원문 발화, 그리고 VirtuaReal, 빌리빌리 및 기타 제3자의 이름·상표·소재·참고자료에 대한 어떠한 권리도 부여하지 않습니다.

권리 경계의 전체 내용은 [`THIRD_PARTY_NOTICES.md`](../THIRD_PARTY_NOTICES.md)를 참고하세요.

---

<p align="center">
  <sub>Unofficial fan project · Code MIT · Original assets CC BY-NC-SA 4.0 · 🍊</sub>
</p>
