import { useState } from "react";
import { BarChart3, Table2 } from "lucide-react";

// Biểu đồ cột 1 chuỗi theo ngày. Theo quy ước trực quan hoá dữ liệu:
// 1 màu duy nhất, cột <= 24px, bo 4px ở đầu dữ liệu, lưới mảnh, tooltip khi hover/focus,
// nhãn trực tiếp chỉ ở giá trị lớn nhất, và luôn có chế độ xem dạng bảng.
const PLOT_HEIGHT = 160;

function niceMax(value) {
  if (value <= 4) return 4;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 2.5, 5, 10].find((s) => s * magnitude >= value / 2) * magnitude;
  return Math.ceil(value / step) * step;
}

const shortDate = (iso) => {
  const [, m, d] = iso.split("-");
  return `${d}/${m}`;
};

export default function ColumnChart({ title, data, valueLabel }) {
  const [hovered, setHovered] = useState(null);
  const [asTable, setAsTable] = useState(false);
  const max = Math.max(0, ...data.map((d) => d.value));
  const top = niceMax(max);
  const maxIndex = max > 0 ? data.findIndex((d) => d.value === max) : -1;
  const total = data.reduce((s, d) => s + d.value, 0);
  const n = data.length;

  return (
    <div className="card p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-bold text-ink">{title}</h3>
          <p className="text-xs text-ink-muted">
            14 ngày gần nhất · tổng <span className="font-semibold text-ink-soft">{total}</span>
          </p>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={() => setAsTable((v) => !v)} aria-pressed={asTable}>
          {asTable ? <BarChart3 className="h-4 w-4" /> : <Table2 className="h-4 w-4" />}
          {asTable ? "Biểu đồ" : "Bảng"}
        </button>
      </div>

      {asTable ? (
        <div className="mt-4 max-h-[220px] overflow-y-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-ink-muted">
              <tr>
                <th className="py-1.5 font-semibold">Ngày</th>
                <th className="py-1.5 text-right font-semibold">{valueLabel}</th>
              </tr>
            </thead>
            <tbody className="tabular divide-y divide-slate-100">
              {data.map((d) => (
                <tr key={d.day}>
                  <td className="py-1.5 text-ink-soft">{shortDate(d.day)}</td>
                  <td className="py-1.5 text-right font-semibold text-ink">{d.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="mt-4 flex gap-2">
          {/* Trục Y: chỉ 0, giữa, đỉnh — số làm tròn */}
          <div className="tabular relative w-7 shrink-0 text-right text-[11px] text-slate-400" style={{ height: PLOT_HEIGHT }}>
            {[top, top / 2, 0].map((tick, i) => (
              <span key={tick} className="absolute right-0 -translate-y-1/2" style={{ top: `${(i * PLOT_HEIGHT) / 2}px` }}>
                {Number.isInteger(tick) ? tick : tick.toFixed(1)}
              </span>
            ))}
          </div>
          <div className="min-w-0 flex-1">
            <div className="relative" style={{ height: PLOT_HEIGHT }}>
              {[0, 0.5, 1].map((f) => (
                <div key={f} className={`absolute inset-x-0 h-px ${f === 1 ? "bg-slate-300" : "bg-slate-200/70"}`} style={{ top: `${f * 100}%` }} aria-hidden />
              ))}
              <div className="absolute inset-0 flex" role="list" aria-label={title}>
                {data.map((d, i) => {
                  const height = top ? (d.value / top) * PLOT_HEIGHT : 0;
                  const active = hovered === i;
                  return (
                    <div
                      key={d.day}
                      role="listitem"
                      tabIndex={0}
                      aria-label={`${shortDate(d.day)}: ${d.value} ${valueLabel.toLowerCase()}`}
                      className="group relative flex flex-1 cursor-default items-end justify-center outline-none"
                      onPointerEnter={() => setHovered(i)}
                      onPointerLeave={() => setHovered(null)}
                      onFocus={() => setHovered(i)}
                      onBlur={() => setHovered(null)}
                    >
                      {active && <div className="absolute inset-y-0 inset-x-[2px] rounded-md bg-slate-100/80" aria-hidden />}
                      <div
                        className={`relative w-[70%] max-w-[24px] rounded-t-[4px] transition-colors ${active ? "bg-brand-500" : "bg-brand-600"}`}
                        style={{ height: d.value > 0 ? Math.max(height, 2) : 0 }}
                      />
                      {i === maxIndex && !active && (
                        <span className="absolute text-[11px] font-semibold text-ink-soft" style={{ bottom: height + 4 }}>
                          {d.value}
                        </span>
                      )}
                      {active && (
                        <div
                          className={`pointer-events-none absolute z-10 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-left shadow-lift ${
                            i > n / 2 ? "right-1/2" : "left-1/2"
                          }`}
                          style={{ bottom: Math.min(height + 8, PLOT_HEIGHT - 40) }}
                        >
                          <p className="text-sm font-bold text-ink">{d.value}</p>
                          <p className="text-[11px] text-ink-muted">
                            {valueLabel} · {shortDate(d.day)}
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
            {/* Trục X: nhãn thưa để không chồng lên nhau */}
            <div className="tabular mt-1.5 flex text-[11px] text-slate-400">
              {data.map((d, i) => {
                const fromEnd = n - 1 - i;
                return (
                  <span
                    key={d.day}
                    className={`flex-1 text-center ${fromEnd % 2 === 0 ? (fromEnd % 4 === 0 ? "" : "invisible sm:visible") : "invisible"}`}
                  >
                    {shortDate(d.day)}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
