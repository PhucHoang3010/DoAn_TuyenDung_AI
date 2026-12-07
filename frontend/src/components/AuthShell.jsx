import { BadgeCheck } from "lucide-react";

const POINTS = [
  "Phân tích CV theo 5 tiêu chí, có căn cứ rõ ràng",
  "Gợi ý việc làm bằng AI ngữ nghĩa + kỹ năng",
  "Nhà tuyển dụng tự quản lý hồ sơ và tin tuyển dụng",
];

export default function AuthShell({ title, subtitle, children }) {
  return (
    <div className="container-page py-10 lg:py-14">
      <div className="mx-auto grid max-w-5xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-card lg:grid-cols-[1fr_1.1fr]">
        <div className="relative hidden overflow-hidden bg-gradient-to-br from-brand-700 to-brand-900 p-10 text-white lg:block">
          <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full border border-white/10" aria-hidden />
          <div className="absolute -bottom-28 -left-16 h-80 w-80 rounded-full border border-white/10" aria-hidden />
          <p className="relative text-sm font-semibold uppercase tracking-wider text-brand-200">TalentMatch AI</p>
          <h2 className="relative mt-4 text-3xl font-extrabold leading-tight">Hồ sơ tốt hơn, cơ hội phù hợp hơn.</h2>
          <ul className="relative mt-8 space-y-4">
            {POINTS.map((p) => (
              <li key={p} className="flex gap-3 text-sm text-brand-50/90">
                <BadgeCheck className="h-5 w-5 shrink-0 text-brand-200" aria-hidden />
                {p}
              </li>
            ))}
          </ul>
        </div>
        <div className="p-6 sm:p-10">
          <h1 className="text-2xl font-extrabold tracking-tight text-ink">{title}</h1>
          {subtitle && <p className="mt-1.5 text-sm text-ink-muted">{subtitle}</p>}
          <div className="mt-7">{children}</div>
        </div>
      </div>
    </div>
  );
}
