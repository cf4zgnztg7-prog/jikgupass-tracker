import { useMemo, useState } from 'react';
import { Calculator, X } from 'lucide-react';

interface TaxCalculatorModalProps {
  open: boolean;
  onClose: () => void;
}

type Currency = 'USD' | 'JPY' | 'KRW';

const DEFAULT_RATES: Record<Currency, number> = {
  USD: 1400,
  JPY: 9.2,
  KRW: 1,
};

export function TaxCalculatorModal({ open, onClose }: TaxCalculatorModalProps) {
  const [currency, setCurrency] = useState<Currency>('USD');
  const [itemPrice, setItemPrice] = useState('120');
  const [shippingFee, setShippingFee] = useState('25');
  const [exchangeRate, setExchangeRate] = useState(String(DEFAULT_RATES.USD));
  const [quantity, setQuantity] = useState('1');
  const [ftaZeroTariff, setFtaZeroTariff] = useState(false);

  const calc = useMemo(() => {
    const qty = Math.max(1, Math.min(20, Number(quantity) || 1));
    const price = Math.max(0, Number(itemPrice) || 0);
    const ship = Math.max(0, Number(shippingFee) || 0);
    const rate = currency === 'KRW' ? 1 : Math.max(0, Number(exchangeRate) || 0);

    const taxableKrw = Math.round((price * qty + ship) * rate);
    const tariffRate = ftaZeroTariff ? 0 : 0.2; // 위스키 기본 관세 20% (FTA 적용 시 0%)
    const tariff = Math.round(taxableKrw * tariffRate);
    const liquorTax = Math.round((taxableKrw + tariff) * 0.72); // 주세 72%
    const educationTax = Math.round(liquorTax * 0.3); // 교육세 (주세의 30%)
    const vat = Math.round((taxableKrw + tariff + liquorTax + educationTax) * 0.1); // 부가세 10%
    const totalTax = tariff + liquorTax + educationTax + vat;
    const grandTotal = taxableKrw + totalTax;
    const perBottle = Math.round(grandTotal / qty);

    return {
      qty,
      taxableKrw,
      tariff,
      liquorTax,
      educationTax,
      vat,
      totalTax,
      grandTotal,
      perBottle,
    };
  }, [currency, exchangeRate, ftaZeroTariff, itemPrice, quantity, shippingFee]);

  if (!open) return null;

  const fmt = (n: number) => `${n.toLocaleString('ko-KR')}원`;

  const handleCurrencyChange = (next: Currency) => {
    setCurrency(next);
    setExchangeRate(String(DEFAULT_RATES[next]));
    if (next === 'KRW') {
      setItemPrice('180000');
      setShippingFee('30000');
    } else if (next === 'JPY') {
      setItemPrice('15000');
      setShippingFee('3000');
    } else {
      setItemPrice('120');
      setShippingFee('25');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/55 p-0 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:rounded-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white px-5 py-4">
          <div className="flex items-center gap-2">
            <Calculator className="h-5 w-5 text-amber-600" />
            <h2 className="text-lg font-bold text-slate-900">위스키 관세·주세 예상 계산기</h2>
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

        <div className="space-y-4 p-5">
          {/* Currency Tabs */}
          <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1">
            {(['USD', 'JPY', 'KRW'] as Currency[]).map((cur) => (
              <button
                key={cur}
                type="button"
                onClick={() => handleCurrencyChange(cur)}
                className={`rounded-lg py-1.5 text-xs font-bold transition ${
                  currency === cur
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {cur === 'USD' ? 'USD ($)' : cur === 'JPY' ? 'JPY (¥)' : 'KRW (원)'}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                1병 가격 ({currency})
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={itemPrice}
                onChange={(e) => setItemPrice(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                해외 배송비 ({currency})
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={shippingFee}
                onChange={(e) => setShippingFee(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">병 수</label>
              <input
                type="number"
                min="1"
                max="20"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm outline-none focus:border-blue-500"
              />
            </div>
            {currency !== 'KRW' && (
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  적용 환율 (원/{currency})
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={exchangeRate}
                  onChange={(e) => setExchangeRate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm outline-none focus:border-blue-500"
                />
              </div>
            )}
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs">
            <div>
              <span className="font-bold text-slate-800">FTA 협정세율 적용 (관세 0%)</span>
              <p className="text-[11px] text-slate-500">
                영국/EU/미국산 등 원산지 증명 시 체크 (기본 관세 20% 제외)
              </p>
            </div>
            <input
              type="checkbox"
              checked={ftaZeroTariff}
              onChange={(e) => setFtaZeroTariff(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-600"
            />
          </label>

          {/* Breakdown */}
          <div className="space-y-2 rounded-2xl border border-amber-200 bg-amber-50/60 p-4 text-xs">
            <div className="flex justify-between text-slate-700">
              <span>과세가격 (상품가+배송비)</span>
              <span className="font-mono font-semibold">{fmt(calc.taxableKrw)}</span>
            </div>
            <div className="flex justify-between text-slate-700">
              <span>관세 ({ftaZeroTariff ? '0% FTA' : '20%'})</span>
              <span className="font-mono font-semibold">{fmt(calc.tariff)}</span>
            </div>
            <div className="flex justify-between text-slate-700">
              <span>주세 (72%)</span>
              <span className="font-mono font-semibold">{fmt(calc.liquorTax)}</span>
            </div>
            <div className="flex justify-between text-slate-700">
              <span>교육세 (주세의 30%)</span>
              <span className="font-mono font-semibold">{fmt(calc.educationTax)}</span>
            </div>
            <div className="flex justify-between text-slate-700">
              <span>부가가치세 (10%)</span>
              <span className="font-mono font-semibold">{fmt(calc.vat)}</span>
            </div>
            <div className="border-t border-amber-200 pt-2">
              <div className="flex justify-between text-sm font-bold text-amber-900">
                <span>예상 세금 합계</span>
                <span className="font-mono">{fmt(calc.totalTax)}</span>
              </div>
              <div className="mt-1 flex justify-between text-base font-extrabold text-slate-900">
                <span>총 예상 금액 ({calc.qty}병)</span>
                <span className="font-mono">{fmt(calc.grandTotal)}</span>
              </div>
              {calc.qty > 1 && (
                <div className="mt-0.5 flex justify-between text-[11px] font-semibold text-slate-600">
                  <span>1병당 예상 원가</span>
                  <span className="font-mono">{fmt(calc.perBottle)}</span>
                </div>
              )}
            </div>
          </div>

          <p className="text-[11px] leading-relaxed text-slate-500">
            ※ 참고용 간이 계산기입니다. 실제 세액은 관세청 주간 고시환율, 수수료, 원산지(FTA) 인정 여부, 과세기준 등에 따라 달라질 수 있습니다.
          </p>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-slate-900 px-5 py-2 text-xs font-bold text-white hover:bg-slate-800"
            >
              닫기
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
