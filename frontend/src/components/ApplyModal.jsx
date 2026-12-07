import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FileText } from "lucide-react";
import { api } from "../lib/api.js";
import { formatDate } from "../lib/format.js";
import { useToast } from "../context/ToastContext.jsx";
import { Alert, Field, Modal, Spinner } from "./ui.jsx";

// UC-04: chọn CV + thư giới thiệu rồi nộp đơn
export default function ApplyModal({ open, onClose, job, defaultCvId, onApplied }) {
  const toast = useToast();
  const [cvs, setCvs] = useState(null);
  const [cvId, setCvId] = useState(defaultCvId ?? "");
  const [coverLetter, setCoverLetter] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    api("/candidate/cvs")
      .then((list) => {
        setCvs(list);
        setCvId((current) => current || defaultCvId || list[0]?.id || "");
      })
      .catch((err) => setError(err.message));
  }, [open, defaultCvId]);

  async function submit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const application = await api("/candidate/applications", {
        method: "POST",
        body: { cv_id: cvId, job_posting_id: job.id ?? job.job_posting_id, cover_letter: coverLetter },
      });
      toast.success("Đã nộp đơn ứng tuyển thành công!");
      onApplied?.(application);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Ứng tuyển: ${job?.title ?? ""}`}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Huỷ
          </button>
          <button type="submit" form="apply-form" className="btn btn-primary" disabled={submitting || !cvId}>
            {submitting && <Spinner className="h-4 w-4 text-white" />} Nộp đơn
          </button>
        </>
      }
    >
      {cvs === null && !error ? (
        <div className="flex justify-center py-8">
          <Spinner />
        </div>
      ) : cvs?.length === 0 ? (
        <Alert tone="warning" title="Bạn chưa có CV nào">
          Hãy <Link to="/candidate" className="link">tải CV lên</Link> để AI phân tích trước khi ứng tuyển.
        </Alert>
      ) : (
        <form id="apply-form" onSubmit={submit} className="space-y-4">
          {error && <Alert tone="error">{error}</Alert>}
          <fieldset>
            <legend className="label">Chọn CV để nộp</legend>
            <div className="space-y-2">
              {cvs?.map((cv) => (
                <label
                  key={cv.id}
                  className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition ${
                    cvId === cv.id ? "border-brand-500 bg-brand-50/60 ring-4 ring-brand-500/10" : "border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <input type="radio" name="cv" value={cv.id} checked={cvId === cv.id} onChange={() => setCvId(cv.id)} className="accent-brand-600" />
                  <FileText className="h-5 w-5 shrink-0 text-brand-600" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink">{cv.file_name}</span>
                    <span className="text-xs text-ink-muted">
                      Điểm {cv.total_score}/100 · tải lên {formatDate(cv.uploaded_at)}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <Field label="Thư giới thiệu (không bắt buộc)" hint={`${coverLetter.length}/3000 ký tự`} htmlFor="cover-letter">
            <textarea
              id="cover-letter"
              className="input min-h-[120px]"
              maxLength={3000}
              value={coverLetter}
              onChange={(e) => setCoverLetter(e.target.value)}
              placeholder="Vài dòng giới thiệu vì sao bạn phù hợp với vị trí này..."
            />
          </Field>
        </form>
      )}
    </Modal>
  );
}
