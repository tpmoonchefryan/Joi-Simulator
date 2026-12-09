import type { CardInstance, RouteCommitmentState, SimWeekResult } from '../lib/simBridge';

export interface CuratedStarterCard {
  id: string;
  name: string;
  route: string;
  rarity: 'common' | 'rare' | 'epic';
  hosting_move: string;
  semantic_role: string;
  upgrade_mode: 'standard' | 'cold_safe';
  base_prob: number;
  base_relief: number;
  effects: Array<Record<string, unknown>>;
  quote_tier: string;
  source_label: string;
  line: string;
  mechanic_fit_note: string;
}

export interface CuratedSliceCard {
  id: string;
  name: string;
  route: 'overflow' | 'cold' | 'repeat';
  rarity: 'common' | 'rare' | 'epic';
  is_endgame?: boolean;
  hosting_move: string;
  semantic_role: string;
  upgrade_mode: 'standard' | 'cold_safe';
  base_prob: number;
  base_relief: number;
  effects: Array<Record<string, unknown>>;
  quote_tier: string;
  quote_id: string;
  line: string;
  bvid: string;
  part: string;
  episode_date: string;
  hms: string;
  allow_bilibili_jump: boolean;
  danmaku_sample: string[];
  mechanic_fit_note: string;
}

export interface CuratedDevice {
  id: string;
  name: string;
  bias: string;
  price: number;
  refund: number;
  positioning: string;
  rule_desc: string;
}

export interface CuratedSpecialEdition {
  id: string;
  name: string;
  date: string;
  bvid: string;
  days?: number;
  rule_desc: string;
}

export interface CuratedBoss {
  id: string;
  name: string;
  type: string;
  slice: boolean;
  opening_line: string;
  mechanic_desc: string;
}

export interface CuratedBossTag {
  id: string;
  name: string;
  desc: string;
}

export interface CuratedQuestionOption {
  is_verbatim: boolean;
  quote_tier: string;
  quote_id?: string;
  source_tag?: string;
  text: string;
}

export interface CuratedQuestion {
  id: string;
  kind: string;
  true_quote_id: string;
  prompt: string;
  episode_date: string;
  bvid: string;
  hms: string;
  options: CuratedQuestionOption[];
}

export interface CuratedLetterTemplate {
  id: string;
  emotion: string;
  usage_contexts: string[];
  fictional_framing_note: string;
  event_log_slots: string[];
  template_text: string;
}

export interface CuratedQuote {
  quote_id: string;
  verbatim_quote: string;
  quote_tier: string;
  bvid: string;
  part?: string;
  episode_date?: string;
  clip_start_sec?: number;
  clip_end_sec?: number;
  hms?: string;
  askbox_state: string;
  allow_bilibili_jump: boolean;
  danmaku_sample?: string[];
  semantic_role?: string;
  topic_tag?: string;
}

export type RunPhase =
  | 'title'
  | 'week_intro'
  | 'monday_seg'
  | 'overtime'
  | 'workbench'
  | 'goodnight'
  | 'replay'
  | 'settlement'
  | 'codex';

export interface QuizState {
  questionId: string;
  answered: boolean;
  selectedIndex: number | null;
  isCorrect: boolean | null;
  skipped: boolean;
  rewardText: string | null;
}

export interface WeekSummaryRecord {
  week: number;
  specialEditionId: string | null;
  bossId: string | null;
  bossTagId: string | null;
  overtimeTaken: boolean;
  target: number;
  originalTarget: number;
  progress: number;
  cleared: boolean;
  clearDay: number;
  totalDays: number;
  hpAfter: number;
  hpLost: number;
  heatGain: number;
  abortedByThorns: boolean;
  mvpCardId: string;
  hardestDay: number;
  highlightEvent: string;
  combosFired: { overflow: number; cold: number; repeat: number };
  maxDayTriggerEvents: number;
  coldProcRelief: number;
  overflowExtraMainTriggers: number;
  totalTriggerEvents: number;
  thornsHits: number;
}

export interface ActiveRunState {
  version: string;
  runSeed: string;
  bossMode: 'slice' | 'all';
  enableTag: boolean;
  bossId: string;
  bossTagId: string | null;
  weekEditions: Array<string | null>;
  week: number;
  phase: RunPhase;
  previousPhaseBeforeCodex?: RunPhase;
  mondaySeg: 1 | 2 | 3;
  hp: number;
  heat: number;
  slots: CardInstance[];
  deviceId: string | null;
  expandedSlot5: boolean;
  weekTarget: number;
  overtimeTakenThisWeek: boolean;
  commitState: RouteCommitmentState;
  endgameSeenIds: string[];
  pityTriggeredSeg: boolean;
  currentOffer: CardInstance[];
  selectedCandidateIdx: number | null;
  segActionDone: boolean;
  quizState: QuizState | null;
  askedQuestionIds: string[];
  tacticalHintText: string | null;
  overtimeOffer: CardInstance[];
  workbenchDeviceOfferIds: string[];
  workbenchDeviceTradedThisWeek: boolean;
  slot5ExpandOffer: CardInstance[] | null;
  draftStepsConsumed: number;
  quizStepsConsumed: number;
  lastWeekResult: SimWeekResult | null;
  weekHistory: WeekSummaryRecord[];
  outcome: 'ongoing' | 'win' | 'lose';
  replaySpeed: 1 | 2;
  replayCursor: number;
}

export interface SaveEnvelopeV1 {
  format: 'joi-sim-save-v1';
  packVersion: string;
  savedAt: string;
  activeRun: ActiveRunState | null;
  unlockedQuoteIds: string[];
  runHistory: Array<{
    runSeed: string;
    outcome: 'win' | 'lose';
    weekReached: number;
    bossId: string;
    bossTagId: string | null;
    hpEnd: number;
    finishedAt: string;
    lineupIds: string[];
    deviceId: string | null;
  }>;
}
