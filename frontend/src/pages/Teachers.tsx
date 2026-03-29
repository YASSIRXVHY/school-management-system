import { useEffect, useState } from "react";
import { api } from "../api/client";
import { Modal } from "../components/Modal";
import { PageHeader } from "../components/PageHeader";
import { btnPrimary, btnSecondary, inputCls, labelCls } from "../components/formStyles";

type Row = {
  id: string;
  employeeId: string;
  department: string | null;
  user: { firstName: string; lastName: string; email: string };
  assignments: { class: { name: string }; subject: { name: string } }[];
};

export function Teachers(): React.ReactElement {
  const [search, setSearch] = useState("");
  const [items, setItems] = useState<Row[]>([]);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({
    email: "",
    password: "",
    firstName: "",
    lastName: "",
    phone: "",
    employeeId: "",
    department: "",
  });
  const [formMsg, setFormMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  async function reload(): Promise<void> {
    const q = new URLSearchParams({ page: "1", pageSize: "50" });
    if (search) {
      q.set("search", search);
    }
    const res = await api<{ items: Row[] }>(`/api/teachers?${q}`);
    setItems(res.items);
  }

  useEffect(() => {
    const t = setTimeout(() => void reload(), 300);
    return () => clearTimeout(t);
  }, [search]);

  async function submitTeacher(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setFormMsg(null);
    try {
      await api("/api/users", {
        method: "POST",
        body: JSON.stringify({
          role: "TEACHER",
          email: form.email.trim(),
          password: form.password,
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          phone: form.phone.trim() || undefined,
          employeeId: form.employeeId.trim(),
          department: form.department.trim() || undefined,
        }),
      });
      setForm({
        email: "",
        password: "",
        firstName: "",
        lastName: "",
        phone: "",
        employeeId: "",
        department: "",
      });
      setFormMsg({ type: "ok", text: "Teacher hired — assign classes under Classes → Teaching assignments." });
      await reload();
    } catch (err) {
      setFormMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Could not create teacher.",
      });
    }
  }

  return (
    <div>
      <PageHeader
        title="Faculty directory"
        description="Manage teaching staff. After adding a teacher, link them to class sections and subjects from the Classes page."
        actions={
          <button type="button" className={btnPrimary} onClick={() => setModal(true)}>
            + Add teacher
          </button>
        }
      />

      <input
        type="search"
        placeholder="Search by name, employee ID, or department…"
        className={`mb-6 max-w-md ${inputCls}`}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      <div className="grid gap-4 md:grid-cols-2">
        {items.map((t) => (
          <article
            key={t.id}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/40"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-semibold text-slate-900 dark:text-white">
                  {t.user.firstName} {t.user.lastName}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400">{t.user.email}</p>
              </div>
              <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 font-mono text-xs font-medium text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200">
                {t.employeeId}
              </span>
            </div>
            {t.department ? (
              <p className="mt-2 text-xs font-medium uppercase tracking-wide text-slate-500">{t.department}</p>
            ) : null}
            <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
              <p className="text-xs font-semibold uppercase text-slate-500">Teaching load</p>
              <ul className="mt-2 space-y-1 text-sm text-slate-600 dark:text-slate-400">
                {t.assignments.length === 0 ? (
                  <li className="italic text-slate-400">No assignments yet — use Classes to assign.</li>
                ) : (
                  t.assignments.map((a) => (
                    <li key={`${t.id}-${a.class.name}-${a.subject.name}`}>
                      <span className="font-medium text-slate-800 dark:text-slate-200">{a.subject.name}</span>
                      <span className="text-slate-400"> · </span>
                      {a.class.name}
                    </li>
                  ))
                )}
              </ul>
            </div>
          </article>
        ))}
      </div>

      <Modal title="Add teacher" isOpen={modal} onClose={() => { setModal(false); setFormMsg(null); }}>
        <form onSubmit={(e) => void submitTeacher(e)} className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Staff receive their own login. Password must be at least 8 characters.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className={labelCls}>Work email</label>
              <input
                type="email"
                required
                className={inputCls}
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>Initial password</label>
              <input
                type="password"
                required
                minLength={8}
                className={inputCls}
                value={form.password}
                onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
              />
            </div>
            <div>
              <label className={labelCls}>First name</label>
              <input
                required
                className={inputCls}
                value={form.firstName}
                onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))}
              />
            </div>
            <div>
              <label className={labelCls}>Last name</label>
              <input
                required
                className={inputCls}
                value={form.lastName}
                onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))}
              />
            </div>
            <div>
              <label className={labelCls}>Employee ID</label>
              <input
                required
                className={inputCls}
                value={form.employeeId}
                onChange={(e) => setForm((f) => ({ ...f, employeeId: e.target.value }))}
                placeholder="e.g. T-1002"
              />
            </div>
            <div>
              <label className={labelCls}>Department (optional)</label>
              <input
                className={inputCls}
                value={form.department}
                onChange={(e) => setForm((f) => ({ ...f, department: e.target.value }))}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>Phone (optional)</label>
              <input
                type="tel"
                className={inputCls}
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
              />
            </div>
          </div>
          {formMsg ? (
            <p
              className={`text-sm ${formMsg.type === "ok" ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}
            >
              {formMsg.text}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2 pt-2">
            <button type="submit" className={btnPrimary}>
              Create teacher
            </button>
            <button type="button" className={btnSecondary} onClick={() => setModal(false)}>
              Cancel
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
