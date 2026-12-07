import { Link } from "react-router-dom";

export function LogoMark({ className = "h-9 w-9" }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <defs>
        <linearGradient id="tm-logo" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#14b8a6" />
          <stop offset="1" stopColor="#0f766e" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#tm-logo)" />
      <circle cx="25" cy="32" r="11" fill="none" stroke="#fff" strokeWidth="5" />
      <circle cx="39" cy="32" r="11" fill="none" stroke="#fff" strokeWidth="5" opacity=".75" />
    </svg>
  );
}

export default function Logo({ light = false, to = "/" }) {
  return (
    <Link to={to} className="flex items-center gap-2.5" aria-label="TalentMatch AI — trang chủ">
      <LogoMark />
      <span className={`text-[17px] font-extrabold tracking-tight ${light ? "text-white" : "text-ink"}`}>
        TalentMatch<span className={light ? "text-brand-300" : "text-brand-600"}> AI</span>
      </span>
    </Link>
  );
}
