import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Compass, FileText, Info, Lightbulb, MapPin, SearchX, Send, Sparkles, Wallet } from "lucide-react";
import ApplyModal from "../../components/ApplyModal.jsx";
import { CompanyAvatar } from "../../components/JobCard.jsx";
import CareerPlanTab from "./CareerPlanTab.jsx";
import { industryIcon } from "../../lib/industries.js";
import { Alert, EmptyState, ErrorState, LevelTag, Meter, PageLoader, SkillChips, Spinner, Tabs } from "../../components/ui.jsx";
import { CRITERIA_HINTS, CRITERIA_LABELS, formatDate, formatSalary } from "../../lib/format.js";

// JSONB không giữ thứ tự khoá -> luôn hiển thị theo thứ tự tiêu chí cố định
const orderedCriteria = (criteria = {}) => Object.keys(CRITERIA_LABELS).filter((k) => k in criteria).map((k) => [k, criteria[k]]);
import { useApi, useDocumentTitle } from "../../lib/hooks.js";

const THRESHOLDS = [0.3, 0.4, 0.5, 0.6, 0.7, 0.8];

function methodLabel(version) {
  if (!version) return "";
  if (version.startsWith("llm:")) return `Chấm bằng mô hình ngôn ngữ (${version.slice(4)})`;
  return `Chấm theo quy tắc minh bạch (${version})`;
}

