import type { ShipmentStage } from '../types';

export interface ParsedOrderDraft {
  tempId: string;
  selected: boolean;
  title: string;
  store: string;
  hblNo: string;
  blYear: string;
  carrierCode: string;
  domesticTrackingNo: string;
  stage: ShipmentStage;
  capturedDateIso: string;
  capturedStatusText: string;
  customsStatusText: string;
  deliveryStatusText: string;
  memo: string;
  sourceLabel?: string;
}

const STORE_MATCHERS: Array<{ name: string; regex: RegExp }> = [
  {
    name: '데일리샷',
    regex:
      /(데일리샷|dailyshot|위스키|whisky|whiskey|suntory|산토리|umeshu|우메슈|싱글\s*몰트|버번|스카치|블렌디드|글렌피딕|글렌알라키|글렌모렌지|글렌리벳|맥캘란|발베니|아드벡|라프로익|라가불린|스프링뱅크|히비키|야마자키|하쿠슈|와일드터키|메이커스마크|우드포드|블랑톤|이글레어|버팔로트레이스|조니워커|발렌타인|캐스크\s*스트렝스|japanese\s*beer|640\s*ml|700\s*ml|750\s*ml)/i,
  },
  { name: '알리익스프레스', regex: /(알리익스프레스|알리|aliexpress|cainiao)/i },
  { name: '아마존 US', regex: /(아마존|amazon)/i },
  { name: '테무', regex: /(테무|temu)/i },
  { name: '아이허브', regex: /(아이허브|iherb)/i },
  { name: '타오바오', regex: /(타오바오|taobao|티몰|tmall)/i },
  { name: '큐텐', regex: /(큐텐|qoo10)/i },
  { name: '쿠팡 직구', regex: /(쿠팡|로켓직구|coupang)/i },
  { name: '이베이', regex: /(이베이|ebay)/i },
  { name: '네이버 직구', regex: /(네이버|스마트스토어)/i },
];

const CARRIER_MATCHERS: Array<{ code: string; regex: RegExp }> = [
  { code: 'cj', regex: /(cj\s*대한통운|대한통운|cj택배|cjlogistics)/i },
  { code: 'epost', regex: /(우체국|ems|epost)/i },
  { code: 'hanjin', regex: /(한진택배|한진|hanjin)/i },
  { code: 'lotte', regex: /(롯데택배|롯데글로벌|현대택배|lotte)/i },
  { code: 'logen', regex: /(로젠택배|로젠|logen)/i },
  { code: 'kyungdong', regex: /(경동택배|경동|kdexp)/i },
  { code: 'ilyang', regex: /(일양로지스|일양택배|일양|ilyang)/i },
];

const STAGE_RULES: Array<{ stage: ShipmentStage; label: string; regex: RegExp }> = [
  {
    stage: 'delivered',
    label: '배송 완료',
    regex:
      /(배송\s*완료|배달\s*완료|픽업\s*완료|수령\s*완료|구매\s*확정|거래\s*완료|도착\s*완료|delivered|completed)/i,
  },
  {
    stage: 'domestic_shipping',
    label: '국내 택배 배송중',
    regex:
      /(국내\s*배송|배송\s*출발|배송\s*중|배달\s*중|택배\s*배송|택배사\s*인계|간선\s*상차|간선\s*하차|터미널|집하\s*처리|집하\s*완료|out for delivery)/i,
  },
  {
    stage: 'customs_cleared',
    label: '통관 완료·반출',
    regex:
      /(통관\s*완료|반출\s*신고|반출\s*완료|수입신고\s*수리|심사\s*완료|통관목록\s*심사\s*완료|customs cleared)/i,
  },
  {
    stage: 'customs_inspecting',
    label: '세관 통관 심사중',
    regex:
      /(통관\s*진행|통관\s*중|통관\s*목록|수입\s*신고|세관\s*심사|통관\s*심사|통관\s*보류|보완\s*요구|관부가세|주세\s*납부|세금\s*납부|customs)/i,
  },
  {
    stage: 'overseas_shipping',
    label: '해외 배송중',
    regex:
      /(도착\s*전|입항\s*전|해외\s*배송|해외\s*발송|현지\s*배송|현지\s*발송|항공\s*운송|국제\s*운송|선적|출고\s*완료|발송\s*완료|shipped|in transit)/i,
  },
  {
    stage: 'arrived_korea',
    label: '국내 입항·반입',
    regex:
      /(국내\s*입항|입항\s*완료|입항\s*적하|반입\s*신고|보세\s*창고|하선|\d+\s*일\s*입항|인천\s*공항|인천항|평택\s*세관|평택항|arrived)/i,
  },
  {
    stage: 'ordered',
    label: '주문 완료',
    regex:
      /(주문\s*완료|결제\s*완료|상품\s*준비|배송\s*준비|발송\s*대기|입금\s*완료|ordered|preparing)/i,
  },
];

