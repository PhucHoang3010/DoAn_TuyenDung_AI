import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Inbox } from "lucide-react";
import { ApplicationStatusBadge, EmptyState, ErrorState, JobStatusBadge, Modal, PageHeader, Spinner, Tabs } from "../../components/ui.jsx";
import { CompanyAvatar } from "../../components/JobCard.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { api } from "../../lib/api.js";
import { APPLICATION_STATUS, formatDate, timeAgo } from "../../lib/format.js";
import { useApi, useDocumentTitle } from "../../lib/hooks.js";

export default function MyApplications() {
  useDocumentTitle("Đơn ứng tuyển");
  const toast = useToast();
  const { data, error, reload } = useApi("/candidate/applications");
  const [filter, setFilter] = useState("all");
  const [withdrawing, setWithdrawing] = useState(null);
  const [busy, setBusy] = useState(false);

  const list = data ?? [];
  const shown = filter === "all" ? list : list.filter((a) => a.status === filter);
  const count = (status) => list.filter((a) => a.status === status).length;

  useEffect(() => {
    const timer = window.setInterval(reload, 15_000);
    return () => window.clearInterval(timer);
  }, [reload]);

  async function withdraw() {
    setBusy(true);
    try {
      await api(`/candidate/applications/${withdrawing.id}`, { method: "DELETE" });
      toast.success("Đã rút đơn ứng tuyển");
      setWithdrawing(null);
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container-page py-10">
      <PageHeader title="Đơn ứng tuyển" description="Theo dõi trạng thái các hồ sơ bạn đã nộp." />
      <div className="mt-6">
        <Tabs
          value={filter}
          onChange={setFilter}
          tabs={[
            { value: "all", label: "Tất cả", count: list.length },
            ...Object.entries(APPLICATION_STATUS).map(([value, s]) => ({ value, label: s.label, count: count(value) })),
          ]}
        />
      </div>
      <div className="mt-6">
        {error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : !data ? (
          <div className="flex justify-center py-12">
            <Spinner className="h-7 w-7" />
          </div>
        ) : shown.length === 0 ? (
          <EmptyState
            icon={Inbox}
            title={list.length ? "Không có đơn nào ở trạng thái này" : "Bạn chưa ứng tuyển vị trí nào"}
            action={
              !list.length && (
                <Link to="/candidate" className="btn btn-primary">
                  Xem việc làm phù hợp với CV
                </Link>
              )
            }
          />
        ) : (
          <ul className="space-y-3">
            {shown.map((a) => (
              <li key={a.id} className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
                <CompanyAvatar name={a.company_name} />
                <div className="min-w-0 flex-1">
                  <Link to={`/jobs/${a.job_posting_id}`} className="font-bold text-ink hover:text-brand-700">
                    {a.title}
                  </Link>
                  <p className="text-sm text-ink-muted">
                    {a.company_name}
                    {a.location ? ` · ${a.location}` : ""}
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">
                    Nộp {timeAgo(a.applied_at)} ({formatDate(a.applied_at)}) bằng CV “{a.cv_file_name}” · {a.cv_score}/100 điểm
                  </p>
                  {a.interview_response === "accepted" && (
                    <p className="mt-1 text-xs font-semibold text-emerald-700">Bạn đã xác nhận tham gia phỏng vấn</p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 sm:flex-col sm:items-end">
                  <ApplicationStatusBadge status={a.status} />
                  {a.job_status !== "open" && <JobStatusBadge status={a.job_status} />}
                  {a.status === "pending" && (
                    <button className="btn btn-danger-ghost btn-sm" onClick={() => setWithdrawing(a)}>
                      Rút đơn
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Modal
        open={Boolean(withdrawing)}
        onClose={() => setWithdrawing(null)}
        title="Rút đơn ứng tuyển?"
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setWithdrawing(null)}>
              Giữ lại
            </button>
            <button className="btn btn-danger" onClick={withdraw} disabled={busy}>
              {busy && <Spinner className="h-4 w-4 text-white" />} Rút đơn
            </button>
          </>
        }
      >
        <p className="text-sm text-ink-soft">
          Đơn ứng tuyển vị trí <strong>{withdrawing?.title}</strong> sẽ bị xoá. Bạn có thể nộp lại sau nếu tin vẫn còn tuyển.
        </p>
      </Modal>
    </div>
  );
}
