import { useEffect, useState } from 'react';
import {
  CalendarClock,
  Check,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  RefreshCw,
  X,
} from 'lucide-react';
import type { UserSettings, VersionInfo } from '../types';

interface SettingsModalProps {
  open: boolean;
  settings: UserSettings | null;
  versionInfo: VersionInfo | null;
  hasAppUpdate: boolean;
  saving: boolean;
  checkingUpdate: boolean;
  lastMondaySync: string;
  nextMondayLabel: string;
  onClose: () => void;
  onSave: (values: {
    unipassApiKey: string;
    sweettrackerApiKey: string;
    autoCheckUpdates: boolean;
  }) => Promise<void>;
  onCheckAppUpdate: () => Promise<void>;
  onReloadApp: () => void;
}

export function SettingsModal({
  open,
  settings,
  versionInfo,
  hasAppUpdate,
  saving,
  checkingUpdate,
  lastMondaySync,
  nextMondayLabel,
  onClose,
  onSave,
  onCheckAppUpdate,
  onReloadApp,
}: SettingsModalProps) {
  const [customsCode, setCustomsCode] = useState('');
  const [showCustomsCode, setShowCustomsCode] = useState(false);
  const [sweettrackerApiKey, setSweettrackerApiKey] = useState('');
  const [autoCheckUpdates, setAutoCheckUpdates] = useState(true);
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    if (!open) return;
    setCustomsCode(settings?.unipassApiKey || '');
    setShowCustomsCode(false);
    setSweettrackerApiKey(settings?.sweettrackerApiKey || '');
    setAutoCheckUpdates(settings?.autoCheckUpdates ?? true);
  }, [open, settings]);

  if (!open) return null;

  const isPersonalCustomsCode = /^P\d{12}$/i.test(customsCode.trim());

  const handleCopyCode = () => {
    if (!customsCode.trim()) return;
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(customsCode.trim().toUpperCase());
    }
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1500);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customsCode.trim();
    const normalizedCustoms = /^p\d{12}$/i.test(cleaned) ? cleaned.toUpperCase() : cleaned;
    await onSave({
      unipassApiKey: normalizedCustoms.slice(0, 160),
      sweettrackerApiKey: sweettrackerApiKey.trim().slice(0, 160),
      autoCheckUpdates,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:rounded-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white px-5 py-4">
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-blue-600" />
            <h2 className="text-lg font-bold text-slate-900">관세청 통관부호 및 업데이트 설정</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-5">
          {/* Korea Customs Personal Customs Clearance Code */}
          <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <label className="text-sm font-bold text-indigo-950">
                  관세청 개인통관고유부호 (P번호)
                </label>
                <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                  <Lock className="h-2.5 w-2.5" />
                  나만 보기
                </span>
              </div>
              <a
                href="https://unipass.customs.go.kr/csp/persIndex.do"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
              >
                통관부호 조회·발급
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              내 Google 계정에만 비공개로 저장되며 <strong>다른 사용자나 GitHub에는 절대 공개되지 않습니다</strong>. 기본으로 가림(마스킹) 처리되며 필요할 때만 눌러서 확인하거나 복사할 수 있습니다.
            </p>
            <div className="mt-2.5 flex items-center gap-1.5">
              <div className="relative flex-1">
                <input
                  type={showCustomsCode ? 'text' : 'password'}
                  maxLength={160}
                  value={customsCode}
                  onChange={(e) => setCustomsCode(e.target.value)}
                  placeholder="예: P123456789012"
                  className="w-full rounded-xl border border-indigo-200 bg-white py-2.5 pl-3.5 pr-10 font-mono text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                />
                <button
                  type="button"
                  onClick={() => setShowCustomsCode((v) => !v)}
                  aria-label={showCustomsCode ? '통관부호 숨기기' : '통관부호 보기'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  {showCustomsCode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {customsCode.trim() && (
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="inline-flex items-center gap-1 rounded-xl border border-indigo-200 bg-white px-3 py-2.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
                >
                  {copiedCode ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                  {copiedCode ? '복사됨' : '복사'}
                </button>
              )}
            </div>
            {isPersonalCustomsCode && (
              <p className="mt-1.5 text-[11px] font-semibold text-emerald-700">
                ✓ 본인 전용 비공개 개인통관고유부호 형식(P + 숫자 12자리)으로 확인되었습니다.
              </p>
            )}
          </div>

          {/* Domestic Carrier Auto-Track Key */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-center justify-between gap-2">
              <label className="text-sm font-bold text-slate-900">
                국내 택배 자동조회 키 (선택)
              </label>
              <a
                href="https://tracking.sweettracker.co.kr/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
              >
                발급 안내
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              입력하지 않아도 각 카드의 <strong>택배조회</strong> 버튼으로 CJ대한통운·우체국·한진·롯데·로젠 공식 배송 화면을 바로 열 수 있습니다.
            </p>
            <input
              type="password"
              maxLength={160}
              value={sweettrackerApiKey}
              onChange={(e) => setSweettrackerApiKey(e.target.value)}
              placeholder={
                versionInfo?.hasServerSweettrackerKey
                  ? '서버 기본 키가 설정됨 (개인 키로 덮어쓰기 가능)'
                  : '스마트택배 API 키 입력 (선택)'
              }
              className="mt-2.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          {/* Weekly Monday Auto-Update & Refresh Controls */}
          <div className="rounded-xl border border-slate-200 p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <CalendarClock className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" />
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    매주 월요일 자동 업데이트 (주 1회)
                  </p>
                  <p className="text-xs text-slate-500">
                    매주 월요일(한국시간 기준)에 새 업데이트가 있으면 자동으로 새로고침하고 진행 중인 배송 목록을 최신 상태로 갱신합니다.
                  </p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={autoCheckUpdates}
                onChange={(e) => setAutoCheckUpdates(e.target.checked)}
                className="h-5 w-5 shrink-0 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
            </div>

            <div className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
              <div>다음 정기 업데이트 예정: <strong className="text-slate-800">{nextMondayLabel}</strong></div>
              {lastMondaySync && (
                <div className="mt-0.5">
                  마지막 월요일 자동 갱신: <strong className="text-slate-800">{lastMondaySync}</strong>
                </div>
              )}
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
              <div className="text-xs text-slate-500">
                현재 버전:{' '}
                <span className="font-mono font-semibold text-slate-700">
                  v{versionInfo?.version || '1.3.0'}
                </span>
                {hasAppUpdate && (
                  <span className="ml-2 rounded-full bg-blue-100 px-2 py-0.5 font-semibold text-blue-700">
                    업데이트 있음
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onCheckAppUpdate}
                  disabled={checkingUpdate}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${checkingUpdate ? 'animate-spin' : ''}`} />
                  지금 확인
                </button>
                <button
                  type="button"
                  onClick={onReloadApp}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  앱 새로고침
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            >
              닫기
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60"
            >
              {saving ? '저장중...' : '설정 저장'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
