import { useRef, useState } from "react";
import { FileUp, UploadCloud } from "lucide-react";
import { api } from "../lib/api.js";
import { Alert, Spinner } from "./ui.jsx";

const MAX_BYTES = 5 * 1024 * 1024;
const STEPS = ["Đọc nội dung CV", "Nhận diện kỹ năng", "Chấm điểm 5 tiêu chí", "Tạo vector ngữ nghĩa"];

function validate(file) {
  if (!/\.(pdf|docx)$/i.test(file.name)) return "Chỉ chấp nhận file .pdf hoặc .docx";
  if (file.size > MAX_BYTES) return "File vượt quá 5MB";
  if (file.size === 0) return "File rỗng";
  return "";
}

// UC-02: kéo-thả hoặc chọn file CV, gửi lên backend (backend chuyển tiếp sang dịch vụ AI)
export default function CVUploader({ onUploaded, compact = false }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [fileName, setFileName] = useState("");

  async function upload(file) {
    const problem = validate(file);
    if (problem) {
      setError(problem);
      return;
    }
    setError("");
    setFileName(file.name);
    setUploading(true);
    const form = new FormData();
    form.append("file", file);
    try {
      const result = await api("/candidate/cvs", { method: "POST", form });
      onUploaded?.(result);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  const onDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && !uploading) upload(file);
  };

  return (
    <div>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`relative rounded-2xl border-2 border-dashed text-center transition ${
          compact ? "px-5 py-6" : "px-6 py-10"
        } ${dragging ? "border-brand-500 bg-brand-50" : "border-slate-300 bg-white hover:border-brand-400 hover:bg-brand-50/40"}`}
      >
        {uploading ? (
          <div className="flex flex-col items-center gap-3">
            <Spinner className="h-8 w-8" />
            <p className="text-sm font-semibold text-ink">Đang phân tích “{fileName}”...</p>
            <ul className="flex flex-wrap justify-center gap-2 text-xs text-ink-muted">
              {STEPS.map((s, i) => (
                <li key={s} className="rounded-full bg-slate-100 px-2.5 py-1">
                  {String(i + 1).padStart(2, "0")} · {s}
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="flex flex-col items-center">
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-600">
              <UploadCloud className="h-6 w-6" aria-hidden />
            </div>
            <p className="mt-3 text-sm font-semibold text-ink">Kéo thả CV vào đây hoặc</p>
            <button type="button" onClick={() => inputRef.current?.click()} className="btn btn-primary mt-3">
              <FileUp className="h-4 w-4" /> Chọn file CV
            </button>
            <p className="mt-3 text-xs text-ink-muted">PDF dạng văn bản hoặc DOCX · tối đa 5 MB</p>
          </div>
        )}
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="sr-only"
          onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])}
          aria-label="Chọn file CV"
        />
      </div>
      {error && (
        <Alert tone="error" className="mt-3">
          {error}
        </Alert>
      )}
    </div>
  );
}
