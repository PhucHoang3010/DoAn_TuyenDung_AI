import { Link } from "react-router-dom";
import { Briefcase, Building2, MapPin, Wallet } from "lucide-react";
import { formatSalary, timeAgo } from "../lib/format.js";
import { industryIcon } from "../lib/industries.js";
import { SkillChips } from "./ui.jsx";

export function CompanyAvatar({ name, className = "h-11 w-11 text-sm" }) {
  const initials = (name || "?")
    .replace(/^(công ty|cty)\s+(tnhh|cp|cổ phần)?\s*/i, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  return (
    <div className={`grid shrink-0 place-items-center rounded-xl bg-gradient-to-br from-brand-50 to-brand-100 font-bold text-brand-700 ring-1 ring-brand-100 ${className}`}>
      {initials || <Building2 className="h-5 w-5" />}
    </div>
  );
}

export function IndustryTag({ code, name, className = "" }) {
  if (!name) return null;
  const Icon = industryIcon(code);
  return (
    <span className={`inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-ink-soft ${className}`}>
      <Icon className="h-3.5 w-3.5" aria-hidden /> {name}
    </span>
  );
}

export function JobMeta({ job, withIndustry = false, className = "" }) {
  const IndustryIcon = industryIcon(job.industry_code);
  return (
    <div className={`flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-ink-muted ${className}`}>
      {withIndustry && job.industry_name && (
        <span className="inline-flex items-center gap-1">
          <IndustryIcon className="h-3.5 w-3.5" aria-hidden /> {job.industry_name}
        </span>
      )}
      {job.location && (
        <span className="inline-flex items-center gap-1">
          <MapPin className="h-3.5 w-3.5" aria-hidden /> {job.location}
        </span>
      )}
      <span className="inline-flex items-center gap-1 font-semibold text-ink-soft">
        <Wallet className="h-3.5 w-3.5" aria-hidden /> {formatSalary(job.salary_min, job.salary_max)}
      </span>
      {job.employment_type && (
        <span className="inline-flex items-center gap-1">
          <Briefcase className="h-3.5 w-3.5" aria-hidden /> {job.employment_type}
        </span>
      )}
    </div>
  );
}

export default function JobCard({ job }) {
  return (
    <Link
      to={`/jobs/${job.id}`}
      className="card group flex h-full flex-col p-5 transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lift"
    >
      <div className="flex items-start gap-3.5">
        <CompanyAvatar name={job.company_name} />
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 font-bold text-ink group-hover:text-brand-700">{job.title}</h3>
          <p className="mt-0.5 truncate text-sm text-ink-muted">{job.company_name}</p>
        </div>
      </div>
      <IndustryTag code={job.industry_code} name={job.industry_name} className="mt-3 self-start" />
      <JobMeta job={job} className="mt-3" />
      {job.excerpt && <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-ink-muted">{job.excerpt}</p>}
      <div className="mt-auto pt-4">
        <SkillChips skills={job.skills} max={4} />
        <p className="mt-3 text-xs text-slate-400">Đăng {timeAgo(job.created_at)}</p>
      </div>
    </Link>
  );
}
