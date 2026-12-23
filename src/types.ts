export type ShipmentStage =
  | 'ordered'
  | 'overseas_shipping'
  | 'arrived_korea'
  | 'customs_inspecting'
  | 'customs_cleared'
  | 'domestic_shipping'
  | 'delivered';

export interface TimelineEvent {
  time: string;
  location: string;
  status: string;
  source: 'customs' | 'delivery' | 'manual';
}

export interface Shipment {
  id: string;
  ownerId: string;
  title: string;
  store: string;
  hblNo: string;
  blYear: string;
  carrierCode: string;
  domesticTrackingNo: string;
  stage: ShipmentStage;
  customsStatusText: string;
  customsLocation: string;
  deliveryStatusText: string;
  memo: string;
  timeline: TimelineEvent[];
  hasNewUpdate: boolean;
  lastCheckedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface UserSettings {
  ownerId: string;
  personalCustomsCode: string;
  unipassApiKey: string;
  sweettrackerApiKey: string;
  autoCheckUpdates: boolean;
  updatedAt: string;
}

export interface VersionInfo {
  version: string;
  buildId: string;
  startedAt: string;
  hasServerUnipassKey: boolean;
  hasServerSweettrackerKey: boolean;
}

export interface TrackLookupResponse {
  ok: boolean;
  mode: 'live' | 'no-key';
  checkedAt: string;
  customs: {
    found: boolean;
    statusText?: string;
    location?: string;
    cargoNo?: string;
    itemName?: string;
    stage?: ShipmentStage | null;
    cleared?: boolean;
    hasIssue?: boolean;
    notice?: string;
    timeline: TimelineEvent[];
  } | null;
  delivery: {
    found: boolean;
    statusText?: string;
    location?: string;
    stage?: ShipmentStage | null;
    notice?: string;
    timeline: TimelineEvent[];
  } | null;
  mergedTimeline: TimelineEvent[];
  suggestedStage: ShipmentStage | null;
  notices: string[];
  error?: string;
}

export interface StageMeta {
  id: ShipmentStage;
  label: string;
  shortLabel: string;
  badgeClass: string;
  dotClass: string;
}

export const STAGES: StageMeta[] = [
  {
    id: 'ordered',
    label: '주문 완료',
    shortLabel: '주문',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    dotClass: 'bg-slate-400',
  },
  {
    id: 'overseas_shipping',
    label: '해외 배송중',
    shortLabel: '해외이동',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
    dotClass: 'bg-sky-500',
  },
  {
    id: 'arrived_korea',
    label: '국내 입항·반입',
    shortLabel: '입항',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    dotClass: 'bg-indigo-500',
  },
  {
    id: 'customs_inspecting',
    label: '세관 통관 심사중',
    shortLabel: '통관심사',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    dotClass: 'bg-amber-500',
  },
  {
    id: 'customs_cleared',
    label: '통관 완료·반출',
    shortLabel: '통관완료',
    badgeClass: 'bg-violet-50 text-violet-700 border-violet-200',
    dotClass: 'bg-violet-500',
  },
  {
    id: 'domestic_shipping',
    label: '국내 택배 배송중',
    shortLabel: '국내배송',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    dotClass: 'bg-blue-600',
  },
  {
    id: 'delivered',
    label: '배송 완료',
    shortLabel: '완료',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dotClass: 'bg-emerald-500',
  },
];

export const STAGE_MAP: Record<ShipmentStage, StageMeta> = STAGES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<ShipmentStage, StageMeta>
);

export interface CarrierInfo {
  code: string;
  name: string;
  buildUrl: (trackingNo: string) => string;
}

export const CARRIERS: CarrierInfo[] = [
  {
    code: 'cj',
    name: 'CJ대한통운',
    buildUrl: (no) =>
      `https://trace.cjlogistics.com/next/tracking.html?wblNo=${encodeURIComponent(no)}`,
  },
  {
    code: 'epost',
    name: '우체국택배',
    buildUrl: (no) =>
      `https://service.epost.go.kr/trace.RetrieveDomRigiTraceList.comm?sid1=${encodeURIComponent(no)}`,
  },
  {
    code: 'hanjin',
    name: '한진택배',
    buildUrl: (no) =>
      `https://www.hanjin.com/kor/CMS/DeliveryMgr/WaybillResult.do?mCode=MN038&schLang=KR&wblnumText2=${encodeURIComponent(no)}`,
  },
  {
    code: 'lotte',
    name: '롯데택배',
    buildUrl: (no) =>
      `https://www.lotteglogis.com/home/reservation/tracking/linkView?InvNo=${encodeURIComponent(no)}`,
  },
  {
    code: 'logen',
    name: '로젠택배',
    buildUrl: (no) =>
      `https://www.ilogen.com/web/personal/trace/${encodeURIComponent(no)}`,
  },
  {
    code: 'kyungdong',
    name: '경동택배',
    buildUrl: (no) =>
      `https://kdexp.com/service/delivery/etc/delivery.do?barcode=${encodeURIComponent(no)}`,
  },
  {
    code: 'ilyang',
    name: '일양로지스',
    buildUrl: (no) =>
      `https://www.ilyanglogis.com/functionality/card_form_waybill.asp?hawb_no=${encodeURIComponent(no)}`,
  },
  {
    code: 'etc',
    name: '기타 / 네이버 조회',
    buildUrl: (no) =>
      `https://search.naver.com/search.naver?query=${encodeURIComponent(`택배조회 ${no}`)}`,
  },
];

