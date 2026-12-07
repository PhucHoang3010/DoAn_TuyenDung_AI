import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ExternalLink, FileText, Info, Mail, MapPin, Pencil, Phone, Send, ShieldAlert, Sparkles, UserRound, Users } from "lucide-react";
import {
  Alert,
  ApplicationStatusBadge,
  Badge,
  EmptyState,
  ErrorState,
  Field,
  JobStatusBadge,
  LevelTag,
  Meter,
  Modal,
  PageLoader,
  SkillChips,
  Spinner,
  Tabs,
} from "../../components/ui.jsx";
import { JobMeta } from "../../components/JobCard.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { api } from "../../lib/api.js";
import { APPLICATION_STATUS, CRITERIA_LABELS, timeAgo } from "../../lib/format.js";
import { useApi, useDocumentTitle } from "../../lib/hooks.js";

const THRESHOLDS = [0.3, 0.4, 0.5, 0.6, 0.7, 0.8];

function decisionMessage(application, status) {
  const name = application.full_name || "bạn";
  if (status === "accepted") {
    return `Chào ${name},\n\nCảm ơn bạn đã ứng tuyển và dành thời gian để chúng tôi xem xét hồ sơ. Chúng tôi đánh giá hồ sơ của bạn phù hợp với vị trí này và trân trọng mời bạn tham gia phỏng vấn để trao đổi thêm. Vui lòng bấm “Xác nhận phỏng vấn” ngay trong thông báo này nếu bạn đồng ý. Sau khi xác nhận, nhà tuyển dụng sẽ liên hệ để thống nhất thời gian và hình thức phỏng vấn.\n\nTrân trọng.`;
  }
  return `Chào ${name},\n\nCảm ơn bạn đã quan tâm và dành thời gian ứng tuyển. Sau khi xem xét hồ sơ, rất tiếc chúng tôi chưa thể tiếp tục với hồ sơ của bạn cho vị trí này ở đợt tuyển dụng hiện tại. Quyết định này chỉ phản ánh mức độ phù hợp với yêu cầu cụ thể của vị trí, không phải đánh giá về giá trị hay năng lực tổng thể của bạn.\n\nChúc bạn sớm tìm được cơ hội phù hợp và thành công.`;
}

function CvModal({ application, onClose }) {
  const { data: cv, error } = useApi(application ? `/recruiter/applications/${application.id}/cv` : null, { enabled: Boolean(application) });
  return (
    <Modal open={Boolean(application)} onClose={onClose} title={`CV của ${application?.full_name ?? "ứng viên"}`} size="xl">
      {error ? (
        <ErrorState error={error} />
      ) : !cv ? (
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
          <div className="space-y-4">
            <div>
              <p className="text-xs font-medium text-ink-muted">Điểm CV</p>
              <p className="text-4xl font-bold tracking-tight text-ink">
                {cv.total_score}
                <span className="text-sm font-medium text-ink-muted">/100</span>
              </p>
              <div className="mt-2">
                <Meter value={cv.total_score} label="Điểm CV" />
              </div>
            </div>
            <ul className="space-y-2.5">
              {Object.keys(CRITERIA_LABELS).filter((k) => k in (cv.criteria ?? {})).map((key) => [key, cv.criteria[key]]).map(([key, value]) => (
                <li key={key}>
                  <div className="flex justify-between text-xs">
                    <span className="text-ink-soft">{CRITERIA_LABELS[key]}</span>
                    <span className="font-semibold text-ink">{value}/20</span>
                  </div>
                  <div className="mt-1">
                    <Meter value={value} max={20} size="sm" label={CRITERIA_LABELS[key]} />
                  </div>
                </li>
              ))}
            </ul>
            <SkillChips skills={cv.skills} />
          </div>
          <div>
            <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-ink">
              <FileText className="h-4 w-4 text-brand-600" aria-hidden /> {cv.file_name}
            </p>
            <pre className="max-h-[60vh] overflow-auto whitespace-pre-wrap rounded-xl bg-slate-50 p-4 font-sans text-sm leading-relaxed text-ink-soft">
              {cv.raw_text}
            </pre>
          </div>
        </div>
      )}
    </Modal>
  );
}

