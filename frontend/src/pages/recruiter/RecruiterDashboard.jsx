import { useState } from "react";
import { Link } from "react-router-dom";
import { Briefcase, FilePlus2, Inbox, MapPin, Pencil, Users, XCircle } from "lucide-react";
import { EmptyState, ErrorState, JobStatusBadge, Modal, PageHeader, Spinner, StatTile, Tabs } from "../../components/ui.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { api } from "../../lib/api.js";
import { JOB_STATUS, formatDate, formatSalary } from "../../lib/format.js";
import { useApi, useDocumentTitle } from "../../lib/hooks.js";

export default function RecruiterDashboard() {
  useDocumentTitle("Tin tuyển dụng");
  const { user } = useAuth();
  const toast = useToast();
  const { data, error, reload } = useApi("/recruiter/jobs");
  const [filter, setFilter] = useState("all");
  const [closing, setClosing] = useState(null);
  const [busy, setBusy] = useState(false);

  const jobs = data ?? [];
  const shown = filter === "all" ? jobs : jobs.filter((j) => j.status === filter);
  const count = (status) => jobs.filter((j) => j.status === status).length;
  const totalApplications = jobs.reduce((sum, j) => sum + j.application_count, 0);
  const pendingApplications = jobs.reduce((sum, j) => sum + j.pending_count, 0);

  async function closeJob() {
    setBusy(true);
    try {
      await api(`/recruiter/jobs/${closing.id}/close`, { method: "PATCH" });
      toast.success("Đã đóng tin tuyển dụng");
      setClosing(null);
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container-page py-10">
      <PageHeader
        title="Tin tuyển dụng"
        description={user.profile.company_name}
        actions={
          <Link to="/recruiter/jobs/new" className="btn btn-primary">
            <FilePlus2 className="h-4 w-4" /> Đăng tin mới
          </Link>
        }
      />

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile icon={Briefcase} label="Tin đang tuyển" value={data ? count("open") : "—"} />
        <StatTile icon={XCircle} label="Tin đã đóng" value={data ? count("closed") : "—"} />
        <StatTile icon={Users} label="Tổng hồ sơ nhận được" value={data ? totalApplications : "—"} />
        <StatTile icon={Inbox} label="Hồ sơ chưa xử lý" value={data ? pendingApplications : "—"} />
      </div>

      <div className="mt-8">
        <Tabs
          value={filter}
          onChange={setFilter}
          tabs={[
            { value: "all", label: "Tất cả", count: jobs.length },
            ...Object.entries(JOB_STATUS).map(([value, s]) => ({ value, label: s.label, count: count(value) })),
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
            icon={Briefcase}
            title={jobs.length ? "Không có tin nào ở trạng thái này" : "Bạn chưa đăng tin tuyển dụng nào"}
            action={
              !jobs.length && (
                <Link to="/recruiter/jobs/new" className="btn btn-primary">
                  Đăng tin đầu tiên
                </Link>
              )
            }
          >
            {!jobs.length && "Tin mới sẽ hiển thị công khai ngay sau khi đăng."}
          </EmptyState>
        ) : (
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  <tr>
                    <th className="px-5 py-3">Vị trí</th>
                    <th className="px-5 py-3">Trạng thái</th>
                    <th className="px-5 py-3 text-right">Hồ sơ</th>
                    <th className="px-5 py-3">Ngày đăng</th>
                    <th className="px-5 py-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {shown.map((job) => (
                    <tr key={job.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-4">
                        <Link to={`/recruiter/jobs/${job.id}`} className="font-semibold text-ink hover:text-brand-700">
                          {job.title}
                        </Link>
                        <p className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-ink-muted">
                          {job.industry_name && <span>{job.industry_name}</span>}
                          {job.location && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3 w-3" aria-hidden />
                              {job.location}
                            </span>
                          )}
                          <span>{formatSalary(job.salary_min, job.salary_max)}</span>
                        </p>
                        {job.status === "rejected" && job.rejection_reason && (
                          <p className="mt-1 text-xs text-red-700">Lý do từ chối: {job.rejection_reason}</p>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <JobStatusBadge status={job.status} />
                      </td>
                      <td className="tabular px-5 py-4 text-right">
                        <span className="font-semibold text-ink">{job.application_count}</span>
                        {job.pending_count > 0 && <span className="ml-1 text-xs text-amber-700">({job.pending_count} mới)</span>}
                      </td>
                      <td className="tabular px-5 py-4 text-ink-muted">{formatDate(job.created_at)}</td>
                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-1">
                          <Link to={`/recruiter/jobs/${job.id}`} className="btn btn-secondary btn-sm">
                            Hồ sơ & ứng viên
                          </Link>
                          <Link to={`/recruiter/jobs/${job.id}/edit`} className="btn btn-ghost btn-sm" aria-label="Sửa tin" title="Sửa tin">
                            <Pencil className="h-4 w-4" />
                          </Link>
                          {["open", "pending_review"].includes(job.status) && (
                            <button className="btn btn-danger-ghost btn-sm" onClick={() => setClosing(job)} aria-label="Đóng tin" title="Đóng tin">
                              <XCircle className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <Modal
        open={Boolean(closing)}
        onClose={() => setClosing(null)}
        title="Đóng tin tuyển dụng?"
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setClosing(null)}>
              Huỷ
            </button>
            <button className="btn btn-danger" onClick={closeJob} disabled={busy}>
              {busy && <Spinner className="h-4 w-4 text-white" />} Đóng tin
            </button>
          </>
        }
      >
        <p className="text-sm text-ink-soft">
          Tin <strong>{closing?.title}</strong> sẽ ngừng hiển thị và ngừng nhận hồ sơ. Hồ sơ đã nhận vẫn được giữ lại. Muốn đăng lại, hãy sửa tin để hiển thị công khai ngay.
        </p>
      </Modal>
    </div>
  );
}
