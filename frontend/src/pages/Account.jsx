import { useState } from "react";
import { Save } from "lucide-react";
import { Alert, Field, PageHeader, Spinner } from "../components/ui.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import { api } from "../lib/api.js";
import { ROLE_LABEL } from "../lib/format.js";
import { useDocumentTitle } from "../lib/hooks.js";

export default function Account() {
  useDocumentTitle("Hồ sơ tài khoản");
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState(() => ({ ...user.profile }));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const updated = await api("/auth/me/profile", { method: "PUT", body: form });
      setUser(updated);
      toast.success("Đã lưu hồ sơ");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="container-page max-w-3xl py-10">
      <PageHeader title="Hồ sơ tài khoản" description={`${ROLE_LABEL[user.role]} · ${user.email}`} />
      <form onSubmit={submit} className="card mt-6 space-y-5 p-6 sm:p-8">
        {error && <Alert tone="error">{error}</Alert>}
        {user.role === "candidate" ? (
          <>
            <Field label="Họ và tên" htmlFor="acc-name">
              <input id="acc-name" className="input" value={form.full_name ?? ""} onChange={set("full_name")} required />
            </Field>
            <Field label="Chức danh / giới thiệu ngắn" hint="Hiển thị cho nhà tuyển dụng khi AI gợi ý hồ sơ của bạn" htmlFor="acc-headline">
              <input id="acc-headline" className="input" value={form.headline ?? ""} onChange={set("headline")} placeholder="VD: Backend Developer · 3 năm kinh nghiệm" />
            </Field>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Số điện thoại" hint="Chỉ hiển thị với nhà tuyển dụng bạn đã ứng tuyển" htmlFor="acc-phone">
                <input id="acc-phone" className="input" value={form.phone ?? ""} onChange={set("phone")} inputMode="tel" />
              </Field>
              <Field label="Nơi sinh sống / làm việc" htmlFor="acc-location">
                <input id="acc-location" className="input" value={form.location ?? ""} onChange={set("location")} />
              </Field>
            </div>
          </>
        ) : (
          <>
            <Field label="Tên công ty" htmlFor="acc-company">
              <input id="acc-company" className="input" value={form.company_name ?? ""} onChange={set("company_name")} required />
            </Field>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Mã số thuế" hint="Liên hệ bộ phận hỗ trợ nếu cần thay đổi" htmlFor="acc-tax">
                <input id="acc-tax" className="input" value={form.tax_code ?? ""} disabled />
              </Field>
              <Field label="Website" htmlFor="acc-web">
                <input id="acc-web" className="input" value={form.website ?? ""} onChange={set("website")} placeholder="https://..." />
              </Field>
            </div>
          </>
        )}
        <div className="flex justify-end">
          <button className="btn btn-primary" disabled={saving}>
            {saving ? <Spinner className="h-4 w-4 text-white" /> : <Save className="h-4 w-4" />} Lưu thay đổi
          </button>
        </div>
      </form>
    </div>
  );
}
