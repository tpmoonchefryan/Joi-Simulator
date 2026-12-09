export interface ComplianceQuoteInput {
  quote_id?: string;
  verbatim_quote?: string;
  line?: string;
  quote_tier?: string;
  bvid?: string;
  part?: string | number;
  episode_date?: string;
  clip_start_sec?: number;
  hms?: string;
  askbox_state?: string;
  allow_bilibili_jump?: boolean;
}

export type BilibiliJumpResult =
  | {
      allowed: true;
      url: string;
      bvid: string;
      partNumber: number;
      startSec: number;
      hms: string;
      manualHint: string;
    }
  | {
      allowed: false;
      reason: 'submission_response_protected' | 'jump_disabled' | 'missing_source';
    };

export interface QuoteErrorReportInput {
  quote: ComplianceQuoteInput;
  packVersion: string;
  displayedText: string;
  userNote?: string;
  reportedAt?: string;
}

export interface QuoteErrorReportPayload {
  report_type: 'quote_error_report';
  quote_id: string;
  pack_version: string;
  quote_tier: string;
  askbox_state: string;
  displayed_text: string;
  user_note: string;
  reported_at: string;
  jump_allowed: boolean;
  bvid?: string;
  part?: string | number;
  timestamp_hms?: string;
  clip_start_sec?: number;
  bilibili_url?: string;
}

export function parsePartNumber(part?: string | number): number {
  if (typeof part === 'number' && Number.isFinite(part) && part >= 1) {
    return Math.floor(part);
  }
  if (typeof part === 'string') {
    const cleaned = part.trim().replace(/^p/i, '');
    const parsed = Number.parseInt(cleaned, 10);
    if (Number.isFinite(parsed) && parsed >= 1) return parsed;
  }
  return 1;
}

export function parseHmsToSec(hms?: string): number {
  if (!hms || typeof hms !== 'string') return 0;
  const parts = hms.trim().split(':').map((n) => Number.parseInt(n, 10));
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 1) return parts[0];
  return 0;
}

export function formatSecToHms(sec: number): string {
  const safe = Number.isFinite(sec) ? Math.max(0, Math.floor(sec)) : 0;
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function getBilibiliJumpInfo(quote: ComplianceQuoteInput | null | undefined): BilibiliJumpResult {
  if (!quote) {
    return { allowed: false, reason: 'missing_source' };
  }
  if (quote.askbox_state === 'submission_response') {
    return { allowed: false, reason: 'submission_response_protected' };
  }
  if (quote.allow_bilibili_jump !== true || quote.askbox_state !== 'streamer_self_statement') {
    return { allowed: false, reason: 'jump_disabled' };
  }
  const bvid = typeof quote.bvid === 'string' ? quote.bvid.trim() : '';
  if (!bvid) {
    return { allowed: false, reason: 'missing_source' };
  }

  const partNumber = parsePartNumber(quote.part);
  const hasValidStartSec =
    typeof quote.clip_start_sec === 'number' && Number.isFinite(quote.clip_start_sec);
  const startSec = hasValidStartSec
    ? Math.max(0, Math.floor(quote.clip_start_sec!))
    : parseHmsToSec(quote.hms);
  const hms = hasValidStartSec
    ? formatSecToHms(startSec)
    : quote.hms && quote.hms.trim()
      ? quote.hms.trim()
      : formatSecToHms(startSec);
  const url = `https://www.bilibili.com/video/${bvid}?p=${partNumber}&t=${startSec}`;
  const manualHint = `BV号 ${bvid} · 分P p${partNumber} · 时间点 ${hms} (t=${startSec}s)`;

  return {
    allowed: true,
    url,
    bvid,
    partNumber,
    startSec,
    hms,
    manualHint,
  };
}

export function buildQuoteErrorReport({
  quote,
  packVersion,
  displayedText,
  userNote = '',
  reportedAt,
}: QuoteErrorReportInput): QuoteErrorReportPayload {
  const jump = getBilibiliJumpInfo(quote);
  const payload: QuoteErrorReportPayload = {
    report_type: 'quote_error_report',
    quote_id: quote.quote_id || 'unknown',
    pack_version: packVersion,
    quote_tier: quote.quote_tier || 'unknown',
    askbox_state: quote.askbox_state || 'unknown',
    displayed_text: displayedText,
    user_note: userNote.trim(),
    reported_at: reportedAt || new Date().toISOString(),
    jump_allowed: jump.allowed,
  };

  if (jump.allowed) {
    payload.bvid = jump.bvid;
    payload.part = `p${jump.partNumber}`;
    payload.timestamp_hms = jump.hms;
    payload.clip_start_sec = jump.startSec;
    payload.bilibili_url = jump.url;
  }

  return payload;
}
