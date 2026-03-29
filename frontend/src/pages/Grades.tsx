import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";

type GradeRow = {
  id: string;
  title: string;
  score: string;
  maxScore: string;
  subject: { name: string };
  student?: { user: { firstName: string; lastName: string } };
};

export function Grades(): React.ReactElement {
  const { user } = useAuth();
  const [items, setItems] = useState<GradeRow[]>([]);
  const [classes, setClasses] = useState<{ id: string; name: string }[]>([]);
  const [subjects, setSubjects] = useState<{ id: string; name: string }[]>([]);
  const [students, setStudents] = useState<{ id: string; user: { firstName: string; lastName: string } }[]>([]);
  const [form, setForm] = useState({
    classId: "",
    studentId: "",
    subjectId: "",
    title: "",
    score: "",
    maxScore: "100",
  });
  const [msg, setMsg] = useState("");

  async function reload(): Promise<void> {
    const res = await api<{ items: GradeRow[] }>("/api/grades?pageSize=50");
    setItems(res.items);
  }

  useEffect(() => {
    void reload();
  }, []);

  useEffect(() => {
    if (user?.role === "STUDENT") {
      return;
    }
    void (async () => {
      const [c, s] = await Promise.all([
        api<{ items: { id: string; name: string }[] }>("/api/classes?pageSize=100"),
        api<{ items: { id: string; name: string }[] }>("/api/classes/subjects"),
      ]);
      setClasses(c.items);
      setSubjects(s.items);
    });
  }, [user?.role]);

  useEffect(() => {
    if (!form.classId || user?.role === "STUDENT") {
      return;
    }
    void (async () => {
      const c = await api<{ students: { id: string; user: { firstName: string; lastName: string } }[] }>(
        `/api/classes/${form.classId}`
      );
      setStudents(c.students);
    });
  }, [form.classId, user?.role]);

  async function addGrade(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setMsg("");
    if (!form.classId) {
      setMsg("Pick a class");
      return;
    }
    try {
      await api("/api/grades", {
        method: "POST",
        body: JSON.stringify({
          studentId: form.studentId,
          subjectId: form.subjectId,
          classId: form.classId,
          title: form.title,
          score: Number(form.score),
          maxScore: Number(form.maxScore),
        }),
      });
      setForm((f) => ({ ...f, title: "", score: "" }));
      await reload();
      setMsg("Grade saved.");
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Error");
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold dark:text-white">Grades</h1>

      {user?.role !== "STUDENT" ? (
        <form
          onSubmit={(e) => void addGrade(e)}
          className="mt-6 max-w-2xl space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900"
        >
          <h2 className="font-medium dark:text-white">Record grade</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <select
              required
              className="rounded border border-slate-300 px-2 py-2 dark:border-slate-600 dark:bg-slate-800"
              value={form.classId}
              onChange={(e) => setForm((f) => ({ ...f, classId: e.target.value }))}
            >
              <option value="">Class</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              required
              className="rounded border border-slate-300 px-2 py-2 dark:border-slate-600 dark:bg-slate-800"
              value={form.studentId}
              onChange={(e) => setForm((f) => ({ ...f, studentId: e.target.value }))}
            >
              <option value="">Student</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.user.lastName}, {s.user.firstName}
                </option>
              ))}
            </select>
            <select
              required
              className="rounded border border-slate-300 px-2 py-2 dark:border-slate-600 dark:bg-slate-800"
              value={form.subjectId}
              onChange={(e) => setForm((f) => ({ ...f, subjectId: e.target.value }))}
            >
              <option value="">Subject</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <input
              required
              placeholder="Assignment / title"
              className="rounded border border-slate-300 px-2 py-2 dark:border-slate-600 dark:bg-slate-800"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            />
            <input
              required
              type="number"
              step="0.01"
              placeholder="Score"
              className="rounded border border-slate-300 px-2 py-2 dark:border-slate-600 dark:bg-slate-800"
              value={form.score}
              onChange={(e) => setForm((f) => ({ ...f, score: e.target.value }))}
            />
            <input
              type="number"
              placeholder="Max"
              className="rounded border border-slate-300 px-2 py-2 dark:border-slate-600 dark:bg-slate-800"
              value={form.maxScore}
              onChange={(e) => setForm((f) => ({ ...f, maxScore: e.target.value }))}
            />
          </div>
          <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm text-white dark:bg-indigo-500">
            Save grade
          </button>
          {msg ? <p className="text-sm text-slate-600 dark:text-emerald-400">{msg}</p> : null}
        </form>
      ) : null}

      <h2 className="mt-10 text-lg font-medium dark:text-white">Recent entries</h2>
      <div className="mt-2 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-slate-50 dark:bg-slate-900">
            <tr>
              {user?.role !== "STUDENT" ? <th className="px-3 py-2">Student</th> : null}
              <th className="px-3 py-2">Subject</th>
              <th className="px-3 py-2">Title</th>
              <th className="px-3 py-2">Score</th>
            </tr>
          </thead>
          <tbody>
            {items.map((g) => (
              <tr key={g.id} className="border-t border-slate-100 dark:border-slate-800">
                {user?.role !== "STUDENT" ? (
                  <td className="px-3 py-2">
                    {g.student ? (
                      <>
                        {g.student.user.lastName}, {g.student.user.firstName}
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                ) : null}
                <td className="px-3 py-2">{g.subject.name}</td>
                <td className="px-3 py-2">{g.title}</td>
                <td className="px-3 py-2">
                  {g.score} / {g.maxScore}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {user?.role === "STUDENT" ? (
        <p className="mt-4 text-sm text-slate-500">
          <Link to="/students" className="text-indigo-600 dark:text-indigo-400">
            Open your profile
          </Link>{" "}
          for a full report card PDF.
        </p>
      ) : null}
    </div>
  );
}