export const STORE_PRESETS = [
  '데일리샷',
  '알리익스프레스',
  '아마존 US',
  '테무',
  '아이허브',
  '타오바오',
  '큐텐',
  '기타 직구',
];

export type HandoverLevel = 'issue' | 'pending_customs' | 'cleared_waiting_courier' | 'handed_over';

export interface HandoverEvaluation {
  level: HandoverLevel;
  customsCleared: boolean;
  handedOverToCourier: boolean;
  hasIssue: boolean;
  customsLabel: string;
  courierLabel: string;
  summaryText: string;
}

const CUSTOMS_ISSUE_REGEX = /(보류|보완|검사|미납|체납|취하|반송|폐기|오류|지연|세금\s*납부\s*대기|수입\s*불가)/;
const CUSTOMS_CLEARED_REGEX = /(통관\s*완료|수입신고\s*수리|반출\s*신고|반출\s*완료|심사\s*완료|통관목록\s*심사\s*완료)/;
const COURIER_HANDED_REGEX = /(집하|인수|간선\s*상차|간선\s*하차|터미널|배송\s*출발|배송\s*중|배달\s*중|배송\s*완료|배달\s*완료)/;

export function evaluateCustomsAndHandover(shipment: Shipment): HandoverEvaluation {
  const carrier = getCarrierInfo(shipment.carrierCode);
  const combinedCustoms = [
    shipment.customsStatusText,
    ...shipment.timeline.filter((e) => e.source === 'customs').map((e) => e.status),
  ].join(' ');
  const combinedDelivery = [
    shipment.deliveryStatusText,
    ...shipment.timeline.filter((e) => e.source === 'delivery').map((e) => e.status),
  ].join(' ');

  const hasIssue =
    shipment.stage !== 'domestic_shipping' &&
    shipment.stage !== 'delivered' &&
    CUSTOMS_ISSUE_REGEX.test(shipment.customsStatusText);

  const handedOverToCourier =
    shipment.stage === 'domestic_shipping' ||
    shipment.stage === 'delivered' ||
    COURIER_HANDED_REGEX.test(combinedDelivery);

  const customsCleared =
    handedOverToCourier ||
    shipment.stage === 'customs_cleared' ||
    CUSTOMS_CLEARED_REGEX.test(combinedCustoms);

  if (hasIssue) {
    return {
      level: 'issue',
      customsCleared: false,
      handedOverToCourier: false,
      hasIssue: true,
      customsLabel: '세관 확인·보류 필요',
      courierLabel: '택배사 미인계',
      summaryText: '관세·주세 납부 또는 세관 보완·보류 여부를 확인해 주세요.',
    };
  }

  if (handedOverToCourier) {
    return {
      level: 'handed_over',
      customsCleared: true,
      handedOverToCourier: true,
      hasIssue: false,
      customsLabel: '정상 통관 완료',
      courierLabel:
        shipment.stage === 'delivered'
          ? `${carrier.name} 배송 완료`
          : `${carrier.name} 인계 완료`,
      summaryText:
        shipment.stage === 'delivered'
          ? `정상 통관 후 ${carrier.name} 배송까지 완료되었습니다.`
          : `정상 통관 완료 후 ${carrier.name}으로 넘어갔습니다.`,
    };
  }

  if (customsCleared) {
    return {
      level: 'cleared_waiting_courier',
      customsCleared: true,
      handedOverToCourier: false,
      hasIssue: false,
      customsLabel: '정상 통관 완료',
      courierLabel: `${carrier.name} 인계 대기`,
      summaryText: `세관 통관(수리·반출) 완료! ${carrier.name} 집하(인계)를 기다리는 중입니다.`,
    };
  }

  return {
    level: 'pending_customs',
    customsCleared: false,
    handedOverToCourier: false,
    hasIssue: false,
    customsLabel:
      shipment.stage === 'customs_inspecting'
        ? '세관 통관 심사중'
        : shipment.stage === 'arrived_korea'
          ? '국내 입항·반입'
          : '입항·통관 전',
    courierLabel: '택배사 미인계',
    summaryText:
      shipment.stage === 'customs_inspecting'
        ? '세관 심사 및 주류 관·부가세 처리 진행 중입니다. 통관 완료 후 택배사로 넘어갑니다.'
        : '아직 통관 완료 전 단계입니다. 새로고침으로 통관 및 택배사 인계 여부를 확인하세요.',
  };
}

