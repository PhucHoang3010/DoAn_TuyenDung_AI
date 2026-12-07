import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Plus, Search, Send, Sparkles, X } from "lucide-react";
import { Alert, ErrorState, Field, PageHeader, PageLoader, Spinner } from "../../components/ui.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { api } from "../../lib/api.js";
import { EMPLOYMENT_TYPES } from "../../lib/format.js";
import { useApi, useDocumentTitle } from "../../lib/hooks.js";

const CATEGORY_LABELS = {
  frontend: "Frontend",
  backend: "Backend",
  database: "Cơ sở dữ liệu",
  devops: "DevOps",
  ai: "AI / Machine Learning",
  data: "Dữ liệu",
  tool: "Công cụ",
  marketing: "Marketing",
  sales: "Kinh doanh – Bán hàng",
  "customer-service": "Chăm sóc khách hàng",
  finance: "Kế toán – Tài chính",
  hr: "Nhân sự",
  design: "Thiết kế",
  logistics: "Logistics – Xuất nhập khẩu",
  engineering: "Sản xuất – Kỹ thuật",
  education: "Giáo dục",
  healthcare: "Y tế – Dược",
  hospitality: "Nhà hàng – Khách sạn",
  office: "Tin học văn phòng",
  legal: "Pháp lý",
  "soft-skill": "Kỹ năng mềm",
  language: "Ngoại ngữ",
};

// Nhóm kỹ năng nên hiện trước theo ngành của tin (các nhóm còn lại vẫn chọn được)
const INDUSTRY_CATEGORIES = {
  it: ["backend", "frontend", "database", "devops", "ai", "data", "tool"],
  marketing: ["marketing", "design", "data"],
  sales: ["sales", "customer-service", "marketing"],
  finance: ["finance", "office", "data"],
  hr: ["hr", "office"],
  "customer-service": ["customer-service", "sales"],
  design: ["design", "marketing"],
  logistics: ["logistics", "office"],
  manufacturing: ["engineering", "logistics"],
  education: ["education"],
  healthcare: ["healthcare"],
  hospitality: ["hospitality", "customer-service"],
};

const EMPTY = { industry_code: "", title: "", description: "", location: "", employment_type: "Toàn thời gian", salary_min: "", salary_max: "" };
const toMillions = (v) => (v == null ? "" : String(v / 1_000_000));
const fromMillions = (v) => (v === "" ? null : Math.round(Number(v) * 1_000_000));

