import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  ExternalLink,
  Package,
  Pencil,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Truck,
} from 'lucide-react';
import {
  buildUnipassLookupUrl,
  evaluateCustomsAndHandover,
  formatRelativeTime,
  getCarrierInfo,
  getShipmentDisplayDate,
  getShipmentDurationLabel,
  STAGE_MAP,
  STAGES,
  type Shipment,
} from '../types';

interface ShipmentCardProps {
  shipment: Shipment;
  isRefreshing: boolean;
  liveTrackingEnabled?: boolean;
  selectMode?: boolean;
  selected?: boolean;
  onToggleSelect?: (id: string) => void;
  onRefresh: (shipment: Shipment) => void;
  onEdit: (shipment: Shipment) => void;
  onDelete: (shipment: Shipment) => void;
  onAcknowledgeUpdate: (shipment: Shipment) => void;
  onCopy: (label: string, value: string) => void;
}

export function ShipmentCard({
  shipment,
  isRefreshing,
  liveTrackingEnabled = true,
  selectMode = false,
  selected = false,
  onToggleSelect,
  onRefresh,
  onEdit,
  onDelete,
  onAcknowledgeUpdate,
  onCopy,
}: ShipmentCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [showFullCompleted, setShowFullCompleted] = useState(false);
  const [copiedField, setCopiedField] = useState<'hbl' | 'domestic' | null>(null);

  const stageMeta = STAGE_MAP[shipment.stage] || STAGE_MAP.ordered;
  const currentStepIdx = STAGES.findIndex((s) => s.id === shipment.stage);
  const carrier = getCarrierInfo(shipment.carrierCode);
  const effectiveDomesticNo = shipment.domesticTrackingNo || shipment.hblNo;
  const handover = evaluateCustomsAndHandover(shipment);
  const displayDate = getShipmentDisplayDate(shipment);
  const durationLabel = getShipmentDurationLabel(shipment);

  const handleCopy = (field: 'hbl' | 'domestic', label: string, value: string) => {
    if (!value) return;
    onCopy(label, value);
    setCopiedField(field);
    window.setTimeout(() => setCopiedField(null), 1600);
  };

  if (shipment.stage === 'delivered' && !showFullCompleted) {
    return (
      <article
        onClick={() => {
          if (selectMode && onToggleSelect) {
            onToggleSelect(shipment.id);
          } else {
            setShowFullCompleted(true);
          }
        }}
        className={`flex cursor-pointer items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2.5 shadow-xs transition hover:shadow-sm ${
          selectMode && selected
            ? 'border-red-400 bg-red-50/40 ring-2 ring-red-200'
            : 'border-emerald-200/80 bg-emerald-50/35 hover:bg-emerald-50/60'
        }`}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2">
          {selectMode && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleSelect?.(shipment.id);
              }}
              aria-label="삭제할 배송 선택"
              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border-2 transition ${
                selected
                  ? 'border-red-600 bg-red-600 text-white'
                  : 'border-slate-300 bg-white'
              }`}
            >
              {selected && <Check className="h-3 w-3 stroke-[3]" />}
            </button>
          )}
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
            <CheckCircle2 className="h-2.5 w-2.5" />
            완료
          </span>
          {displayDate && (
            <span className="hidden shrink-0 font-mono text-[11px] font-medium text-slate-500 sm:inline">
              {displayDate}
            </span>
          )}
          <h3 className="truncate text-sm font-semibold text-slate-800">{shipment.title}</h3>
          {durationLabel && (
            <span className="hidden shrink-0 rounded-md bg-white px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200 sm:inline">
              {durationLabel}
            </span>
          )}
          <span className="hidden shrink-0 text-[11px] text-slate-500 md:inline">
            {carrier.name}
          </span>
        </div>

        <div
          className="flex shrink-0 items-center gap-1"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => setShowFullCompleted(true)}
            aria-label="상세 카드 펼치기"
            className="inline-flex items-center gap-0.5 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-500 hover:bg-white hover:text-slate-800"
          >
            상세
            <ChevronDown className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(shipment)}
            aria-label="배송 삭제"
            className="rounded-lg border border-transparent p-1 text-slate-400 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </article>
    );
  }

  const handoverTheme =
    handover.level === 'handed_over'
      ? 'border-emerald-200 bg-emerald-50/75 text-emerald-900'
      : handover.level === 'cleared_waiting_courier'
        ? 'border-violet-200 bg-violet-50/75 text-violet-900'
        : handover.level === 'issue'
          ? 'border-red-200 bg-red-50/85 text-red-900'
          : 'border-amber-200 bg-amber-50/70 text-amber-950';

  return (
    <article
      onClick={() => {
        if (selectMode && onToggleSelect) {
          onToggleSelect(shipment.id);
        }
      }}
      className={`group rounded-2xl border bg-white shadow-sm transition-all duration-200 hover:shadow-md ${
        selectMode ? 'cursor-pointer' : ''
      } ${
        selectMode && selected
          ? 'border-red-400 bg-red-50/20 ring-2 ring-red-200'
          : handover.hasIssue
            ? 'border-red-300 ring-2 ring-red-100'
            : shipment.hasNewUpdate
              ? 'border-blue-300 ring-2 ring-blue-100'
              : 'border-slate-200/90'
      }`}
    >
      <div className="p-4 sm:p-5">
        {shipment.stage === 'delivered' && (
          <div className="mb-2 flex justify-end">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setShowFullCompleted(false);
              }}
              className="inline-flex items-center gap-0.5 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-200"
            >
              한 줄로 접기
              <ChevronUp className="h-3 w-3" />
            </button>
          </div>
        )}
        {/* Top Row: Selection Checkbox, Store, Update Badge, Actions */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            {selectMode && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleSelect?.(shipment.id);
                }}
                aria-label="삭제할 배송 선택"
                className={`mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition ${
                  selected
                    ? 'border-red-600 bg-red-600 text-white'
                    : 'border-slate-300 bg-white hover:border-red-400'
                }`}
              >
                {selected && <Check className="h-3.5 w-3.5 stroke-[3]" />}
              </button>
            )}
            <div className="min-w-0 flex-1">
              <div className="mb-1.5 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                  {shipment.store || '데일리샷'}
                </span>
                {displayDate && (
                  <span className="inline-flex items-center rounded-md bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200">
                    {displayDate}
                  </span>
                )}
                {durationLabel && (
                  <span className="inline-flex items-center rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700 ring-1 ring-blue-100">
                    {durationLabel}
                  </span>
                )}
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${stageMeta.badgeClass}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${stageMeta.dotClass}`} />
                  {stageMeta.label}
                </span>
                {shipment.stage === 'delivered' && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-bold text-white shadow-xs">
                    <CheckCircle2 className="h-3 w-3" />
                    완료
                  </span>
                )}
                {shipment.hasNewUpdate && shipment.stage !== 'delivered' && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onAcknowledgeUpdate(shipment);
                    }}
                    title="클릭하여 새 업데이트 배지 확인 처리"
                    className="inline-flex items-center gap-1 rounded-full bg-blue-600 px-2.5 py-0.5 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-700"
                  >
                    <Sparkles className="h-3 w-3" />
                    새 업데이트
                  </button>
                )}
              </div>

              <h3 className="truncate text-base font-bold text-slate-900 sm:text-lg">
                {shipment.title}
              </h3>

              {shipment.memo && (
                <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">{shipment.memo}</p>
              )}
            </div>
          </div>

          {/* Action Buttons */}
          <div
            className="flex items-center gap-1.5"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => onRefresh(shipment)}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 transition hover:bg-blue-100 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>{isRefreshing ? '조회중' : '새로고침'}</span>
            </button>
            <button
              type="button"
              onClick={() => onEdit(shipment)}
              aria-label="배송 정보 수정"
              className="rounded-xl border border-slate-200 p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
            >
              <Pencil className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(shipment)}
              aria-label="배송 삭제"
              className="rounded-lg border border-slate-200 p-1 text-slate-400 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Dedicated Customs Clearance -> Courier Handover Verification Strip */}
        <div className={`mt-3.5 rounded-xl border px-3.5 py-2.5 ${handoverTheme}`}>
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            <span className="inline-flex items-center gap-1">
              {handover.hasIssue ? (
                <AlertTriangle className="h-3.5 w-3.5 text-red-600" />
              ) : handover.customsCleared ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Clock className="h-3.5 w-3.5 text-amber-600" />
              )}
              ① {handover.customsLabel}
            </span>
            <ArrowRight className="h-3.5 w-3.5 opacity-50" />
            <span className="inline-flex items-center gap-1">
              {handover.handedOverToCourier ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Truck className="h-3.5 w-3.5 opacity-60" />
              )}
              ② {handover.courierLabel}
            </span>
          </div>
          <p className="mt-1 text-[11px] font-medium opacity-85">{handover.summaryText}</p>
        </div>

        {/* 7-Step Progress Bar */}
        <div className="mt-4">
          <div className="relative flex items-center justify-between">
            <div className="absolute left-0 right-0 top-2.5 h-1 rounded-full bg-slate-100" />
            <div
              className="absolute left-0 top-2.5 h-1 rounded-full bg-gradient-to-r from-blue-600 to-emerald-500 transition-all duration-500"
              style={{
                width: `${(Math.max(0, currentStepIdx) / (STAGES.length - 1)) * 100}%`,
              }}
            />
            {STAGES.map((step, idx) => {
              const done = idx <= currentStepIdx;
              const active = idx === currentStepIdx;
              return (
                <div key={step.id} className="relative z-10 flex flex-col items-center">
                  <div
                    className={`flex h-5 w-5 items-center justify-center rounded-full border-2 transition-all ${
                      active
                        ? 'border-blue-600 bg-white shadow-sm ring-4 ring-blue-100'
                        : done
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-slate-200 bg-white'
                    }`}
                  >
                    {done && !active && <Check className="h-3 w-3 stroke-[3]" />}
                    {active && <span className="h-2 w-2 rounded-full bg-blue-600" />}
                  </div>
                  <span
                    className={`mt-1.5 text-[10px] font-medium sm:text-[11px] ${
                      active
                        ? 'font-bold text-blue-700'
                        : done
                          ? 'text-slate-700'
                          : 'text-slate-400'
                    }`}
                  >
                    {step.shortLabel}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Status Summary Grid: Customs + Domestic Delivery */}
        <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
          {/* Customs Box */}
          <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-900">
                <ShieldCheck className="h-4 w-4 text-indigo-600" />
                <span>
                  {shipment.stage === 'delivered' || shipment.stage === 'domestic_shipping'
                    ? '통관 완료 기록'
                    : liveTrackingEnabled
                      ? '실시간 통관 추적'
                      : '통관 정보 (직접 조회)'}
                </span>
                {liveTrackingEnabled &&
                  shipment.stage !== 'delivered' &&
                  shipment.stage !== 'domestic_shipping' && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                      실시간
                    </span>
                  )}
              </div>
            </div>
            <p className="mt-1.5 text-sm font-semibold text-slate-800">
              {shipment.customsStatusText || '통관 정보 대기중'}
            </p>
            <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span>{shipment.customsLocation || '세관 정보 없음'}</span>
              {shipment.hblNo && (
                <button
                  type="button"
                  onClick={() => handleCopy('hbl', '운송장(HBL) 번호', shipment.hblNo)}
                  className="inline-flex items-center gap-1 rounded bg-white px-1.5 py-0.5 font-mono text-[11px] text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100"
                >
                  {shipment.hblNo}
                  {copiedField === 'hbl' ? (
                    <Check className="h-3 w-3 text-emerald-600" />
                  ) : (
                    <Copy className="h-3 w-3 text-slate-400" />
                  )}
                </button>
              )}
            </div>
            {shipment.hblNo && (
              <a
                href={buildUnipassLookupUrl(shipment.hblNo)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  onCopy('관세청 조회용 운송장 (열린 창에 붙여넣기)', shipment.hblNo);
                }}
                title="클릭 시 운송장 번호 자동 복사 후 관세청 페이지 열기"
                className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-indigo-700"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                관세청 통관조회 (번호 자동복사)
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>

          {/* Domestic Delivery Box */}
          <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-blue-900">
                <Truck className="h-4 w-4 text-blue-600" />
                <span>국내 택배 ({carrier.name})</span>
              </div>
            </div>
            <p className="mt-1.5 text-sm font-semibold text-slate-800">
              {shipment.deliveryStatusText || '국내 택배 인계 대기중'}
            </p>
            <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span>마지막 확인: {formatRelativeTime(shipment.lastCheckedAt)}</span>
              {effectiveDomesticNo && (
                <button
                  type="button"
                  onClick={() =>
                    handleCopy('domestic', '국내 운송장 번호', effectiveDomesticNo)
                  }
                  className="inline-flex items-center gap-1 rounded bg-white px-1.5 py-0.5 font-mono text-[11px] text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100"
                >
                  {effectiveDomesticNo}
                  {copiedField === 'domestic' ? (
                    <Check className="h-3 w-3 text-emerald-600" />
                  ) : (
                    <Copy className="h-3 w-3 text-slate-400" />
                  )}
                </button>
              )}
            </div>
            {effectiveDomesticNo && (
              <a
                href={carrier.buildUrl(effectiveDomesticNo)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  onCopy(`${carrier.name} 송장번호`, effectiveDomesticNo);
                }}
                title={`${carrier.name} 공식 배송조회 바로 열기`}
                className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-blue-700"
              >
                <Truck className="h-3.5 w-3.5" />
                {carrier.name} 배송조회 바로 열기
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </div>

        {/* Timeline Toggle */}
        <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
          >
            <Package className="h-3.5 w-3.5 text-slate-400" />
            <span>상세 통관·배송 이력 ({shipment.timeline.length}건)</span>
            {expanded ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>
          <span className="font-mono text-[11px] text-slate-400">
            {getShipmentDisplayDate(shipment) ||
              `${shipment.blYear || new Date().getFullYear()}년`}
          </span>
        </div>

        {/* Expandable Timeline */}
        {expanded && (
          <div className="mt-3 space-y-2.5 rounded-xl bg-slate-50 p-3.5">
            {shipment.timeline.length === 0 ? (
              <p className="text-center text-xs text-slate-500">
                아직 기록된 상세 이력이 없습니다. 새로고침 버튼을 눌러 최신 통관·배송 내역을 불러오세요.
              </p>
            ) : (
              <ol className="relative space-y-3 border-l-2 border-slate-200 pl-4">
                {shipment.timeline.map((evt, index) => (
                  <li key={`${evt.time}-${index}`} className="relative">
                    <span
                      className={`absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-slate-50 ${
                        index === 0
                          ? 'bg-blue-600'
                          : evt.source === 'customs'
                            ? 'bg-indigo-400'
                            : evt.source === 'delivery'
                              ? 'bg-emerald-400'
                              : 'bg-slate-400'
                      }`}
                    />
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                          evt.source === 'customs'
                            ? 'bg-indigo-100 text-indigo-700'
                            : evt.source === 'delivery'
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {evt.source === 'customs'
                          ? '관세청 통관'
                          : evt.source === 'delivery'
                            ? '국내 택배'
                            : '직접 기록'}
                      </span>
                      <span className="text-xs font-semibold text-slate-800">{evt.status}</span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                      <span>{evt.location || '위치 미상'}</span>
                      <span>·</span>
                      <span className="font-mono">{evt.time}</span>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
