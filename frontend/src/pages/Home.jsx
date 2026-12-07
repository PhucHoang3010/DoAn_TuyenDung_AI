import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BadgeCheck,
  BrainCircuit,
  Briefcase,
  Building2,
  FileSearch,
  FileText,
  Filter,
  Layers,
  ListChecks,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  Target,
  Users,
} from "lucide-react";
import JobCard from "../components/JobCard.jsx";
import { Meter, StatTile } from "../components/ui.jsx";
import { homePathFor, useAuth } from "../context/AuthContext.jsx";
import { useApi, useDocumentTitle } from "../lib/hooks.js";
import { industryIcon } from "../lib/industries.js";

function HeroIllustration() {
  const criteria = [
    ["Độ đầy đủ", 18],
    ["Bằng chứng & diễn đạt", 16],
    ["Kỹ năng nhận diện", 17],
  ];
  const matches = [
    ["Chuyên viên Digital Marketing", 82],
    ["Nhân viên Kinh doanh B2B", 61],
  ];
  return (
    <div className="relative mx-auto w-full max-w-md">
      <div className="absolute -inset-6 -z-10 rounded-[2rem] bg-gradient-to-br from-brand-200/50 via-white to-sky-100/60 blur-2xl" aria-hidden />
      <div className="card p-6 shadow-lift">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-50 text-brand-600">
              <FileText className="h-5 w-5" aria-hidden />
            </span>
            <div>
              <p className="text-sm font-semibold text-ink">CV_Marketing_Executive.pdf</p>
              <p className="text-xs text-ink-muted">Kết quả phân tích (minh hoạ)</p>
            </div>
          </div>
        </div>
        <div className="mt-5 flex items-end gap-2">
          <span className="text-5xl font-bold tracking-tight text-ink">86</span>
          <span className="pb-1.5 text-sm font-medium text-ink-muted">/ 100 điểm</span>
        </div>
        <div className="mt-3">
          <Meter value={86} label="Điểm CV" />
        </div>
        <div className="mt-5 space-y-3">
          {criteria.map(([label, value]) => (
            <div key={label}>
              <div className="mb-1 flex justify-between text-xs">
                <span className="text-ink-soft">{label}</span>
                <span className="font-semibold text-ink">{value}/20</span>
              </div>
              <Meter value={value} max={20} size="sm" label={label} />
            </div>
          ))}
        </div>
        <div className="mt-6 border-t border-slate-100 pt-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Việc làm phù hợp</p>
          <ul className="mt-3 space-y-2.5">
            {matches.map(([title, percent]) => (
              <li key={title} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2.5">
                <span className="truncate text-sm font-medium text-ink">{title}</span>
                <span className="shrink-0 rounded-lg bg-white px-2 py-0.5 text-xs font-bold text-brand-700 ring-1 ring-brand-100">
                  {percent}% phù hợp
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

function SearchBar({ locations }) {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [location, setLocation] = useState("");
  const submit = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (location) params.set("location", location);
    const qs = params.toString();
    navigate(`/jobs${qs ? `?${qs}` : ""}`);
  };
  return (
    <form onSubmit={submit} className="card flex flex-col gap-2 p-2 sm:flex-row sm:items-center" role="search">
      <label className="flex flex-1 items-center gap-2 px-3">
        <Search className="h-5 w-5 shrink-0 text-slate-400" aria-hidden />
        <span className="sr-only">Từ khoá</span>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Vị trí, kỹ năng, công ty..."
          className="w-full border-0 bg-transparent py-2.5 text-sm outline-none placeholder:text-slate-400 focus:ring-0"
        />
      </label>
      <label className="flex items-center gap-2 border-t border-slate-100 px-3 sm:w-48 sm:border-l sm:border-t-0">
        <MapPin className="h-5 w-5 shrink-0 text-slate-400" aria-hidden />
        <span className="sr-only">Địa điểm</span>
        <select
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          className="w-full border-0 bg-transparent py-2.5 text-sm text-ink-soft outline-none focus:ring-0"
        >
          <option value="">Tất cả địa điểm</option>
          {locations?.map((l) => (
            <option key={l.location} value={l.location}>
              {l.location}
            </option>
          ))}
        </select>
      </label>
      <button className="btn btn-primary btn-lg">Tìm việc</button>
    </form>
  );
}

const STEPS = [
  { icon: FileSearch, title: "Tải CV lên", text: "Hỗ trợ PDF và DOCX. Hệ thống đọc nội dung, kể cả phần nằm trong bảng." },
  { icon: ListChecks, title: "Nhận phân tích 5 tiêu chí", text: "Điểm minh bạch kèm căn cứ và gợi ý chỉnh sửa cụ thể cho từng phần." },
  { icon: Target, title: "Ứng tuyển việc phù hợp", text: "AI so khớp ngữ nghĩa + kỹ năng, chỉ rõ kỹ năng đã khớp và còn thiếu." },
];

const CANDIDATE_FEATURES = [
  "Chấm điểm CV theo 5 tiêu chí, giải thích được",
  "Gợi ý việc làm theo ngữ nghĩa, không chỉ từ khoá",
  "Biết rõ kỹ năng còn thiếu cho từng vị trí",
  "Theo dõi trạng thái đơn ứng tuyển",
];
const RECRUITER_FEATURES = [
  "Đăng tin theo ngành nghề, kỹ năng chuẩn hoá",
  "AI gợi ý ứng viên phù hợp trong kho hồ sơ",
  "Sàng lọc nhanh: điểm CV, kỹ năng khớp/thiếu",
  "Tin được kiểm duyệt nội dung phân biệt đối xử",
];

export default function Home() {
  useDocumentTitle("");
  const { user } = useAuth();
  const meta = useApi("/jobs/meta");
  const latest = useApi("/jobs", { query: { page_size: 6 } });
  const stats = meta.data?.stats;

  const candidateCta = user ? homePathFor(user.role) : "/register";
  const recruiterCta = user ? homePathFor(user.role) : "/register?role=recruiter";

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-slate-200/70 bg-white">
        <div
          className="absolute inset-0 -z-0 bg-[radial-gradient(ellipse_at_top_left,rgba(20,184,166,0.12),transparent_55%)]"
          aria-hidden
        />
        <div className="container-page relative grid items-center gap-12 py-14 lg:grid-cols-[1.15fr_1fr] lg:py-20">
          <div>
            <span className="badge bg-brand-50 text-brand-800 ring-1 ring-brand-100">
              <Sparkles className="h-3.5 w-3.5" aria-hidden /> Tuyển dụng ứng dụng AI ngữ nghĩa
            </span>
            <h1 className="mt-5 text-4xl font-extrabold leading-[1.1] tracking-tight text-ink sm:text-5xl">
              Tìm đúng việc, gặp đúng người —{" "}
              <span className="bg-gradient-to-r from-brand-600 to-teal-500 bg-clip-text text-transparent">nhờ AI hiểu CV của bạn</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-ink-muted sm:text-lg">
              Phân tích CV minh bạch theo 5 tiêu chí, gợi ý việc làm phù hợp ở mọi ngành nghề — từ công nghệ, marketing,
              kế toán đến y tế, khách sạn — và chỉ rõ kỹ năng còn thiếu. Nhà tuyển dụng tìm được ứng viên tiềm năng chỉ
              trong vài giây.
            </p>
            <div className="mt-8 max-w-2xl">
              <SearchBar locations={meta.data?.locations} />
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to={candidateCta} className="btn btn-secondary">
                <FileSearch className="h-4 w-4" /> Phân tích CV miễn phí
              </Link>
              <Link to={recruiterCta} className="btn btn-ghost">
                <Building2 className="h-4 w-4" /> Tôi là nhà tuyển dụng <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
          <HeroIllustration />
        </div>
      </section>

      {/* Số liệu */}
      <section className="container-page -mt-px py-10">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatTile icon={Briefcase} label="Việc làm đang tuyển" value={stats?.open_jobs ?? "—"} />
          <StatTile icon={Layers} label="Ngành nghề đang tuyển" value={stats?.industries ?? "—"} />
          <StatTile icon={BadgeCheck} label="Doanh nghiệp đã xác minh" value={stats?.companies ?? "—"} />
          <StatTile icon={FileText} label="CV đã được phân tích" value={stats?.analyzed_cvs ?? "—"} />
        </div>
      </section>

      {/* Ngành nghề */}
      <section className="container-page py-10">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">Khám phá theo ngành nghề</h2>
          <p className="mt-2 text-ink-muted">
            Không chỉ công nghệ thông tin — AI đọc hiểu CV và tin tuyển dụng của mọi lĩnh vực bằng tiếng Việt lẫn tiếng Anh.
          </p>
        </div>
        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {meta.data
            ? meta.data.industries
                .filter((i) => i.code !== "other" || i.count > 0)
                .map((i) => {
                  const Icon = industryIcon(i.code);
                  return (
                    <Link
                      key={i.code}
                      to={`/jobs?industry=${encodeURIComponent(i.code)}`}
                      className="card group flex items-center gap-3 p-4 transition hover:border-brand-200 hover:shadow-lift"
                    >
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600 group-hover:bg-brand-600 group-hover:text-white">
                        <Icon className="h-5 w-5" aria-hidden />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold leading-snug text-ink">{i.name}</span>
                        <span className="text-xs text-ink-muted">{i.count ? `${i.count} việc làm` : "Chưa có tin"}</span>
                      </span>
                    </Link>
                  );
                })
            : Array.from({ length: 8 }).map((_, i) => <div key={i} className="card h-[72px] animate-pulse bg-slate-50" />)}
        </div>
      </section>

      {/* Cách hoạt động */}
      <section className="container-page py-10">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">Ba bước để có việc làm phù hợp</h2>
          <p className="mt-2 text-ink-muted">Không cần viết lại CV từ đầu — hệ thống chỉ ra chính xác cần cải thiện điều gì.</p>
        </div>
        <ol className="mt-8 grid gap-4 md:grid-cols-3">
          {STEPS.map(({ icon: Icon, title, text }, i) => (
            <li key={title} className="card relative p-6">
              <span className="absolute right-5 top-5 text-4xl font-extrabold text-slate-100" aria-hidden>
                0{i + 1}
              </span>
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-600 text-white">
                <Icon className="h-5 w-5" aria-hidden />
              </span>
              <h3 className="mt-4 font-bold text-ink">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Hai nhóm người dùng */}
      <section className="container-page py-10">
        <div className="grid gap-5 lg:grid-cols-2">
          {[
            { icon: Users, title: "Dành cho ứng viên", features: CANDIDATE_FEATURES, cta: "Tạo hồ sơ ứng viên", to: candidateCta, dark: false },
            { icon: Building2, title: "Dành cho nhà tuyển dụng", features: RECRUITER_FEATURES, cta: "Tạo tài khoản doanh nghiệp", to: recruiterCta, dark: true },
          ].map(({ icon: Icon, title, features, cta, to, dark }) => (
            <div
              key={title}
              className={`rounded-3xl p-8 ${dark ? "bg-slate-900 text-white" : "card"}`}
            >
              <span className={`grid h-11 w-11 place-items-center rounded-xl ${dark ? "bg-white/10 text-brand-300" : "bg-brand-50 text-brand-600"}`}>
                <Icon className="h-5 w-5" aria-hidden />
              </span>
              <h3 className={`mt-4 text-xl font-bold ${dark ? "text-white" : "text-ink"}`}>{title}</h3>
              <ul className="mt-5 space-y-3">
                {features.map((f) => (
                  <li key={f} className={`flex gap-2.5 text-sm ${dark ? "text-slate-300" : "text-ink-soft"}`}>
                    <BadgeCheck className={`h-5 w-5 shrink-0 ${dark ? "text-brand-300" : "text-brand-600"}`} aria-hidden />
                    {f}
                  </li>
                ))}
              </ul>
              <Link to={to} className={`btn mt-7 ${dark ? "bg-white text-ink hover:bg-slate-100" : "btn-primary"}`}>
                {cta} <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Việc làm mới */}
      <section className="container-page py-10">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">Việc làm mới nhất</h2>
            <p className="mt-2 text-ink-muted">Tin mới xuất hiện ngay sau khi nhà tuyển dụng đăng.</p>
          </div>
          <Link to="/jobs" className="btn btn-secondary hidden sm:inline-flex">
            Xem tất cả <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {latest.loading && !latest.data
            ? Array.from({ length: 3 }).map((_, i) => <div key={i} className="card h-56 animate-pulse bg-slate-50" />)
            : latest.data?.items.map((job) => <JobCard key={job.id} job={job} />)}
        </div>
        <Link to="/jobs" className="btn btn-secondary mt-6 w-full sm:hidden">
          Xem tất cả việc làm
        </Link>
      </section>

      {/* AI minh bạch */}
      <section className="container-page py-10">
        <div className="card grid gap-8 p-8 lg:grid-cols-[0.75fr_1.6fr] lg:items-center lg:p-10">
          <div>
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-600">
              <BrainCircuit className="h-5 w-5" aria-hidden />
            </span>
            <h2 className="mt-4 text-2xl font-extrabold tracking-tight text-ink">AI minh bạch, giải thích được</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              Mỗi con số đều có căn cứ. Điểm phù hợp kết hợp hai lớp để vừa hiểu ý nghĩa, vừa giải thích được kết quả.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              { icon: BrainCircuit, title: "70% ngữ nghĩa", text: "Vector embedding đa ngôn ngữ, so sánh cosine giữa CV và tin tuyển dụng." },
              { icon: Filter, title: "30% kỹ năng", text: "Tỉ lệ kỹ năng trong tin được tìm thấy trong CV, theo danh mục chuẩn hoá." },
              { icon: ShieldCheck, title: "Cảnh báo nội dung", text: "Hệ thống nhận diện dấu hiệu yêu cầu không phù hợp để nhà tuyển dụng tự rà soát." },
            ].map(({ icon: Icon, title, text }) => (
              <div key={title} className="rounded-2xl bg-slate-50 p-5">
                <Icon className="h-5 w-5 text-brand-600" aria-hidden />
                <p className="mt-3 font-bold text-ink">{title}</p>
                <p className="mt-1 text-sm leading-relaxed text-ink-muted">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      {!user && (
        <section className="container-page pt-6">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-600 to-brand-800 px-8 py-12 text-center text-white sm:px-12">
            <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full border border-white/15" aria-hidden />
            <div className="absolute -bottom-24 -left-10 h-64 w-64 rounded-full border border-white/10" aria-hidden />
            <h2 className="relative text-2xl font-extrabold tracking-tight sm:text-3xl">Sẵn sàng cho bước tiếp theo?</h2>
            <p className="relative mx-auto mt-3 max-w-xl text-brand-50/90">
              Tạo tài khoản miễn phí, tải CV lên và nhận phân tích chỉ sau vài giây.
            </p>
            <div className="relative mt-7 flex flex-wrap justify-center gap-3">
              <Link to="/register" className="btn btn-lg bg-white text-brand-800 hover:bg-brand-50">
                Bắt đầu ngay
              </Link>
              <Link to="/jobs" className="btn btn-lg border border-white/30 text-white hover:bg-white/10">
                Khám phá việc làm
              </Link>
            </div>
          </div>
        </section>
      )}
    </>
  );
}