function ApplicationsTab({ jobId }) {
  const toast = useToast();
  const { data, error, reload, setData } = useApi(`/recruiter/jobs/${jobId}/applications`);
  const [viewing, setViewing] = useState(null);
  const [decision, setDecision] = useState(null);
  const [sendingDecision, setSendingDecision] = useState(false);
  const [updating, setUpdating] = useState(null);
  const [filter, setFilter] = useState("all");

  async function changeStatus(application, status) {
    setUpdating({ id: application.id, status });
    try {
      await api(`/recruiter/applications/${application.id}`, { method: "PATCH", body: { status } });
      setData((list) => list.map((a) => (a.id === application.id ? { ...a, status } : a)));
      toast.success(`Đã chuyển hồ sơ sang “${APPLICATION_STATUS[status].label}”`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUpdating(null);
    }
  }

  function chooseStatus(application, status) {
    if (["accepted", "rejected"].includes(status)) {
      setDecision({ application, status, message: decisionMessage(application, status) });
      return;
    }
    changeStatus(application, status);
  }

  async function sendDecision() {
    if (!decision) return;
    setSendingDecision(true);
    try {
      await api(`/recruiter/applications/${decision.application.id}`, {
        method: "PATCH",
        body: { status: decision.status, message: decision.message },
      });
      setData((list) =>
        list.map((item) => (item.id === decision.application.id ? { ...item, status: decision.status } : item))
      );
      toast.success(`Đã cập nhật trạng thái và gửi thông báo “${APPLICATION_STATUS[decision.status].label}”`);
      setDecision(null);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSendingDecision(false);
    }
  }

  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data)
    return (
      <div className="flex justify-center py-12">
        <Spinner className="h-7 w-7" />
      </div>
    );
  if (!data.length)
    return (
      <EmptyState icon={Users} title="Chưa có hồ sơ ứng tuyển">
        Trong lúc chờ, hãy xem tab “Ứng viên AI gợi ý” để chủ động tìm hồ sơ phù hợp.
      </EmptyState>
    );

  const shown = filter === "all" ? data : data.filter((a) => a.status === filter);
  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2">
        {[["all", "Tất cả"], ...Object.entries(APPLICATION_STATUS).map(([k, v]) => [k, v.label])].map(([value, label]) => (
          <button
            key={value}
            onClick={() => setFilter(value)}
            className={`btn btn-sm ${filter === value ? "bg-ink text-white" : "btn-secondary"}`}
          >
            {label} ({value === "all" ? data.length : data.filter((a) => a.status === value).length})
          </button>
        ))}
      </div>
      <ul className="space-y-3">
        {shown.map((a) => (
          <li key={a.id} className="card p-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-bold text-ink">{a.full_name}</p>
                  <ApplicationStatusBadge status={a.status} />
                </div>
                {a.headline && <p className="text-sm text-ink-muted">{a.headline}</p>}
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted">
                  <a href={`mailto:${a.email}`} className="inline-flex items-center gap-1 hover:text-brand-700">
                    <Mail className="h-3.5 w-3.5" aria-hidden /> {a.email}
                  </a>
                  {a.phone && (
                    <span className="inline-flex items-center gap-1">
                      <Phone className="h-3.5 w-3.5" aria-hidden /> {a.phone}
                    </span>
                  )}
                  {a.location && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" aria-hidden /> {a.location}
                    </span>
                  )}
                  <span>Nộp {timeAgo(a.applied_at)}</span>
                </div>
                {a.interview_response === "accepted" && (
                  <p className="mt-2 text-xs font-semibold text-emerald-700">Ứng viên đã xác nhận tham gia phỏng vấn</p>
                )}
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div>
                    <p className="mb-1 text-xs font-semibold text-ink-muted">Kỹ năng khớp với tin</p>
                    {a.matched_skills.length ? <SkillChips skills={a.matched_skills} tone="good" /> : <p className="text-xs text-ink-muted">Chưa có</p>}
                  </div>
                  <div>
                    <p className="mb-1 text-xs font-semibold text-ink-muted">Thiếu kỹ năng bắt buộc</p>
                    {a.missing_skills.length ? (
                      <SkillChips skills={a.missing_skills} tone="missing" />
                    ) : (
                      <p className="text-xs font-medium text-emerald-700">Đủ kỹ năng bắt buộc</p>
                    )}
                  </div>
                </div>
                {a.cover_letter && (
                  <blockquote className="mt-3 whitespace-pre-line rounded-xl border-l-4 border-brand-200 bg-slate-50 px-4 py-3 text-sm text-ink-soft">
                    {a.cover_letter}
                  </blockquote>
                )}
              </div>
              <div className="flex shrink-0 flex-row items-center gap-3 lg:w-48 lg:flex-col lg:items-stretch">
                <div className="flex-1">
                  <p className="text-xs text-ink-muted">Điểm CV</p>
                  <p className="text-2xl font-bold text-ink">
                    {a.cv_score}
                    <span className="text-sm font-medium text-ink-muted">/100</span>
                  </p>
                  <Meter value={a.cv_score} size="sm" label="Điểm CV" />
                </div>
                <button className="btn btn-secondary btn-sm" onClick={() => setViewing(a)}>
                  <FileText className="h-4 w-4" /> Xem CV
                </button>
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-ink-muted">Cập nhật giai đoạn</p>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm w-full"
                    onClick={() => chooseStatus(a, "reviewed")}
                    disabled={a.status === "reviewed" || updating?.id === a.id || sendingDecision}
                  >
                    {updating?.id === a.id && updating.status === "reviewed" && <Spinner className="h-3.5 w-3.5" />}
                    Đã xem
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm w-full"
                    onClick={() => chooseStatus(a, "accepted")}
                    disabled={a.status === "accepted" || updating?.id === a.id || sendingDecision}
                  >
                    Mời phỏng vấn
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger-ghost btn-sm w-full"
                    onClick={() => chooseStatus(a, "rejected")}
                    disabled={a.status === "rejected" || updating?.id === a.id || sendingDecision}
                  >
                    Chưa phù hợp
                  </button>
                </div>
              </div>
            </div>
          </li>
        ))}
      </ul>
      <CvModal application={viewing} onClose={() => setViewing(null)} />
      <Modal
        open={Boolean(decision)}
        onClose={() => !sendingDecision && setDecision(null)}
        title={decision ? `Gửi kết quả: ${APPLICATION_STATUS[decision.status].label}` : "Gửi kết quả ứng tuyển"}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setDecision(null)} disabled={sendingDecision}>
              Huỷ
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={sendDecision}
              disabled={sendingDecision || (decision?.message.trim().length ?? 0) < 10}
            >
              {sendingDecision ? <Spinner className="h-4 w-4 text-white" /> : <Send className="h-4 w-4" />}
              Gửi thông báo
            </button>
          </>
        }
      >
        {decision && (
          <div className="space-y-4">
            <p className="text-sm text-ink-soft">
              Gửi trong hộp thông báo của <strong>{decision.application.full_name}</strong>. Trạng thái chỉ được cập nhật khi bạn bấm gửi.
            </p>
            <Field label="Nội dung thư" hint={`${decision.message.length}/2000 ký tự`} htmlFor="decision-message">
              <textarea
                id="decision-message"
                className="input min-h-[220px]"
                maxLength={2000}
                value={decision.message}
                onChange={(e) => setDecision((current) => ({ ...current, message: e.target.value }))}
              />
            </Field>
          </div>
        )}
      </Modal>
    </>
  );
}

