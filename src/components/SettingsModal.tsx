import { useEffect, useState } from 'react';
import { ExternalLink, KeyRound, RefreshCw, X } from 'lucide-react';
import type { UserSettings, VersionInfo } from '../types';

interface SettingsModalProps {
  open: boolean;
  settings: UserSettings | null;
  versionInfo: VersionInfo | null;
  hasAppUpdate: boolean;
  saving: boolean;
  checkingUpdate: boolean;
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
  onClose,
  onSave,
  onCheckAppUpdate,
  onReloadApp,
}: SettingsModalProps) {
  const [unipassApiKey, setUnipassApiKey] = useState('');
  const [sweettrackerApiKey, setSweettrackerApiKey] = useState('');
  const [autoCheckUpdates, setAutoCheckUpdates] = useState(true);

  useEffect(() => {
    if (!open) return;
    setUnipassApiKey(settings?.unipassApiKey || '');
    setSweettrackerApiKey(settings?.sweettrackerApiKey || '');
    setAutoCheckUpdates(settings?.autoCheckUpdates ?? true);
  }, [open, settings]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSave({
      unipassApiKey: unipassApiKey.trim().slice(0, 160),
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
            <h2 className="text-lg font-bold text-slate-900">통관·배송 API 및 업데이트 설정</h2>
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
          {/* UNI-PASS Key */}
          <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-4">
            <div className="flex items-center justify-between gap-2">
              <label className="text-sm font-bold text-indigo-950">
                관세청 UNI-PASS Open API 인증키
              </label>
              <a
                href="https://unipass.customs.go.kr/csp/index.do"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
              >
                무료 발급 안내
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              관세청 유니패스 &gt; 정보조회 &gt; 오픈API 서비스에서 <strong>화물통관진행정보 조회</strong> 무료 인증키를 발급받아 입력하면, 새로고침 버튼으로 실시간 통관 이력을 자동 불러옵니다.
            </p>
            <input
              type="password"
              maxLength={160}
              value={unipassApiKey}
              onChange={(e) => setUnipassApiKey(e.target.value)}
              placeholder={
                versionInfo?.hasServerUnipassKey
                  ? '서버 기본 키가 설정됨 (개인 키로 덮어쓰기 가능)'
                  : 'UNI-PASS 인증키 입력 (선택)'
              }
              className="mt-2.5 w-full rounded-xl border border-indigo-200 bg-white px-3.5 py-2.5 font-mono text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          {/* SweetTracker Key */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-center justify-between gap-2">
              <label className="text-sm font-bold text-slate-900">
                국내 택배 자동조회 API 키 (스마트택배)
              </label>
              <a
                href="https://tracking.sweettracker.co.kr/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
              >
                키 발급
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              선택 사항입니다. 키를 입력하지 않아도 각 배송 카드의 <strong>택배조회</strong> 링크로 CJ대한통운·우체국·한진·롯데·로젠 공식 페이지에서 즉시 확인할 수 있습니다.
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

          {/* App Update & Refresh Controls */}
          <div className="rounded-xl border border-slate-200 p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-slate-900">앱 업데이트 자동 감지</p>
                <p className="text-xs text-slate-500">
                  새 버전이 배포되면 상단에 새로고침 안내 버튼을 띄웁니다.
                </p>
              </div>
              <input
                type="checkbox"
                checked={autoCheckUpdates}
                onChange={(e) => setAutoCheckUpdates(e.target.checked)}
                className="h-5 w-5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
              <div className="text-xs text-slate-500">
                현재 버전:{' '}
                <span className="font-mono font-semibold text-slate-700">
                  v{versionInfo?.version || '1.0.0'}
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
                  업데이트 확인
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
