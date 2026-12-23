import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { XMLParser } from 'fast-xml-parser';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, 'package.json'), 'utf8'));
const firebaseConfig = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'firebase-applet-config.json'), 'utf8')
);

if (!getApps().length) {
  initializeApp({ projectId: firebaseConfig.projectId });
}
const adminAuth = getAuth();

const app = express();
app.use(express.json({ limit: '64kb' }));

const PORT = Number(process.env.PORT || 8080);
const HOST = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';
const STARTED_AT = new Date().toISOString();
const DIST_DIR = path.join(__dirname, 'dist');

function computeBuildId() {
  try {
    const indexHtml = fs.readFileSync(path.join(DIST_DIR, 'index.html'), 'utf8');
    const match = indexHtml.match(/assets\/index-([a-zA-Z0-9_-]+)\.(js|css)/);
    if (match) return `${pkg.version}-${match[1]}`;
  } catch {
    // Fallback during dev before dist exists
  }
  return `${pkg.version}-${process.env.K_REVISION || STARTED_AT}`;
}

const BUILD_ID = computeBuildId();

const xmlParser = new XMLParser({
  ignoreAttributes: true,
  parseTagValue: false,
  trimValues: true,
});

const SWEETTRACKER_CARRIER_CODES = {
  cj: '04',
  epost: '01',
  hanjin: '05',
  lotte: '08',
  logen: '06',
  kyungdong: '23',
  ilyang: '11',
  gs: '24',
  cu: '46',
};

function formatUnipassTimestamp(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length >= 12) {
    return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)} ${digits.slice(8, 10)}:${digits.slice(10, 12)}`;
  }
  if (digits.length === 8) {
    return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)}`;
  }
  return String(raw || '').trim().slice(0, 40);
}

function inferCustomsStage(statusText) {
  const text = String(statusText || '');
  if (!text) return null;
  if (/(반출|수리|심사완료|통관완료|수입신고수리|통관목록심사완료)/.test(text)) {
    return 'customs_cleared';
  }
  if (/(통관|수입신고|목록접수|심사|검사|보완|세관)/.test(text)) {
    return 'customs_inspecting';
  }
  if (/(입항|하선|반입|적하목록|보세)/.test(text)) {
    return 'arrived_korea';
  }
  return 'overseas_shipping';
}

function inferDeliveryStage(level, complete) {
  if (complete === 'Y' || Number(level) >= 6) return 'delivered';
  if (Number(level) >= 2) return 'domestic_shipping';
  return null;
}

const STAGE_ORDER = [
  'ordered',
  'overseas_shipping',
  'arrived_korea',
  'customs_inspecting',
  'customs_cleared',
  'domestic_shipping',
  'delivered',
];

function pickLatestStage(stages) {
  let best = null;
  let bestIdx = -1;
  for (const s of stages) {
    if (!s) continue;
    const idx = STAGE_ORDER.indexOf(s);
    if (idx > bestIdx) {
      bestIdx = idx;
      best = s;
    }
  }
  return best;
}

async function verifyCaller(req, res, next) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ ok: false, error: '로그인이 필요합니다.' });
  }
  const idToken = authHeader.slice(7).trim();
  if (!idToken) {
    return res.status(401).json({ ok: false, error: '인증 토큰이 비어 있습니다.' });
  }
  try {
    req.user = await adminAuth.verifyIdToken(idToken);
    return next();
  } catch (err) {
    console.error('Token verification failed:', err instanceof Error ? err.message : String(err));
    return res.status(401).json({ ok: false, error: '인증이 만료되었습니다. 다시 로그인해 주세요.' });
  }
}

