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
  '알리익스프레스',
  '아마존 US',
  '테무',
  '아이허브',
  '타오바오',
  '큐텐',
  '라쿠텐',
  '기타 직구',
];

export function getCarrierInfo(code: string): CarrierInfo {
  return CARRIERS.find((c) => c.code === code) || CARRIERS[CARRIERS.length - 1];
}

export function buildUnipassLookupUrl(hblNo: string): string {
  const query = hblNo ? `관세청 통관조회 ${hblNo}` : '관세청 유니패스 화물진행정보';
  return `https://unipass.customs.go.kr/csp/index.do?tabId=2#${encodeURIComponent(query)}`;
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
