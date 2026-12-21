import type { Shipment } from './types';

export function buildSampleShipments(ownerId = 'preview'): Omit<Shipment, 'id'>[] {
  const now = new Date();
  const isoNow = now.toISOString();
  const yr = String(now.getFullYear());

  return [
    {
      ownerId,
      title: '글렌알라키 15년 싱글몰트 위스키 700ml',
      store: '데일리샷',
      hblNo: '560891234567',
      blYear: yr,
      carrierCode: 'cj',
      domesticTrackingNo: '560891234567',
      stage: 'customs_inspecting',
      customsStatusText: '수입신고 접수 · 주류 관부가세 심사중',
      customsLocation: '인천공항세관 특송물류센터',
      deliveryStatusText: '통관 완료 후 CJ대한통운 인계 예정',
      memo: '주류 일반수입신고 · 관세/주세 납부 완료 확인',
      timeline: [
        {
          time: `${yr}-12-21 14:20`,
          location: '인천공항세관 특송물류센터',
          status: '수입신고 접수 — 세관 심사 및 주세 확인중',
          source: 'customs',
        },
        {
          time: `${yr}-12-21 09:45`,
          location: '인천공항 보세창고',
          status: '반입신고 완료',
          source: 'customs',
        },
        {
          time: `${yr}-12-20 22:10`,
          location: '인천국제공항',
          status: '입항적하목록 제출 및 항공기 도착',
          source: 'customs',
        },
        {
          time: `${yr}-12-19 16:30`,
          location: '해외 물류센터',
          status: '해외 발송 완료 (한국행 항공편 선적)',
          source: 'manual',
        },
      ],
      hasNewUpdate: true,
      lastCheckedAt: isoNow,
      createdAt: isoNow,
      updatedAt: isoNow,
    },
    {
      ownerId,
      title: '와일드터키 레어브리드 버번 위스키 750ml',
      store: '데일리샷',
      hblNo: '609412883210',
      blYear: yr,
      carrierCode: 'cj',
      domesticTrackingNo: '609412883210',
      stage: 'domestic_shipping',
      customsStatusText: '수입신고수리 · 반출신고 완료',
      customsLocation: '인천공항세관',
      deliveryStatusText: '곤지암HUB 간선상차 — 국내 택배 배송중',
      memo: '정상 통관 완료 → CJ대한통운 인계 확인됨',
      timeline: [
        {
          time: `${yr}-12-21 11:05`,
          location: 'CJ대한통운 곤지암HUB',
          status: '간선상차 (배송지역 터미널로 이동중)',
          source: 'delivery',
        },
        {
          time: `${yr}-12-20 19:40`,
          location: '인천공항 특송 집하장',
          status: '택배사 집하처리 완료 (세관 반출 후 인수)',
          source: 'delivery',
        },
        {
          time: `${yr}-12-20 15:12`,
          location: '인천공항세관',
          status: '반출신고 완료 (수입신고수리)',
          source: 'customs',
        },
        {
          time: `${yr}-12-19 13:00`,
          location: '인천공항세관',
          status: '수입신고 접수 및 관부가세 납부 확인',
          source: 'customs',
        },
      ],
      hasNewUpdate: false,
      lastCheckedAt: isoNow,
      createdAt: isoNow,
      updatedAt: isoNow,
    },
    {
      ownerId,
      title: '히비키 하모니 재패니즈 위스키 700ml',
      store: '데일리샷',
      hblNo: '412009873421',
      blYear: yr,
      carrierCode: 'epost',
      domesticTrackingNo: '412009873421',
      stage: 'delivered',
      customsStatusText: '수입신고수리 · 반출완료',
      customsLocation: '평택세관',
      deliveryStatusText: '배송완료 (수령 완료)',
      memo: '정상 통관 및 국내 우체국택배 배송 완료',
      timeline: [
        {
          time: `${yr}-12-18 15:42`,
          location: '서울 강남구 역삼동',
          status: '배송완료 (수령 확인)',
          source: 'delivery',
        },
        {
          time: `${yr}-12-18 08:15`,
          location: '강남우체국',
          status: '배달출발',
          source: 'delivery',
        },
        {
          time: `${yr}-12-17 17:05`,
          location: '평택세관',
          status: '수입신고수리 및 반출완료',
          source: 'customs',
        },
      ],
      hasNewUpdate: false,
      lastCheckedAt: isoNow,
      createdAt: isoNow,
      updatedAt: isoNow,
    },
  ];
}

export const PREVIEW_SHIPMENTS: Shipment[] = buildSampleShipments('preview').map((item, i) => ({
  ...item,
  id: `sample-${i + 1}`,
}));
