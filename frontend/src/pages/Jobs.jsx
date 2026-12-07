import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ChevronLeft, ChevronRight, Layers, MapPin, Search, SearchX, Wrench } from "lucide-react";
import JobCard from "../components/JobCard.jsx";
import { EmptyState, ErrorState, PageHeader } from "../components/ui.jsx";
import { useApi, useDocumentTitle } from "../lib/hooks.js";

const PAGE_SIZE = 12;

export default function Jobs() {
  useDocumentTitle("Việc làm");
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const location = params.get("location") ?? "";
  const skill = params.get("skill") ?? "";
  const industry = params.get("industry") ?? "";
  const page = Math.max(1, Number(params.get("page")) || 1);

  const [keyword, setKeyword] = useState(q);
  useEffect(() => setKeyword(q), [q]);

  const meta = useApi("/jobs/meta");
  const skills = useApi("/skills");
  const jobs = useApi("/jobs", { query: { q, location, skill, industry, page, page_size: PAGE_SIZE } });

  const update = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)));
    if (!("page" in changes)) next.delete("page");
    setParams(next);
  };

  const total = jobs.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const hasFilter = q || location || skill || industry;
  const industryName = meta.data?.industries.find((i) => i.code === industry)?.name;

  return (
    <div className="container-page py-10">
      <PageHeader
        title={industryName ? `Việc làm ${industryName}` : "Việc làm đang tuyển"}
        description="Khám phá tin tuyển dụng mới nhất từ nhiều ngành nghề. Đăng nhập và tải CV lên để xem mức độ phù hợp với từng vị trí."
      />

      {/* Bộ lọc: một hàng phía trên kết quả */}
      <form
        className="card mt-6 grid gap-2 p-2 md:grid-cols-2 lg:grid-cols-[1fr_210px_180px_180px_auto]"
        onSubmit={(e) => {
          e.preventDefault();
          update({ q: keyword.trim() });
        }}
        role="search"
      >
        <label className="flex items-center gap-2 px-3 md:col-span-2 lg:col-span-1">
          <Search className="h-[18px] w-[18px] shrink-0 text-slate-400" aria-hidden />
          <span className="sr-only">Từ khoá</span>
          <input
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="Vị trí, mô tả, công ty..."
            className="w-full border-0 bg-transparent py-2.5 text-sm outline-none focus:ring-0"
          />
        </label>
        <label className="flex items-center gap-2 rounded-xl bg-slate-50 px-3">
          <Layers className="h-[18px] w-[18px] shrink-0 text-slate-400" aria-hidden />
          <span className="sr-only">Ngành nghề</span>
          <select
            value={industry}
            onChange={(e) => update({ industry: e.target.value })}
            className="w-full border-0 bg-transparent py-2.5 text-sm text-ink-soft outline-none focus:ring-0"
          >
            <option value="">Mọi ngành nghề</option>
            {meta.data?.industries.map((i) => (
              <option key={i.code} value={i.code}>
                {i.name} ({i.count})
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 rounded-xl bg-slate-50 px-3">
          <MapPin className="h-[18px] w-[18px] shrink-0 text-slate-400" aria-hidden />
          <span className="sr-only">Địa điểm</span>
          <select
            value={location}
            onChange={(e) => update({ location: e.target.value })}
            className="w-full border-0 bg-transparent py-2.5 text-sm text-ink-soft outline-none focus:ring-0"
          >
            <option value="">Mọi địa điểm</option>
            {meta.data?.locations.map((l) => (
              <option key={l.location} value={l.location}>
                {l.location} ({l.count})
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 rounded-xl bg-slate-50 px-3">
          <Wrench className="h-[18px] w-[18px] shrink-0 text-slate-400" aria-hidden />
          <span className="sr-only">Kỹ năng</span>
          <select
            value={skill}
            onChange={(e) => update({ skill: e.target.value })}
            className="w-full border-0 bg-transparent py-2.5 text-sm text-ink-soft outline-none focus:ring-0"
          >
            <option value="">Mọi kỹ năng</option>
            {skills.data?.map((s) => (
              <option key={s.name} value={s.name}>
                {s.display_name}
              </option>
            ))}
          </select>
        </label>
        <button className="btn btn-primary">Tìm kiếm</button>
      </form>

      <div className="mt-6 flex items-center justify-between text-sm text-ink-muted">
        <p>
          {jobs.data ? (
            <>
              Tìm thấy <span className="font-semibold text-ink">{total}</span> việc làm
            </>
          ) : (
            "Đang tải..."
          )}
        </p>
        {hasFilter && (
          <button className="link text-sm" onClick={() => setParams(new URLSearchParams())}>
            Xoá bộ lọc
          </button>
        )}
      </div>

      <div className={`mt-4 transition-opacity ${jobs.loading && jobs.data ? "opacity-60" : ""}`}>
        {jobs.error ? (
          <ErrorState error={jobs.error} onRetry={jobs.reload} />
        ) : !jobs.data ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="card h-56 animate-pulse bg-slate-50" />
            ))}
          </div>
        ) : jobs.data.items.length === 0 ? (
          <EmptyState icon={SearchX} title="Không có việc làm phù hợp bộ lọc">
            Thử bỏ bớt điều kiện lọc hoặc dùng từ khoá khác.
          </EmptyState>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {jobs.data.items.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </div>
        )}
      </div>

      {pages > 1 && (
        <nav className="mt-8 flex items-center justify-center gap-2" aria-label="Phân trang">
          <button className="btn btn-secondary btn-sm" disabled={page <= 1} onClick={() => update({ page: String(page - 1) })}>
            <ChevronLeft className="h-4 w-4" /> Trước
          </button>
          <span className="px-3 text-sm text-ink-muted">
            Trang {page} / {pages}
          </span>
          <button className="btn btn-secondary btn-sm" disabled={page >= pages} onClick={() => update({ page: String(page + 1) })}>
            Sau <ChevronRight className="h-4 w-4" />
          </button>
        </nav>
      )}
    </div>
  );
}
