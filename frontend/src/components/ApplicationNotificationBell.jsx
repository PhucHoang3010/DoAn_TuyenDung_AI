import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { Bell, Check, X } from "lucide-react";
import { useToast } from "../context/ToastContext.jsx";
import { api } from "../lib/api.js";
import { APPLICATION_STATUS, timeAgo } from "../lib/format.js";
import { Spinner } from "./ui.jsx";

const POLL_INTERVAL_MS = 15_000;

export default function ApplicationNotificationBell({ role }) {
  const toast = useToast();
  const navigate = useNavigate();
  const rootRef = useRef(null);
  const knownIdsRef = useRef(null);
  const [notifications, setNotifications] = useState(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [acceptingId, setAcceptingId] = useState(null);
  const [selectedInvitation, setSelectedInvitation] = useState(null);
  const isRecruiter = role === "recruiter";
  const notificationPath = isRecruiter ? "/recruiter/notifications" : "/candidate/notifications";

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const next = await api(notificationPath);
        if (!active) return;

        if (knownIdsRef.current) {
          const knownIds = knownIdsRef.current;
          const newCount = next.filter((item) => !knownIds.has(item.id) && !item.read_at).length;
          if (newCount > 0) {
            toast.info(
              isRecruiter
                ? `Bạn có ${newCount} hồ sơ ứng tuyển mới.`
                : `Nhà tuyển dụng vừa cập nhật ${newCount} hồ sơ ứng tuyển của bạn.`
            );
          }
        }

        knownIdsRef.current = new Set(next.map((item) => item.id));
        setNotifications(next);
        setError("");
      } catch (err) {
        if (active) setError(err.message);
      }
    }

    load();
    const timer = window.setInterval(load, POLL_INTERVAL_MS);
    return () => {
      active = false;
      window.clearInterval(timer);
      knownIdsRef.current = null;
    };
  }, [isRecruiter, notificationPath, toast]);

  useEffect(() => {
    const close = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  useEffect(() => {
    if (!selectedInvitation) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setSelectedInvitation(null);
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [selectedInvitation]);

  const unreadCount = notifications?.filter((item) => !item.read_at).length ?? 0;

  async function openNotification(item) {
    setOpen(false);
    if (!item.read_at) {
      try {
        const result = await api(`${notificationPath}/${item.id}/read`, { method: "PATCH" });
        setNotifications((current) =>
          current?.map((notification) =>
            notification.id === item.id ? { ...notification, read_at: result.read_at } : notification
          )
        );
      } catch (err) {
        toast.error(err.message);
      }
    }
    navigate(isRecruiter ? `/recruiter/jobs/${item.job_id}` : "/candidate/applications");
  }

  async function acceptInterview(item) {
    setAcceptingId(item.id);
    try {
      await api(`/candidate/applications/${item.application_id}/interview-response`, { method: "POST" });
      const readAt = new Date().toISOString();
      setNotifications((current) =>
        current?.map((notification) =>
          notification.application_id === item.application_id && notification.can_accept_interview
            ? {
                ...notification,
                can_accept_interview: false,
                interview_response: "accepted",
                read_at: notification.read_at ?? readAt,
              }
            : notification
        )
      );
      setSelectedInvitation(null);
      toast.success("Đã xác nhận phỏng vấn; nhà tuyển dụng đã được thông báo.");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setAcceptingId(null);
    }
  }

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        className="relative grid h-10 w-10 place-items-center rounded-xl text-ink-soft hover:bg-slate-100"
        onClick={() => setOpen((value) => !value)}
        aria-label={unreadCount ? `Thông báo, ${unreadCount} mục mới` : "Thông báo"}
        aria-expanded={open}
      >
        <Bell className="h-5 w-5" aria-hidden />
        {unreadCount > 0 && (
          <span className="absolute right-1 top-1 grid min-h-4 min-w-4 place-items-center rounded-full bg-red-600 px-1 text-[10px] font-bold leading-4 text-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>
      {open && (
        <section className="absolute right-0 z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lift">
          <div className="border-b border-slate-100 px-4 py-3">
            <h2 className="text-sm font-bold text-ink">{isRecruiter ? "Hồ sơ ứng tuyển mới" : "Cập nhật hồ sơ ứng tuyển"}</h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              {isRecruiter ? "Chọn thông báo để xem hồ sơ ứng viên." : "Chọn thông báo để xem trạng thái hồ sơ."}
            </p>
          </div>
          {error && <p className="px-4 py-3 text-sm text-red-700" role="alert">{error}</p>}
          {!notifications ? (
            <p className="px-4 py-5 text-sm text-ink-muted">Đang tải thông báo...</p>
          ) : notifications.length === 0 ? (
            <p className="px-4 py-5 text-sm text-ink-muted">
              {isRecruiter ? "Chưa có hồ sơ ứng tuyển mới." : "Chưa có cập nhật hồ sơ."}
            </p>
          ) : (
            <ul className="max-h-96 overflow-y-auto">
              {notifications.map((item) => (
                <li key={item.id}>
                  <div className={`border-b border-slate-100 px-4 py-3 ${item.read_at ? "" : "bg-brand-50/60"}`}>
                    <button type="button" onClick={() => openNotification(item)} className="w-full text-left">
                      <span className="block text-sm font-semibold text-ink">
                        {isRecruiter
                          ? item.notification_type === "interview_accepted"
                            ? `${item.candidate_name || "Ứng viên"} xác nhận phỏng vấn`
                            : `${item.candidate_name || "Ứng viên"} đã ứng tuyển`
                          : `Trạng thái: ${APPLICATION_STATUS[item.status]?.label ?? item.status}`}
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-ink-soft">
                        {isRecruiter ? item.job_title : `${item.job_title} · ${item.company_name}`}
                      </span>
                      {!isRecruiter && item.message && (
                        <span className="mt-1 block whitespace-pre-line text-xs leading-relaxed text-ink-soft">{item.message}</span>
                      )}
                      {isRecruiter && item.message && item.notification_type === "interview_accepted" && (
                        <span className="mt-1 block text-xs text-ink-soft">{item.message}</span>
                      )}
                      <span className="mt-1 block text-xs text-ink-muted">{timeAgo(item.created_at)}</span>
                    </button>
                    {!isRecruiter && item.can_accept_interview && (
                      <button
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          setSelectedInvitation(item);
                        }}
                        className="btn btn-primary btn-sm mt-3 w-full"
                      >
                        <Check className="h-4 w-4" />
                        Xác nhận phỏng vấn
                      </button>
                    )}
                    {!isRecruiter && item.interview_response === "accepted" && (
                      <p className="mt-2 text-xs font-semibold text-emerald-700">Đã xác nhận tham gia phỏng vấn</p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      {selectedInvitation &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setSelectedInvitation(null);
            }}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="interview-invitation-title"
              className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
            >
              <header className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-100 px-6 py-5">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">Thư mời phỏng vấn</p>
                  <h2 id="interview-invitation-title" className="mt-1 text-lg font-bold text-ink">
                    {selectedInvitation.job_title}
                  </h2>
                  <p className="mt-1 text-sm text-ink-soft">{selectedInvitation.company_name}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedInvitation(null)}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-ink-soft hover:bg-slate-100"
                  aria-label="Đóng thư mời"
                >
                  <X className="h-5 w-5" aria-hidden />
                </button>
              </header>
              <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6">
                <p className="whitespace-pre-wrap break-words text-base leading-7 text-ink">
                  {selectedInvitation.message}
                </p>
              </div>
              <footer className="flex shrink-0 flex-col-reverse gap-3 border-t border-slate-100 bg-slate-50 px-6 py-4 sm:flex-row sm:justify-end">
                <button type="button" className="btn btn-secondary" onClick={() => setSelectedInvitation(null)}>
                  Đóng thư
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => acceptInterview(selectedInvitation)}
                  disabled={acceptingId === selectedInvitation.id}
                >
                  {acceptingId === selectedInvitation.id ? (
                    <Spinner className="h-4 w-4 text-white" />
                  ) : (
                    <Check className="h-4 w-4" />
                  )}
                  {acceptingId === selectedInvitation.id ? "Đang xác nhận..." : "Xác nhận phỏng vấn"}
                </button>
              </footer>
            </section>
          </div>,
          document.body
        )}
    </div>
  );
}