async function fetchUnipassCustoms(hblNo, blYear, apiKey) {
  const cleanHbl = String(hblNo || '').replace(/\s+/g, '');
  const cleanYear = String(blYear || new Date().getFullYear()).replace(/\D/g, '').slice(0, 4);

  const url = new URL(
    'https://unipass.customs.go.kr:38010/ext/rest/cargCsclPrgsInfoQry/retrieveCargCsclPrgsInfo'
  );
  url.searchParams.set('crkyCn', apiKey);
  url.searchParams.set('hblNo', cleanHbl);
  url.searchParams.set('blYy', cleanYear);

  const resp = await fetch(url.toString(), {
    method: 'GET',
    headers: { Accept: 'application/xml, text/xml;q=0.9, */*;q=0.8' },
    signal: AbortSignal.timeout(10000),
  });

  if (!resp.ok) {
    throw new Error(`관세청 UNI-PASS 응답 오류 (HTTP ${resp.status})`);
  }

  const xmlText = await resp.text();
  const parsed = xmlParser.parse(xmlText);
  const root = parsed?.cargCsclPrgsInfoQryRtnVo;

  if (!root) {
    throw new Error('관세청 응답 형식을 해석할 수 없습니다.');
  }

  const noticeMsg = root.ntceInfo ? String(root.ntceInfo).trim() : '';
  const count = Number(root.tCnt || 0);
  if (count <= 0 || !root.cargCsclPrgsInfoQryVo) {
    return {
      found: false,
      notice: noticeMsg || '관세청에 아직 등록되지 않은 운송장(HBL)이거나 입항 전입니다.',
      timeline: [],
    };
  }

  const summary = Array.isArray(root.cargCsclPrgsInfoQryVo)
    ? root.cargCsclPrgsInfoQryVo[0]
    : root.cargCsclPrgsInfoQryVo;

  const rawDetails = root.cargCsclPrgsInfoDtlQryVo
    ? Array.isArray(root.cargCsclPrgsInfoDtlQryVo)
      ? root.cargCsclPrgsInfoDtlQryVo
      : [root.cargCsclPrgsInfoDtlQryVo]
    : [];

  const timeline = rawDetails
    .map((item) => {
      const time = formatUnipassTimestamp(item.prcsDttm || item.rlbrDttm || '');
      const status = String(item.cargTrcnRelaBsopTpcd || item.rlbrCn || '통관 단계 업데이트').trim();
      const location = String(item.shedNm || summary.etprCstm || '관세청').trim();
      const extra = item.rlbrCn && item.rlbrCn !== status ? ` (${String(item.rlbrCn).trim()})` : '';
      return {
        time: time || new Date().toISOString().slice(0, 16).replace('T', ' '),
        location: location.slice(0, 100),
        status: `${status}${extra}`.slice(0, 180),
        source: 'customs',
      };
    })
    .filter((e) => e.status);

  const statusText = String(
    summary.csclPrgsStts || summary.prgsStts || (timeline[0]?.status ?? '')
  ).trim();
  const location = String(
    timeline[0]?.location || summary.etprCstm || summary.dsprNm || '인천/평택 세관'
  ).trim();
  const hasIssue = /(보류|보완|검사|미납|체납|취하|반송|폐기|오류)/.test(
    `${statusText} ${timeline[0]?.status || ''}`
  );
  const cleared =
    !hasIssue &&
    /(반출|수리|심사완료|통관완료|수입신고수리|통관목록심사완료)/.test(
      `${statusText} ${timeline.map((t) => t.status).join(' ')}`
    );

  return {
    found: true,
    statusText: statusText.slice(0, 200),
    location: location.slice(0, 120),
    cargoNo: String(summary.cargMtNo || '').trim(),
    itemName: String(summary.prnm || '').trim(),
    stage: inferCustomsStage(statusText),
    cleared,
    hasIssue,
    timeline,
  };
}

async function fetchSweetTrackerDelivery(carrierCode, trackingNo, apiKey) {
  const tCode = SWEETTRACKER_CARRIER_CODES[carrierCode];
  if (!tCode) {
    return {
      found: false,
      notice: '선택한 택배사는 자동 조회 코드를 지원하지 않아 공식 조회 링크를 이용해 주세요.',
      timeline: [],
    };
  }

  const cleanInvoice = String(trackingNo || '').replace(/\D/g, '');
  const url = new URL('https://info.sweettracker.co.kr/api/v1/trackingInfo');
  url.searchParams.set('t_key', apiKey);
  url.searchParams.set('t_code', tCode);
  url.searchParams.set('t_invoice', cleanInvoice);

  const resp = await fetch(url.toString(), {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(10000),
  });

  if (!resp.ok) {
    throw new Error(`택배 조회 응답 오류 (HTTP ${resp.status})`);
  }

  const data = await resp.json();
  if (data.status === false || data.code) {
    return {
      found: false,
      notice: data.msg || '국내 택배사 배송 정보를 아직 찾을 수 없습니다.',
      timeline: [],
    };
  }

  const details = Array.isArray(data.trackingDetails) ? data.trackingDetails : [];
  const timeline = details
    .map((d) => ({
      time: String(d.timeString || '').trim().slice(0, 40),
      location: String(d.where || '국내 배송망').trim().slice(0, 100),
      status: String(d.kind || '배송 이동').trim().slice(0, 180),
      source: 'delivery',
    }))
    .reverse();

  const latest = timeline[0];
  return {
    found: timeline.length > 0,
    statusText: (latest?.status || (data.complete === 'Y' ? '배송완료' : '국내 배송 진행중')).slice(
      0,
      200
    ),
    location: (latest?.location || '').slice(0, 120),
    stage: inferDeliveryStage(data.level, data.complete),
    timeline,
  };
}

