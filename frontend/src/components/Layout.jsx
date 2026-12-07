import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { ChevronDown, LogOut, Menu, UserCircle2, X } from "lucide-react";
import Logo from "./Logo.jsx";
import ApplicationNotificationBell from "./ApplicationNotificationBell.jsx";
import { homePathFor, useAuth } from "../context/AuthContext.jsx";
import { ROLE_LABEL } from "../lib/format.js";

const NAV_BY_ROLE = {
  guest: [{ to: "/jobs", label: "Việc làm" }],
  candidate: [
    { to: "/jobs", label: "Việc làm" },
    { to: "/candidate", label: "CV của tôi", end: true },
    { to: "/candidate/applications", label: "Đơn ứng tuyển" },
  ],
  recruiter: [
    { to: "/recruiter", label: "Tin tuyển dụng", end: true },
    { to: "/recruiter/jobs/new", label: "Đăng tin" },
    { to: "/jobs", label: "Việc làm" },
  ],
};

const navClass = ({ isActive }) =>
  `rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
    isActive ? "bg-brand-50 text-brand-700" : "text-ink-soft hover:bg-slate-100 hover:text-ink"
  }`;

function UserMenu({ user, onLogout }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);
  const initials = user.display_name
    .split(/\s+/)
    .slice(-2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 rounded-xl py-1 pl-1 pr-2 hover:bg-slate-100"
        aria-expanded={open}
      >
        <span className="grid h-8 w-8 place-items-center rounded-full bg-brand-600 text-xs font-bold text-white">{initials}</span>
        <span className="hidden max-w-[10rem] truncate text-sm font-semibold text-ink md:block">{user.display_name}</span>
        <ChevronDown className="h-4 w-4 text-slate-400" />
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-60 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lift">
          <div className="border-b border-slate-100 px-4 py-3">
            <p className="truncate text-sm font-semibold text-ink">{user.display_name}</p>
            <p className="truncate text-xs text-ink-muted">{user.email}</p>
            <p className="mt-1 text-xs font-medium text-brand-700">{ROLE_LABEL[user.role]}</p>
          </div>
          <Link to="/account" onClick={() => setOpen(false)} className="flex items-center gap-2 px-4 py-2.5 text-sm text-ink-soft hover:bg-slate-50">
            <UserCircle2 className="h-4 w-4" /> Hồ sơ tài khoản
          </Link>
          <button onClick={onLogout} className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm text-red-600 hover:bg-red-50">
            <LogOut className="h-4 w-4" /> Đăng xuất
          </button>
        </div>
      )}
    </div>
  );
}

function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const links = NAV_BY_ROLE[user?.role ?? "guest"];

  useEffect(() => setMobileOpen(false), [location.pathname]);

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur">
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <div className="flex items-center gap-8">
          <Logo to={user ? homePathFor(user.role) : "/"} />
          <nav className="hidden items-center gap-1 md:flex" aria-label="Điều hướng chính">
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.end} className={navClass}>
                {l.label}
              </NavLink>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-2">
          {user ? (
            <>
              {["candidate", "recruiter"].includes(user.role) && <ApplicationNotificationBell role={user.role} />}
              <UserMenu user={user} onLogout={handleLogout} />
            </>
          ) : (
            <div className="hidden items-center gap-2 sm:flex">
              <Link to="/login" className="btn btn-ghost">
                Đăng nhập
              </Link>
              <Link to="/register" className="btn btn-primary">
                Đăng ký miễn phí
              </Link>
            </div>
          )}
          <button
            className="rounded-lg p-2 text-ink-soft hover:bg-slate-100 md:hidden"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Mở menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>
      {mobileOpen && (
        <nav className="border-t border-slate-100 bg-white px-4 py-3 md:hidden" aria-label="Điều hướng di động">
          <div className="flex flex-col gap-1">
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.end} className={navClass}>
                {l.label}
              </NavLink>
            ))}
            {!user && (
              <div className="mt-2 grid grid-cols-2 gap-2">
                <Link to="/login" className="btn btn-secondary">
                  Đăng nhập
                </Link>
                <Link to="/register" className="btn btn-primary">
                  Đăng ký
                </Link>
              </div>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}

function Footer() {
  return (
    <footer className="mt-20 border-t border-slate-800 bg-slate-900 text-slate-400">
      <div className="container-page grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div className="lg:col-span-2">
          <Logo light />
          <p className="mt-4 max-w-sm text-sm leading-relaxed">
            Nền tảng tuyển dụng ứng dụng AI ngữ nghĩa: phân tích CV minh bạch, gợi ý việc làm và ứng viên phù hợp, giải
            thích rõ kỹ năng khớp và còn thiếu.
          </p>
        </div>
        <div>
          <h3 className="text-sm font-semibold text-white">Ứng viên</h3>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link to="/jobs" className="hover:text-white">Tìm việc làm</Link></li>
            <li><Link to="/register" className="hover:text-white">Phân tích CV</Link></li>
            <li><Link to="/candidate/applications" className="hover:text-white">Theo dõi đơn ứng tuyển</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="text-sm font-semibold text-white">Nhà tuyển dụng</h3>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link to="/register?role=recruiter" className="hover:text-white">Tạo tài khoản doanh nghiệp</Link></li>
            <li><Link to="/recruiter/jobs/new" className="hover:text-white">Đăng tin tuyển dụng</Link></li>
            <li><Link to="/recruiter" className="hover:text-white">Tìm ứng viên bằng AI</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-slate-800">
        <div className="container-page flex flex-col gap-2 py-5 text-xs sm:flex-row sm:justify-between">
          <p>© {new Date().getFullYear()} TalentMatch AI · Đồ án hệ thống tuyển dụng tích hợp AI</p>
          <p>Dữ liệu việc làm trong bản demo là dữ liệu mẫu.</p>
        </div>
      </div>
    </footer>
  );
}

export default function Layout() {
  const location = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
