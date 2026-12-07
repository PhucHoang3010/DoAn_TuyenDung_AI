import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Award, Briefcase, FileText, Send, Trash2 } from "lucide-react";
import CVUploader from "../../components/CVUploader.jsx";
import { EmptyState, ErrorState, LevelTag, Meter, Modal, PageHeader, SkillChips, Spinner, StatTile } from "../../components/ui.jsx";
import JobCard from "../../components/JobCard.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { api } from "../../lib/api.js";
import { formatDate } from "../../lib/format.js";
import { useApi, useDocumentTitle } from "../../lib/hooks.js";

function CVCard({ cv, onDelete }) {
  return (
    <div className="card flex flex-col p-5">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
          <FileText className="h-5 w-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-ink" title={cv.file_name}>
            {cv.file_name}
          </p>
          <p className="text-xs text-ink-muted">
            Tải lên {formatDate(cv.uploaded_at)} · dùng cho {cv.application_count} đơn
          </p>
        </div>
      </div>
      <div className="mt-5 flex items-end justify-between gap-3">
        <p className="text-3xl font-bold tracking-tight text-ink">
          {cv.total_score}
          <span className="ml-1 text-sm font-medium text-ink-muted">/100</span>
        </p>
        <LevelTag percent={cv.total_score} />
      </div>
      <div className="mt-2">
        <Meter value={cv.total_score} label="Điểm CV" />
      </div>
      <div className="mt-4">
        <SkillChips skills={cv.skills} max={5} />
      </div>
      <div className="mt-auto flex items-center gap-2 pt-5">
        <Link to={`/candidate/cvs/${cv.id}`} className="btn btn-primary flex-1">
          Xem phân tích & việc phù hợp
        </Link>
        <button
          className="btn btn-danger-ghost px-3"
          onClick={() => onDelete(cv)}
          disabled={cv.application_count > 0}
          title={cv.application_count > 0 ? "CV đang được dùng cho đơn ứng tuyển" : "Xoá CV"}
          aria-label="Xoá CV"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

export default function CandidateDashboard() {
  useDocumentTitle("CV của tôi");
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const cvs = useApi("/candidate/cvs");
  const applications = useApi("/candidate/applications");
  const jobs = useApi("/jobs", { query: { page_size: 6 } });
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const list = cvs.data ?? [];
  const best = list.length ? Math.max(...list.map((c) => c.total_score)) : null;
  const apps = applications.data ?? [];
  const positive = apps.filter((a) => a.status === "accepted").length;

  async function confirmDelete() {
    setDeleting(true);
    try {
      await api(`/candidate/cvs/${toDelete.id}`, { method: "DELETE" });
      toast.success("Đã xoá CV");
      setToDelete(null);
      cvs.reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="container-page py-10">
      <PageHeader
        title={`Xin chào, ${user.profile.full_name ?? user.display_name}`}
        description="Tải CV lên để nhận phân tích chi tiết và danh sách việc làm phù hợp."
        actions={
          <Link to="/jobs" className="btn btn-secondary">
            Khám phá việc làm <ArrowRight className="h-4 w-4" />
          </Link>
        }
      />

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <StatTile icon={FileText} label="CV đã tải lên" value={cvs.data ? list.length : "—"} />
        <StatTile icon={Award} label="Điểm CV cao nhất" value={best ?? "—"} sub={best !== null ? "trên thang 100" : "Chưa có CV"} />
        <StatTile icon={Send} label="Đơn đã ứng tuyển" value={applications.data ? apps.length : "—"} sub={`${positive} đơn được đánh giá phù hợp`} />
      </div>

      <section className="mt-8 grid gap-6 lg:grid-cols-[380px_1fr]">
        <div>
          <h2 className="section-title">Tải CV mới</h2>
          <p className="mt-1 text-sm text-ink-muted">Mỗi lần tải lên là một bản phân tích riêng, bạn có thể so sánh các phiên bản CV.</p>
          <div className="mt-4">
            <CVUploader
              onUploaded={(result) => {
                toast.success(`Đã phân tích xong: ${result.total_score}/100 điểm`);
                navigate(`/candidate/cvs/${result.cv_id}`);
              }}
            />
          </div>
        </div>

        <div>
          <h2 className="section-title">CV của tôi</h2>
          <div className="mt-4">
            {cvs.error ? (
              <ErrorState error={cvs.error} onRetry={cvs.reload} />
            ) : !cvs.data ? (
              <div className="flex justify-center py-12">
                <Spinner className="h-7 w-7" />
              </div>
            ) : list.length === 0 ? (
              <EmptyState icon={FileText} title="Chưa có CV nào">
                Tải CV đầu tiên lên để AI chấm điểm theo 5 tiêu chí và gợi ý việc làm phù hợp.
              </EmptyState>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {list.map((cv) => (
                  <CVCard key={cv.id} cv={cv} onDelete={setToDelete} />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="mt-10">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="section-title">Tin tuyển dụng mới nhất</h2>
            <p className="mt-1 text-sm text-ink-muted">Tin mới được hiển thị ngay sau khi nhà tuyển dụng đăng.</p>
          </div>
          <Link to="/jobs" className="btn btn-secondary hidden sm:inline-flex">
            Xem tất cả <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="mt-4">
          {jobs.error ? (
            <ErrorState error={jobs.error} onRetry={jobs.reload} />
          ) : !jobs.data ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }).map((_, i) => <div key={i} className="card h-56 animate-pulse bg-slate-50" />)}
            </div>
          ) : jobs.data.items.length === 0 ? (
            <EmptyState icon={Briefcase} title="Chưa có tin tuyển dụng">
              Tin mới sẽ xuất hiện tại đây ngay khi nhà tuyển dụng đăng.
            </EmptyState>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {jobs.data.items.map((job) => <JobCard key={job.id} job={job} />)}
            </div>
          )}
        </div>
        <Link to="/jobs" className="btn btn-secondary mt-4 w-full sm:hidden">
          Xem tất cả việc làm
        </Link>
      </section>

      <Modal
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        title="Xoá CV?"
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setToDelete(null)}>
              Huỷ
            </button>
            <button className="btn btn-danger" onClick={confirmDelete} disabled={deleting}>
              {deleting && <Spinner className="h-4 w-4 text-white" />} Xoá vĩnh viễn
            </button>
          </>
        }
      >
        <p className="text-sm text-ink-soft">
          CV <strong>{toDelete?.file_name}</strong> cùng kết quả phân tích sẽ bị xoá và không thể khôi phục.
        </p>
      </Modal>
    </div>
  );
}