function SkillPicker({ catalog, selected, setSelected, description, industry }) {
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [suggesting, setSuggesting] = useState(false);
  const byName = useMemo(() => new Map(catalog.map((s) => [s.name, s])), [catalog]);

  const available = catalog.filter(
    (s) =>
      !selected.has(s.name) &&
      (!query || s.display_name.toLowerCase().includes(query.toLowerCase()) || s.name.includes(query.toLowerCase()))
  );
  const groups = available.reduce((acc, s) => {
    (acc[s.category] ??= []).push(s);
    return acc;
  }, {});
  const preferred = INDUSTRY_CATEGORIES[industry] ?? [];
  const rank = (category) => {
    const i = preferred.indexOf(category);
    return i === -1 ? preferred.length : i;
  };
  const orderedGroups = Object.entries(groups).sort(([a], [b]) => rank(a) - rank(b));

  const add = (name) => setSelected((m) => new Map(m).set(name, true));
  const toggle = (name) => setSelected((m) => new Map(m).set(name, !m.get(name)));
  const remove = (name) =>
    setSelected((m) => {
      const next = new Map(m);
      next.delete(name);
      return next;
    });

  async function suggest() {
    if (description.trim().length < 20) {
      toast.info("Hãy viết mô tả công việc trước, hệ thống sẽ gợi ý kỹ năng từ mô tả.");
      return;
    }
    setSuggesting(true);
    try {
      const { skills } = await api("/skills/suggest", { method: "POST", body: { text: description } });
      const fresh = skills.filter((s) => !selected.has(s.name));
      setSelected((m) => {
        const next = new Map(m);
        fresh.forEach((s) => next.set(s.name, true));
        return next;
      });
      toast.success(fresh.length ? `Đã thêm ${fresh.length} kỹ năng từ mô tả` : "Không tìm thấy kỹ năng mới trong mô tả");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSuggesting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-ink-muted">Bấm vào kỹ năng đã chọn để đổi giữa “Bắt buộc” và “Ưu tiên”.</p>
        <button type="button" onClick={suggest} className="btn btn-secondary btn-sm" disabled={suggesting}>
          {suggesting ? <Spinner className="h-4 w-4" /> : <Sparkles className="h-4 w-4 text-brand-600" />} Gợi ý từ mô tả
        </button>
      </div>

      <div className="min-h-[56px] rounded-xl border border-slate-200 bg-slate-50/60 p-3">
        {selected.size === 0 ? (
          <p className="py-1.5 text-sm text-ink-muted">Chưa chọn kỹ năng nào.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {[...selected.entries()].map(([name, required]) => (
              <span
                key={name}
                className={`inline-flex items-center overflow-hidden rounded-lg border text-xs font-semibold ${
                  required ? "border-brand-200 bg-brand-50 text-brand-800" : "border-slate-200 bg-white text-ink-soft"
                }`}
              >
                <button type="button" onClick={() => toggle(name)} className="px-2.5 py-1.5 hover:underline" title="Đổi Bắt buộc / Ưu tiên">
                  {byName.get(name)?.display_name ?? name}
                  <span className="ml-1.5 font-medium opacity-70">· {required ? "Bắt buộc" : "Ưu tiên"}</span>
                </button>
                <button type="button" onClick={() => remove(name)} className="border-l border-black/5 px-1.5 py-1.5 opacity-60 hover:opacity-100" aria-label={`Bỏ ${name}`}>
                  <X className="h-3.5 w-3.5" />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      <div>
        <label className="relative block">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
          <span className="sr-only">Tìm kỹ năng</span>
          <input className="input pl-9" placeholder="Tìm kỹ năng trong danh mục..." value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <div className="mt-3 max-h-64 space-y-3 overflow-y-auto pr-1">
          {orderedGroups.map(([category, skills]) => (
            <div key={category}>
              <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-ink-muted">{CATEGORY_LABELS[category] ?? category}</p>
              <div className="flex flex-wrap gap-1.5">
                {skills.map((s) => (
                  <button
                    type="button"
                    key={s.name}
                    onClick={() => add(s.name)}
                    className="chip border-slate-200 bg-white text-ink-soft hover:border-brand-300 hover:text-brand-700"
                  >
                    <Plus className="h-3 w-3" aria-hidden /> {s.display_name}
                  </button>
                ))}
              </div>
            </div>
          ))}
          {available.length === 0 && <p className="text-sm text-ink-muted">Không còn kỹ năng phù hợp.</p>}
        </div>
      </div>
    </div>
  );
}

export default function JobForm() {
  const { id } = useParams();
  const editing = Boolean(id);
  useDocumentTitle(editing ? "Sửa tin tuyển dụng" : "Đăng tin tuyển dụng");
  const navigate = useNavigate();
  const toast = useToast();
  const catalog = useApi("/skills");
  const meta = useApi("/jobs/meta");
  const existing = useApi(editing ? `/recruiter/jobs/${id}` : null, { enabled: editing });

  const [form, setForm] = useState(EMPTY);
  const [selected, setSelected] = useState(new Map());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const job = existing.data;
    if (!job) return;
    setForm({
      industry_code: job.industry_code ?? "",
      title: job.title,
      description: job.description,
      location: job.location ?? "",
      employment_type: job.employment_type ?? "",
      salary_min: toMillions(job.salary_min),
      salary_max: toMillions(job.salary_max),
    });
    setSelected(new Map(job.skills.map((s) => [s.name, s.is_required])));
  }, [existing.data]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    const skills = [...selected.entries()];
    const body = {
      ...form,
      salary_min: fromMillions(form.salary_min),
      salary_max: fromMillions(form.salary_max),
      required_skills: skills.filter(([, r]) => r).map(([n]) => n),
      optional_skills: skills.filter(([, r]) => !r).map(([n]) => n),
    };
    try {
      const job = await api(editing ? `/recruiter/jobs/${id}` : "/recruiter/jobs", { method: editing ? "PUT" : "POST", body });
      toast.success(editing ? "Đã cập nhật tin và hiển thị công khai" : "Đã đăng tin, ứng viên có thể xem ngay");
      if (job.moderation_flags?.length) toast.info("Tin có nội dung cần rà soát — hãy kiểm tra cảnh báo trong trang tin.");
      navigate(`/recruiter/jobs/${job.id}`);
    } catch (err) {
      setError(err.message);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setSaving(false);
    }
  }

  if (editing && existing.loading && !existing.data) return <PageLoader />;
  if (existing.error)
    return (
      <div className="container-page py-10">
        <ErrorState error={existing.error} />
      </div>
    );

  return (
    <div className="container-page max-w-4xl py-8">
      <Link to="/recruiter" className="inline-flex items-center gap-1 text-sm font-medium text-ink-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Tin tuyển dụng
      </Link>
      <div className="mt-4">
        <PageHeader
          title={editing ? "Sửa tin tuyển dụng" : "Đăng tin tuyển dụng"}
          description="Tin hiển thị công khai ngay sau khi đăng. Nhà tuyển dụng chủ động rà soát và quản lý nội dung tin."
        />
      </div>

      <form onSubmit={submit} className="mt-6 space-y-6">
        {error && <Alert tone="error">{error}</Alert>}
        {editing && (
          <Alert tone="info">Sau khi lưu, tin sẽ được hiển thị công khai ngay.</Alert>
        )}

        <div className="card space-y-5 p-6 sm:p-8">
          <h2 className="section-title">Thông tin chung</h2>
          <div className="grid gap-5 sm:grid-cols-[1.4fr_1fr]">
            <Field label="Tiêu đề vị trí" htmlFor="job-title" hint="VD: Chuyên viên Digital Marketing, Kế toán tổng hợp, Backend Developer">
              <input id="job-title" className="input" value={form.title} onChange={set("title")} maxLength={150} required />
            </Field>
            <Field label="Ngành nghề" htmlFor="job-industry" hint="Ứng viên lọc việc làm theo ngành này">
              <select id="job-industry" className="input" value={form.industry_code} onChange={set("industry_code")} required>
                <option value="" disabled>
                  Chọn ngành nghề
                </option>
                {meta.data?.industries.map((i) => (
                  <option key={i.code} value={i.code}>
                    {i.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Địa điểm làm việc" htmlFor="job-location">
              <input id="job-location" className="input" value={form.location} onChange={set("location")} placeholder="VD: TP. Hồ Chí Minh" />
            </Field>
            <Field label="Hình thức" htmlFor="job-type">
              <select id="job-type" className="input" value={form.employment_type} onChange={set("employment_type")}>
                <option value="">Không chọn</option>
                {EMPLOYMENT_TYPES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </Field>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Lương tối thiểu (triệu VNĐ/tháng)" htmlFor="job-min" hint="Để trống nếu thoả thuận">
              <input id="job-min" type="number" min="0" step="0.5" className="input" value={form.salary_min} onChange={set("salary_min")} />
            </Field>
            <Field label="Lương tối đa (triệu VNĐ/tháng)" htmlFor="job-max">
              <input id="job-max" type="number" min="0" step="0.5" className="input" value={form.salary_max} onChange={set("salary_max")} />
            </Field>
          </div>
        </div>

        <div className="card space-y-5 p-6 sm:p-8">
          <h2 className="section-title">Mô tả công việc</h2>
          <Field
            label="Mô tả chi tiết"
            htmlFor="job-desc"
            hint={`Trách nhiệm, yêu cầu, quyền lợi. AI dùng nội dung này để so khớp với CV. ${form.description.length}/10000`}
          >
            <textarea id="job-desc" className="input min-h-[220px] leading-relaxed" value={form.description} onChange={set("description")} maxLength={10000} required />
          </Field>
        </div>

        <div className="card space-y-4 p-6 sm:p-8">
          <h2 className="section-title">Kỹ năng yêu cầu</h2>
          {catalog.data ? (
            <SkillPicker
              catalog={catalog.data}
              selected={selected}
              setSelected={setSelected}
              description={form.description}
              industry={form.industry_code}
            />
          ) : (
            <Spinner />
          )}
        </div>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Link to="/recruiter" className="btn btn-secondary">
            Huỷ
          </Link>
          <button className="btn btn-primary btn-lg" disabled={saving}>
            {saving ? <Spinner className="h-4 w-4 text-white" /> : <Send className="h-4 w-4" />} {editing ? "Lưu thay đổi" : "Đăng tin ngay"}
          </button>
        </div>
      </form>
    </div>
  );
}
