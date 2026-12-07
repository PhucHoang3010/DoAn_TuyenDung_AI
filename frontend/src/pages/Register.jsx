import { useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { Building2, CheckCircle2, UserRound } from "lucide-react";
import AuthShell from "../components/AuthShell.jsx";
import { Alert, Field, Spinner } from "../components/ui.jsx";
import { homePathFor, useAuth } from "../context/AuthContext.jsx";
import { api } from "../lib/api.js";
import { useDocumentTitle } from "../lib/hooks.js";

const ROLES = [
  { value: "candidate", label: "Ứng viên", icon: UserRound, text: "Tìm việc, phân tích CV" },
  { value: "recruiter", label: "Nhà tuyển dụng", icon: Building2, text: "Đăng tin, tìm ứng viên" },
];

function passwordProblem(password) {
  if (password.length < 8) return "Tối thiểu 8 ký tự";
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return "Cần có cả chữ và số";
  return "";
}

export default function Register() {
  useDocumentTitle("Đăng ký");
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const [role, setRole] = useState(searchParams.get("role") === "recruiter" ? "recruiter" : "candidate");
  const [form, setForm] = useState({ email: "", password: "", confirm: "", full_name: "", company_name: "", tax_code: "" });
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(null);

  if (user) return <Navigate to={homePathFor(user.role)} replace />;

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const pwProblem = passwordProblem(form.password);
  const confirmProblem = form.confirm && form.confirm !== form.password ? "Mật khẩu nhập lại không khớp" : "";

  async function submit(e) {
    e.preventDefault();
    setTouched(true);
    if (pwProblem || form.confirm !== form.password) return;
    setSubmitting(true);
    setError("");
    try {
      const body =
        role === "candidate"
          ? { role, email: form.email, password: form.password, full_name: form.full_name }
          : { role, email: form.email, password: form.password, company_name: form.company_name, tax_code: form.tax_code };
      setDone(await api("/auth/register", { method: "POST", body }));
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <AuthShell title="Đăng ký thành công">
        <div className="text-center">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-600">
            <CheckCircle2 className="h-7 w-7" aria-hidden />
          </div>
          <p className="mt-4 text-sm leading-relaxed text-ink-soft">
            {done.message}
          </p>
          <Link to="/login" className="btn btn-primary mt-6 w-full">
            Đến trang đăng nhập
          </Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Tạo tài khoản" subtitle="Miễn phí cho cả ứng viên và nhà tuyển dụng.">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <fieldset>
          <legend className="label">Bạn là</legend>
          <div className="grid grid-cols-2 gap-3">
            {ROLES.map(({ value, label, icon: Icon, text }) => (
              <label
                key={value}
                className={`flex cursor-pointer flex-col gap-1 rounded-xl border p-3.5 transition ${
                  role === value ? "border-brand-500 bg-brand-50/60 ring-4 ring-brand-500/10" : "border-slate-200 hover:border-slate-300"
                }`}
              >
                <input type="radio" name="role" value={value} checked={role === value} onChange={() => setRole(value)} className="sr-only" />
                <Icon className={`h-5 w-5 ${role === value ? "text-brand-600" : "text-slate-400"}`} aria-hidden />
                <span className="text-sm font-semibold text-ink">{label}</span>
                <span className="text-xs text-ink-muted">{text}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {error && <Alert tone="error">{error}</Alert>}

        {role === "candidate" ? (
          <Field label="Họ và tên" htmlFor="full_name">
            <input id="full_name" className="input" value={form.full_name} onChange={set("full_name")} autoComplete="name" required />
          </Field>
        ) : (
          <div className="grid gap-4 sm:grid-cols-[1.4fr_1fr]">
            <Field label="Tên công ty" htmlFor="company_name">
              <input id="company_name" className="input" value={form.company_name} onChange={set("company_name")} autoComplete="organization" required />
            </Field>
            <Field label="Mã số thuế" hint="10 số hoặc 10 số-3 số" htmlFor="tax_code">
              <input id="tax_code" className="input" inputMode="numeric" value={form.tax_code} onChange={set("tax_code")} placeholder="0101234567" required />
            </Field>
          </div>
        )}

        <Field label="Email" htmlFor="reg-email">
          <input id="reg-email" type="email" className="input" value={form.email} onChange={set("email")} autoComplete="email" required />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Mật khẩu" hint="Ít nhất 8 ký tự, có chữ và số" error={touched && pwProblem} htmlFor="reg-password">
            <input
              id="reg-password"
              type="password"
              className={`input ${touched && pwProblem ? "input-error" : ""}`}
              value={form.password}
              onChange={set("password")}
              autoComplete="new-password"
              required
            />
          </Field>
          <Field label="Nhập lại mật khẩu" error={confirmProblem} htmlFor="reg-confirm">
            <input
              id="reg-confirm"
              type="password"
              className={`input ${confirmProblem ? "input-error" : ""}`}
              value={form.confirm}
              onChange={set("confirm")}
              autoComplete="new-password"
              required
            />
          </Field>
        </div>
        <button className="btn btn-primary btn-lg w-full" disabled={submitting}>
          {submitting && <Spinner className="h-4 w-4 text-white" />} Tạo tài khoản
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-ink-muted">
        Đã có tài khoản?{" "}
        <Link to="/login" className="link">
          Đăng nhập
        </Link>
      </p>
    </AuthShell>
  );
}