app.get('/api/health', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({ ok: true, time: new Date().toISOString() });
});

app.get('/api/version', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    version: pkg.version,
    buildId: BUILD_ID,
    startedAt: STARTED_AT,
    hasServerUnipassKey: Boolean(process.env.UNIPASS_API_KEY),
    hasServerSweettrackerKey: Boolean(process.env.SWEETTRACKER_API_KEY),
  });
});

app.post('/api/track/lookup', verifyCaller, async (req, res) => {
  const {
    hblNo = '',
    blYear = String(new Date().getFullYear()),
    carrierCode = 'cj',
    domesticTrackingNo = '',
    unipassApiKey = '',
    sweettrackerApiKey = '',
  } = req.body || {};

  const rawCustomsKey = String(unipassApiKey || process.env.UNIPASS_API_KEY || '').trim();
  const isPersonalCustomsCode = /^P\d{12}$/i.test(rawCustomsKey);
  const effectiveUnipassKey = isPersonalCustomsCode ? '' : rawCustomsKey;
  const effectiveSweetKey = String(
    sweettrackerApiKey || process.env.SWEETTRACKER_API_KEY || ''
  ).trim();

  const notices = [];
  let customs = null;
  let delivery = null;

  if (hblNo && effectiveUnipassKey) {
    try {
      customs = await fetchUnipassCustoms(hblNo, blYear, effectiveUnipassKey);
      if (!customs.found && customs.notice) notices.push(`관세청: ${customs.notice}`);
    } catch (err) {
      notices.push(
        `관세청 조회 실패: ${err instanceof Error ? err.message : '일시적 네트워크 오류'}`
      );
    }
  } else if (hblNo && isPersonalCustomsCode) {
    notices.push(
      '관세청 통관부호가 등록되어 있습니다. 카드의 [관세청 조회] 버튼으로 실시간 통관 상태를 바로 확인하세요.'
    );
  } else if (hblNo && !effectiveUnipassKey) {
    notices.push(
      '설정에서 관세청 통관부호(P번호)를 등록하거나 카드의 [관세청 조회] 버튼으로 바로 확인할 수 있습니다.'
    );
  }

  if (domesticTrackingNo && effectiveSweetKey) {
    try {
      delivery = await fetchSweetTrackerDelivery(carrierCode, domesticTrackingNo, effectiveSweetKey);
      if (!delivery.found && delivery.notice) notices.push(`국내택배: ${delivery.notice}`);
    } catch (err) {
      notices.push(
        `국내택배 조회 실패: ${err instanceof Error ? err.message : '일시적 네트워크 오류'}`
      );
    }
  } else if (domesticTrackingNo && !effectiveSweetKey) {
    notices.push('국내택배 자동조회 키가 없으면 카드의 택배사 공식 조회 버튼으로 바로 확인할 수 있습니다.');
  }

  const mergedTimeline = [
    ...(delivery?.timeline || []),
    ...(customs?.timeline || []),
  ]
    .sort((a, b) => String(b.time || '').localeCompare(String(a.time || '')))
    .slice(0, 12);

  const suggestedStage = pickLatestStage([customs?.stage, delivery?.stage]);
  const hasLiveResult = Boolean(customs?.found || delivery?.found);

  return res.json({
    ok: true,
    mode: hasLiveResult ? 'live' : 'no-key',
    checkedAt: new Date().toISOString(),
    customs,
    delivery,
    mergedTimeline,
    suggestedStage,
    notices,
  });
});

if (fs.existsSync(DIST_DIR)) {
  app.use(
    express.static(DIST_DIR, {
      index: false,
      maxAge: '1h',
    })
  );

  app.get('/{*splat}', (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, HOST, () => {
  console.log(`Server listening on http://localhost:${PORT} (build ${BUILD_ID})`);
});
