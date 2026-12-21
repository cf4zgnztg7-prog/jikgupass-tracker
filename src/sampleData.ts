import type { Shipment } from './types';

export function buildSampleShipments(ownerId = 'preview'): Omit<Shipment, 'id'>[] {
  const now = new Date();
  const isoNow = now.toISOString();
  const yr = String(now.getFullYear());

  return [
    {
      ownerId,
      title: '키크론 Q1 Max 무선 기계식 키보드',
      store: '알리익스프레스',
      hblNo: '560891234567',
      blYear: yr,
      carrierCode: 'cj',
      domesticTrackingNo: '560891234567',
      stage: 'customs_inspecting',
      customsStatusText: '통관목록접수 (인천공항 특송물류센터)',
      customsLocation: '인천공항세관 특송물류센터',
      deliveryStatusText: '통관 완료 후 CJ대한통운 인계 예정',
      memo: '개인통관고유부호 입력 완료 · 알리 초이스 5일 배송',
      timeline: [
        {
          time: `${yr}-12-21 14:20`,
          location: '인천공항세관 특송물류센터',
          status: '통관목록접수 — 세관 심사 대기중',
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
          location: '선전 물류허브',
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
      title: '소니 WH-1000XM5 노이즈캔슬링 헤드폰',
      store: '아마존 US',
      hblNo: '609412883210',
      blYear: yr,
      carrierCode: 'epost',
      domesticTrackingNo: '609412883210',
      stage: 'domestic_shipping',
      customsStatusText: '수입신고수리 · 반출신고 완료',
      customsLocation: '인천공항세관',
      deliveryStatusText: '동서울물류센터 간선상차 — 배송지역 이동중',
      memo: '관부가세 납부 완료 ($198 직배송)',
      timeline: [
        {
          time: `${yr}-12-21 11:05`,
          location: '동서울우편물류센터',
          status: '간선상차 (배달 우체국으로 이동중)',
          source: 'delivery',
        },
        {
          time: `${yr}-12-20 19:40`,
          location: '인천공항 우체국 인계장',
          status: '집하처리 완료',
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
          status: '수입신고 접수 및 심사 완료',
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
      title: '오메가-3 & 비타민D3 종합 영양제 세트',
      store: '아이허브',
      hblNo: '412009873421',
      blYear: yr,
      carrierCode: 'hanjin',
      domesticTrackingNo: '412009873421',
      stage: 'delivered',
      customsStatusText: '통관목록심사완료 · 반출완료',
      customsLocation: '평택세관',
      deliveryStatusText: '배송완료 (문 앞 보관)',
      memo: '건강기능식품 6병 이내 자가소비 면세',
      timeline: [
        {
          time: `${yr}-12-18 15:42`,
          location: '서울 강남구 역삼동',
          status: '배송완료 (문 앞 전달)',
          source: 'delivery',
        },
        {
          time: `${yr}-12-18 08:15`,
          location: '강남터미널',
          status: '배송출발',
          source: 'delivery',
        },
        {
          time: `${yr}-12-17 17:05`,
          location: '평택세관',
          status: '통관목록심사완료 및 반출완료',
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
