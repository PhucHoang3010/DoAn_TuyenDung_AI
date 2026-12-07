import { useState } from "react";
import { ArrowRight, BookOpenCheck, BriefcaseBusiness, CalendarDays, CheckCircle2, Compass, Target } from "lucide-react";
import { Link } from "react-router-dom";
import { EmptyState, ErrorState, Meter, SkillChips, Spinner } from "../../components/ui.jsx";
import { useApi } from "../../lib/hooks.js";

function skillName(skill) {
  return typeof skill === "string" ? skill : skill.display_name || skill.name;
}

const PROGRESS_STORAGE_KEY = "talentmatch_career_plan_progress";

function readProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(PROGRESS_STORAGE_KEY) || "{}");
    return saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {};
  } catch {
    return {};
  }
}

function RoadmapStep({ number, period, title, children }) {
  return (
    <li className="relative grid gap-4 border-l-2 border-brand-100 pb-8 pl-7 last:border-transparent last:pb-0 sm:grid-cols-[120px_1fr]">
      <span className="absolute -left-[13px] top-0 grid h-6 w-6 place-items-center rounded-full border-2 border-brand-500 bg-white text-xs font-bold text-brand-700">
        {number}
      </span>
      <div>
        <p className="text-xs font-bold uppercase tracking-wide text-brand-700">{period}</p>
        <p className="mt-1 text-sm font-bold text-ink">{title}</p>
      </div>
      <div className="text-sm leading-relaxed text-ink-soft">{children}</div>
    </li>
  );
}

function ActionList({ items, idPrefix, completed = {}, onToggle }) {
  return (
    <ul className="mt-3 space-y-2.5">
      {items.map((item, index) => {
        const id = `${idPrefix}-${index}`;
        const checked = Boolean(completed[id]);
        return (
        <li key={id} className="flex items-start gap-2.5">
          <input
            type="checkbox"
            checked={checked}
            onChange={() => onToggle(id)}
            aria-label={`Đánh dấu hoàn thành: ${item}`}
            className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-teal-600"
          />
          <span className={checked ? "text-ink-muted line-through" : ""}>{item}</span>
        </li>
        );
      })}
    </ul>
  );
}