function detectStore(text: string, fallback = '데일리샷'): string {
  for (const m of STORE_MATCHERS) {
    if (m.regex.test(text)) return m.name;
  }
  return fallback;
}

function detectCarrier(text: string, fallback = 'cj'): string {
  for (const m of CARRIER_MATCHERS) {
    if (m.regex.test(text)) return m.code;
  }
  return fallback;
}

function detectStageWithLabel(text: string): { stage: ShipmentStage; matchedLabel: string } | null {
  // Ignore negative phrases like "입항 정보 없음" when detecting arrival/customs
  const sanitized = text.replace(/입항\s*정보\s*없음/g, '');
  for (const rule of STAGE_RULES) {
    const match = sanitized.match(rule.regex);
    if (match) {
      return {
        stage: rule.stage,
        matchedLabel: match[0].replace(/\s+/g, ' ').trim(),
      };
    }
  }
  return null;
}

function isLikelyPhoneOrDate(raw: string): boolean {
  const digits = raw.replace(/\D/g, '');
  if (/^(010|011|016|017|018|019|02|031|032|051|1588|1544|1577|1644|1661|1800)/.test(digits)) {
    if (digits.length <= 11) return true;
  }
  if (/^20[2-3]\d(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])/.test(digits)) {
    return true;
  }
  return false;
}

function isStatusOnlyLine(line: string): boolean {
  const stripped = line
    .replace(
      /(배송\s*완료|배달\s*완료|픽업\s*완료|수령\s*완료|구매\s*확정|거래\s*완료|도착\s*전|국내\s*배송중?|배송\s*출발|배송\s*중|배달\s*중|통관\s*완료|반출\s*신고|반출\s*완료|수입신고\s*수리|통관\s*진행중?|통관\s*중|통관\s*심사중?|수입\s*신고|국내\s*입항|입항\s*완료|입항\s*정보\s*없음|반입\s*신고|해외\s*배송중?|해외\s*발송|현지\s*배송|출고\s*완료|발송\s*완료|주문\s*완료|결제\s*완료|상품\s*준비중?|배송\s*준비중?)/gi,
      ''
    )
    .replace(/[\s·•|/[\]()\-:>]+/g, '')
    .trim();
  return stripped.length <= 2;
}

function isForwarderOrMetaLine(line: string): boolean {
  const trimmed = line.trim();
  if (/^\(주\)|주식회사|엘엑스판토스|판토스|에이씨아이|월드와이드|관세법인|특송|익스프레스|로지스틱스/i.test(trimmed)) {
    return true;
  }
  if (/^(알\s*수\s*없음|입항\s*정보\s*없음|서울\/인천|인천공항|평택항)/i.test(trimmed)) {
    return true;
  }
  if (/(서울\/인천|12월|11월|10월|\d+월\s*\d+일\s*입항)/.test(trimmed)) {
    return true;
  }
  return false;
}

function isNoiseTitleLine(line: string): boolean {
  const trimmed = line.trim();
  if (trimmed.length < 3) return true;
  if (isStatusOnlyLine(trimmed)) return true;
  if (isForwarderOrMetaLine(trimmed)) return true;
  if (/^[\d\s\-.,:/()[\]₩$%원개병_]+$/.test(trimmed)) return true;
  if (
    /^(배송\s*조회|통관\s*조회|주문\s*상세|운송장\s*번호|송장\s*번호|복사|공유|확인|취소|닫기|상세\s*보기|배송\s*현황|주문\s*내역|결제\s*금액|총\s*결제|할인|무료\s*배송|리뷰\s*쓰기|리뷰\s*작성|재구매|교환|반품|문의하기|알림톡|카카오톡|주문\s*일자|수령인|받는\s*분|데일리샷|해외직구|해외\s*직구|track|copy|details)$/i.test(
      trimmed
    )
  ) {
    return true;
  }
  if (/^\d{4}[.\-/]\d{1,2}[.\-/]\d{1,2}/.test(trimmed)) return true;
  if (/^\d{1,2}[.\-/]\d{1,2}\s*(\([월화수목금토일]\))?/.test(trimmed)) return true;
  if (/^[₩$]?\s*\d{1,3}(,\d{3})+\s*(원|KRW|USD)?$/i.test(trimmed)) return true;
  if (/^(수량|옵션)\s*[:：]?\s*\d+\s*(개|병)?$/i.test(trimmed)) return true;
  return false;
}