function AnalysisTab({ cv }) {
  const criteria = orderedCriteria(cv.criteria ?? {});
  return (
    <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
      <div className="space-y-6">
        <div className="card p-6">
          <p className="text-sm font-medium text-ink-muted">Điểm phân tích tham khảo</p>
          <div className="mt-2 flex items-end gap-2">
            <span className="text-6xl font-bold tracking-tight text-ink">{cv.total_score}</span>
            <span className="pb-2 text-sm font-medium text-ink-muted">/ 100</span>
          </div>
          <div className="mt-3">
            <Meter value={cv.total_score} label="Điểm CV" />
          </div>
          <div className="mt-3 flex items-center justify-between gap-3">
            <LevelTag percent={cv.total_score} />
            <span className="text-xs text-ink-muted">Tổng 5 tiêu chí × 20</span>
          </div>
          <p className="mt-4 border-t border-slate-100 pt-4 text-xs leading-relaxed text-ink-muted">
            {methodLabel(cv.model_version)}. Điểm phản ánh tín hiệu trong văn bản CV, không dự đoán kết quả tuyển dụng.
          </p>
        </div>
        <div className="card p-6">
          <h3 className="font-bold text-ink">Kỹ năng nhận diện ({cv.skills.length})</h3>
          <div className="mt-3">
            {cv.skills.length ? (
              <SkillChips skills={cv.skills} tone="good" />
            ) : (
              <p className="text-sm text-ink-muted">Chưa khớp kỹ năng nào trong danh mục.</p>
            )}
          </div>
        </div>
      </div>

      <div className="space-y-6">
        <div className="card p-6">
          <h3 className="font-bold text-ink">Điểm theo từng tiêu chí</h3>
          <ul className="mt-5 space-y-5">
            {criteria.map(([key, value]) => (
              <li key={key}>
                <div className="flex items-baseline justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-ink">{CRITERIA_LABELS[key] ?? key}</p>
                    <p className="text-xs text-ink-muted">{CRITERIA_HINTS[key]}</p>
                  </div>
                  <p className="shrink-0 text-sm font-bold text-ink">
                    {value}
                    <span className="font-medium text-ink-muted">/20</span>
                  </p>
                </div>
                <div className="mt-2">
                  <Meter value={value} max={20} size="sm" label={CRITERIA_LABELS[key]} />
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="grid gap-6 xl:grid-cols-2">
          <div className="card p-6">
            <h3 className="flex items-center gap-2 font-bold text-ink">
              <CheckCircle2 className="h-5 w-5 text-brand-600" aria-hidden /> Điểm mạnh
            </h3>
            <ul className="mt-4 space-y-3">
              {(cv.strengths ?? []).map((s) => (
                <li key={s} className="flex gap-2.5 text-sm leading-relaxed text-ink-soft">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" aria-hidden />
                  {s}
                </li>
              ))}
            </ul>
          </div>
          <div className="card p-6">
            <h3 className="flex items-center gap-2 font-bold text-ink">
              <Lightbulb className="h-5 w-5 text-amber-500" aria-hidden /> Gợi ý cải thiện
            </h3>
            <ol className="mt-4 space-y-3">
              {(cv.suggestions ?? []).map((s, i) => (
                <li key={s} className="flex gap-3 text-sm leading-relaxed text-ink-soft">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-amber-50 text-xs font-bold text-amber-800">
                    {i + 1}
                  </span>
                  {s}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}

function MatchCard({ match, onApply }) {
  const IndustryIcon = industryIcon(match.industry_code);
  return (
    <div className="card p-5 sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <CompanyAvatar name={match.company_name} />
        <div className="min-w-0 flex-1">
          <Link to={`/jobs/${match.job_posting_id}`} className="font-bold text-ink hover:text-brand-700">
            {match.title}
          </Link>
          <p className="text-sm text-ink-muted">{match.company_name}</p>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted">
            {match.industry_name && (
              <span className="inline-flex items-center gap-1">
                <IndustryIcon className="h-3.5 w-3.5" aria-hidden /> {match.industry_name}
              </span>
            )}
            {match.location && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" aria-hidden /> {match.location}
              </span>
            )}
            <span className="inline-flex items-center gap-1 font-semibold text-ink-soft">
              <Wallet className="h-3.5 w-3.5" aria-hidden /> {formatSalary(match.salary_min, match.salary_max)}
            </span>
          </div>
        </div>
        <div className="sm:w-44 sm:text-right">
          <p className="text-3xl font-bold tracking-tight text-ink">
            {Math.round(match.match_percent)}
            <span className="text-base font-semibold text-ink-muted">%</span>
          </p>
          <p className="text-xs text-ink-muted">mức độ phù hợp</p>
        </div>
      </div>

      <div className="mt-4">
        <Meter value={match.match_percent} tone="neutral" label="Mức độ phù hợp" />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
          <span>
            Ngữ nghĩa <strong className="text-ink-soft">{Math.round(match.semantic_score * 100)}%</strong> · Kỹ năng{" "}
            <strong className="text-ink-soft">{Math.round(match.skill_match_score * 100)}%</strong>
          </span>
          <LevelTag percent={match.match_percent} kind="match" />
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div>
          <p className="mb-1.5 text-xs font-semibold text-ink-muted">Kỹ năng đã khớp</p>
          {match.matched_skills.length ? <SkillChips skills={match.matched_skills} tone="good" /> : <p className="text-xs text-ink-muted">Chưa có</p>}
        </div>
        <div>
          <p className="mb-1.5 text-xs font-semibold text-ink-muted">Kỹ năng bắt buộc còn thiếu</p>
          {match.missing_skills.length ? (
            <SkillChips skills={match.missing_skills} tone="missing" />
          ) : (
            <p className="text-xs font-medium text-emerald-700">Đủ kỹ năng bắt buộc</p>
          )}
        </div>
      </div>

      <div className="mt-5 flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
        <Link to={`/jobs/${match.job_posting_id}`} className="btn btn-secondary btn-sm">
          Xem chi tiết
        </Link>
        {match.has_applied ? (
          <span className="btn btn-sm cursor-default bg-emerald-50 text-emerald-700">
            <CheckCircle2 className="h-4 w-4" /> Đã ứng tuyển
          </span>
        ) : (
          <button className="btn btn-primary btn-sm" onClick={() => onApply(match)}>
            <Send className="h-4 w-4" /> Ứng tuyển
          </button>
        )}
      </div>
    </div>
  );
}

function MatchesTab({ cvId }) {
  const [threshold, setThreshold] = useState("");
  const [location, setLocation] = useState("");
  const [industry, setIndustry] = useState("");
  const [applyTo, setApplyTo] = useState(null);
  const meta = useApi("/jobs/meta");
  const matches = useApi(`/candidate/cvs/${cvId}/matches`, { query: { threshold, location, industry } });
  const data = matches.data;

  return (
    <div>
      <div className="card flex flex-col gap-3 p-4 sm:flex-row sm:flex-wrap sm:items-end">
        <label className="sm:w-52">
          <span className="label">Ngưỡng phù hợp tối thiểu</span>
          <select className="input" value={threshold} onChange={(e) => setThreshold(e.target.value)}>
            <option value="">Mặc định hệ thống{data ? ` (${Math.round(data.default_threshold * 100)}%)` : ""}</option>
            {THRESHOLDS.map((t) => (
              <option key={t} value={t}>
                {Math.round(t * 100)}%
              </option>
            ))}
          </select>
        </label>
        <label className="sm:w-56">
          <span className="label">Ngành nghề</span>
          <select className="input" value={industry} onChange={(e) => setIndustry(e.target.value)}>
            <option value="">Mọi ngành nghề</option>
            {meta.data?.industries.map((i) => (
              <option key={i.code} value={i.code}>
                {i.name}
              </option>
            ))}
          </select>
        </label>
        <label className="sm:w-48">
          <span className="label">Địa điểm</span>
          <select className="input" value={location} onChange={(e) => setLocation(e.target.value)}>
            <option value="">Mọi địa điểm</option>
            {meta.data?.locations.map((l) => (
              <option key={l.location} value={l.location}>
                {l.location}
              </option>
            ))}
          </select>
        </label>
        <p className="flex items-start gap-2 text-xs leading-relaxed text-ink-muted sm:ml-auto sm:max-w-xs">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          Điểm phù hợp = 70% độ tương đồng ngữ nghĩa + 30% tỉ lệ kỹ năng của tin có trong CV.
        </p>
      </div>

      <div className={`mt-5 transition-opacity ${matches.loading && data ? "opacity-60" : ""}`}>
        {matches.error ? (
          <ErrorState error={matches.error} onRetry={matches.reload} />
        ) : !data ? (
          <div className="flex flex-col items-center gap-3 py-16 text-sm text-ink-muted">
            <Spinner className="h-7 w-7" /> AI đang so khớp CV với các tin tuyển dụng...
          </div>
        ) : data.results.length === 0 ? (
          <EmptyState icon={SearchX} title={`Chưa có việc làm đạt ngưỡng ${Math.round(data.threshold * 100)}%`}>
            Thử hạ ngưỡng phù hợp, bỏ lọc ngành nghề/địa điểm, hoặc bổ sung kỹ năng/kinh nghiệm vào CV rồi tải lên bản mới.
          </EmptyState>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-ink-muted">
              <strong className="text-ink">{data.results.length}</strong> việc làm đạt ngưỡng {Math.round(data.threshold * 100)}%, xếp theo mức độ phù hợp.
            </p>
            {data.results.map((m) => (
              <MatchCard key={m.job_posting_id} match={m} onApply={setApplyTo} />
            ))}
          </div>
        )}
      </div>

      <ApplyModal
        open={Boolean(applyTo)}
        onClose={() => setApplyTo(null)}
        job={applyTo ? { id: applyTo.job_posting_id, title: applyTo.title } : null}
        defaultCvId={cvId}
        onApplied={() =>
          matches.setData((d) => ({
            ...d,
            results: d.results.map((r) => (r.job_posting_id === applyTo.job_posting_id ? { ...r, has_applied: true } : r)),
          }))
        }
      />
    </div>
  );
}

export default function CVDetail() {
  const { id } = useParams();
  const { data: cv, error, loading, reload } = useApi(`/candidate/cvs/${id}`);
  const [tab, setTab] = useState("analysis");
  useDocumentTitle(cv ? `Phân tích ${cv.file_name}` : "Phân tích CV");

  if (loading && !cv) return <PageLoader label="Đang tải kết quả phân tích..." />;
  if (error)
    return (
      <div className="container-page py-10">
        <ErrorState error={error} onRetry={reload} />
      </div>
    );

  return (
    <div className="container-page py-8">
      <Link to="/candidate" className="inline-flex items-center gap-1 text-sm font-medium text-ink-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> CV của tôi
      </Link>
      <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-600">
            <FileText className="h-6 w-6" aria-hidden />
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-xl font-extrabold tracking-tight text-ink sm:text-2xl">{cv.file_name}</h1>
            <p className="text-sm text-ink-muted">Phân tích ngày {formatDate(cv.uploaded_at)}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-secondary" onClick={() => setTab("career-plan")}>
            <Compass className="h-4 w-4" /> Lộ trình nghề nghiệp AI
          </button>
          <button className="btn btn-primary" onClick={() => setTab("matches")}>
            <Sparkles className="h-4 w-4" /> Xem việc làm phù hợp
          </button>
        </div>
      </div>

      <div className="mt-6">
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { value: "analysis", label: "Phân tích CV" },
            { value: "matches", label: "Việc làm phù hợp" },
            { value: "career-plan", label: "Lộ trình nghề nghiệp AI" },
            { value: "text", label: "Văn bản trích xuất" },
          ]}
        />
      </div>

      <div className="mt-6">
        {tab === "analysis" && <AnalysisTab cv={cv} />}
        {tab === "matches" && <MatchesTab cvId={cv.id} />}
        {tab === "career-plan" && <CareerPlanTab cvId={cv.id} />}
        {tab === "text" && (
          <div className="card p-6">
            <Alert tone="info" className="mb-4">
              Đây là nội dung hệ thống đọc được từ file. Nếu bị lỗi dấu, mất dòng hoặc thiếu trang, hãy sửa file gốc rồi tải lại.
            </Alert>
            <pre className="max-h-[560px] overflow-auto whitespace-pre-wrap rounded-xl bg-slate-50 p-4 font-sans text-sm leading-relaxed text-ink-soft">
              {cv.raw_text}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}
