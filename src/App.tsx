import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  ArrowDownUp,
  ArrowUpCircle,
  BarChart3,
  Calculator,
  Camera,
  CheckCircle2,
  CheckSquare,
  ExternalLink,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  LogOut,
  Moon,
  PackageCheck,
  PackagePlus,
  Plane,
  RotateCw,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  Truck,
} from 'lucide-react';
import {
  auth,
  db,
  getStandaloneUrl,
  handleFirestoreError,
  isEmbeddedPreview,
  OperationType,
  POPUP_FALLBACK_CODES,
  signInWithGoogle,
  signOutUser,
} from './firebase';
import { buildSampleShipments, PREVIEW_SHIPMENTS } from './sampleData';
import { ShipmentCard } from './components/ShipmentCard';
import { ShipmentModal, type ShipmentFormValues } from './components/ShipmentModal';
import { SettingsModal } from './components/SettingsModal';
import { BatchCaptureModal } from './components/BatchCaptureModal';
import { TaxCalculatorModal } from './components/TaxCalculatorModal';
import { StatsExportModal } from './components/StatsExportModal';
import type { ParsedOrderDraft } from './utils/ocrParser';
import {
  getShipmentSortMs,
  type Shipment,
  type ShipmentStage,
  type TrackLookupResponse,
  type UserSettings,
  type VersionInfo,
} from './types';

