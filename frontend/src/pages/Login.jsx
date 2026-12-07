import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { Eye, EyeOff, LogIn } from "lucide-react";
import AuthShell from "../components/AuthShell.jsx";
import { Alert, Field, Spinner } from "../components/ui.jsx";
import { homePathFor, useAuth } from "../context/AuthContext.jsx";
import { useDocumentTitle } from "../lib/hooks.js";

export default function Login() {
  useDocumentTitle("Đăng nhập");
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  if (user) return <Navigate to={location.state?.from || homePathFor(user.role)} replace />;

  async function submit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const loggedIn = await login(email, password);
      navigate(location.state?.from || homePathFor(loggedIn.role), { replace: true });
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell title="Chào mừng trở lại" subtitle="Đăng nhập để tiếp tục với TalentMatch AI.">
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && <Alert tone="error">{error.message}</Alert>}
        <Field label="Email" htmlFor="email">
          <input
            id="email"
            type="email"
            autoComplete="email"
            className="input"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="ban@example.com"
            required
          />
        </Field>
        <Field label="Mật khẩu" htmlFor="password">
          <div className="relative">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              className="input pr-11"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute inset-y-0 right-0 grid w-11 place-items-center text-slate-400 hover:text-slate-600"
              aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </Field>
        <button className="btn btn-primary btn-lg w-full" disabled={submitting || !email || !password}>
          {submitting ? <Spinner className="h-4 w-4 text-white" /> : <LogIn className="h-4 w-4" />} Đăng nhập
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-ink-muted">
        Chưa có tài khoản?{" "}
        <Link to="/register" className="link">
          Đăng ký miễn phí
        </Link>
      </p>
    </AuthShell>
  );
}