export default function CareerPlanTab({ cvId }) {
  const [targetId, setTargetId] = useState("");
  const [duration, setDuration] = useState(90);
  const [progressByPlan, setProgressByPlan] = useState(readProgress);
  const matches = useApi(`/candidate/cvs/${cvId}/matches`, { query: { threshold: "0.3" } });
  const results = matches.data?.results ?? [];
  const target = results.find((job) => job.job_posting_id === targetId) ?? results[0];
  const gaps = target?.missing_skills ?? [];
  const otherJobs = target ? results.filter((job) => job.job_posting_id !== target.job_posting_id) : [];
  const prioritySkills = new Map();

  for (const job of otherJobs) {
    for (const skill of job.missing_skills ?? []) {
      const key = typeof skill === "string" ? skill : skill.name;
      const current = prioritySkills.get(key);
      if (current) current.count += 1;
      else prioritySkills.set(key, { skill, count: 1 });
    }
  }

  const sharedGaps = [...prioritySkills.values()]
    .sort((a, b) => b.count - a.count || skillName(a.skill).localeCompare(skillName(b.skill), "vi"))
    .slice(0, 6);
  const firstSkills = gaps.slice(0, 3);
  const projectSkills = gaps.slice(0, 5);
  const firstNames = firstSkills.map(skillName);
  const projectNames = projectSkills.map(skillName);
  const priorityLabels = firstNames.join(", ");
  const projectLabels = projectNames.join(", ");
  const progressId = target ? `${cvId}:${target.job_posting_id}:${duration}` : "";
  const completed = progressByPlan[progressId] ?? {};

  const learningActions = target
    ? gaps.length
      ? duration === 30
        ? [
            `Ngày 1–2: đọc kỹ yêu cầu của vị trí ${target.title}, chọn tối đa 2 kỹ năng còn thiếu để ưu tiên.`,
            `Ngày 3–7: dành khoảng 60–90 phút mỗi ngày học nền tảng ${priorityLabels}; ghi lại khái niệm quan trọng và làm bài tập sau mỗi chủ đề.`,
            "Ngày 8–10: tự làm một bài thực hành không nhìn hướng dẫn, ghi lại lỗi gặp phải và giải thích bằng lời cách sửa.",
          ]
        : [
            `Ngày 1–3: đối chiếu CV với tin ${target.title}; chọn 2–3 kỹ năng ưu tiên từ ${priorityLabels} và ghi rõ mức hiện tại.`,
            `Ngày 4–14: học nền tảng và làm bài tập có hướng dẫn cho ${priorityLabels}; mỗi tuần hoàn thành ít nhất 2 bài thực hành.`,
            "Ngày 15–23: tự giải bài tập theo tình huống gần với công việc, lưu lại cách làm và lỗi đã khắc phục.",
            "Ngày 24–30: làm bài kiểm tra tổng hợp, tự chấm theo tiêu chí đúng chức năng, chất lượng và khả năng giải thích.",
          ]
      : duration === 30
        ? [
            `Ngày 1–2: rà soát yêu cầu ${target.title} và chọn một kỹ năng đã khớp cần đào sâu để tạo khác biệt.`,
            `Ngày 3–7: thực hành phần nâng cao của ${target.matched_skills.slice(0, 2).map(skillName).join(", ") || "kỹ năng chuyên môn"}; ghi lại trade-off và tình huống sử dụng.`,
            "Ngày 8–10: giải một bài toán khó hơn mức cơ bản; tự đánh giá chất lượng, khả năng bảo trì và cách giải thích quyết định kỹ thuật.",
          ]
        : [
            `Ngày 1–5: rà soát yêu cầu ${target.title}, đối chiếu các kỹ năng đã khớp và ghi bằng chứng hiện có cho từng kỹ năng.`,
            `Ngày 6–18: chọn một kỹ năng cốt lõi để đào sâu; thực hành tình huống nâng cao, so sánh các cách giải quyết và ghi rõ ưu/nhược điểm.`,
            "Ngày 19–25: nhờ người có kinh nghiệm review bài làm/CV; ghi lại phản hồi và chọn 2 điểm cần cải thiện.",
            "Ngày 26–30: tự trình bày cách giải quyết một bài toán chuyên môn, bổ sung ví dụ có thể kiểm chứng vào hồ sơ.",
          ]
    : [];

  const projectActions = target
    ? duration === 30
      ? [
          "Ngày 11–12: viết mô tả bài toán, người dùng, chức năng chính và tiêu chí hoàn thành; chia dự án thành phần nhỏ.",
          `Ngày 13–17: xây chức năng chính${gaps.length ? `, dùng ${projectLabels}` : " để chứng minh chiều sâu các kỹ năng đã có"}; lưu lịch sử thay đổi rõ ràng.`,
          `Ngày 18–20: kiểm thử${gaps.length ? ` các kỹ năng ${projectLabels}` : " chức năng chính và các tình huống biên"}, sửa lỗi, triển khai demo và viết hướng dẫn chạy.`,
        ]
      : [
          "Ngày 31–35: xác định bài toán thực tế, người dùng, phạm vi, chức năng và tiêu chí đo kết quả; lập kế hoạch theo tuần.",
          `Ngày 36–49: xây chức năng cốt lõi${gaps.length ? ` và thể hiện ${projectLabels}` : " với tiêu chuẩn chất lượng nâng cao"}; ghi quyết định kỹ thuật và cách xử lý lỗi.`,
          "Ngày 50–56: hoàn thiện chức năng cần thiết, bổ sung kiểm thử và nhờ ít nhất một người khác dùng thử để góp ý.",
          "Ngày 57–60: sửa lỗi quan trọng, triển khai demo, viết README có hướng dẫn cài đặt, ảnh minh họa và kết quả kiểm thử.",
        ]
    : [];

  const profileActions = target
    ? duration === 30
      ? [
          "Ngày 21–23: cập nhật phần dự án trong CV bằng 2–3 gạch đầu dòng theo cấu trúc vấn đề → hành động → kết quả; thêm liên kết demo/mã nguồn nếu có.",
          `Ngày 24–26: soát CV theo yêu cầu ${target.title}; chuẩn bị 3 ví dụ thực tế về kỹ năng và cách giải quyết vấn đề.`,
          "Ngày 27–30: luyện phỏng vấn thử, sửa CV theo phản hồi và chọn 2–3 tin phù hợp để ứng tuyển có điều chỉnh.",
        ]
      : [
          "Ngày 61–67: rà soát dự án cùng người khác, sửa lỗi/usability và bổ sung số liệu có thể xác minh; không tự ghi thành tích chưa đo được.",
          "Ngày 68–74: cập nhật CV và hồ sơ dự án; liên kết từng yêu cầu của vị trí với một ví dụ hoặc sản phẩm cụ thể.",
          `Ngày 75–82: luyện câu hỏi chuyên môn cho ${target.title}; tập trình bày dự án trong 3–5 phút và chuẩn bị câu hỏi cho nhà tuyển dụng.`,
          "Ngày 83–90: chọn tin còn tuyển phù hợp, điều chỉnh CV/thư giới thiệu, theo dõi phản hồi và ghi lại câu hỏi cần cải thiện.",
        ]
    : [];
  const actionGroups = [
    ["learning", learningActions],
    ["project", projectActions],
    ["profile", profileActions],
  ];
  const allActionIds = actionGroups.flatMap(([group, items]) => items.map((_, index) => `${group}-${index}`));
  const completedCount = allActionIds.filter((id) => completed[id]).length;

  function toggleAction(actionId) {
    const next = { ...completed, [actionId]: !completed[actionId] };
    const updated = { ...progressByPlan, [progressId]: next };
    setProgressByPlan(updated);
    try {
      localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Tiến độ vẫn được giữ trong React state nếu trình duyệt chặn localStorage.
    }
  }

  if (matches.error) return <ErrorState error={matches.error} onRetry={matches.reload} />;
  if (!matches.data) {
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-sm text-ink-muted">
        <Spinner className="h-7 w-7" /> Đang đối chiếu CV với nhu cầu tuyển dụng...
      </div>
    );
  }

  if (!results.length) {
    return (
      <EmptyState icon={Compass} title="Chưa có tin phù hợp để lập lộ trình">
        Hãy kiểm tra tab “Việc làm phù hợp”, thử hạ ngưỡng lọc hoặc tải CV mới có thông tin kỹ năng và kinh nghiệm rõ hơn.
        <div className="mt-4">
          <Link to="/jobs" className="btn btn-secondary">
            Khám phá việc làm <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </EmptyState>
    );
  }

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-2xl bg-gradient-to-br from-ink to-slate-800 p-6 text-white sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-teal-100">
              <Compass className="h-4 w-4" aria-hidden /> Lộ trình dựa trên CV thật và tin đang tuyển
            </span>
            <h2 className="mt-4 text-2xl font-extrabold tracking-tight sm:text-3xl">Biến khoảng cách kỹ năng thành bước tiến nghề nghiệp</h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-200">
              Chọn vị trí mục tiêu. Hệ thống đối chiếu kỹ năng đã nhận diện trong CV với yêu cầu bắt buộc ở tin tuyển dụng,
              rồi sắp xếp thành kế hoạch hành động theo thời hạn bạn chọn.
            </p>
          </div>
          <div className="grid h-14 w-14 place-items-center rounded-2xl bg-teal-400/15 text-teal-200">
            <Target className="h-7 w-7" aria-hidden />
          </div>
        </div>
      </section>

      <section className="card grid gap-5 p-5 sm:grid-cols-[1fr_auto] sm:items-end sm:p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <label>
            <span className="label">Vị trí muốn hướng tới</span>
            <select
              className="input"
              value={target?.job_posting_id ?? ""}
              onChange={(event) => setTargetId(event.target.value)}
            >
              {results.map((job) => (
                <option key={job.job_posting_id} value={job.job_posting_id}>
                  {job.title} · {Math.round(job.match_percent)}% phù hợp
                </option>
              ))}
            </select>
          </label>
          <fieldset>
            <legend className="label">Thời hạn lộ trình</legend>
            <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-1" aria-label="Thời hạn lộ trình">
              {[30, 90].map((days) => (
                <button
                  key={days}
                  type="button"
                  aria-pressed={duration === days}
                  onClick={() => setDuration(days)}
                  className={`flex-1 rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
                    duration === days ? "bg-white text-brand-700 shadow-sm" : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {days} ngày
                </button>
              ))}
            </div>
          </fieldset>
        </div>
        {target && (
          <div className="flex items-center gap-3 sm:min-w-48">
            <div className="flex-1 sm:w-36">
              <div className="mb-1 flex justify-between text-xs text-ink-muted">
                <span>Độ phù hợp hiện tại</span>
                <strong className="text-ink">{Math.round(target.match_percent)}%</strong>
              </div>
              <Meter value={target.match_percent} tone="neutral" size="sm" label="Độ phù hợp hiện tại" />
            </div>
          </div>
        )}
      </section>

      {target && (
        <>
          <section className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
            <div className="card p-5 sm:p-6">
              <div className="flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
                  <BriefcaseBusiness className="h-5 w-5" aria-hidden />
                </span>
                <div>
                  <h3 className="font-bold text-ink">Mục tiêu: {target.title}</h3>
                  <p className="mt-1 text-sm text-ink-muted">{target.company_name || target.industry_name || "Cơ hội nghề nghiệp phù hợp"}</p>
                </div>
              </div>
              <div className="mt-5">
                <p className="mb-2 text-sm font-semibold text-ink">Kỹ năng bắt buộc còn thiếu ({gaps.length})</p>
                {gaps.length ? (
                  <>
                    <SkillChips skills={gaps} tone="missing" />
                    <p className="mt-3 text-xs leading-relaxed text-ink-muted">
                      Đây là kỹ năng được tin tuyển dụng đánh dấu bắt buộc nhưng chưa nhận diện thấy trong CV; hãy học và bổ sung bằng ví dụ thực tế, không chỉ thêm từ khóa.
                    </p>
                  </>
                ) : (
                  <p className="rounded-xl bg-emerald-50 p-4 text-sm leading-relaxed text-emerald-800">
                    CV hiện đã có các kỹ năng bắt buộc mà hệ thống nhận diện cho tin này. Hãy tập trung chứng minh mức độ thành thạo bằng kết quả và dự án cụ thể.
                  </p>
                )}
              </div>
              <div className="mt-5 border-t border-slate-100 pt-4">
                <p className="mb-2 text-xs font-semibold text-ink-muted">Kỹ năng đã khớp</p>
                <SkillChips skills={target.matched_skills} tone="good" />
              </div>
            </div>

            <aside className="card p-5 sm:p-6">
              <h3 className="flex items-center gap-2 font-bold text-ink">
                <BookOpenCheck className="h-5 w-5 text-brand-600" aria-hidden /> Kỹ năng mở rộng sang vị trí khác
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-ink-muted">
                Đây là các kỹ năng thiếu ở những tin phù hợp khác, không thuộc danh sách thiếu của mục tiêu đang chọn.
              </p>
              {otherJobs.length > 0 && sharedGaps.length > 0 ? (
                <ul className="mt-4 space-y-3">
                  {sharedGaps.map(({ skill, count }) => (
                    <li key={typeof skill === "string" ? skill : skill.name} className="flex items-center justify-between gap-3 text-sm">
                      <span className="font-medium text-ink">{skillName(skill)}</span>
                      <span className="shrink-0 rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700">
                        {count}/{otherJobs.length} tin khác
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-sm leading-relaxed text-ink-soft">
                  {otherJobs.length
                    ? "Không có kỹ năng bắt buộc còn thiếu lặp lại ở các vị trí khác."
                    : "Chưa có vị trí phù hợp khác để so sánh. Chọn thêm mục tiêu khác để xem kỹ năng mở rộng."}
                </p>
              )}
            </aside>
          </section>

          <section className="card p-5 sm:p-7">
            <div className="mb-7 flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-700">
                <CalendarDays className="h-5 w-5" aria-hidden />
              </span>
              <div>
                <h3 className="text-lg font-bold text-ink">Kế hoạch hành động {duration} ngày</h3>
                <p className="mt-1 text-sm text-ink-muted">Các mốc tham khảo có thể điều chỉnh theo thời gian và kinh nghiệm của bạn.</p>
              </div>
            </div>
            <div className="mb-6 rounded-xl bg-slate-50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <p className="font-semibold text-ink">Tiến độ công việc</p>
                <p className="text-ink-muted">{completedCount}/{allActionIds.length} việc đã hoàn thành</p>
              </div>
              <div
                className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200"
                role="progressbar"
                aria-label="Tiến độ lộ trình"
                aria-valuemin={0}
                aria-valuemax={allActionIds.length}
                aria-valuenow={completedCount}
              >
                <div
                  className="h-full rounded-full bg-brand-600 transition-all"
                  style={{ width: `${allActionIds.length ? (completedCount / allActionIds.length) * 100 : 0}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-ink-muted">Đánh dấu từng việc đã làm; tiến độ được lưu trên trình duyệt này theo CV, vị trí và thời hạn.</p>
            </div>
            <ol>
              <RoadmapStep
                number="1"
                period={duration === 30 ? "Ngày 1–10" : "Ngày 1–30"}
                title={gaps.length ? "Bù nền tảng kỹ năng còn thiếu" : "Đào sâu và kiểm chứng kỹ năng hiện có"}
              >
                {gaps.length ? (
                  <>Bắt đầu bằng {priorityLabels}. Chia thời gian giữa học có mục tiêu và tự làm bài tập; đừng chỉ xem video hoặc thêm tên công nghệ vào CV.</>
                ) : (
                  <>Tin mục tiêu hiện không có kỹ năng bắt buộc nào thiếu so với CV. Thay vì học lại phần đã biết, hãy đào sâu {target.matched_skills.slice(0, 3).map(skillName).join(", ") || "các kỹ năng đã khớp"} và xác định phần việc chưa có minh chứng thực tế.</>
                )}
                <ActionList idPrefix="learning" items={learningActions} completed={completed} onToggle={toggleAction} />
                <p className="mt-3 rounded-lg bg-brand-50 p-3 text-xs leading-relaxed text-brand-900">
                  <strong>Kết quả cần đạt:</strong>{" "}
                  {gaps.length
                    ? "có ghi chú học tập, bài thực hành chạy được và tự giải thích được ít nhất một ví dụ cho mỗi kỹ năng ưu tiên."
                    : "có bài thực hành nâng cao và giải thích được lựa chọn kỹ thuật, giới hạn cũng như tình huống áp dụng."}
                </p>
              </RoadmapStep>
              <RoadmapStep number="2" period={duration === 30 ? "Ngày 11–20" : "Ngày 31–60"} title="Tạo minh chứng qua dự án">
                Làm sản phẩm nhỏ mô phỏng công việc <strong>{target.title}</strong>
                {gaps.length
                  ? <> và chủ động thể hiện các kỹ năng còn thiếu {projectLabels}.</>
                  : <> để chứng minh chiều sâu các kỹ năng đã khớp: khả năng thiết kế, chất lượng, kiểm thử và giải quyết tình huống thực tế.</>}
                {" "}Chọn phạm vi vừa sức, ưu tiên hoàn thành sản phẩm chạy được và có thể trình bày.
                <ActionList idPrefix="project" items={projectActions} completed={completed} onToggle={toggleAction} />
                <p className="mt-3 rounded-lg bg-brand-50 p-3 text-xs leading-relaxed text-brand-900">
                  <strong>Kết quả cần đạt:</strong> một dự án có mã nguồn hoặc sản phẩm xem được, hướng dẫn rõ ràng và minh chứng cụ thể cho kỹ năng mục tiêu.
                </p>
              </RoadmapStep>
              <RoadmapStep number="3" period={duration === 30 ? "Ngày 21–30" : "Ngày 61–90"} title="Cập nhật hồ sơ và ứng tuyển có mục tiêu">
                Biến sản phẩm thành bằng chứng nghề nghiệp: mô tả rõ vấn đề, việc bạn làm, công nghệ sử dụng và kết quả có thể kiểm chứng. Chỉ đưa vào CV những gì bạn thực sự đã thực hành.
                <ActionList idPrefix="profile" items={profileActions} completed={completed} onToggle={toggleAction} />
                <p className="mt-3 rounded-lg bg-brand-50 p-3 text-xs leading-relaxed text-brand-900">
                  <strong>Kết quả cần đạt:</strong> CV có minh chứng mới, hồ sơ dự án dễ kiểm chứng và danh sách tin đã ứng tuyển/theo dõi.
                </p>
                <div className="mt-3">
                  <Link to={`/jobs/${target.job_posting_id}`} className="btn btn-secondary btn-sm">
                    Xem tin mục tiêu <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </RoadmapStep>
            </ol>
            <p className="mt-6 flex items-start gap-2 rounded-xl bg-slate-50 p-4 text-xs leading-relaxed text-ink-muted">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden />
              Lộ trình được suy ra từ kỹ năng trong CV và yêu cầu của tin đang tuyển, không phải cam kết việc làm hay đánh giá năng lực tuyệt đối.
            </p>
          </section>
        </>
      )}
    </div>
  );
}