type FilterTab = 'all' | 'overseas' | 'customs' | 'domestic' | 'delivered';

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [showOpenBrowserLink, setShowOpenBrowserLink] = useState(false);

  const [shipments, setShipments] = useState<Shipment[]>(PREVIEW_SHIPMENTS);
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [loadingData, setLoadingData] = useState(false);

  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const HIDE_COMPLETED_STORAGE_KEY = 'jikgupass_hide_completed';
  const [hideCompleted, setHideCompleted] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(HIDE_COMPLETED_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const DARK_MODE_STORAGE_KEY = 'jikgupass_dark_mode';
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(DARK_MODE_STORAGE_KEY);
      if (saved !== null) return saved === 'true';
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches || false;
    } catch {
      return false;
    }
  });

  const PRICES_STORAGE_KEY = 'jikgupass_purchase_prices';
  const [purchasePrices, setPurchasePrices] = useState<Record<string, number>>(() => {
    try {
      const saved = window.localStorage.getItem(PRICES_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as Record<string, number>) : {};
    } catch {
      return {};
    }
  });

  const [taxCalcOpen, setTaxCalcOpen] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      window.localStorage.setItem(DARK_MODE_STORAGE_KEY, String(darkMode));
    } catch {
      // Ignore storage error
    }
  }, [darkMode]);

  const handlePriceChange = useCallback((shipmentId: string, priceKrw: number) => {
    setPurchasePrices((prev) => {
      const next = { ...prev, [shipmentId]: priceKrw };
      try {
        window.localStorage.setItem(PRICES_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage error
      }
      return next;
    });
  }, []);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingShipment, setEditingShipment] = useState<Shipment | null>(null);
  const [savingShipment, setSavingShipment] = useState(false);

  const [captureModalOpen, setCaptureModalOpen] = useState(false);
  const [savingBatch, setSavingBatch] = useState(false);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [revealCustomsCode, setRevealCustomsCode] = useState(false);

  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [deletingSelected, setDeletingSelected] = useState(false);
  const [refreshingIds, setRefreshingIds] = useState<Record<string, boolean>>({});
  const LIVE_TRACKING_STORAGE_KEY = 'jikgupass_live_customs_tracking';
  const [liveTrackingEnabled, setLiveTrackingEnabled] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(LIVE_TRACKING_STORAGE_KEY);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [lastLiveCheckAt, setLastLiveCheckAt] = useState<string>('');
  const [liveSyncing, setLiveSyncing] = useState(false);
  const liveSyncingRef = useRef(false);
  const shipmentsRef = useRef<Shipment[]>(PREVIEW_SHIPMENTS);

  const [versionInfo, setVersionInfo] = useState<VersionInfo | null>(null);
  const initialBuildIdRef = useRef<string | null>(null);
  const [hasAppUpdate, setHasAppUpdate] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);

  const MONDAY_SYNC_STORAGE_KEY = 'jikgupass_last_monday_sync_kst';
  const [lastMondaySync, setLastMondaySync] = useState<string>(() => {
    try {
      return window.localStorage.getItem(MONDAY_SYNC_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });

  const mondaySchedule = useMemo(() => {
    // Compute current date & weekday in Korea Standard Time (UTC+9)
    const nowKst = new Date(Date.now() + 9 * 60 * 60 * 1000);
    const dayOfWeek = nowKst.getUTCDay(); // 0=Sun, 1=Mon, ...
    const daysSinceMonday = (dayOfWeek + 6) % 7;
    const currentMonday = new Date(nowKst.getTime() - daysSinceMonday * 86_400_000);
    const nextMonday = new Date(
      currentMonday.getTime() + (dayOfWeek === 1 ? 7 : 7) * 86_400_000
    );
    const fmt = (d: Date) =>
      `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
        d.getUTCDate()
      ).padStart(2, '0')}`;
    return {
      isMonday: dayOfWeek === 1,
      currentMondayKey: fmt(currentMonday),
      nextMondayLabel: `${fmt(nextMonday)} (월) 오전`,
    };
  }, []);

  const [toast, setToast] = useState<{ type: 'info' | 'success' | 'error'; text: string } | null>(
    null
  );
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((text: string, type: 'info' | 'success' | 'error' = 'info') => {
    setToast({ text, type });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4200);
  }, []);

  // Poll /api/version to detect newly deployed app updates
  const checkAppVersion = useCallback(
    async (manual = false, autoReloadOnUpdate = false) => {
      if (manual) setCheckingUpdate(true);
      try {
        const res = await fetch(`/api/version?t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) return false;
        const data = (await res.json()) as VersionInfo;
        setVersionInfo(data);
        if (!initialBuildIdRef.current) {
          initialBuildIdRef.current = data.buildId;
        } else if (data.buildId !== initialBuildIdRef.current) {
          setHasAppUpdate(true);
          if (autoReloadOnUpdate) {
            const url = new URL(window.location.href);
            url.searchParams.set('r', String(Date.now()));
            window.location.replace(url.toString());
            return true;
          }
          if (manual) {
            showToast('새 버전이 감지되었습니다! 새로고침 버튼을 눌러 업데이트하세요.', 'success');
          }
          return true;
        }
        if (manual) {
          showToast(`최신 버전(v${data.version})을 사용 중입니다.`, 'info');
        }
        return false;
      } catch {
        if (manual) {
          showToast('업데이트 확인 중 일시적인 오류가 발생했습니다.', 'error');
        }
        return false;
      } finally {
        if (manual) setCheckingUpdate(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    const autoEnabled = settings?.autoCheckUpdates ?? true;
    const isNewMondayWeek =
      autoEnabled &&
      mondaySchedule.isMonday &&
      lastMondaySync !== mondaySchedule.currentMondayKey;

    void checkAppVersion(false, isNewMondayWeek);

    if (isNewMondayWeek) {
      try {
        window.localStorage.setItem(MONDAY_SYNC_STORAGE_KEY, mondaySchedule.currentMondayKey);
      } catch {
        // Ignore storage errors in private browsing
      }
      setLastMondaySync(mondaySchedule.currentMondayKey);
      showToast('매주 월요일 정기 업데이트 확인을 완료했습니다.', 'info');
    }

    const interval = window.setInterval(() => {
      if (settings?.autoCheckUpdates ?? true) {
        void checkAppVersion(false, false);
      }
    }, 120_000);

    const onFocus = () => {
      if (settings?.autoCheckUpdates ?? true) {
        void checkAppVersion(false, false);
      }
    };
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [
    checkAppVersion,
    lastMondaySync,
    mondaySchedule.currentMondayKey,
    mondaySchedule.isMonday,
    settings?.autoCheckUpdates,
    showToast,
  ]);

  // Auth + scoped Firestore listeners
  useEffect(() => {
    let unsubShipments: Unsubscribe | null = null;
    let unsubSettings: Unsubscribe | null = null;

    const unsubAuth = onAuthStateChanged(auth, (currentUser) => {
      unsubShipments?.();
      unsubSettings?.();
      unsubShipments = null;
      unsubSettings = null;

      setUser(currentUser);
      setAuthReady(true);

      if (!currentUser) {
        setShipments(PREVIEW_SHIPMENTS);
        setSettings(null);
        setLoadingData(false);
        return;
      }

      setLoadingData(true);
      const shipmentsQuery = query(
        collection(db, 'shipments'),
        where('ownerId', '==', currentUser.uid)
      );

      unsubShipments = onSnapshot(
        shipmentsQuery,
        (snapshot) => {
          const items: Shipment[] = snapshot.docs.map((d) => {
            const raw = d.data();
            return {
              id: d.id,
              ownerId: String(raw.ownerId || currentUser.uid),
              title: String(raw.title || ''),
              store: String(raw.store || ''),
              hblNo: String(raw.hblNo || ''),
              blYear: String(raw.blYear || String(new Date().getFullYear())),
              carrierCode: String(raw.carrierCode || 'cj'),
              domesticTrackingNo: String(raw.domesticTrackingNo || ''),
              stage: (raw.stage as ShipmentStage) || 'ordered',
              customsStatusText: String(raw.customsStatusText || ''),
              customsLocation: String(raw.customsLocation || ''),
              deliveryStatusText: String(raw.deliveryStatusText || ''),
              memo: String(raw.memo || ''),
              timeline: Array.isArray(raw.timeline) ? raw.timeline : [],
              hasNewUpdate: Boolean(raw.hasNewUpdate),
              lastCheckedAt: String(raw.lastCheckedAt || ''),
              createdAt: String(raw.createdAt || ''),
              updatedAt: String(raw.updatedAt || ''),
            };
          });
          items.sort((a, b) => getShipmentSortMs(b) - getShipmentSortMs(a));
          setShipments(items);
          setLoadingData(false);
        },
        (err) => {
          setLoadingData(false);
          handleFirestoreError(err, OperationType.LIST, 'shipments');
        }
      );

      const settingsRef = doc(db, 'userSettings', currentUser.uid);
      unsubSettings = onSnapshot(
        settingsRef,
        (snap) => {
          if (snap.exists()) {
            const raw = snap.data();
            const rawApiKey = String(raw.unipassApiKey || '');
            const legacyIsPCode = /^P\d{12}$/i.test(rawApiKey.trim());
            setSettings({
              ownerId: String(raw.ownerId || currentUser.uid),
              personalCustomsCode: String(
                raw.personalCustomsCode || (legacyIsPCode ? rawApiKey.trim().toUpperCase() : '')
              ),
              unipassApiKey: legacyIsPCode ? '' : rawApiKey,
              sweettrackerApiKey: String(raw.sweettrackerApiKey || ''),
              autoCheckUpdates: raw.autoCheckUpdates !== false,
              updatedAt: String(raw.updatedAt || ''),
            });
          } else {
            setSettings(null);
          }
        },
        (err) => {
          handleFirestoreError(err, OperationType.GET, `userSettings/${currentUser.uid}`);
        }
      );
    });

    return () => {
      unsubShipments?.();
      unsubSettings?.();
      unsubAuth();
    };
  }, []);

  const ensureSignedIn = useCallback(async (): Promise<User | null> => {
    if (auth.currentUser) return auth.currentUser;
    try {
      const signedIn = await signInWithGoogle();
      setShowOpenBrowserLink(false);
      if (signedIn) {
        showToast(`${signedIn.displayName || '사용자'}님, 환영합니다! 내 배송 목록이 동기화됩니다.`, 'success');
      }
      return signedIn;
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (POPUP_FALLBACK_CODES.has(code) || isEmbeddedPreview()) {
        setShowOpenBrowserLink(true);
        showToast('로그인 팝업이 차단되었습니다. 새 브라우저 창에서 열어 로그인해 주세요.', 'error');
      } else {
        showToast('Google 로그인에 실패했습니다. 잠시 후 다시 시도해 주세요.', 'error');
      }
      return null;
    }
  }, [showToast]);

  const handleReloadApp = useCallback(() => {
    const url = new URL(window.location.href);
    url.searchParams.set('r', String(Date.now()));
    window.location.replace(url.toString());
  }, []);

  const handleSaveShipment = async (values: ShipmentFormValues) => {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;

    setSavingShipment(true);
    const nowIso = new Date().toISOString();
    const chosenDate = /^\d{4}-\d{2}-\d{2}$/.test(values.itemDate)
      ? values.itemDate
      : nowIso.slice(0, 10);
    const chosenDateIso = `${chosenDate}T12:00:00.000Z`;

    try {
      if (editingShipment && !editingShipment.id.startsWith('sample-')) {
        const ref = doc(db, 'shipments', editingShipment.id);
        const existingTimeline = editingShipment.timeline || [];
        const updatedTimeline =
          existingTimeline.length > 0
            ? [
                { ...existingTimeline[0], time: chosenDate },
                ...existingTimeline.slice(1),
              ].slice(0, 12)
            : [
                {
                  time: chosenDate,
                  location: values.store || '데일리샷',
                  status: '해외배송 정보 수정',
                  source: 'manual' as const,
                },
              ];
        await updateDoc(ref, {
          title: values.title,
          store: values.store,
          hblNo: values.hblNo,
          blYear: values.blYear,
          carrierCode: values.carrierCode,
          domesticTrackingNo: values.domesticTrackingNo,
          stage: values.stage,
          customsStatusText: values.customsStatusText,
          customsLocation: values.customsLocation,
          deliveryStatusText: values.deliveryStatusText,
          memo: values.memo,
          timeline: updatedTimeline,
          updatedAt: nowIso,
        });
        showToast('해외배송 정보와 날짜가 수정되었습니다.', 'success');
      } else {
        await addDoc(collection(db, 'shipments'), {
          ownerId: activeUser.uid,
          title: values.title,
          store: values.store,
          hblNo: values.hblNo,
          blYear: values.blYear,
          carrierCode: values.carrierCode,
          domesticTrackingNo: values.domesticTrackingNo,
          stage: values.stage,
          customsStatusText: values.customsStatusText || '통관 정보 대기중',
          customsLocation: values.customsLocation || '',
          deliveryStatusText: values.deliveryStatusText || '국내 택배 인계 대기중',
          memo: values.memo,
          timeline: [
            {
              time: chosenDate,
              location: values.store || '데일리샷',
              status: '해외배송 추적 등록 완료',
              source: 'manual',
            },
          ],
          hasNewUpdate: false,
          lastCheckedAt: nowIso,
          createdAt: chosenDateIso,
          updatedAt: chosenDateIso,
        });
        showToast('새 해외배송이 등록되었습니다.', 'success');
      }
      setModalOpen(false);
      setEditingShipment(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'shipments');
    } finally {
      setSavingShipment(false);
    }
  };

  const handleBatchSaveShipments = async (items: ParsedOrderDraft[]) => {
    if (items.length === 0) return;
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;

    setSavingBatch(true);
    const nowIso = new Date().toISOString();
    const fallbackYear = String(new Date().getFullYear());
    const validCarriers = new Set([
      'cj',
      'epost',
      'hanjin',
      'lotte',
      'logen',
      'kyungdong',
      'ilyang',
      'gs',
      'cu',
      'etc',
    ]);

    const existingByHbl = new Map<string, Shipment>();
    shipmentsRef.current.forEach((s) => {
      if (s.hblNo && !s.id.startsWith('sample-')) {
        existingByHbl.set(s.hblNo.replace(/\s+/g, '').toUpperCase(), s);
      }
    });

    let updatedCount = 0;
    let addedCount = 0;

    try {
      await Promise.all(
        items.map((item, idx) => {
          const cleanTitle = item.title.trim().slice(0, 120);
          const cleanStore = (item.store || '데일리샷').trim().slice(0, 80);
          const cleanHbl = item.hblNo.replace(/\s+/g, '').slice(0, 64);
          const cleanDomestic = item.domesticTrackingNo.replace(/\s+/g, '').slice(0, 64);
          const cleanYear = /^\d{4}$/.test(item.blYear) ? item.blYear : fallbackYear;
          const cleanCarrier = validCarriers.has(item.carrierCode) ? item.carrierCode : 'cj';
          const isCompleted = item.stage === 'delivered';
          const itemDateIso =
            item.capturedDateIso && !Number.isNaN(Date.parse(item.capturedDateIso))
              ? item.capturedDateIso.slice(0, 40)
              : new Date(Date.now() - idx * 1000).toISOString();
          const itemYmd = itemDateIso.slice(0, 10);
          const capturedLabel = item.capturedStatusText
            ? `캡처 인식: ${item.capturedStatusText}`
            : isCompleted
              ? '캡처에서 배송 완료 확인'
              : '캡처 진행상황 그대로 등록';

          const existing = cleanHbl ? existingByHbl.get(cleanHbl.toUpperCase()) : undefined;
          if (existing) {
            updatedCount++;
            const restTimeline = (existing.timeline || []).slice(1, 11);
            return updateDoc(doc(db, 'shipments', existing.id), {
              title: cleanTitle || existing.title,
              store: cleanStore || existing.store,
              blYear: cleanYear,
              carrierCode: cleanCarrier,
              domesticTrackingNo: cleanDomestic || existing.domesticTrackingNo,
              stage: item.stage,
              customsStatusText: (
                item.customsStatusText || existing.customsStatusText || '통관 정보 대기중'
              ).slice(0, 200),
              deliveryStatusText: (
                item.deliveryStatusText || existing.deliveryStatusText || '국내 택배 인계 대기중'
              ).slice(0, 200),
              timeline: [
                {
                  time: itemYmd,
                  location: cleanStore,
                  status: capturedLabel.slice(0, 200),
                  source: isCompleted ? 'delivery' : 'manual',
                },
                ...restTimeline,
              ].slice(0, 12),
              hasNewUpdate: !isCompleted,
              lastCheckedAt: nowIso,
              updatedAt: itemDateIso,
            });
          }

          addedCount++;
          return addDoc(collection(db, 'shipments'), {
            ownerId: activeUser.uid,
            title: cleanTitle,
            store: cleanStore,
            hblNo: cleanHbl,
            blYear: cleanYear,
            carrierCode: cleanCarrier,
            domesticTrackingNo: cleanDomestic,
            stage: item.stage,
            customsStatusText: (
              item.customsStatusText || (isCompleted ? '정상 통관 완료' : '통관 정보 대기중')
            ).slice(0, 200),
            customsLocation: '',
            deliveryStatusText: (
              item.deliveryStatusText || (isCompleted ? '배송 완료' : '국내 택배 인계 대기중')
            ).slice(0, 200),
            memo: (item.memo || '').slice(0, 500),
            timeline: [
              {
                time: itemYmd,
                location: cleanStore,
                status: capturedLabel.slice(0, 200),
                source: isCompleted ? 'delivery' : 'manual',
              },
            ],
            hasNewUpdate: !isCompleted,
            lastCheckedAt: nowIso,
            createdAt: itemDateIso,
            updatedAt: itemDateIso,
          });
        })
      );
      setCaptureModalOpen(false);
      if (updatedCount > 0 && addedCount > 0) {
        showToast(
          `신규 ${addedCount}건 등록 · 기존 ${updatedCount}건 날짜/상태 최신순 업데이트 완료!`,
          'success'
        );
      } else if (updatedCount > 0) {
        showToast(
          `기존 ${updatedCount}건의 날짜와 진행상황을 최신순으로 업데이트했습니다!`,
          'success'
        );
      } else {
        showToast(`${addedCount}건의 해외배송을 한 번에 목록에 저장했습니다!`, 'success');
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'shipments');
    } finally {
      setSavingBatch(false);
    }
  };

  const handleDeleteShipment = async (shipment: Shipment) => {
    if (!user) {
      showToast('예시 데이터는 삭제되지 않습니다. 로그인 후 내 배송을 등록해 보세요.', 'info');
      return;
    }
    if (!window.confirm(`"${shipment.title}" 배송 항목을 삭제할까요?`)) return;
    try {
      await deleteDoc(doc(db, 'shipments', shipment.id));
      showToast('배송 항목을 삭제했습니다.', 'info');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `shipments/${shipment.id}`);
    }
  };

  const handleAcknowledgeUpdate = async (shipment: Shipment) => {
    if (!user) {
      setShipments((prev) =>
        prev.map((s) => (s.id === shipment.id ? { ...s, hasNewUpdate: false } : s))
      );
      return;
    }
    try {
      await updateDoc(doc(db, 'shipments', shipment.id), {
        hasNewUpdate: false,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `shipments/${shipment.id}`);
    }
  };

  const handleImportSamples = async () => {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;
    try {
      const samples = buildSampleShipments(activeUser.uid);
      await Promise.all(samples.map((item) => addDoc(collection(db, 'shipments'), item)));
      showToast('예시 해외배송 3건을 내 목록에 추가했습니다.', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'shipments');
    }
  };

  const refreshOneShipment = useCallback(
    async (shipment: Shipment, silent = false): Promise<{ updated: boolean; notice?: string }> => {
      setRefreshingIds((prev) => ({ ...prev, [shipment.id]: true }));
      const nowIso = new Date().toISOString();

      try {
        // Preview mode (visitor not signed in yet): simulate live refresh check smoothly
        if (!auth.currentUser) {
          await new Promise((r) => window.setTimeout(r, 450));
          setShipments((prev) =>
            prev.map((s) =>
              s.id === shipment.id ? { ...s, lastCheckedAt: nowIso } : s
            )
          );
          if (!silent) {
            showToast(
              '예시 배송 상태를 확인했습니다. 로그인하고 내 운송장을 등록하면 실시간 조회가 가능합니다.',
              'info'
            );
          }
          return { updated: false };
        }

        const idToken = await auth.currentUser.getIdToken();
        const resp = await fetch('/api/track/lookup', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            hblNo: shipment.hblNo,
            blYear: shipment.blYear,
            carrierCode: shipment.carrierCode,
            domesticTrackingNo: shipment.domesticTrackingNo || shipment.hblNo,
            unipassApiKey: settings?.unipassApiKey || '',
            sweettrackerApiKey: settings?.sweettrackerApiKey || '',
          }),
        });

        const data = (await resp.json()) as TrackLookupResponse;
        if (!resp.ok || !data.ok) {
          throw new Error(data.error || '조회 요청에 실패했습니다.');
        }

        const nextCustomsStatus = data.customs?.found
          ? data.customs.statusText || shipment.customsStatusText
          : shipment.customsStatusText;
        const nextCustomsLoc = data.customs?.found
          ? data.customs.location || shipment.customsLocation
          : shipment.customsLocation;
        const nextDeliveryStatus = data.delivery?.found
          ? data.delivery.statusText || shipment.deliveryStatusText
          : shipment.deliveryStatusText;
        const nextStage = data.suggestedStage || shipment.stage;
        const nextTimeline =
          data.mergedTimeline.length > 0 ? data.mergedTimeline : shipment.timeline;

        const changed =
          nextStage !== shipment.stage ||
          nextCustomsStatus !== shipment.customsStatusText ||
          nextDeliveryStatus !== shipment.deliveryStatusText ||
          nextTimeline.length !== shipment.timeline.length;

        if (!silent || changed) {
          try {
            await updateDoc(doc(db, 'shipments', shipment.id), {
              stage: nextStage,
              customsStatusText: nextCustomsStatus,
              customsLocation: nextCustomsLoc,
              deliveryStatusText: nextDeliveryStatus,
              timeline: nextTimeline.slice(0, 12),
              hasNewUpdate: changed ? true : shipment.hasNewUpdate,
              lastCheckedAt: data.checkedAt || nowIso,
              updatedAt: nowIso,
            });
          } catch (err) {
            handleFirestoreError(err, OperationType.UPDATE, `shipments/${shipment.id}`);
          }
        }

        const firstNotice = data.notices?.[0];
        if (!silent || changed || data.customs?.hasIssue) {
          if (data.customs?.hasIssue) {
            showToast(
              `⚠️ "${shipment.title}" 세관 보류/보완 또는 관세·주세 확인이 필요합니다!`,
              'error'
            );
          } else if ((nextStage === 'domestic_shipping' || nextStage === 'delivered') && changed) {
            showToast(
              `"${shipment.title}" 정상 통관 후 국내 택배사로 넘어갔습니다!`,
              'success'
            );
          } else if (changed && nextStage === 'customs_cleared') {
            showToast(
              `"${shipment.title}" 통관 완료(반출)! 이제 택배사 집하(인계) 대기 중입니다.`,
              'success'
            );
          } else if (changed) {
            showToast(`"${shipment.title}" 실시간 통관 상태가 업데이트되었습니다!`, 'success');
          } else if (data.mode === 'live') {
            showToast(`"${shipment.title}" 최신 상태 확인 완료 (변동 없음)`, 'info');
          } else {
            showToast(
              firstNotice || '조회 시각이 갱신되었습니다. 카드의 [관세청 통관조회] / [배송조회 바로 열기] 버튼으로 최신 상태를 확인하세요.',
              'info'
            );
          }
        }
        return { updated: changed, notice: firstNotice };
      } catch (err) {
        if (!silent) {
          showToast(
            err instanceof Error ? err.message : '새로고침 중 오류가 발생했습니다.',
            'error'
          );
        }
        return { updated: false };
      } finally {
        setRefreshingIds((prev) => ({ ...prev, [shipment.id]: false }));
      }
    },
    [settings?.sweettrackerApiKey, settings?.unipassApiKey, showToast]
  );

  useEffect(() => {
    shipmentsRef.current = shipments;
  }, [shipments]);

  const toggleLiveTracking = useCallback(() => {
    setLiveTrackingEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(LIVE_TRACKING_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors in private mode
      }
      showToast(
        next
          ? '실시간 통관 자동 추적을 켰습니다. (60초마다 자동 확인)'
          : '실시간 통관 자동 추적을 일시 정지했습니다.',
        'info'
      );
      return next;
    });
  }, [showToast]);

  const hasAnyKey = Boolean(
    settings?.unipassApiKey ||
      settings?.sweettrackerApiKey ||
      versionInfo?.hasServerUnipassKey ||
      versionInfo?.hasServerSweettrackerKey
  );

  const runLiveCustomsSync = useCallback(async () => {
    if (!auth.currentUser || !liveTrackingEnabled || !hasAnyKey || liveSyncingRef.current) return;
    const targets = shipmentsRef.current.filter(
      (s) =>
        Boolean(s.hblNo) &&
        s.stage !== 'delivered' &&
        !s.id.startsWith('sample-')
    );
    if (targets.length === 0) return;

    liveSyncingRef.current = true;
    setLiveSyncing(true);
    try {
      await Promise.all(targets.map((item) => refreshOneShipment(item, true)));
      setLastLiveCheckAt(
        new Date().toLocaleTimeString('ko-KR', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
    } finally {
      liveSyncingRef.current = false;
      setLiveSyncing(false);
    }
  }, [hasAnyKey, liveTrackingEnabled, refreshOneShipment]);

  useEffect(() => {
    if (!user || !liveTrackingEnabled || !hasAnyKey) return;

    const initialTimer = window.setTimeout(() => {
      void runLiveCustomsSync();
    }, 1500);

    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void runLiveCustomsSync();
      }
    }, 60_000);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void runLiveCustomsSync();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [user, hasAnyKey, liveTrackingEnabled, runLiveCustomsSync]);

  const toggleSelectMode = () => {
    setSelectMode((prev) => {
      if (prev) setSelectedIds(new Set());
      return !prev;
    });
  };

  const toggleSelectId = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleDeleteSelected = async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    if (!user) {
      showToast('예시 데이터는 삭제되지 않습니다. 로그인 후 내 배송을 관리해 보세요.', 'info');
      return;
    }
    if (!window.confirm(`선택한 ${ids.length}건의 배송 목록을 삭제할까요?`)) return;
    setDeletingSelected(true);
    try {
      await Promise.all(ids.map((id) => deleteDoc(doc(db, 'shipments', id))));
      setSelectedIds(new Set());
      setSelectMode(false);
      showToast(`선택한 ${ids.length}건의 배송 목록을 삭제했습니다.`, 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'shipments');
    } finally {
      setDeletingSelected(false);
    }
  };

  const handleSaveSettings = async (values: {
    personalCustomsCode: string;
    unipassApiKey: string;
    autoCheckUpdates: boolean;
  }) => {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;
    setSavingSettings(true);
    try {
      await setDoc(doc(db, 'userSettings', activeUser.uid), {
        ownerId: activeUser.uid,
        personalCustomsCode: values.personalCustomsCode,
        unipassApiKey: values.unipassApiKey,
        sweettrackerApiKey: settings?.sweettrackerApiKey || '',
        autoCheckUpdates: values.autoCheckUpdates,
        updatedAt: new Date().toISOString(),
      });
      setSettingsOpen(false);
      showToast('관세청 통관부호와 오픈API 설정이 안전하게 저장되었습니다.', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `userSettings/${activeUser.uid}`);
    } finally {
      setSavingSettings(false);
    }
  };

  const handleCopy = useCallback(
    (label: string, value: string) => {
      if (navigator.clipboard) {
        void navigator.clipboard.writeText(value);
      }
      showToast(`${label}(${value})를 복사했습니다.`, 'success');
    },
    [showToast]
  );

  const counts = useMemo(() => {
    return {
      all: shipments.length,
      overseas: shipments.filter(
        (s) => s.stage === 'ordered' || s.stage === 'overseas_shipping'
      ).length,
      customs: shipments.filter(
        (s) =>
          s.stage === 'arrived_korea' ||
          s.stage === 'customs_inspecting' ||
          s.stage === 'customs_cleared'
      ).length,
      domestic: shipments.filter((s) => s.stage === 'domestic_shipping').length,
      delivered: shipments.filter((s) => s.stage === 'delivered').length,
    };
  }, [shipments]);

  const filteredShipments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return shipments.filter((item) => {
      if (activeTab === 'all' && hideCompleted && item.stage === 'delivered') {
        return false;
      }
      if (activeTab === 'overseas') {
        if (item.stage !== 'ordered' && item.stage !== 'overseas_shipping') return false;
      } else if (activeTab === 'customs') {
        if (
          item.stage !== 'arrived_korea' &&
          item.stage !== 'customs_inspecting' &&
          item.stage !== 'customs_cleared'
        ) {
          return false;
        }
      } else if (activeTab === 'domestic') {
        if (item.stage !== 'domestic_shipping') return false;
      } else if (activeTab === 'delivered') {
        if (item.stage !== 'delivered') return false;
      }

      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.store.toLowerCase().includes(q) ||
        item.hblNo.toLowerCase().includes(q) ||
        item.domesticTrackingNo.toLowerCase().includes(q) ||
        item.customsStatusText.toLowerCase().includes(q) ||
        item.deliveryStatusText.toLowerCase().includes(q)
      );
    }).sort((a, b) =>
      sortOrder === 'newest'
        ? getShipmentSortMs(b) - getShipmentSortMs(a)
        : getShipmentSortMs(a) - getShipmentSortMs(b)
    );
  }, [activeTab, hideCompleted, searchQuery, shipments, sortOrder]);

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      {/* App Update Detected Banner */}
      {hasAppUpdate && (
        <div className="sticky top-0 z-40 bg-indigo-700 text-white shadow-md">
          <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-2 px-4 py-2.5">
            <div className="flex items-center gap-2 text-xs font-medium sm:text-sm">
              <ArrowUpCircle className="h-4 w-4 shrink-0 text-indigo-200" />
              <span>새 버전이 업데이트되었습니다. 최신 화면을 적용하려면 새로고침하세요.</span>
            </div>
            <button
              type="button"
              onClick={handleReloadApp}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1 text-xs font-bold text-indigo-700 shadow-xs transition hover:bg-indigo-50"
            >
              <RotateCw className="h-3.5 w-3.5" />
              지금 새로고침
            </button>
          </div>
        </div>
      )}

      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-800 to-indigo-700 text-white shadow-sm">
              <Plane className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-extrabold tracking-tight text-slate-900 sm:text-lg">
                직구패스
              </h1>
              <p className="text-[11px] font-medium text-slate-500">
                해외배송 통관 · 국내택배 트래커
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Icon-only Multi-select Delete Toggle Button */}
            <button
              type="button"
              onClick={toggleSelectMode}
              disabled={shipments.length === 0}
              aria-label={selectMode ? '선택 모드 종료' : '목록 선택 삭제'}
              title={selectMode ? '선택 모드 종료' : '목록 선택 삭제'}
              className={`rounded-xl p-2 transition disabled:opacity-50 ${
                selectMode
                  ? 'bg-red-600 text-white hover:bg-red-700'
                  : 'border border-red-200 bg-red-50/80 text-red-600 hover:bg-red-100'
              }`}
            >
              {selectMode ? (
                <CheckSquare className="h-4 w-4" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
            </button>

            {/* App Update / Hard Reload Button */}
            <button
              type="button"
              onClick={hasAppUpdate ? handleReloadApp : () => void checkAppVersion(true)}
              disabled={checkingUpdate}
              title={hasAppUpdate ? '새 버전으로 새로고침' : '업데이트 확인 및 새로고침'}
              className={`relative inline-flex items-center gap-1 rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                hasAppUpdate
                  ? 'border-indigo-300 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              <RotateCw className={`h-3.5 w-3.5 ${checkingUpdate ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">
                {hasAppUpdate ? '업데이트 적용' : '업데이트 확인'}
              </span>
              {hasAppUpdate && (
                <span className="absolute -right-1 -top-1 flex h-2.5 w-2.5">
                  <span className="animate-pulse-ring absolute inline-flex h-full w-full rounded-full bg-indigo-500" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-indigo-600" />
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setDarkMode((v) => !v)}
              aria-label={darkMode ? '라이트 모드로 전환' : '다크 모드로 전환'}
              title={darkMode ? '라이트 모드로 전환' : '다크 모드로 전환'}
              className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
            >
              {darkMode ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="API 및 앱 설정"
              className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
            >
              <Settings className="h-4 w-4" />
            </button>

            {authReady && (
              user ? (
                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  title={`${user.email || '로그인됨'} (로그아웃)`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                >
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt=""
                      className="h-4 w-4 rounded-full"
                      referrerPolicy="no-referrer"
                    />
                  ) : null}
                  <LogOut className="h-3.5 w-3.5 text-slate-500" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void ensureSignedIn()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Google 로그인</span>
                </button>
              )
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-5 px-4 pt-5">
        {/* Embedded Webview Popup Fallback Banner */}
        {(showOpenBrowserLink || (!user && isEmbeddedPreview())) && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600" />
              <span>
                미리보기 창에서는 Google 로그인 팝업이 제한될 수 있습니다. 새 브라우저 탭에서 열어 로그인하세요.
              </span>
            </div>
            <a
              href={getStandaloneUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1.5 font-semibold text-white hover:bg-amber-700"
            >
              Open in Browser to Sign In
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        )}

        {/* Visitor Banner when not signed in */}
        {authReady && !user && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-100 bg-gradient-to-r from-blue-50 via-indigo-50/70 to-white px-4 py-3.5">
            <div>
              <p className="text-sm font-bold text-slate-900">
                현재 예시 해외배송 화면을 보고 있습니다
              </p>
              <p className="mt-0.5 text-xs text-slate-600">
                Google 로그인 후 내 운송장(HBL)을 등록하면 어느 기기에서나 통관·배송 내역이 동기화됩니다.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void ensureSignedIn()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-slate-800"
            >
              <LogIn className="h-3.5 w-3.5" />
              Google로 시작하기
            </button>
          </div>
        )}

        {/* Summary KPI Filter Cards */}
        <section className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          {[
            {
              id: 'all' as FilterTab,
              label: '전체 주문',
              count: counts.all,
              icon: PackageCheck,
              accent: 'text-slate-700',
            },
            {
              id: 'overseas' as FilterTab,
              label: '해외 이동',
              count: counts.overseas,
              icon: Plane,
              accent: 'text-sky-600',
            },
            {
              id: 'customs' as FilterTab,
              label: '통관 진행',
              count: counts.customs,
              icon: ShieldCheck,
              accent: 'text-amber-600',
            },
            {
              id: 'domestic' as FilterTab,
              label: '국내 배송',
              count: counts.domestic,
              icon: Truck,
              accent: 'text-blue-600',
            },
            {
              id: 'delivered' as FilterTab,
              label: '배송 완료',
              count: counts.delivered,
              icon: CheckCircle2,
              accent: 'text-emerald-600',
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-col items-start rounded-2xl border p-3.5 text-left transition ${
                  selected
                    ? 'border-blue-600 bg-blue-50/60 shadow-xs ring-2 ring-blue-100'
                    : 'border-slate-200/80 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex w-full items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">{tab.label}</span>
                  <Icon className={`h-4 w-4 ${tab.accent}`} />
                </div>
                <span className="mt-1.5 text-2xl font-extrabold text-slate-900">{tab.count}</span>
              </button>
            );
          })}
        </section>

        {/* Search + Add + Refresh Status Toolbar */}
        <section className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="상품명, 구매처, 운송장(HBL) 번호로 검색..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSortOrder((prev) => (prev === 'newest' ? 'oldest' : 'newest'))}
              title="날짜 정렬 순서 변경"
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              <ArrowDownUp className="h-3.5 w-3.5 text-blue-600" />
              {sortOrder === 'newest' ? '최신순' : '오래된순'}
            </button>
            <button
              type="button"
              onClick={() => {
                setHideCompleted((prev) => {
                  const next = !prev;
                  try {
                    window.localStorage.setItem(HIDE_COMPLETED_STORAGE_KEY, String(next));
                  } catch {
                    // Ignore storage error
                  }
                  return next;
                });
              }}
              title="전체 주문 목록에서 완료된 항목 숨기기/보기"
              className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-2.5 text-xs font-semibold transition ${
                hideCompleted
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              {hideCompleted ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5 text-slate-400" />}
              {hideCompleted ? '완료 숨김중' : '완료 숨기기'}
            </button>
            <button
              type="button"
              onClick={handleReloadApp}
              title="페이지 전체 새로고침"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              <RotateCw className="h-3.5 w-3.5" />
              화면 새로고침
            </button>
            <button
              type="button"
              onClick={() => setCaptureModalOpen(true)}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-indigo-700 sm:flex-none sm:text-sm"
            >
              <Camera className="h-4 w-4" />
              캡처로 한번에 등록
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingShipment(null);
                setModalOpen(true);
              }}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-slate-800 sm:flex-none sm:text-sm"
            >
              <PackagePlus className="h-4 w-4" />
              직접 등록
            </button>
          </div>
        </section>

        {/* Customs Code & Weekly Monday Update Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-100/80 px-3.5 py-2 text-xs text-slate-600">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`h-2 w-2 rounded-full ${hasAnyKey ? 'bg-emerald-500' : 'bg-amber-400'}`}
            />
            {settings?.personalCustomsCode && /^P\d{12}$/i.test(settings.personalCustomsCode.trim()) ? (
              <div className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[11px] font-bold text-indigo-700 ring-1 ring-indigo-200">
                <Lock className="h-3 w-3 text-emerald-600" />
                <button
                  type="button"
                  onClick={() => {
                    const realCode = settings.personalCustomsCode.trim().toUpperCase();
                    if (navigator.clipboard) {
                      void navigator.clipboard.writeText(realCode);
                    }
                    showToast('관세청 통관부호(비공개)를 클립보드에 복사했습니다.', 'success');
                  }}
                  title="클릭하여 통관부호 복사 (타인 비공개)"
                  className="font-mono hover:underline"
                >
                  {revealCustomsCode
                    ? settings.personalCustomsCode.trim().toUpperCase()
                    : `${settings.personalCustomsCode.trim().toUpperCase().slice(0, 5)}****${settings.personalCustomsCode.trim().toUpperCase().slice(-4)}`}
                  {' (복사)'}
                </button>
                <button
                  type="button"
                  onClick={() => setRevealCustomsCode((v) => !v)}
                  aria-label={revealCustomsCode ? '통관부호 숨기기' : '통관부호 보기'}
                  className="ml-0.5 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  {revealCustomsCode ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                </button>
              </div>
            ) : (
              <span>
                {hasAnyKey
                  ? '관세청 실시간 통관 API 연동됨'
                  : '관세청 통관부호(P번호)는 본인 계정에만 비공개로 저장됩니다.'}
              </span>
            )}
            {(settings?.autoCheckUpdates ?? true) && (
              <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700 ring-1 ring-blue-100">
                매주 월요일 자동 업데이트
              </span>
            )}
            {hasAnyKey ? (
              <button
                type="button"
                onClick={toggleLiveTracking}
                title={
                  liveTrackingEnabled
                    ? '클릭하여 실시간 통관 자동 추적 일시 정지'
                    : '클릭하여 실시간 통관 자동 추적 켜기'
                }
                className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-semibold ring-1 transition ${
                  liveTrackingEnabled
                    ? 'bg-emerald-50 text-emerald-700 ring-emerald-200 hover:bg-emerald-100'
                    : 'bg-white text-slate-500 ring-slate-200 hover:bg-slate-50'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    liveTrackingEnabled
                      ? liveSyncing
                        ? 'animate-ping bg-emerald-500'
                        : 'animate-pulse bg-emerald-500'
                      : 'bg-slate-400'
                  }`}
                />
                {liveTrackingEnabled
                  ? liveSyncing
                    ? '통관 확인중...'
                    : lastLiveCheckAt
                      ? `실시간 통관 추적 ON (${lastLiveCheckAt})`
                      : '실시간 통관 추적 ON'
                  : '실시간 통관 추적 OFF'}
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200">
                직접 조회 모드
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setTaxCalcOpen(true)}
              className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200 transition hover:bg-amber-100"
            >
              <Calculator className="h-3 w-3" />
              관세·주세 계산기
            </button>
            <button
              type="button"
              onClick={() => setStatsOpen(true)}
              className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700 ring-1 ring-blue-200 transition hover:bg-blue-100"
            >
              <BarChart3 className="h-3 w-3" />
              기록·CSV
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="font-semibold text-blue-700 hover:underline"
            >
              통관부호·설정
            </button>
          </div>
        </div>

        {/* Multi-Select Batch Delete Action Bar */}
        {selectMode && filteredShipments.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px]">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  const allFilteredIds = filteredShipments.map((s) => s.id);
                  const allChecked = allFilteredIds.every((id) => selectedIds.has(id));
                  setSelectedIds(allChecked ? new Set() : new Set(allFilteredIds));
                }}
                className="font-bold text-red-700 hover:underline"
              >
                {filteredShipments.every((s) => selectedIds.has(s.id))
                  ? '전체 해제'
                  : `전체 선택 (${filteredShipments.length})`}
              </button>
              <span className="font-semibold text-slate-600">
                <strong className="text-red-700">{selectedIds.size}건</strong> 선택
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={toggleSelectMode}
                className="rounded-md border border-slate-200 bg-white px-2 py-1 font-semibold text-slate-600 hover:bg-slate-50"
              >
                취소
              </button>
              <button
                type="button"
                disabled={selectedIds.size === 0 || deletingSelected}
                onClick={() => void handleDeleteSelected()}
                aria-label={`선택 항목 삭제 (${selectedIds.size}건)`}
                title={`선택 항목 삭제 (${selectedIds.size}건)`}
                className="inline-flex items-center justify-center rounded-lg bg-red-600 p-2 text-white shadow-xs transition hover:bg-red-700 disabled:opacity-50"
              >
                <Trash2 className={`h-3.5 w-3.5 ${deletingSelected ? 'animate-pulse' : ''}`} />
              </button>
            </div>
          </div>
        )}

        {/* Shipment List */}
        {loadingData ? (
          <div className="space-y-3">
            {[1, 2].map((n) => (
              <div
                key={n}
                className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
              />
            ))}
          </div>
        ) : filteredShipments.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
            <Plane className="mx-auto h-10 w-10 text-slate-300" />
            <h3 className="mt-3 text-base font-bold text-slate-800">
              {shipments.length === 0
                ? '아직 등록된 해외배송이 없습니다'
                : '조건에 맞는 배송 내역이 없습니다'}
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              {shipments.length === 0
                ? '데일리샷 위스키 주문내역을 캡처하거나 운송장 번호를 등록해 통관·택배사 인계 상태를 추적해 보세요.'
                : '검색어나 상단 상태 필터를 변경해 보세요.'}
            </p>
            {shipments.length === 0 && (
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setCaptureModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white shadow-xs hover:bg-indigo-700"
                >
                  <Camera className="h-4 w-4" />
                  캡처로 한번에 등록
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingShipment(null);
                    setModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white shadow-xs hover:bg-blue-700"
                >
                  <PackagePlus className="h-4 w-4" />
                  직접 등록하기
                </button>
                <button
                  type="button"
                  onClick={() => void handleImportSamples()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Sparkles className="h-4 w-4 text-amber-500" />
                  예시 배송 3건 불러오기
                </button>
              </div>
            )}
          </div>
        ) : (
          <section className="space-y-3.5">
            {filteredShipments.map((shipment) => (
              <ShipmentCard
                key={shipment.id}
                shipment={shipment}
                isRefreshing={Boolean(refreshingIds[shipment.id])}
                liveTrackingEnabled={liveTrackingEnabled && hasAnyKey}
                selectMode={selectMode}
                selected={selectedIds.has(shipment.id)}
                onToggleSelect={toggleSelectId}
                onRefresh={(item) => void refreshOneShipment(item, false)}
                onEdit={(item) => {
                  setEditingShipment(item);
                  setModalOpen(true);
                }}
                onDelete={(item) => void handleDeleteShipment(item)}
                onAcknowledgeUpdate={(item) => void handleAcknowledgeUpdate(item)}
                onCopy={handleCopy}
              />
            ))}
          </section>
        )}
      </main>

      {/* Add / Edit Shipment Modal */}
      <ShipmentModal
        open={modalOpen}
        editing={editingShipment}
        saving={savingShipment}
        onClose={() => {
          setModalOpen(false);
          setEditingShipment(null);
        }}
        onSubmit={handleSaveShipment}
      />

      {/* Batch Screenshot / Text Capture Modal */}
      <BatchCaptureModal
        open={captureModalOpen}
        saving={savingBatch}
        onClose={() => setCaptureModalOpen(false)}
        onSaveBatch={handleBatchSaveShipments}
      />

      {/* Settings & App Update Modal */}
      <SettingsModal
        open={settingsOpen}
        settings={settings}
        versionInfo={versionInfo}
        hasAppUpdate={hasAppUpdate}
        saving={savingSettings}
        checkingUpdate={checkingUpdate}
        lastMondaySync={lastMondaySync}
        nextMondayLabel={mondaySchedule.nextMondayLabel}
        onClose={() => setSettingsOpen(false)}
        onSave={handleSaveSettings}
        onCheckAppUpdate={async () => {
          await checkAppVersion(true, false);
        }}
        onReloadApp={handleReloadApp}
      />

      {/* Whisky Customs / Liquor Tax Estimator Modal */}
      <TaxCalculatorModal
        open={taxCalcOpen}
        onClose={() => setTaxCalcOpen(false)}
      />

      {/* Monthly/Yearly Purchase Stats & CSV/JSON Export Modal */}
      <StatsExportModal
        open={statsOpen}
        shipments={shipments}
        purchasePrices={purchasePrices}
        onPriceChange={handlePriceChange}
        onClose={() => setStatsOpen(false)}
      />

      {/* Floating Toast */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 left-1/2 z-50 flex max-w-md -translate-x-1/2 items-center gap-2 rounded-2xl px-4 py-3 text-xs font-semibold text-white shadow-xl sm:text-sm ${
            toast.type === 'error'
              ? 'bg-red-600'
              : toast.type === 'success'
                ? 'bg-slate-900'
                : 'bg-slate-800'
          }`}
        >
          <span>{toast.text}</span>
        </div>
      )}
    </div>
  );
}

export default App;
