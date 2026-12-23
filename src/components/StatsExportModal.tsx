import { useMemo } from 'react';
import { BarChart3, Download, FileJson, X } from 'lucide-react';
import {
  getCarrierInfo,
  getShipmentDisplayDate,
  STAGE_MAP,
  type Shipment,
} from '../types';

interface StatsExportModalProps {
  open: boolean;
  shipments: Shipment[];
  purchasePrices: Record<string, number>;
  onPriceChange: (shipmentId: string, priceKrw: number) => void;
  onClose: () => void;
}

function escapeCsv(val: string | number): string {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function StatsExportModal({
  open,
  shipments,
  purchasePrices,
  onPriceChange,
  onClose,
}: StatsExportModalProps) {
  const stats = useMemo(() => {
    const now = new Date();
    const currentYear = String(now.getFullYear());
    const currentMonth = `${currentYear}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    let monthCount = 0;
    let yearCount = 0;
    let deliveredCount = 0;
    let monthSpend = 0;
    let yearSpend = 0;
    let totalSpend = 0;

    shipments.forEach((s) => {
      const ymd = getShipmentDisplayDate(s);
      const price = Number(purchasePrices[s.id] || 0);
      totalSpend += price;
      if (s.stage === 'delivered') deliveredCount++;
      if (ymd.startsWith(currentYear)) {
        yearCount++;
        yearSpend += price;
      }
      if (ymd.startsWith(currentMonth)) {
        monthCount++;
        monthSpend += price;
      }
    });

    return {
      currentYear,
      currentMonth,
      totalCount: shipments.length,
      monthCount,
      yearCount,
      deliveredCount,
      monthSpend,
      yearSpend,
      totalSpend,
    };
  }, [purchasePrices, shipments]);

  if (!open) return null;

  const handleExportCsv = () => {
    const headers = [
      '날짜',
      '구매처',
      '상품명',
      '진행단계',
      '운송장번호',
      '택배사',
      '통관상태',
      '배송상태',
      '구매금액(원)',
      '메모',
    ];
    const rows = shipments.map((s) => [
      getShipmentDisplayDate(s),
      s.store,
      s.title,
      STAGE_MAP[s.stage]?.label || s.stage,
      s.hblNo,
      getCarrierInfo(s.carrierCode).name,
      s.customsStatusText,
      s.deliveryStatusText,
      purchasePrices[s.id] || '',
      s.memo,
    ]);
    const csvContent =
      '\uFEFF' +
      [headers, ...rows].map((row) => row.map(escapeCsv).join(',')).join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jikgupass_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      shipments: shipments.map((s) => ({
        ...s,
        purchasePriceKrw: purchasePrices[s.id] || 0,
      })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jikgupass_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const fmt = (n: number) => `${n.toLocaleString('ko-KR')}원`;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/55 p-0 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-blue-600" />
            <h2 className="text-base font-bold text-slate-900 sm:text-lg">
              직구 기록 통계 · 엑셀(CSV) 백업
            </h2>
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

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {/* Summary KPI Grid */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-[11px] font-semibold text-slate-500">이번 달 ({stats.currentMonth})</p>
              <p className="mt-1 text-lg font-extrabold text-slate-900">{stats.monthCount}건</p>
              <p className="mt-0.5 font-mono text-[11px] font-semibold text-blue-600">
                {fmt(stats.monthSpend)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-[11px] font-semibold text-slate-500">{stats.currentYear}년 누적</p>
              <p className="mt-1 text-lg font-extrabold text-slate-900">{stats.yearCount}건</p>
              <p className="mt-0.5 font-mono text-[11px] font-semibold text-indigo-600">
                {fmt(stats.yearSpend)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-[11px] font-semibold text-slate-500">전체 완료</p>
              <p className="mt-1 text-lg font-extrabold text-emerald-700">
                {stats.deliveredCount} / {stats.totalCount}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">수령·배송 완료</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-[11px] font-semibold text-slate-500">총 입력 금액</p>
              <p className="mt-1 font-mono text-base font-extrabold text-slate-900">
                {fmt(stats.totalSpend)}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">기기 내 자동 저장</p>
            </div>
          </div>

          {/* Export Buttons */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={shipments.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              엑셀용 CSV 다운로드
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              disabled={shipments.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              <FileJson className="h-3.5 w-3.5" />
              JSON 백업 저장
            </button>
          </div>

          {/* Per-item price memo list */}
          <div>
            <h3 className="mb-2 text-xs font-bold text-slate-700">
              항목별 구매 금액 기록 (선택 입력 · 원화 기준, 통계에 즉시 반영)
            </h3>
            {shipments.length === 0 ? (
              <p className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-6 text-center text-xs text-slate-500">
                등록된 배송 목록이 없습니다.
              </p>
            ) : (
              <div className="space-y-2">
                {shipments.map((s) => (
                  <div
                    key={s.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[11px] text-slate-400">
                          {getShipmentDisplayDate(s)}
                        </span>
                        <span className="truncate font-semibold text-slate-800">{s.title}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min="0"
                        step="1000"
                        placeholder="금액(원)"
                        value={purchasePrices[s.id] || ''}
                        onChange={(e) => {
                          const v = Math.max(0, Number(e.target.value) || 0);
                          onPriceChange(s.id, v);
                        }}
                        className="w-28 rounded-lg border border-slate-200 px-2.5 py-1 text-right font-mono text-xs outline-none focus:border-blue-500"
                      />
                      <span className="text-[11px] text-slate-500">원</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
