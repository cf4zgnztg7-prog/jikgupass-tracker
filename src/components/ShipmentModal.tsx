import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  CARRIERS,
  getShipmentDisplayDate,
  STAGES,
  STORE_PRESETS,
  type Shipment,
  type ShipmentStage,
} from '../types';

export interface ShipmentFormValues {
  title: string;
  store: string;
  hblNo: string;
  blYear: string;
  carrierCode: string;
  domesticTrackingNo: string;
  stage: ShipmentStage;
  itemDate: string;
  customsStatusText: string;
  customsLocation: string;
  deliveryStatusText: string;
  memo: string;
}

interface ShipmentModalProps {
  open: boolean;
  editing: Shipment | null;
  saving: boolean;
  onClose: () => void;
  onSubmit: (values: ShipmentFormValues) => Promise<void>;
}

const currentYear = String(new Date().getFullYear());
const todayYmd = () => new Date().toISOString().slice(0, 10);

export function ShipmentModal({
  open,
  editing,
  saving,
  onClose,
  onSubmit,
}: ShipmentModalProps) {
  const [title, setTitle] = useState('');
  const [store, setStore] = useState('데일리샷');
  const [hblNo, setHblNo] = useState('');
  const [blYear, setBlYear] = useState(currentYear);
  const [carrierCode, setCarrierCode] = useState('cj');
  const [domesticTrackingNo, setDomesticTrackingNo] = useState('');
  const [stage, setStage] = useState<ShipmentStage>('overseas_shipping');
  const [itemDate, setItemDate] = useState(todayYmd());
  const [customsStatusText, setCustomsStatusText] = useState('');
  const [customsLocation, setCustomsLocation] = useState('');
  const [deliveryStatusText, setDeliveryStatusText] = useState('');
  const [memo, setMemo] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setTitle(editing.title);
      setStore(editing.store || '데일리샷');
      setHblNo(editing.hblNo || '');
      setBlYear(editing.blYear || currentYear);
      setCarrierCode(editing.carrierCode || 'cj');
      setDomesticTrackingNo(editing.domesticTrackingNo || '');
      setStage(editing.stage);
      setItemDate(getShipmentDisplayDate(editing) || todayYmd());
      setCustomsStatusText(editing.customsStatusText || '');
      setCustomsLocation(editing.customsLocation || '');
      setDeliveryStatusText(editing.deliveryStatusText || '');
      setMemo(editing.memo || '');
    } else {
      setTitle('');
      setStore('데일리샷');
      setHblNo('');
      setBlYear(currentYear);
      setCarrierCode('cj');
      setDomesticTrackingNo('');
      setStage('overseas_shipping');
      setItemDate(todayYmd());
      setCustomsStatusText('');
      setCustomsLocation('');
      setDeliveryStatusText('');
      setMemo('');
    }
  }, [open, editing]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await onSubmit({
      title: title.trim().slice(0, 120),
      store: store.trim().slice(0, 80),
      hblNo: hblNo.replace(/\s+/g, '').slice(0, 64),
      blYear: /^\d{4}$/.test(blYear.trim()) ? blYear.trim() : currentYear,
      carrierCode,
      domesticTrackingNo: domesticTrackingNo.replace(/\s+/g, '').slice(0, 64),
      stage,
      itemDate: /^\d{4}-\d{2}-\d{2}$/.test(itemDate) ? itemDate : todayYmd(),
      customsStatusText: customsStatusText.trim().slice(0, 200),
      customsLocation: customsLocation.trim().slice(0, 120),
      deliveryStatusText: deliveryStatusText.trim().slice(0, 200),
      memo: memo.trim().slice(0, 500),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:rounded-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white px-5 py-4">
          <h2 className="text-lg font-bold text-slate-900">
            {editing ? '해외배송 정보 수정' : '새 해외배송 등록'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              위스키명 / 상품명 <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="예: 글렌알라키 15년 700ml, 와일드터키 레어브리드 등"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700">구매처</label>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {STORE_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setStore(preset)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                    store === preset
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
            <input
              type="text"
              maxLength={80}
              value={store}
              onChange={(e) => setStore(e.target.value)}
              placeholder="직접 입력 가능"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="mb-1 block text-xs font-bold text-slate-700">
                운송장 번호 (관세청 통관조회용)
              </label>
              <input
                type="text"
                maxLength={64}
                value={hblNo}
                onChange={(e) => setHblNo(e.target.value)}
                placeholder="예: 560891234567"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 font-mono text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">입항연도</label>
              <input
                type="text"
                maxLength={4}
                pattern="\d{4}"
                value={blYear}
                onChange={(e) => setBlYear(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder={currentYear}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 font-mono text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">국내 택배사</label>
              <select
                value={carrierCode}
                onChange={(e) => setCarrierCode(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              >
                {CARRIERS.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                국내 송장번호 (HBL과 동일하면 비워두세요)
              </label>
              <input
                type="text"
                maxLength={64}
                value={domesticTrackingNo}
                onChange={(e) => setDomesticTrackingNo(e.target.value)}
                placeholder="비우면 HBL 번호 자동 사용"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 font-mono text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">현재 진행 단계</label>
              <select
                value={stage}
                onChange={(e) => setStage(e.target.value as ShipmentStage)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              >
                {STAGES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                주문/기준 날짜 (최신순 정렬)
              </label>
              <input
                type="date"
                value={itemDate}
                onChange={(e) => setItemDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                최근 통관 상태 (선택)
              </label>
              <input
                type="text"
                maxLength={200}
                value={customsStatusText}
                onChange={(e) => setCustomsStatusText(e.target.value)}
                placeholder="예: 통관목록접수"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                세관 / 장치장 (선택)
              </label>
              <input
                type="text"
                maxLength={120}
                value={customsLocation}
                onChange={(e) => setCustomsLocation(e.target.value)}
                placeholder="예: 인천공항 특송물류센터"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">메모 (선택)</label>
            <textarea
              rows={2}
              maxLength={500}
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
              placeholder="관부가세, 통관고유부호 확인, 예상 도착일 등"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={saving || !title.trim()}
              className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60"
            >
              {saving ? '저장중...' : editing ? '수정 저장' : '배송 등록'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
