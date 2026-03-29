import { useEffect, useState } from "react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { PageHeader } from "../components/PageHeader";
import {
  btnPrimary,
  cardCls,
  cardTitle,
  inputCls,
  labelCls,
  selectCls,
} from "../components/formStyles";

type ClassRow = {
  id: string;
  name: string;
  gradeLevel: string;
  academicYear: string;
  room: string | null;
  _count: { students: number };
  assignments: {
    subject: { name: string };
    teacher: { user: { firstName: string; lastName: string } };
  }[];
};

type Opt = { id: string; name: string };

export function Classes(): React.ReactElement {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";
  const [items, setItems] = useState<ClassRow[]>([]);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState({ name: "", gradeLevel: "", academicYear: "", room: "" });
  const [classMsg, setClassMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [subjects, setSubjects] = useState<{ id: string; name: string }[]>([]);
  const [teachers, setTeachers] = useState<{ id: string; label: string }[]>([]);
  const [students, setStudents] = useState<{ id: string; label: string }[]>([]);

  const [assign, setAssign] = useState({ classId: "", subjectId: "", teacherId: "" });
  const [assignMsg, setAssignMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [enroll, setEnroll] = useState({ classId: "", studentId: "" });
  const [enrollMsg, setEnrollMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  async function reload(): Promise<void> {
    const q = new URLSearchParams({ page: "1", pageSize: "50" });
    if (search) {
      q.set("search", search);
    }
    const res = await api<{ items: ClassRow[] }>(`/api/classes?${q}`);
    setItems(res.items);
  }

  useEffect(() => {
    const t = setTimeout(() => void reload(), 250);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    if (!isAdmin) {
      return;
    }
    void (async () => {
      const [subRes, teachRes, studRes] = await Promise.all([
        api<{ items: { id: string; name: string }[] }>("/api/classes/subjects"),
        api<{
          items: {
            id: string;
            user: { firstName: string; lastName: string };
            employeeId: string;
          }[];
        }>("/api/teachers?pageSize=200"),
        api<{
          items: {
            id: string;
            studentNumber: string;
            user: { firstName: string; lastName: string };
          }[];
        }>("/api/students?pageSize=500"),
      ]);
      setSubjects(subRes.items);
      setTeachers(
        teachRes.items.map((t) => ({
          id: t.id,
          label: `${t.user.lastName}, ${t.user.firstName} (${t.employeeId})`,
        }))
      );
      setStudents(
        studRes.items.map((s) => ({
          id: s.id,
          label: `${s.user.lastName}, ${s.user.firstName} · ${s.studentNumber}`,
        }))
      );
    })();
  }, [isAdmin]);

  async function createClass(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setClassMsg(null);
    try {
      await api("/api/classes", {
        method: "POST",
        body: JSON.stringify({
          name: form.name.trim(),
          gradeLevel: form.gradeLevel.trim(),
          academicYear: form.academicYear.trim(),
          room: form.room.trim() || undefined,
        }),
      });
      setForm({ name: "", gradeLevel: "", academicYear: "", room: "" });
      await reload();
      setClassMsg({ type: "ok", text: "Class section created." });
    } catch (err) {
      setClassMsg({ type: "err", text: err instanceof Error ? err.message : "Error" });
    }
  }

  async function submitAssign(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setAssignMsg(null);
    if (!assign.classId || !assign.subjectId || !assign.teacherId) {
      setAssignMsg({ type: "err", text: "Choose class, subject, and teacher." });
      return;
    }
    try {
      await api(`/api/classes/${assign.classId}/assignments`, {
        method: "POST",
        body: JSON.stringify({
          subjectId: assign.subjectId,
          teacherId: assign.teacherId,
        }),
      });
      setAssign((a) => ({ ...a, subjectId: "", teacherId: "" }));
      await reload();
      setAssignMsg({ type: "ok", text: "Teacher assigned to teach this subject in that class." });
    } catch (err) {
      setAssignMsg({ type: "err", text: err instanceof Error ? err.message : "Assignment failed." });
    }
  }

  async function submitEnroll(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setEnrollMsg(null);
    if (!enroll.classId || !enroll.studentId) {
      setEnrollMsg({ type: "err", text: "Choose both class and student." });
      return;
    }
    try {
      await api(`/api/classes/${enroll.classId}/enrollments`, {
        method: "POST",
        body: JSON.stringify({ studentId: enroll.studentId }),
      });
      setEnroll((en) => ({ ...en, studentId: "" }));
      await reload();
      setEnrollMsg({ type: "ok", text: "Student enrolled in class." });
    } catch (err) {
      setEnrollMsg({ type: "err", text: err instanceof Error ? err.message : "Enrollment failed." });
    }
  }

  const classOptions: Opt[] = items.map((c) => ({ id: c.id, name: c.name }));

  return (
    <div>
      <PageHeader
        title="Classes & sections"
        description={
          isAdmin
            ? "Define sections, assign teachers to subjects, and enroll students."
            : "Sections where you teach. Contact the registrar to change rosters."
        }
      />

      <input
        type="search"
        placeholder="Filter by name, grade level, or room…"
        className={`mb-6 max-w-md ${inputCls}`}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      {isAdmin ? (
        <div className="mb-10 grid gap-6 lg:grid-cols-3">
          <form onSubmit={(e) => void createClass(e)} className={cardCls}>
            <h2 className={cardTitle}>New class section</h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Section name must be unique per academic year.
            </p>
            <div className="mt-4 space-y-3">
              <div>
                <label className={labelCls}>Display name</label>
                <input
                  required
                  className={inputCls}
                  placeholder='e.g. Grade 10 — Section B'
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                />
              </div>
              <div>
                <label className={labelCls}>Grade level</label>
                <input
                  required
                  className={inputCls}
                  placeholder="e.g. 10"
                  value={form.gradeLevel}
                  onChange={(e) => setForm((f) => ({ ...f, gradeLevel: e.target.value }))}
                />
              </div>
              <div>
                <label className={labelCls}>Academic year</label>
                <input
                  required
                  className={inputCls}
                  placeholder="e.g. 2025-2026"
                  value={form.academicYear}
                  onChange={(e) => setForm((f) => ({ ...f, academicYear: e.target.value }))}
                />
              </div>
              <div>
                <label className={labelCls}>Room (optional)</label>
                <input
                  className={inputCls}
                  placeholder="e.g. B-14"
                  value={form.room}
                  onChange={(e) => setForm((f) => ({ ...f, room: e.target.value }))}
                />
              </div>
              <button type="submit" className={`${btnPrimary} w-full`}>
                Create section
              </button>
              {classMsg ? (
                <p
                  className={`text-sm ${classMsg.type === "ok" ? "text-emerald-600 dark:text-emerald-400" : "text-red-600"}`}
                >
                  {classMsg.text}
                </p>
              ) : null}
            </div>
          </form>

          <form onSubmit={(e) => void submitAssign(e)} className={cardCls}>
            <h2 className={cardTitle}>Teaching assignment</h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Link a faculty member to a subject in a section. Add subjects under Subjects if missing.
            </p>
            <div className="mt-4 space-y-3">
              <div>
                <label className={labelCls}>Class</label>
                <select
                  required
                  className={selectCls}
                  value={assign.classId}
                  onChange={(e) => setAssign((a) => ({ ...a, classId: e.target.value }))}
                >
                  <option value="">Select section</option>
                  {classOptions.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Subject</label>
                <select
                  required
                  className={selectCls}
                  value={assign.subjectId}
                  onChange={(e) => setAssign((a) => ({ ...a, subjectId: e.target.value }))}
                >
                  <option value="">Select subject</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Teacher</label>
                <select
                  required
                  className={selectCls}
                  value={assign.teacherId}
                  onChange={(e) => setAssign((a) => ({ ...a, teacherId: e.target.value }))}
                >
                  <option value="">Select teacher</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
              <button type="submit" className={`${btnPrimary} w-full`}>
                Save assignment
              </button>
              {assignMsg ? (
                <p
                  className={`text-sm ${assignMsg.type === "ok" ? "text-emerald-600 dark:text-emerald-400" : "text-red-600"}`}
                >
                  {assignMsg.text}
                </p>
              ) : null}
            </div>
          </form>

          <form onSubmit={(e) => void submitEnroll(e)} className={cardCls}>
            <h2 className={cardTitle}>Enroll student</h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Adds the learner to the class roster and sets homeroom when empty.
            </p>
            <div className="mt-4 space-y-3">
              <div>
                <label className={labelCls}>Class</label>
                <select
                  required
                  className={selectCls}
                  value={enroll.classId}
                  onChange={(e) => setEnroll((en) => ({ ...en, classId: e.target.value }))}
                >
                  <option value="">Select section</option>
                  {classOptions.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Student</label>
                <select
                  required
                  className={selectCls}
                  value={enroll.studentId}
                  onChange={(e) => setEnroll((en) => ({ ...en, studentId: e.target.value }))}
                >
                  <option value="">Select student</option>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
              <button type="submit" className={`${btnPrimary} w-full`}>
                Enroll
              </button>
              {enrollMsg ? (
                <p
                  className={`text-sm ${enrollMsg.type === "ok" ? "text-emerald-600 dark:text-emerald-400" : "text-red-600"}`}
                >
                  {enrollMsg.text}
                </p>
              ) : null}
            </div>
          </form>
        </div>
      ) : null}

      <section>
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          All sections
        </h2>
        <div className="space-y-4">
          {items.map((c) => (
            <article
              key={c.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/40"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white">{c.name}</h3>
                <span className="text-sm text-slate-500">
                  {c.gradeLevel} · {c.academicYear}
                  {c.room ? ` · Room ${c.room}` : ""}
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                <strong className="font-semibold text-slate-800 dark:text-slate-200">{c._count.students}</strong>{" "}
                students on roster
              </p>
              <div className="mt-4">
                <p className="text-xs font-semibold uppercase text-slate-500">Faculty by subject</p>
                <ul className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
                  {c.assignments.length === 0 ? (
                    <li className="py-2 text-sm italic text-slate-400">No teaching assignments yet.</li>
                  ) : (
                    c.assignments.map((a, i) => (
                      <li
                        key={i}
                        className="flex justify-between gap-2 py-2 text-sm text-slate-700 dark:text-slate-300"
                      >
                        <span className="font-medium">{a.subject.name}</span>
                        <span>
                          {a.teacher.user.firstName} {a.teacher.user.lastName}
                        </span>
                      </li>
                    ))
                  )}
                </ul>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