function CandidatesTab({ jobId }) {
  const [threshold, setThreshold] = useState("");
  const { data, error, loading, reload } = useApi(`/recruiter/jobs/${jobId}/candidates`, { query: { threshold } });

  return (
    <>
      <div className="card mb-5 flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
        <label className="sm:w-56">
          <span className="label">Ngưỡng phù hợp tối thiểu</span>
          <select className="input" value={threshold} onChange={(e) => setThreshold(e.target.value)}>
            <option value="">Mặc định hệ thống</option>
            {THRESHOLDS.map((t) => (
              <option key={t} value={t}>
                {Math.round(t * 100)}%
              </option>
            ))}
          </select>
        </label>
        <p className="flex items-start gap-2 text-xs leading-relaxed text-ink-muted sm:ml-auto sm:max-w-md">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          AI so khớp tin này với CV mới nhất của mỗi ứng viên. Thông tin liên hệ chỉ hiển thị khi ứng viên nộp đơn vào tin của bạn.
        </p>
      </div>
      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !data ? (
        <div className="flex flex-col items-center gap-3 py-12 text-sm text-ink-muted">
          <Spinner className="h-7 w-7" /> AI đang tìm ứng viên phù hợp...
        </div>
      ) : data.results.length === 0 ? (
        <EmptyState icon={Sparkles} title={`Chưa có ứng viên đạt ngưỡng ${Math.round(data.threshold * 100)}%`}>
          Thử hạ ngưỡng phù hợp hoặc bổ sung mô tả, kỹ năng cho tin tuyển dụng.
        </EmptyState>
      ) : (
        <ul className={`space-y-3 transition-opacity ${loading ? "opacity-60" : ""}`}>
          {data.results.map((c) => (
            <li key={c.cv_id} className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-slate-100 text-slate-500">
                <UserRound className="h-5 w-5" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-bold text-ink">{c.full_name}</p>
                  {c.has_applied && <Badge tone="green">Đã ứng tuyển tin này</Badge>}
                </div>
                <p className="text-sm text-ink-muted">
                  {[c.headline, c.location].filter(Boolean).join(" · ") || "Chưa cập nhật giới thiệu"}
                </p>
                <div className="mt-2 flex flex-wrap gap-3">
                  <SkillChips skills={c.matched_skills} tone="good" max={6} />
                  <SkillChips skills={c.missing_skills} tone="missing" max={4} />
                </div>
              </div>
              <div className="sm:w-64">
                <div className="flex items-baseline justify-between">
                  <p className="text-2xl font-bold text-ink">
                    {Math.round(c.match_percent)}
                    <span className="text-sm font-medium text-ink-muted">%</span>
                  </p>
                  <LevelTag percent={c.match_percent} kind="match" />
                </div>
                <Meter value={c.match_percent} tone="neutral" size="sm" label="Mức độ phù hợp" />
                <p className="mt-1.5 text-xs text-ink-muted">
                  Ngữ nghĩa {Math.round(c.semantic_score * 100)}% · Kỹ năng {Math.round(c.skill_match_score * 100)}% · CV {c.cv_quality_score}/100
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export default function RecruiterJobDetail() {
  const { id } = useParams();
  const { data: job, error, loading } = useApi(`/recruiter/jobs/${id}`);
  const [tab, setTab] = useState("applications");
  useDocumentTitle(job?.title ?? "Tin tuyển dụng");

  if (loading && !job) return <PageLoader />;
  if (error)
    return (
      <div className="container-page py-10">
        <ErrorState error={error} />
      </div>
    );

  return (
    <div className="container-page py-8">
      <Link to="/recruiter" className="inline-flex items-center gap-1 text-sm font-medium text-ink-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Tin tuyển dụng
      </Link>

      <div className="card mt-4 p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <JobStatusBadge status={job.status} />
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-ink">{job.title}</h1>
            <JobMeta job={job} withIndustry className="mt-3 text-sm" />
          </div>
          <div className="flex shrink-0 gap-2">
            {job.status === "open" && (
              <Link to={`/jobs/${job.id}`} className="btn btn-secondary">
                <ExternalLink className="h-4 w-4" /> Xem tin công khai
              </Link>
            )}
            <Link to={`/recruiter/jobs/${job.id}/edit`} className="btn btn-primary">
              <Pencil className="h-4 w-4" /> Sửa tin
            </Link>
          </div>
        </div>
        <div className="mt-4 space-y-3">
          {job.status === "pending_review" && (
            <Alert tone="info">Tin được tạo theo quy trình cũ. Hãy chỉnh sửa và lưu để đăng công khai.</Alert>
          )}
          {job.status === "rejected" && (
            <Alert tone="error" title="Tin bị từ chối">
              {job.rejection_reason} — hãy chỉnh sửa nội dung để hiển thị tin trở lại ngay.
            </Alert>
          )}
          {job.moderation_flags?.length > 0 && (
            <Alert tone="warning" title="Nội dung có thể vi phạm quy định tuyển dụng">
              <ul className="mt-1 list-inside list-disc">
                {job.moderation_flags.map((f) => (
                  <li key={f.reason}>
                    {f.reason}: “{f.excerpt}”
                  </li>
                ))}
              </ul>
            </Alert>
          )}
          {!job.indexed && job.status !== "closed" && (
            <Alert tone="warning">
              <ShieldAlert className="mr-1 inline h-4 w-4" aria-hidden />
              Dịch vụ AI chưa xử lý xong tin này; tin sẽ được xử lý lại khi bạn mở tab ứng viên gợi ý.
            </Alert>
          )}
        </div>
      </div>

      <div className="mt-6">
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { value: "applications", label: "Hồ sơ ứng tuyển" },
            { value: "candidates", label: "Ứng viên AI gợi ý" },
            { value: "content", label: "Nội dung tin" },
          ]}
        />
      </div>
      <div className="mt-6">
        {tab === "applications" && <ApplicationsTab jobId={job.id} />}
        {tab === "candidates" && <CandidatesTab jobId={job.id} />}
        {tab === "content" && (
          <div className="card space-y-5 p-6">
            <div className="whitespace-pre-line text-sm leading-7 text-ink-soft">{job.description}</div>
            <div>
              <p className="mb-2 text-sm font-semibold text-ink">Kỹ năng bắt buộc</p>
              <SkillChips skills={job.skills.filter((s) => s.is_required)} tone="good" />
            </div>
            <div>
              <p className="mb-2 text-sm font-semibold text-ink">Kỹ năng ưu tiên</p>
              <SkillChips skills={job.skills.filter((s) => !s.is_required)} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
