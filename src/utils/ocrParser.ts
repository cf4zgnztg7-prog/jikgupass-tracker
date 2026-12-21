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
      /(데일리샷|dailyshot|위스키|whisky|whiskey|싱글\s*몰트|버번|스카치|블렌디드|글렌피딕|글렌알라키|글렌모렌지|글렌리벳|맥캘란|발베니|아드벡|라프로익|라가불린|스프링뱅크|히비키|야마자키|하쿠슈|와일드터키|메이커스마크|우드포드|블랑톤|이글레어|버팔로트레이스|조니워커|발렌타인|캐스크\s*스트렝스|700\s*ml|750\s*ml)/i,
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
    stage: 'arrived_korea',
    label: '국내 입항·반입',
    regex:
      /(국내\s*입항|입항\s*완료|입항\s*적하|반입\s*신고|보세\s*창고|하선|인천\s*공항|인천항|평택\s*세관|평택항|arrived)/i,
  },
  {
    stage: 'overseas_shipping',
    label: '해외 배송중',
    regex:
      /(해외\s*배송|해외\s*발송|현지\s*배송|현지\s*발송|항공\s*운송|국제\s*운송|선적|출고\s*완료|발송\s*완료|shipped|in transit)/i,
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
  for (const rule of STAGE_RULES) {
    const match = text.match(rule.regex);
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
      /(배송\s*완료|배달\s*완료|픽업\s*완료|수령\s*완료|구매\s*확정|거래\s*완료|국내\s*배송중?|배송\s*출발|배송\s*중|배달\s*중|통관\s*완료|반출\s*신고|반출\s*완료|수입신고\s*수리|통관\s*진행중?|통관\s*중|통관\s*심사중?|수입\s*신고|국내\s*입항|입항\s*완료|반입\s*신고|해외\s*배송중?|해외\s*발송|현지\s*배송|출고\s*완료|발송\s*완료|주문\s*완료|결제\s*완료|상품\s*준비중?|배송\s*준비중?)/gi,
      ''
    )
    .replace(/[\s·•|/[\]()\-:>]+/g, '')
    .trim();
  return stripped.length <= 2;
}

function isNoiseTitleLine(line: string): boolean {
  const trimmed = line.trim();
  if (trimmed.length < 3) return true;
  if (isStatusOnlyLine(trimmed)) return true;
  if (/^[\d\s\-.,:/()[\]₩$%원개병]+$/.test(trimmed)) return true;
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
    .replace(/^(상품명|품명|주문상품|물품명|위스키명)\s*[:：\-]?\s*/i, '')
    .replace(/^\[(데일리샷|해외직구|직구)\]\s*/i, '')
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
      stage === 'ordered' ? '주문 완료 · 발송 대기중' : '해외 발송 · 국내 입항 대기중',
    deliveryStatusText: '국내 택배 인계 대기중',
  };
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

  // Strategy 1: Anchored by tracking numbers with non-overlapping per-item windows
  if (trackingMatches.length > 0) {
    trackingMatches.forEach((match, idx) => {
      const prevEnd = idx > 0 ? trackingMatches[idx - 1].lineIndex + 1 : 0;
      const nextStart =
        idx < trackingMatches.length - 1 ? trackingMatches[idx + 1].lineIndex - 1 : lines.length - 1;

      const start = Math.max(prevEnd, match.lineIndex - 4);
      const end = Math.min(nextStart, match.lineIndex + 2);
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

      const detected = detectStageWithLabel(contextText);
      const stage: ShipmentStage = detected?.stage || 'overseas_shipping';
      const capturedStatusLine =
        contextLines.find((l) => detectStageWithLabel(l) !== null) || detected?.matchedLabel || '';
      const store = detectStore(contextText, globalStore);
      const carrierCode = detectCarrier(contextText, globalCarrier);
      const { customsStatusText, deliveryStatusText } = buildStatusFields(stage, capturedStatusLine);

      drafts.push({
        tempId: `${Date.now()}-${idx}-${match.code}`,
        selected: true,
        title: title || `${store} 위스키 주문 #${idx + 1}`,
        store,
        hblNo: match.code.slice(0, 64),
        blYear: currentYear,
        carrierCode,
        domesticTrackingNo: /^\d{10,15}$/.test(match.code) ? match.code : '',
        stage,
        capturedStatusText: (detected?.matchedLabel || capturedStatusLine).slice(0, 80),
        customsStatusText,
        deliveryStatusText,
        memo: sourceLabel ? `캡처 자동등록 (${sourceLabel})` : '캡처·텍스트 일괄 등록',
        sourceLabel,
      });
    });

    return drafts;
  }

  // Strategy 2: Order-list screenshots with status badges (e.g. Dailyshot 주문내역: 배송완료, 통관진행중, 해외배송중)
  const statusAnchors: Array<{ lineIndex: number; stage: ShipmentStage; matchedLabel: string }> = [];
  lines.forEach((line, idx) => {
    const found = detectStageWithLabel(line);
    if (found) {
      // Avoid duplicate anchors on consecutive lines for the same order card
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

      // In Dailyshot order list, the status badge is usually right ABOVE the whisky name (or right below it)
      let title = '';
      for (let i = anchor.lineIndex + 1; i <= blockEnd; i++) {
        const candidate = cleanTitleCandidate(lines[i]);
        if (candidate && !isNoiseTitleLine(candidate) && !usedTitles.has(candidate)) {
          title = candidate;
          break;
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

      drafts.push({
        tempId: `${Date.now()}-status-${idx}`,
        selected: true,
        title: title || `${store} 위스키 주문 #${idx + 1}`,
        store,
        hblNo: '',
        blYear: currentYear,
        carrierCode,
        domesticTrackingNo: '',
        stage: anchor.stage,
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

    return drafts;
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
        drafts.push({
          tempId: `${Date.now()}-fallback-${idx}`,
          selected: true,
          title: candidate,
          store: detectStore(contextText, globalStore),
          hblNo: '',
          blYear: currentYear,
          carrierCode: detectCarrier(contextText, globalCarrier),
          domesticTrackingNo: '',
          stage,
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

  return drafts;
}

/**
 * Enhances mobile/desktop screenshots before OCR:
 * - Upscales small captures for crisp character boundaries
 * - Converts dark-mode screenshots to black-on-white automatically
 * - Boosts grayscale contrast
 */
export async function preprocessImageForOcr(file: File): Promise<Blob> {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(url);
      try {
        const scale = img.width < 1200 ? Math.min(2, 1800 / Math.max(1, img.width)) : 1;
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

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);

        const imageData = ctx.getImageData(0, 0, w, h);
        const data = imageData.data;

        let lumSum = 0;
        let sampleCount = 0;
        for (let i = 0; i < data.length; i += 64) {
          lumSum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
          sampleCount++;
        }
        const isDarkMode = sampleCount > 0 && lumSum / sampleCount < 115;

        const contrast = 1.28;
        for (let i = 0; i < data.length; i += 4) {
          let gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
          if (isDarkMode) gray = 255 - gray;
          gray = (gray - 128) * contrast + 128;
          gray = Math.max(0, Math.min(255, gray));
          data[i] = gray;
          data[i + 1] = gray;
          data[i + 2] = gray;
        }

        ctx.putImageData(imageData, 0, 0);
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
