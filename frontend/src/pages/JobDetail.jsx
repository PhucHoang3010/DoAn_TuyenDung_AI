import { useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { ArrowLeft, CalendarDays, CheckCircle2, ExternalLink, Globe, LogIn, Send } from "lucide-react";
import ApplyModal from "../components/ApplyModal.jsx";
import { CompanyAvatar, JobMeta } from "../components/JobCard.jsx";
import { ApplicationStatusBadge, ErrorState, JobStatusBadge, PageLoader, SkillChips } from "../components/ui.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { formatDate, timeAgo } from "../lib/format.js";
import { useApi, useDocumentTitle } from "../lib/hooks.js";

function ApplyBox({ job, onApplied }) {
  const { user } = useAuth();
  const location = useLocation();
  const [open, setOpen] = useState(false);

  if (job.status !== "open") {
    return <p className="text-sm text-ink-muted">Tin này hiện không nhận hồ sơ.</p>;
  }
  if (!user) {
    return (
      <>
        <p className="text-sm text-ink-muted">Đăng nhập bằng tài khoản ứng viên để nộp CV và xem mức độ phù hợp.</p>
        <Link to="/login" state={{ from: location.pathname }} className="btn btn-primary mt-4 w-full">
          <LogIn className="h-4 w-4" /> Đăng nhập để ứng tuyển
        </Link>
      </>
    );
  }
  if (user.role !== "candidate") {
    return <p className="text-sm text-ink-muted">Chỉ tài khoản ứng viên mới nộp được đơn ứng tuyển.</p>;
  }
  if (job.application) {
    return (
      <div className="space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-emerald-700">
          <CheckCircle2 className="h-5 w-5" aria-hidden /> Bạn đã ứng tuyển vị trí này
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-ink-muted">Trạng thái</span>
          <ApplicationStatusBadge status={job.application.status} />
        </div>
        <Link to="/candidate/applications" className="btn btn-secondary w-full">
          Xem đơn ứng tuyển
        </Link>
      </div>
    );
  }
  return (
    <>
      <p className="text-sm text-ink-muted">Chọn một CV đã phân tích và gửi kèm thư giới thiệu ngắn.</p>
      <button className="btn btn-primary btn-lg mt-4 w-full" onClick={() => setOpen(true)}>
        <Send className="h-4 w-4" /> Ứng tuyển ngay
      </button>
      <ApplyModal open={open} onClose={() => setOpen(false)} job={job} onApplied={onApplied} />
    </>
  );
}

export default function JobDetail() {
  const { id } = useParams();
  const { data: job, error, loading, reload, setData } = useApi(`/jobs/${id}`);
  useDocumentTitle(job?.title ?? "Chi tiết việc làm");

  if (loading && !job) return <PageLoader />;
  if (error)
    return (
      <div className="container-page py-10">
        <ErrorState error={error} onRetry={error.status >= 500 ? reload : undefined} />
        <Link to="/jobs" className="link mt-4 inline-flex items-center gap-1 text-sm">
          <ArrowLeft className="h-4 w-4" /> Quay lại danh sách việc làm
        </Link>
      </div>
    );

  const required = job.skills.filter((s) => s.is_required);
  const optional = job.skills.filter((s) => !s.is_required);

  return (
    <div className="container-page py-8">
      <Link to="/jobs" className="inline-flex items-center gap-1 text-sm font-medium text-ink-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Việc làm
      </Link>

      <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <div className="card p-6 sm:p-8">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
              <CompanyAvatar name={job.company_name} className="h-16 w-16 text-lg" />
              <div className="min-w-0 flex-1">
                {job.status !== "open" && (
                  <div className="mb-2">
                    <JobStatusBadge status={job.status} />
                  </div>
                )}
                <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">{job.title}</h1>
                <p className="mt-1 font-medium text-ink-soft">{job.company_name}</p>
                <JobMeta job={job} withIndustry className="mt-4 text-sm" />
                <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-ink-muted">
                  <CalendarDays className="h-3.5 w-3.5" aria-hidden /> Đăng {timeAgo(job.created_at)} · cập nhật {formatDate(job.updated_at)}
                </p>
              </div>
            </div>
          </div>

          <div className="card p-6 sm:p-8">
            <h2 className="section-title">Mô tả công việc</h2>
            <div className="mt-4 whitespace-pre-line text-[15px] leading-7 text-ink-soft">{job.description}</div>
          </div>

          <div className="card p-6 sm:p-8">
            <h2 className="section-title">Kỹ năng yêu cầu</h2>
            <div className="mt-4 space-y-5">
              <div>
                <p className="mb-2 text-sm font-semibold text-ink">Bắt buộc</p>
                {required.length ? <SkillChips skills={required} tone="good" /> : <p className="text-sm text-ink-muted">Không có</p>}
              </div>
              {optional.length > 0 && (
                <div>
                  <p className="mb-2 text-sm font-semibold text-ink">Ưu tiên / cộng điểm</p>
                  <SkillChips skills={optional} />
                </div>
              )}
            </div>
          </div>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div className="card p-6">
            <h2 className="section-title">Ứng tuyển</h2>
            <div className="mt-3">
              <ApplyBox job={job} onApplied={(application) => setData((j) => ({ ...j, application }))} />
            </div>
          </div>
          <div className="card p-6">
            <h2 className="section-title">Về công ty</h2>
            <div className="mt-4 flex items-center gap-3">
              <CompanyAvatar name={job.company_name} />
              <p className="font-semibold text-ink">{job.company_name}</p>
            </div>
            {job.company_website && (
              <a href={job.company_website} target="_blank" rel="noreferrer noopener" className="link mt-4 inline-flex items-center gap-1.5 text-sm">
                <Globe className="h-4 w-4" aria-hidden /> Website <ExternalLink className="h-3.5 w-3.5" aria-hidden />
              </a>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
