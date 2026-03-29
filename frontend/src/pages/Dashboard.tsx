import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { PageHeader } from "../components/PageHeader";

type AdminStats = {
  role: "ADMIN";
  students: number;
  teachers: number;
  classes: number;
  users: number;
  attendanceToday: number;
  pendingFees: number;
  overdueFees: number;
};

type TeacherStats = {
  role: "TEACHER";
  studentCount: number;
  classCount: number;
  attendanceToday: number;
};

type StudentStats = {
  role: "STUDENT";
  pendingFees: number;
  recentGrades: number;
};

const cardAccent = [
  "from-indigo-500/10 to-violet-500/5 dark:from-indigo-500/20 dark:to-violet-500/10",
  "from-sky-500/10 to-cyan-500/5 dark:from-sky-500/20 dark:to-cyan-500/10",
  "from-emerald-500/10 to-teal-500/5 dark:from-emerald-500/20 dark:to-teal-500/10",
  "from-amber-500/10 to-orange-500/5 dark:from-amber-500/20 dark:to-orange-500/10",
  "from-fuchsia-500/10 to-pink-500/5 dark:from-fuchsia-500/20 dark:to-pink-500/10",
  "from-rose-500/10 to-red-500/5 dark:from-rose-500/20 dark:to-red-500/10",
];

export function Dashboard(): React.ReactElement {
  const { user } = useAuth();
  const [stats, setStats] = useState<AdminStats | TeacherStats | StudentStats | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    void (async () => {
      try {
        const s = await api<AdminStats | TeacherStats | StudentStats>("/api/dashboard/stats");
        setStats(s);
      } catch (e) {
        setErr(e instanceof Error ? e.message : "Failed to load");
      }
    })();
  }, []);

  if (err) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
        {err}
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="flex items-center gap-3 text-slate-500 dark:text-slate-400">
        <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent" />
        Loading your workspace…
      </div>
    );
  }

  let i = 0;
  const nextAccent = () => cardAccent[i++ % cardAccent.length];

  return (
    <div>
      <PageHeader
        title={`Hello, ${user?.firstName}`}
        description="Here is a snapshot of your school today. Click a metric to jump to the relevant area."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {stats.role === "ADMIN" ? (
          <>
            <Stat accent={nextAccent()} title="Students" value={stats.students} to="/students" />
            <Stat accent={nextAccent()} title="Teachers" value={stats.teachers} to="/teachers" />
            <Stat accent={nextAccent()} title="Classes" value={stats.classes} to="/classes" />
            <Stat accent={nextAccent()} title="Active users" value={stats.users} />
            <Stat
              accent={nextAccent()}
              title="Attendance today"
              subtitle="records logged"
              value={stats.attendanceToday}
              to="/attendance"
            />
            <Stat
              accent={nextAccent()}
              title="Open fees"
              value={stats.pendingFees}
              to="/fees"
              hint="Overdue"
              hintVal={stats.overdueFees}
            />
          </>
        ) : null}
        {stats.role === "TEACHER" ? (
          <>
            <Stat accent={nextAccent()} title="Your students" value={stats.studentCount} to="/students" />
            <Stat accent={nextAccent()} title="Your classes" value={stats.classCount} to="/classes" />
            <Stat accent={nextAccent()} title="Attendance today" value={stats.attendanceToday} to="/attendance" />
          </>
        ) : null}
        {stats.role === "STUDENT" ? (
          <>
            <Stat accent={nextAccent()} title="Open fees" value={stats.pendingFees} to="/fees" />
            <Stat
              accent={nextAccent()}
              title="Recent grades"
              subtitle="last 30 days"
              value={stats.recentGrades}
              to="/grades"
            />
          </>
        ) : null}
      </div>

      {stats.role === "ADMIN" ? (
        <div className="mt-10 rounded-2xl border border-slate-200/80 bg-gradient-to-br from-white to-slate-50/80 p-6 shadow-sm dark:border-slate-800 dark:from-slate-900/80 dark:to-slate-950/80">
          <h2 className="text-sm font-bold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
            Reports
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Excel exports use formatted tables, currency, and status colors. Download{" "}
            <strong className="font-semibold text-slate-800 dark:text-slate-200">fees summary</strong> from{" "}
            <Link to="/fees" className="font-semibold text-indigo-600 underline decoration-indigo-300 underline-offset-2 dark:text-indigo-400">
              Fees
            </Link>
            , and <strong className="font-semibold text-slate-800 dark:text-slate-200">attendance</strong> from the{" "}
            <Link
              to="/attendance"
              className="font-semibold text-indigo-600 underline decoration-indigo-300 underline-offset-2 dark:text-indigo-400"
            >
              Attendance
            </Link>{" "}
            page.
          </p>
        </div>
      ) : null}
    </div>
  );
}

function Stat({
  title,
  subtitle,
  value,
  to,
  hint,
  hintVal,
  accent,
}: {
  title: string;
  subtitle?: string;
  value: number;
  to?: string;
  hint?: string;
  hintVal?: number;
  accent: string;
}): React.ReactElement {
  const inner = (
    <div
      className={`relative overflow-hidden rounded-2xl border border-slate-200/80 bg-gradient-to-br p-5 shadow-sm transition hover:border-indigo-200/80 hover:shadow-md dark:border-slate-800 dark:hover:border-indigo-500/30 ${accent}`}
    >
      <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-indigo-500/5 blur-2xl dark:bg-indigo-400/10" />
      <div className="relative">
        <div className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">{title}</div>
        {subtitle ? <div className="mt-0.5 text-[11px] text-slate-400 dark:text-slate-500">{subtitle}</div> : null}
        <div className="mt-3 text-3xl font-bold tabular-nums tracking-tight text-slate-900 dark:text-white">
          {value.toLocaleString()}
        </div>
        {hint != null && hintVal != null ? (
          <div className="mt-2 inline-flex rounded-lg bg-amber-100/80 px-2 py-0.5 text-xs font-semibold text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
            {hint}: {hintVal.toLocaleString()}
          </div>
        ) : null}
        {to ? (
          <div className="mt-3 text-xs font-semibold text-indigo-600 dark:text-indigo-400">Open →</div>
        ) : null}
      </div>
    </div>
  );
  return to ? (
    <Link to={to} className="block outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-2xl">
      {inner}
    </Link>
  ) : (
    inner
  );
}