function cleanTitleCandidate(line: string): string {
  return line
    // Remove OCR checkbox circle artifacts like "() ", "(_) ", "O ", "□ "
    .replace(/^[\(\[\{_\sO0□■○◯=]{1,5}[\)\]\}]\s*/g, '')
    .replace(/^(상품명|품명|주문상품|물품명|위스키명)\s*[:：\-]?\s*/i, '')
    .replace(/^\[(데일리샷|해외직구|직구)\]\s*/i, '')
    // Strip trailing status pill text recognized on the same line
    .replace(
      /\s*(배송\s*완료|통관\s*완료|도착\s*전|통관\s*진행중?|통관\s*중|국내\s*배송중?|해외\s*배송중?|배송\s*중|픽업\s*완료|수령\s*완료|주문\s*완료)\s*$/i,
      ''
    )
    // Strip trailing quantity/weight labels like "수량(무게) : 1"
    .replace(/\s*수량\s*\(?무게\)?\s*[:：]?\s*\d*\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
}

interface TrackingMatch {
  code: string;
  lineIndex: number;
  isExplicitLabel: boolean;
}

function findTrackingMatches(lines: string[]): TrackingMatch[] {
  const matches: TrackingMatch[] = [];
  const seen = new Set<string>();

  const labeledRegex =
    /(?:운송장|송장|등기|화물관리|HBL|B\/L|BL|AWB|트래킹|tracking|waybill|invoice)[^A-Za-z0-9]{0,8}([A-Za-z]{0,4}\d[\dA-Za-z\-\s]{8,22})/i;
  const intlRegex =
    /\b((?:LP|YT|CNKR|CNUS|SF|TBA|1Z|LX|EE|EA|EG|RR|RB|RA|CP|CA|UB|UJ|SY|JJ|AP)[A-Z0-9]{8,20}|[A-Z]{2}\d{9}[A-Z]{2})\b/g;
  const numericRegex = /(?<![A-Za-z0-9])(\d{3,5}[\s-]?\d{3,5}[\s-]?\d{3,6})(?![A-Za-z0-9])/g;

  lines.forEach((line, idx) => {
    const labeled = line.match(labeledRegex);
    if (labeled?.[1]) {
      const cleaned = labeled[1].replace(/[\s-]/g, '').toUpperCase();
      if (cleaned.length >= 9 && cleaned.length <= 24 && !isLikelyPhoneOrDate(cleaned)) {
        if (!seen.has(cleaned)) {
          seen.add(cleaned);
          matches.push({ code: cleaned, lineIndex: idx, isExplicitLabel: true });
        }
      }
    }

    for (const m of line.matchAll(intlRegex)) {
      const cleaned = m[1].replace(/[\s-]/g, '').toUpperCase();
      if (cleaned.length >= 10 && cleaned.length <= 24 && !seen.has(cleaned)) {
        seen.add(cleaned);
        matches.push({ code: cleaned, lineIndex: idx, isExplicitLabel: false });
      }
    }

    for (const m of line.matchAll(numericRegex)) {
      const cleaned = m[1].replace(/[\s-]/g, '');
      const isOrderNoLine = /(주문\s*번호|order\s*(no|id|#))/i.test(line);
      if (
        !isOrderNoLine &&
        cleaned.length >= 10 &&
        cleaned.length <= 15 &&
        !isLikelyPhoneOrDate(cleaned) &&
        !seen.has(cleaned)
      ) {
        seen.add(cleaned);
        matches.push({ code: cleaned, lineIndex: idx, isExplicitLabel: false });
      }
    }
  });

  return matches;
}

function buildStatusFields(
  stage: ShipmentStage,
  capturedStatusText: string
): { customsStatusText: string; deliveryStatusText: string } {
  if (stage === 'delivered') {
    return {
      customsStatusText: '정상 통관 완료 (수입신고수리 · 반출완료)',
      deliveryStatusText: (capturedStatusText || '배송 완료').slice(0, 200),
    };
  }
  if (stage === 'domestic_shipping') {
    return {
      customsStatusText: '정상 통관 완료 (반출 · 택배사 인계)',
      deliveryStatusText: (capturedStatusText || '국내 택배 배송중').slice(0, 200),
    };
  }
  if (stage === 'customs_cleared') {
    return {
      customsStatusText: (capturedStatusText || '통관 완료 · 반출신고').slice(0, 200),
      deliveryStatusText: '국내 택배사 인계 대기중',
    };
  }
  if (stage === 'customs_inspecting' || stage === 'arrived_korea') {
    return {
      customsStatusText: (
        capturedStatusText ||
        (stage === 'arrived_korea' ? '국내 입항 · 보세창고 반입' : '세관 통관 심사중')
      ).slice(0, 200),
      deliveryStatusText: '통관 완료 후 국내 택배 인계 예정',
    };
  }
  return {
    customsStatusText:
      stage === 'ordered' ? '주문 완료 · 발송 대기중' : capturedStatusText || '도착 전 · 해외 이동중',
    deliveryStatusText: '국내 택배 인계 대기중',
  };
}

function extractCapturedDateIso(text: string, fallbackIndex: number): string | null {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  const sec = String(Math.max(0, 59 - (fallbackIndex % 60))).padStart(2, '0');

  // 1. Full YYYY-MM-DD / YYYY.MM.DD / YYYY/MM/DD
  const fullMatch = text.match(/\b(20[2-3]\d)[.\-/](\d{1,2})[.\-/](\d{1,2})\b/);
  if (fullMatch) {
    const y = Number(fullMatch[1]);
    const m = Number(fullMatch[2]);
    const d = Number(fullMatch[3]);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}T12:00:${sec}.000Z`;
    }
  }

  // 2. Korean "12월 18일" dates (also tolerate OCR typo "12원 18일" / "12월18일")
  const krDates = Array.from(text.matchAll(/(\d{1,2})\s*[월원]\s*(\d{1,2})\s*[일임]/g))
    .map((m) => ({ month: Number(m[1]), day: Number(m[2]) }))
    .filter((x) => x.month >= 1 && x.month <= 12 && x.day >= 1 && x.day <= 31);

  if (krDates.length > 0) {
    // Pick the rightmost date on the card (order/registration date in Dailyshot list, e.g. 12월 18일)
    const picked = krDates[krDates.length - 1];
    const year = picked.month > currentMonth + 1 ? currentYear - 1 : currentYear;
    return `${year}-${String(picked.month).padStart(2, '0')}-${String(picked.day).padStart(2, '0')}T12:00:${sec}.000Z`;
  }

  // 3. Compact MM/DD or MM.DD (only when surrounded by whitespace/punctuation to avoid prices/tracking)
  const shortMatch = text.match(/(?:^|\s)(\d{1,2})[./-](\d{1,2})(?:\s|\(|$)/);
  if (shortMatch) {
    const m = Number(shortMatch[1]);
    const d = Number(shortMatch[2]);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      const year = m > currentMonth + 1 ? currentYear - 1 : currentYear;
      return `${year}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}T12:00:${sec}.000Z`;
    }
  }

  return null;
}

/**
 * Prevents undated items from getting `now` (today) and jumping above older dated items.
 * Inherits nearest neighbor's date in top-to-bottom screenshot order.
 */
function fillMissingDatesFromNeighbors(drafts: ParsedOrderDraft[]): ParsedOrderDraft[] {
  const nowMs = Date.now();
  const hasAnyDate = drafts.some((d) => Boolean(d.capturedDateIso));
  if (!hasAnyDate) {
    return drafts.map((d, idx) => ({
      ...d,
      capturedDateIso: new Date(nowMs - idx * 1000).toISOString(),
      blYear: d.blYear || String(new Date(nowMs).getFullYear()),
    }));
  }

  const filled = drafts.map((d) => ({ ...d }));

  // Pass 1: propagate forward (item below inherits item above minus 1s so it stays beneath)
  for (let i = 0; i < filled.length; i++) {
    if (!filled[i].capturedDateIso && i > 0 && filled[i - 1].capturedDateIso) {
      const prevMs = Date.parse(filled[i - 1].capturedDateIso);
      if (!Number.isNaN(prevMs)) {
        const iso = new Date(prevMs - 1000).toISOString();
        filled[i].capturedDateIso = iso;
        filled[i].blYear = iso.slice(0, 4);
      }
    }
  }

  // Pass 2: propagate backward for leading undated items (plus 1s so it stays above item below)
  for (let i = filled.length - 1; i >= 0; i--) {
    if (!filled[i].capturedDateIso && i < filled.length - 1 && filled[i + 1].capturedDateIso) {
      const nextMs = Date.parse(filled[i + 1].capturedDateIso);
      if (!Number.isNaN(nextMs)) {
        const iso = new Date(nextMs + 1000).toISOString();
        filled[i].capturedDateIso = iso;
        filled[i].blYear = iso.slice(0, 4);
      }
    }
  }

  return filled.sort((a, b) => b.capturedDateIso.localeCompare(a.capturedDateIso));
}

export function parseOrdersFromText(rawText: string, sourceLabel?: string): ParsedOrderDraft[] {
  const currentYear = String(new Date().getFullYear());
  const normalized = rawText
    .replace(/\r\n/g, '\n')
    .replace(/[|｜]/g, ' ')
    .trim();

  if (!normalized) return [];

  const lines = normalized
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const globalStore = detectStore(normalized, '데일리샷');
  const globalCarrier = detectCarrier(normalized, 'cj');
  const trackingMatches = findTrackingMatches(lines);

  const drafts: ParsedOrderDraft[] = [];

  // Strategy 1: Anchored by tracking numbers with strict per-item boundaries
  if (trackingMatches.length > 0) {
    trackingMatches.forEach((match, idx) => {
      // Previous item's arrival/date footer is typically 1 line AFTER its tracking number
      const prevFloor = idx > 0 ? trackingMatches[idx - 1].lineIndex + 2 : 0;
      // Next item's header starts at least 2 lines BEFORE the next tracking number
      const nextCeil =
        idx < trackingMatches.length - 1
          ? Math.max(match.lineIndex + 1, trackingMatches[idx + 1].lineIndex - 2)
          : lines.length - 1;

      const start = Math.max(prevFloor, match.lineIndex - 3);
      const end = Math.min(nextCeil, match.lineIndex + 1);
      const contextLines = lines.slice(start, end + 1);
      const contextText = contextLines.join(' ');

      let title = '';
      for (let i = match.lineIndex - 1; i >= start; i--) {
        const candidate = cleanTitleCandidate(lines[i]);
        if (
          candidate &&
          !isNoiseTitleLine(candidate) &&
          !candidate.includes(match.code) &&
          !/(운송장|송장번호|택배사|대한통운|우체국|한진택배|롯데택배|로젠택배)/i.test(candidate)
        ) {
          title = candidate;
          break;
        }
      }
      if (!title) {
        for (let i = match.lineIndex + 1; i <= end; i++) {
          const candidate = cleanTitleCandidate(lines[i]);
          if (candidate && !isNoiseTitleLine(candidate) && !candidate.includes(match.code)) {
            title = candidate;
            break;
          }
        }
      }

      // Check title/header lines FIRST for explicit pill status (배송완료 / 통관완료 / 도착전) before footer ("12월 19일 입항")
      const headerContext = lines.slice(start, match.lineIndex + 1).join(' ');
      const detected =
        detectStageWithLabel(headerContext) || detectStageWithLabel(contextText);
      const stage: ShipmentStage = detected?.stage || 'overseas_shipping';
      const capturedStatusText = (detected?.matchedLabel || '').slice(0, 80);
      const store = detectStore(contextText, globalStore);
      const carrierCode = detectCarrier(contextText, globalCarrier);
      const { customsStatusText, deliveryStatusText } = buildStatusFields(stage, capturedStatusText);
      const capturedDateIso = extractCapturedDateIso(contextText, idx) || '';

      const finalTitle =
        title && !/^상품명\s*없음$/i.test(title)
          ? title
          : `${store} 위스키 (${match.code.slice(-4)})`;

      drafts.push({
        tempId: `${Date.now()}-${idx}-${match.code}`,
        selected: true,
        title: finalTitle,
        store,
        hblNo: match.code.slice(0, 64),
        blYear: capturedDateIso ? capturedDateIso.slice(0, 4) : currentYear,
        carrierCode,
        domesticTrackingNo: /^\d{10,15}$/.test(match.code) ? match.code : '',
        stage,
        capturedDateIso,
        capturedStatusText,
        customsStatusText,
        deliveryStatusText,
        memo: sourceLabel ? `캡처 자동등록 (${sourceLabel})` : '캡처·텍스트 일괄 등록',
        sourceLabel,
      });
    });

    return fillMissingDatesFromNeighbors(drafts);
  }

  // Strategy 2: Order-list screenshots with status badges even without tracking numbers
  const statusAnchors: Array<{ lineIndex: number; stage: ShipmentStage; matchedLabel: string }> = [];
  lines.forEach((line, idx) => {
    const found = detectStageWithLabel(line);
    if (found) {
      const prev = statusAnchors[statusAnchors.length - 1];
      if (!prev || idx - prev.lineIndex >= 2) {
        statusAnchors.push({ lineIndex: idx, stage: found.stage, matchedLabel: found.matchedLabel });
      }
    }
  });

  if (statusAnchors.length > 0) {
    const usedTitles = new Set<string>();
    statusAnchors.forEach((anchor, idx) => {
      const prevIdx = idx > 0 ? statusAnchors[idx - 1].lineIndex + 1 : 0;
      const nextIdx =
        idx < statusAnchors.length - 1 ? statusAnchors[idx + 1].lineIndex - 1 : lines.length - 1;

      const blockStart = Math.max(prevIdx, anchor.lineIndex - 2);
      const blockEnd = Math.min(nextIdx, anchor.lineIndex + 4);
      const blockLines = lines.slice(blockStart, blockEnd + 1);
      const blockText = blockLines.join(' ');

      let title = cleanTitleCandidate(lines[anchor.lineIndex]);
      if (!title || isNoiseTitleLine(title)) {
        title = '';
        for (let i = anchor.lineIndex + 1; i <= blockEnd; i++) {
          const candidate = cleanTitleCandidate(lines[i]);
          if (candidate && !isNoiseTitleLine(candidate) && !usedTitles.has(candidate)) {
            title = candidate;
            break;
          }
        }
      }
      if (!title) {
        for (let i = anchor.lineIndex - 1; i >= blockStart; i--) {
          const candidate = cleanTitleCandidate(lines[i]);
          if (candidate && !isNoiseTitleLine(candidate) && !usedTitles.has(candidate)) {
            title = candidate;
            break;
          }
        }
      }

      if (title) usedTitles.add(title);
      const store = detectStore(blockText, globalStore);
      const carrierCode = detectCarrier(blockText, globalCarrier);
      const { customsStatusText, deliveryStatusText } = buildStatusFields(
        anchor.stage,
        anchor.matchedLabel
      );
      const capturedDateIso = extractCapturedDateIso(blockText, idx) || '';

      drafts.push({
        tempId: `${Date.now()}-status-${idx}`,
        selected: true,
        title: title || `${store} 위스키 주문 #${idx + 1}`,
        store,
        hblNo: '',
        blYear: capturedDateIso ? capturedDateIso.slice(0, 4) : currentYear,
        carrierCode,
        domesticTrackingNo: '',
        stage: anchor.stage,
        capturedDateIso,
        capturedStatusText: anchor.matchedLabel.slice(0, 80),
        customsStatusText,
        deliveryStatusText,
        memo:
          anchor.stage === 'delivered'
            ? `캡처에서 완료 확인 (${anchor.matchedLabel})`
            : `캡처 진행상황 반영 (${anchor.matchedLabel})`,
        sourceLabel,
      });
    });

    return fillMissingDatesFromNeighbors(drafts);
  }

  // Strategy 3: Price-anchored fallback
  const priceLineIndices: number[] = [];
  lines.forEach((line, i) => {
    if (/(₩\s*\d|[\d,]+\s*원|\$\s*\d|\bUSD\s*\d|KRW\s*\d)/i.test(line)) {
      priceLineIndices.push(i);
    }
  });

  const usedTitles = new Set<string>();
  priceLineIndices.slice(0, 12).forEach((pIdx, idx) => {
    for (let i = pIdx - 1; i >= Math.max(0, pIdx - 3); i--) {
      const candidate = cleanTitleCandidate(lines[i]);
      if (candidate && !isNoiseTitleLine(candidate) && !usedTitles.has(candidate)) {
        usedTitles.add(candidate);
        const contextText = lines
          .slice(Math.max(0, pIdx - 2), Math.min(lines.length, pIdx + 3))
          .join(' ');
        const detected = detectStageWithLabel(contextText);
        const stage: ShipmentStage = detected?.stage || 'overseas_shipping';
        const { customsStatusText, deliveryStatusText } = buildStatusFields(
          stage,
          detected?.matchedLabel || ''
        );
        const capturedDateIso = extractCapturedDateIso(contextText, idx) || '';
        drafts.push({
          tempId: `${Date.now()}-fallback-${idx}`,
          selected: true,
          title: candidate,
          store: detectStore(contextText, globalStore),
          hblNo: '',
          blYear: capturedDateIso ? capturedDateIso.slice(0, 4) : currentYear,
          carrierCode: detectCarrier(contextText, globalCarrier),
          domesticTrackingNo: '',
          stage,
          capturedDateIso,
          capturedStatusText: detected?.matchedLabel || '',
          customsStatusText,
          deliveryStatusText,
          memo: '캡처에서 상품명 인식',
          sourceLabel,
        });
        break;
      }
    }
  });

  return fillMissingDatesFromNeighbors(drafts);
}

