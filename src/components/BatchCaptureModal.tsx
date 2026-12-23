import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  FileText,
  ImagePlus,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { CARRIERS, STAGE_MAP, STAGES, type ShipmentStage } from '../types';
import {
  parseOrdersFromText,
  preprocessImageForOcr,
  type ParsedOrderDraft,
} from '../utils/ocrParser';

interface BatchCaptureModalProps {
  open: boolean;
  saving: boolean;
  onClose: () => void;
  onSaveBatch: (items: ParsedOrderDraft[]) => Promise<void>;
}

interface UploadedPreview {
  id: string;
  name: string;
  url: string;
  status: 'pending' | 'scanning' | 'done' | 'error';
}

export function BatchCaptureModal({
  open,
  saving,
  onClose,
  onSaveBatch,
}: BatchCaptureModalProps) {
  const [mode, setMode] = useState<'image' | 'text'>('image');
  const [previews, setPreviews] = useState<UploadedPreview[]>([]);
  const [rawText, setRawText] = useState('');
  const [pasteInput, setPasteInput] = useState('');
  const [showRawText, setShowRawText] = useState(false);

  const [scanning, setScanning] = useState(false);
  const [progressLabel, setProgressLabel] = useState('');
  const [progressPct, setProgressPct] = useState(0);

  const [drafts, setDrafts] = useState<ParsedOrderDraft[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const mergeDrafts = useCallback((incoming: ParsedOrderDraft[]) => {
    setDrafts((prev) => {
      const existingCodes = new Set(prev.map((d) => d.hblNo).filter(Boolean));
      const deduped = incoming.filter((item) => !item.hblNo || !existingCodes.has(item.hblNo));
      return [...prev, ...deduped].sort((a, b) =>
        (b.capturedDateIso || '').localeCompare(a.capturedDateIso || '')
      );
    });
  }, []);

  const runOcrOnFiles = useCallback(
    async (files: File[]) => {
      const imageFiles = files.filter((f) => f.type.startsWith('image/'));
      if (imageFiles.length === 0) return;

      const addedPreviews: UploadedPreview[] = imageFiles.map((file, idx) => ({
        id: `${Date.now()}-${idx}`,
        name: file.name || `캡처_${idx + 1}.png`,
        url: URL.createObjectURL(file),
        status: 'pending',
      }));
      setPreviews((prev) => [...prev, ...addedPreviews]);
      setScanning(true);
      setNotice(null);
      setProgressPct(5);
      setProgressLabel('한글·영문 글자 인식 엔진 준비 중...');

      try {
        const { createWorker } = await import('tesseract.js');
        const worker = await createWorker(['kor', 'eng'], 1, {
          logger: (m) => {
            if (m.status === 'loading language traineddata') {
              setProgressLabel('한글/영문 인식 데이터 불러오는 중 (최초 1회)...');
              setProgressPct(Math.max(10, Math.round((m.progress || 0) * 45)));
            } else if (m.status === 'recognizing text') {
              setProgressPct(Math.max(45, Math.round(45 + (m.progress || 0) * 52)));
            }
          },
        });

        let extractedTotal = 0;
        const allTextChunks: string[] = [];

        for (let i = 0; i < imageFiles.length; i++) {
          const file = imageFiles[i];
          const previewId = addedPreviews[i].id;
          setPreviews((prev) =>
            prev.map((p) => (p.id === previewId ? { ...p, status: 'scanning' } : p))
          );
          setProgressLabel(
            `캡처 이미지 분석 중 (${i + 1}/${imageFiles.length}): ${addedPreviews[i].name}`
          );

          try {
            const processedBlob = await preprocessImageForOcr(file);
            const result = await worker.recognize(processedBlob);
            const text = result.data.text || '';
            allTextChunks.push(`[${addedPreviews[i].name}]\n${text}`);
            const parsed = parseOrdersFromText(text, addedPreviews[i].name);
            extractedTotal += parsed.length;
            if (parsed.length > 0) {
              mergeDrafts(parsed);
            }
            setPreviews((prev) =>
              prev.map((p) => (p.id === previewId ? { ...p, status: 'done' } : p))
            );
          } catch {
            setPreviews((prev) =>
              prev.map((p) => (p.id === previewId ? { ...p, status: 'error' } : p))
            );
          }
        }

        await worker.terminate();
        setRawText((prev) =>
          [prev, ...allTextChunks].filter(Boolean).join('\n\n')
        );
        setProgressPct(100);

        if (extractedTotal > 0) {
          setNotice(
            `캡처에서 ${extractedTotal}건의 배송 정보를 자동 추출했습니다. 아래에서 확인·수정 후 한 번에 저장하세요!`
          );
        } else {
          setShowRawText(true);
          setNotice(
            '운송장 번호를 자동으로 찾지 못했습니다. 아래 "인식된 원문 텍스트"를 확인하거나 "+ 빈 항목 추가"로 바로 입력해 주세요.'
          );
        }
      } catch (err) {
        setNotice(
          `이미지 인식 중 오류가 발생했습니다: ${
            err instanceof Error ? err.message : '네트워크 상태를 확인해 주세요.'
          }`
        );
      } finally {
        setScanning(false);
        setProgressLabel('');
      }
    },
    [mergeDrafts]
  );

  // Support Ctrl+V / Cmd+V screenshot paste while modal is open
  useEffect(() => {
    if (!open) return;
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      const pastedImages: File[] = [];
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) pastedImages.push(file);
        }
      }
      if (pastedImages.length > 0) {
        e.preventDefault();
        setMode('image');
        void runOcrOnFiles(pastedImages);
      }
    };

    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [open, runOcrOnFiles]);

  // Clean up object URLs on close
  useEffect(() => {
    if (!open) {
      previews.forEach((p) => URL.revokeObjectURL(p.url));
      setPreviews([]);
      setDrafts([]);
      setRawText('');
      setPasteInput('');
      setNotice(null);
      setShowRawText(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const handleAnalyzePastedText = () => {
    if (!pasteInput.trim()) return;
    const parsed = parseOrdersFromText(pasteInput, '텍스트 붙여넣기');
    setRawText(pasteInput);
    if (parsed.length > 0) {
      mergeDrafts(parsed);
      setNotice(`${parsed.length}건의 주문·운송장을 추출했습니다. 확인 후 한 번에 저장하세요.`);
    } else {
      setNotice(
        '운송장 번호나 상품명을 찾지 못했습니다. 운송장(HBL) 번호가 포함된 알림톡·주문내역을 붙여넣어 주세요.'
      );
    }
  };

  const handleAddEmptyRow = () => {
    const yr = String(new Date().getFullYear());
    setDrafts((prev) => [
      ...prev,
      {
        tempId: `${Date.now()}-manual-${prev.length}`,
        selected: true,
        title: '',
        store: '데일리샷',
        hblNo: '',
        blYear: yr,
        carrierCode: 'cj',
        domesticTrackingNo: '',
        stage: 'overseas_shipping',
        capturedDateIso: new Date().toISOString(),
        capturedStatusText: '',
        customsStatusText: '통관 정보 대기중',
        deliveryStatusText: '국내 택배 인계 대기중',
        memo: '',
      },
    ]);
  };

  const updateDraft = (tempId: string, patch: Partial<ParsedOrderDraft>) => {
    setDrafts((prev) => prev.map((d) => (d.tempId === tempId ? { ...d, ...patch } : d)));
  };

  const removeDraft = (tempId: string) => {
    setDrafts((prev) => prev.filter((d) => d.tempId !== tempId));
  };

  const selectedItems = drafts.filter((d) => d.selected && d.title.trim());
  const allSelected = drafts.length > 0 && drafts.every((d) => d.selected);
  const completedDraftCount = drafts.filter((d) => d.stage === 'delivered').length;
  const inProgressDraftCount = drafts.length - completedDraftCount;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/55 p-0 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
              <Camera className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                캡처 · 텍스트로 한번에 등록
              </h2>
              <p className="text-[11px] text-slate-500">
                캡처 속 진행상황(완료·통관중·배송중 등)을 그대로 유지해 한 번에 저장합니다
              </p>
            </div>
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

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {/* Mode Switcher */}
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setMode('image')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition ${
                mode === 'image'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ImagePlus className="h-4 w-4" />
              스크린샷 캡처 올리기
            </button>
            <button
              type="button"
              onClick={() => setMode('text')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition ${
                mode === 'text'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ClipboardPaste className="h-4 w-4" />
              알림톡·문자 붙여넣기
            </button>
          </div>

          {mode === 'image' ? (
            <div className="space-y-3">
              {/* Dropzone / File Picker */}
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const files = Array.from(e.dataTransfer.files || []);
                  if (files.length > 0) void runOcrOnFiles(files);
                }}
                onClick={() => !scanning && fileInputRef.current?.click()}
                className="cursor-pointer rounded-2xl border-2 border-dashed border-indigo-200 bg-indigo-50/40 px-4 py-6 text-center transition hover:border-indigo-400 hover:bg-indigo-50/70"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    const files = Array.from(e.target.files || []);
                    if (files.length > 0) void runOcrOnFiles(files);
                    e.target.value = '';
                  }}
                />
                <Camera className="mx-auto h-8 w-8 text-indigo-600" />
                <p className="mt-2 text-sm font-bold text-slate-900">
                  주문내역·배송조회 캡처 이미지를 선택하거나 끌어다 놓으세요
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  모바일 갤러리 여러 장 동시 선택 가능 · PC에서는 화면 캡처 후{' '}
                  <kbd className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700 ring-1 ring-slate-200">
                    Ctrl+V
                  </kbd>{' '}
                  바로 붙여넣기 지원
                </p>
                <p className="mt-1 text-[11px] text-indigo-600">
                  데일리샷 앱 → 마이페이지 → 주문내역 화면을 캡처해 올리면 완료/진행중 그대로 한 번에 저장됩니다
                </p>
                <a
                  href="https://dailyshot.co/"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="mt-2.5 inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-50"
                >
                  데일리샷 바로 열기 ↗
                </a>
              </div>

              {/* Uploaded Previews */}
              {previews.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {previews.map((p) => (
                    <div
                      key={p.id}
                      className="relative h-16 w-16 overflow-hidden rounded-xl border border-slate-200 bg-slate-100"
                    >
                      <img src={p.url} alt={p.name} className="h-full w-full object-cover" />
                      <span
                        className={`absolute inset-x-0 bottom-0 py-0.5 text-center text-[10px] font-bold text-white ${
                          p.status === 'done'
                            ? 'bg-emerald-600/90'
                            : p.status === 'scanning'
                              ? 'bg-indigo-600/90'
                              : p.status === 'error'
                                ? 'bg-red-600/90'
                                : 'bg-slate-700/80'
                        }`}
                      >
                        {p.status === 'done'
                          ? '완료'
                          : p.status === 'scanning'
                            ? '인식중'
                            : p.status === 'error'
                              ? '실패'
                              : '대기'}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Live OCR Progress */}
              {scanning && (
                <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-3.5">
                  <div className="flex items-center justify-between text-xs font-semibold text-indigo-900">
                    <span className="inline-flex items-center gap-1.5">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      {progressLabel || '이미지 분석 중...'}
                    </span>
                    <span className="font-mono">{progressPct}%</span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-indigo-100">
                    <div
                      className="h-full rounded-full bg-indigo-600 transition-all duration-300"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              <textarea
                rows={5}
                value={pasteInput}
                onChange={(e) => setPasteInput(e.target.value)}
                placeholder={`예시:\n[데일리샷] 글렌알라키 15년 700ml\nCJ대한통운 운송장번호 560891234567 수입신고수리\n\n[데일리샷] 히비키 하모니 700ml\n우체국택배 609412883210 배송완료`}
                className="w-full rounded-xl border border-slate-200 p-3 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
              <button
                type="button"
                onClick={handleAnalyzePastedText}
                disabled={!pasteInput.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" />
                텍스트에서 주문·진행상황 자동 추출
              </button>
            </div>
          )}

          {/* Status Notice */}
          {notice && (
            <div className="rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs font-medium text-blue-900">
              {notice}
            </div>
          )}

          {/* Extracted Orders Editable Checklist */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900">
                  추출된 배송 목록 ({drafts.length}건)
                </h3>
                {drafts.length > 0 && (
                  <>
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                      완료 {completedDraftCount}건
                    </span>
                    <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[11px] font-bold text-blue-700">
                      진행중 {inProgressDraftCount}건
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setDrafts((prev) => prev.map((d) => ({ ...d, selected: !allSelected })))
                      }
                      className="text-xs font-semibold text-indigo-600 hover:underline"
                    >
                      {allSelected ? '전체 해제' : '전체 선택'}
                    </button>
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={handleAddEmptyRow}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Plus className="h-3.5 w-3.5" />
                항목 추가
              </button>
            </div>

            {drafts.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-6 text-center text-xs text-slate-500">
                캡처 이미지를 올리거나 알림톡 텍스트를 붙여넣으면 여기에 인식된 주문 목록과 진행상황이 표시됩니다.
              </div>
            ) : (
              <div className="space-y-2.5">
                {drafts.map((item) => {
                  const stageMeta = STAGE_MAP[item.stage] || STAGE_MAP.overseas_shipping;
                  const isCompleted = item.stage === 'delivered';
                  return (
                    <div
                      key={item.tempId}
                      className={`rounded-xl border p-3 transition ${
                        !item.selected
                          ? 'border-slate-200 bg-slate-50 opacity-60'
                          : isCompleted
                            ? 'border-emerald-200 bg-emerald-50/35 shadow-xs'
                            : 'border-indigo-200 bg-white shadow-xs'
                      }`}
                    >
                      {/* Row status badge strip */}
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 pl-7">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {isCompleted ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                              <CheckCircle2 className="h-3 w-3" />
                              완료
                            </span>
                          ) : (
                            <span
                              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${stageMeta.badgeClass}`}
                            >
                              <span className={`h-1.5 w-1.5 rounded-full ${stageMeta.dotClass}`} />
                              {stageMeta.label}
                            </span>
                          )}
                          {item.capturedStatusText && (
                            <span className="text-[11px] text-slate-500">
                              캡처 인식: {item.capturedStatusText}
                            </span>
                          )}
                        </div>
                        <input
                          type="date"
                          value={(item.capturedDateIso || '').slice(0, 10)}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (!val) return;
                            const nextIso = `${val}T12:00:00.000Z`;
                            setDrafts((prev) =>
                              prev
                                .map((d) =>
                                  d.tempId === item.tempId
                                    ? { ...d, capturedDateIso: nextIso, blYear: val.slice(0, 4) }
                                    : d
                                )
                                .sort((a, b) =>
                                  (b.capturedDateIso || '').localeCompare(a.capturedDateIso || '')
                                )
                            );
                          }}
                          aria-label="주문 날짜 수정"
                          className="rounded-md border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-600 outline-none focus:border-indigo-500"
                        />
                      </div>

                      <div className="flex items-start gap-2.5">
                        <button
                          type="button"
                          onClick={() => updateDraft(item.tempId, { selected: !item.selected })}
                          aria-label="선택 토글"
                          className={`mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                            item.selected
                              ? isCompleted
                                ? 'border-emerald-600 bg-emerald-600 text-white'
                                : 'border-indigo-600 bg-indigo-600 text-white'
                              : 'border-slate-300 bg-white'
                          }`}
                        >
                          {item.selected && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                        </button>

                        <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-2">
                          <input
                            type="text"
                            maxLength={120}
                            value={item.title}
                            onChange={(e) => updateDraft(item.tempId, { title: e.target.value })}
                            placeholder="위스키명 / 상품명 (필수)"
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 outline-none focus:border-indigo-500 sm:col-span-2"
                          />
                          <input
                            type="text"
                            maxLength={64}
                            value={item.hblNo}
                            onChange={(e) =>
                              updateDraft(item.tempId, {
                                hblNo: e.target.value.replace(/\s+/g, ''),
                                domesticTrackingNo: /^\d{10,15}$/.test(
                                  e.target.value.replace(/\s+/g, '')
                                )
                                  ? e.target.value.replace(/\s+/g, '')
                                  : item.domesticTrackingNo,
                              })
                            }
                            placeholder="운송장 번호 (선택)"
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-800 outline-none focus:border-indigo-500"
                          />
                          <input
                            type="text"
                            maxLength={80}
                            value={item.store}
                            onChange={(e) => updateDraft(item.tempId, { store: e.target.value })}
                            placeholder="구매처 (데일리샷)"
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-indigo-500"
                          />
                          <select
                            value={item.carrierCode}
                            onChange={(e) =>
                              updateDraft(item.tempId, { carrierCode: e.target.value })
                            }
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 outline-none focus:border-indigo-500"
                          >
                            {CARRIERS.map((c) => (
                              <option key={c.code} value={c.code}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                          <select
                            value={item.stage}
                            onChange={(e) =>
                              updateDraft(item.tempId, {
                                stage: e.target.value as ShipmentStage,
                              })
                            }
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 outline-none focus:border-indigo-500"
                          >
                            {STAGES.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <button
                          type="button"
                          onClick={() => removeDraft(item.tempId)}
                          aria-label="항목 삭제"
                          className="rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Collapsible Raw OCR Text Inspector */}
          {rawText && (
            <div className="rounded-xl border border-slate-200 bg-slate-50">
              <button
                type="button"
                onClick={() => setShowRawText((v) => !v)}
                className="flex w-full items-center justify-between px-3.5 py-2.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
              >
                <span className="inline-flex items-center gap-1.5">
                  <FileText className="h-3.5 w-3.5" />
                  인식된 원문 텍스트 보기
                </span>
                {showRawText ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </button>
              {showRawText && (
                <pre className="max-h-40 overflow-y-auto whitespace-pre-wrap border-t border-slate-200 px-3.5 py-2.5 font-mono text-[11px] text-slate-600">
                  {rawText}
                </pre>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-3.5">
          <span className="text-xs text-slate-500">
            선택됨: <strong className="text-slate-900">{selectedItems.length}건</strong>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              닫기
            </button>
            <button
              type="button"
              disabled={saving || scanning || selectedItems.length === 0}
              onClick={() => void onSaveBatch(selectedItems)}
              className="rounded-xl bg-indigo-600 px-5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-50 sm:text-sm"
            >
              {saving
                ? '저장중...'
                : `${selectedItems.length}건 한번에 목록에 저장`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