export function getCarrierInfo(code: string): CarrierInfo {
  return CARRIERS.find((c) => c.code === code) || CARRIERS[CARRIERS.length - 1];
}

export function buildUnipassLookupUrl(hblNo: string): string {
  const query = hblNo ? `관세청 통관조회 ${hblNo}` : '관세청 유니패스 화물진행정보';
  return `https://unipass.customs.go.kr/csp/index.do?tabId=2#${encodeURIComponent(query)}`;
}

export function getShipmentDisplayDate(shipment: Shipment): string {
  const t0 = (shipment.timeline[0]?.time || '').trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(t0)) return t0.slice(0, 10);
  if (shipment.createdAt && /^\d{4}-\d{2}-\d{2}/.test(shipment.createdAt)) {
    return shipment.createdAt.slice(0, 10);
  }
  if (shipment.updatedAt && /^\d{4}-\d{2}-\d{2}/.test(shipment.updatedAt)) {
    return shipment.updatedAt.slice(0, 10);
  }
  return '';
}

export function getShipmentSortMs(shipment: Shipment): number {
  const dateStr = getShipmentDisplayDate(shipment);
  const crMs = shipment.createdAt ? Date.parse(shipment.createdAt) : NaN;
  const upMs = shipment.updatedAt ? Date.parse(shipment.updatedAt) : NaN;
  if (dateStr) {
    const dayBase = Date.parse(`${dateStr}T12:00:00Z`);
    if (!Number.isNaN(dayBase)) {
      // Use exact time-of-day as tie-breaker within the same calendar day
      const tieSource = !Number.isNaN(crMs) ? crMs : !Number.isNaN(upMs) ? upMs : 0;
      const msInDay = tieSource > 0 ? ((tieSource % 86_400_000) + 86_400_000) % 86_400_000 : 0;
      return dayBase + msInDay;
    }
  }
  if (!Number.isNaN(crMs)) return crMs;
  if (!Number.isNaN(upMs)) return upMs;
  return 0;
}

export function getShipmentDurationLabel(shipment: Shipment): string {
  const baseDateStr = getShipmentDisplayDate(shipment);
  if (!baseDateStr) return '';
  const startMs = Date.parse(`${baseDateStr}T00:00:00Z`);
  if (Number.isNaN(startMs)) return '';

  // For delivered orders, compare earliest and latest timeline dates if available
  if (shipment.stage === 'delivered') {
    const timelineDates = shipment.timeline
      .map((t) => (t.time || '').slice(0, 10))
      .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
      .map((d) => Date.parse(`${d}T00:00:00Z`))
      .filter((ms) => !Number.isNaN(ms));
    if (timelineDates.length >= 2) {
      const spanDays = Math.max(
        0,
        Math.round((Math.max(...timelineDates) - Math.min(...timelineDates)) / 86_400_000)
      );
      return spanDays === 0 ? '당일 완료' : `총 ${spanDays}일 소요`;
    }
    return '';
  }

  // For active shipments, show elapsed days since order/arrival date
  const nowUtc = Date.parse(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`);
  const elapsedDays = Math.round((nowUtc - startMs) / 86_400_000);
  if (elapsedDays < 0 || elapsedDays > 365) return '';
  if (elapsedDays === 0) return '오늘';
  if (shipment.stage === 'customs_cleared') return `통관완료 · D+${elapsedDays}`;
  if (shipment.stage === 'domestic_shipping') return `배송 D+${elapsedDays}`;
  return `진행 D+${elapsedDays}`;
}

export function formatRelativeTime(iso: string): string {
  if (!iso) return '아직 조회 안 함';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  const diffSec = Math.floor((Date.now() - dt.getTime()) / 1000);
  if (diffSec < 10) return '방금 전';
  if (diffSec < 60) return `${diffSec}초 전`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}분 전`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}시간 전`;
  return dt.toLocaleString('ko-KR', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