function isBadgeFillPixel(r: number, g: number, b: number): boolean {
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  const sat = mx - mn;
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  // Colored status pills (sky blue 통관완료, navy 배송완료, green, amber, etc.)
  if (sat >= 28 && lum <= 228) return true;
  // Solid medium-gray status pills (e.g. 도착 전 #808080)
  if (sat < 28 && lum >= 75 && lum <= 175) return true;
  return false;
}

/**
 * Enhances mobile/desktop screenshots before OCR:
 * - Automatically detects colored/dark status pill badges (white text on blue/navy/gray pills)
 *   and inverts ONLY the badge interior to crisp black-on-white so Tesseract reads 배송완료/통관완료/도착전!
 * - Auto-inverts dark-mode screenshots
 * - Upscales small screenshots & normalizes contrast
 */
export async function preprocessImageForOcr(file: File): Promise<Blob> {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(url);
      try {
        const scale = img.width < 1500 ? Math.min(2, 1900 / Math.max(1, img.width)) : 1;
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(file);
          return;
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);

        const srcImageData = ctx.getImageData(0, 0, w, h);
        const src = srcImageData.data;

        // Detect dark mode
        let lumSum = 0;
        let sampleCount = 0;
        for (let i = 0; i < src.length; i += 64) {
          lumSum += 0.299 * src[i] + 0.587 * src[i + 1] + 0.114 * src[i + 2];
          sampleCount++;
        }
        const isDarkMode = sampleCount > 0 && lumSum / sampleCount < 115;

        const outImageData = ctx.createImageData(w, h);
        const out = outImageData.data;
        const contrast = 1.25;

        for (let i = 0; i < src.length; i += 4) {
          let gray = 0.299 * src[i] + 0.587 * src[i + 1] + 0.114 * src[i + 2];
          if (isDarkMode) gray = 255 - gray;
          gray = (gray - 128) * contrast + 128;
          gray = Math.max(0, Math.min(255, gray));
          out[i] = gray;
          out[i + 1] = gray;
          out[i + 2] = gray;
          out[i + 3] = 255;
        }

        // On light-mode screenshots, find colored/gray status pill badges and invert white text inside them
        if (!isDarkMode) {
          const cell = 4;
          const gw = Math.floor(w / cell);
          const gh = Math.floor(h / cell);
          const grid = new Uint8Array(gw * gh);

          for (let gy = 0; gy < gh; gy++) {
            const y0 = gy * cell;
            for (let gx = 0; gx < gw; gx++) {
              const x0 = gx * cell;
              let hits = 0;
              for (let dy = 0; dy < cell; dy += 2) {
                for (let dx = 0; dx < cell; dx += 2) {
                  const idx = ((y0 + dy) * w + (x0 + dx)) * 4;
                  if (isBadgeFillPixel(src[idx], src[idx + 1], src[idx + 2])) {
                    hits++;
                  }
                }
              }
              if (hits >= 3) {
                grid[gy * gw + gx] = 1;
              }
            }
          }

          // Dilate by 2 cells (8px) to bridge white text strokes inside pills
          const dilated = new Uint8Array(gw * gh);
          for (let gy = 0; gy < gh; gy++) {
            for (let gx = 0; gx < gw; gx++) {
              if (!grid[gy * gw + gx]) continue;
              const yMin = Math.max(0, gy - 2);
              const yMax = Math.min(gh - 1, gy + 2);
              const xMin = Math.max(0, gx - 2);
              const xMax = Math.min(gw - 1, gx + 2);
              for (let ny = yMin; ny <= yMax; ny++) {
                const rowOff = ny * gw;
                for (let nx = xMin; nx <= xMax; nx++) {
                  dilated[rowOff + nx] = 1;
                }
              }
            }
          }

          // Connected components on dilated grid
          const visited = new Uint8Array(gw * gh);
          const queueX = new Int32Array(gw * gh);
          const queueY = new Int32Array(gw * gh);
          const boxes: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];

          for (let gy = 0; gy < gh; gy++) {
            for (let gx = 0; gx < gw; gx++) {
              const startIdx = gy * gw + gx;
              if (!dilated[startIdx] || visited[startIdx]) continue;

              let head = 0;
              let tail = 0;
              queueX[tail] = gx;
              queueY[tail] = gy;
              tail++;
              visited[startIdx] = 1;

              let minX = gx;
              let maxX = gx;
              let minY = gy;
              let maxY = gy;
              let rawCells = 0;

              while (head < tail) {
                const cx = queueX[head];
                const cy = queueY[head];
                head++;
                if (grid[cy * gw + cx]) rawCells++;
                if (cx < minX) minX = cx;
                if (cx > maxX) maxX = cx;
                if (cy < minY) minY = cy;
                if (cy > maxY) maxY = cy;

                const neighbors = [
                  [cx + 1, cy],
                  [cx - 1, cy],
                  [cx, cy + 1],
                  [cx, cy - 1],
                ];
                for (const [nx, ny] of neighbors) {
                  if (nx >= 0 && nx < gw && ny >= 0 && ny < gh) {
                    const nIdx = ny * gw + nx;
                    if (dilated[nIdx] && !visited[nIdx]) {
                      visited[nIdx] = 1;
                      queueX[tail] = nx;
                      queueY[tail] = ny;
                      tail++;
                    }
                  }
                }
              }

              const bw = (maxX - minX + 1) * cell;
              const bh = (maxY - minY + 1) * cell;
              const fillRatio = rawCells / Math.max(1, (maxX - minX + 1) * (maxY - minY + 1));

              if (bw >= 52 && bh >= 22 && bw <= w * 0.55 && bh <= 145 && fillRatio >= 0.3) {
                boxes.push({
                  x1: minX * cell,
                  y1: minY * cell,
                  x2: Math.min(w, (maxX + 1) * cell),
                  y2: Math.min(h, (maxY + 1) * cell),
                });
              }
            }
          }

          // Invert white text inside each detected status pill to crisp black on pure white
          const offsets = [4, 10, 18, 28];
          for (const box of boxes) {
            let bgLumSum = 0;
            let bgCount = 0;
            for (let y = box.y1; y < box.y2; y += 2) {
              for (let x = box.x1; x < box.x2; x += 2) {
                const idx = (y * w + x) * 4;
                if (isBadgeFillPixel(src[idx], src[idx + 1], src[idx + 2])) {
                  bgLumSum += 0.299 * src[idx] + 0.587 * src[idx + 1] + 0.114 * src[idx + 2];
                  bgCount++;
                }
              }
            }
            const bgLum = bgCount > 0 ? bgLumSum / bgCount : 120;

            for (let y = box.y1; y < box.y2; y++) {
              for (let x = box.x1; x < box.x2; x++) {
                const idx = (y * w + x) * 4;
                const r = src[idx];
                const g = src[idx + 1];
                const b = src[idx + 2];
                const lum = 0.299 * r + 0.587 * g + 0.114 * b;
                const sat = Math.max(r, g, b) - Math.min(r, g, b);

                let outGray = 255;
                if (!isBadgeFillPixel(r, g, b) && lum > Math.max(bgLum + 20, 190) && sat < 40) {
                  let leftOk = false;
                  let rightOk = false;
                  for (const d of offsets) {
                    const lx = Math.max(box.x1, x - d);
                    const lIdx = (y * w + lx) * 4;
                    if (isBadgeFillPixel(src[lIdx], src[lIdx + 1], src[lIdx + 2])) {
                      leftOk = true;
                      break;
                    }
                  }
                  for (const d of offsets) {
                    const rx = Math.min(box.x2 - 1, x + d);
                    const rIdx = (y * w + rx) * 4;
                    if (isBadgeFillPixel(src[rIdx], src[rIdx + 1], src[rIdx + 2])) {
                      rightOk = true;
                      break;
                    }
                  }
                  if (leftOk && rightOk) {
                    const t = Math.min(1, Math.max(0, (lum - bgLum) / Math.max(1, 255 - bgLum)));
                    outGray = Math.round((1 - t) * 255);
                  }
                }
                out[idx] = outGray;
                out[idx + 1] = outGray;
                out[idx + 2] = outGray;
              }
            }
          }
        }

        ctx.putImageData(outImageData, 0, 0);
        canvas.toBlob((blob) => resolve(blob || file), 'image/png');
      } catch {
        resolve(file);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };

    img.src = url;
  });
}
