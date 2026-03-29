import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { Modal } from "../components/Modal";
import { PageHeader } from "../components/PageHeader";
import { btnPrimary, btnSecondary, inputCls, labelCls, selectCls, tableWrap } from "../components/formStyles";

type StudentRow = {
  id: string;
  studentNumber: string;
  user: { firstName: string; lastName: string; email: string };
  class?: { name: string } | null;
};

type ClassOpt = { id: string; name: string };

export function Students(): React.ReactElement {
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [items, setItems] = useState<StudentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(false);
  const [classes, setClasses] = useState<ClassOpt[]>([]);
  const [form, setForm] = useState({
    email: "",
    password: "",
    firstName: "",
    lastName: "",
    phone: "",
    studentNumber: "",
    dateOfBirth: "",
    classId: "",
  });
  const [formMsg, setFormMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  async function reloadList(): Promise<void> {
    setLoading(true);
    try {
      const q = new URLSearchParams({ page: "1", pageSize: "50" });
      if (search) {
        q.set("search", search);
      }
      const res = await api<{ items: StudentRow[] }>(`/api/students?${q}`);
      setItems(res.items);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const t = setTimeout(() => void reloadList(), 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    if (user?.role !== "ADMIN" || !modal) {
      return;
    }
    void (async () => {
      const res = await api<{ items: ClassOpt[] }>("/api/classes?pageSize=200");
      setClasses(res.items);
    })();
  }, [user?.role, modal]);

  async function submitStudent(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setFormMsg(null);
    try {
      await api("/api/users", {
        method: "POST",
        body: JSON.stringify({
          role: "STUDENT",
          email: form.email.trim(),
          password: form.password,
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          phone: form.phone.trim() || undefined,
          studentNumber: form.studentNumber.trim(),
          dateOfBirth: form.dateOfBirth ? form.dateOfBirth : undefined,
          ...(form.classId ? { classId: form.classId } : {}),
        }),
      });
      setForm({
        email: "",
        password: "",
        firstName: "",
        lastName: "",
        phone: "",
        studentNumber: "",
        dateOfBirth: "",
        classId: "",
      });
      setFormMsg({ type: "ok", text: "Student account created. They can sign in with this email and password." });
      await reloadList();
    } catch (err) {
      setFormMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Could not create student.",
      });
    }
  }

  const isAdmin = user?.role === "ADMIN";

  return (
    <div>
      <PageHeader
        title={user?.role === "STUDENT" ? "My profile" : "Student roster"}
        description={
          user?.role === "STUDENT"
            ? "Your enrollment and school record."
            : "Search learners, open profiles, and register new students."
        }
        actions={
          isAdmin ? (
            <>
              <button type="button" className={btnPrimary} onClick={() => setModal(true)}>
                + Add student
              </button>
            </>
          ) : undefined
        }
      />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <input
          type="search"
          placeholder="Search name, email, student number…"
          className={`max-w-md ${inputCls}`}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className={tableWrap}>
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-slate-100 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
            <tr>
              <th className="px-4 py-3">Student ID</th>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Homeroom</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {loading ? (
              <tr>
                <td colSpan={4} className="px-4 py-10 text-center text-slate-500">
                  Loading roster…
                </td>
              </tr>
            ) : (
              items.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30">
                  <td className="px-4 py-3 font-mono text-xs text-slate-700 dark:text-slate-300">
                    {s.studentNumber}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900 dark:text-white">
                      {s.user.firstName} {s.user.lastName}
                    </div>
                    <div className="text-xs text-slate-500">{s.user.email}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-400">{s.class?.name ?? "—"}</td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      to={`/students/${s.id}`}
                      className="text-sm font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
                    >
                      View profile →
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Modal title="Register new student" isOpen={modal} onClose={() => { setModal(false); setFormMsg(null); }}>
        <form onSubmit={(e) => void submitStudent(e)} className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Creates a login for the student. Minimum password length is 8 characters.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className={labelCls} htmlFor="st-email">
                School email
              </label>
              <input
                id="st-email"
                type="email"
                required
                autoComplete="off"
                className={inputCls}
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls} htmlFor="st-pass">
                Initial password
              </label>
              <input
                id="st-pass"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                className={inputCls}
                value={form.password}
                onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
              />
            </div>
            <div>
              <label className={labelCls} htmlFor="st-fn">
                First name
              </label>
              <input
                id="st-fn"
                required
                className={inputCls}
                value={form.firstName}
                onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))}
              />
            </div>
            <div>
              <label className={labelCls} htmlFor="st-ln">
                Last name
              </label>
              <input
                id="st-ln"
                required
                className={inputCls}
                value={form.lastName}
                onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))}
              />
            </div>
            <div>
              <label className={labelCls} htmlFor="st-num">
                Student number
              </label>
              <input
                id="st-num"
                required
                className={inputCls}
                value={form.studentNumber}
                onChange={(e) => setForm((f) => ({ ...f, studentNumber: e.target.value }))}
                placeholder="e.g. STU-10002"
              />
            </div>
            <div>
              <label className={labelCls} htmlFor="st-dob">
                Date of birth
              </label>
              <input
                id="st-dob"
                type="date"
                className={inputCls}
                value={form.dateOfBirth}
                onChange={(e) => setForm((f) => ({ ...f, dateOfBirth: e.target.value }))}
              />
            </div>
            <div>
              <label className={labelCls} htmlFor="st-phone">
                Phone (optional)
              </label>
              <input
                id="st-phone"
                type="tel"
                className={inputCls}
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
              />
            </div>
            <div>
              <label className={labelCls} htmlFor="st-class">
                Homeroom class (optional)
              </label>
              <select
                id="st-class"
                className={selectCls}
                value={form.classId}
                onChange={(e) => setForm((f) => ({ ...f, classId: e.target.value }))}
              >
                <option value="">— None yet —</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {formMsg ? (
            <p
              className={`text-sm ${formMsg.type === "ok" ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}
              role={formMsg.type === "err" ? "alert" : undefined}
            >
              {formMsg.text}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2 pt-2">
            <button type="submit" className={btnPrimary}>
              Create student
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
