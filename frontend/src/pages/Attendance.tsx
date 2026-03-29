import { useEffect, useState } from "react";
import { api, getToken } from "../api/client";
import { PageHeader } from "../components/PageHeader";
import { btnPrimary, btnSecondary, inputCls, labelCls, selectCls } from "../components/formStyles";

type ClassRow = { id: string; name: string };

type ClassDetail = {
  id: string;
  students: { id: string; user: { firstName: string; lastName: string } }[];
};

const statuses = ["PRESENT", "ABSENT", "LATE", "EXCUSED"] as const;

export function Attendance(): React.ReactElement {
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [classId, setClassId] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [students, setStudents] = useState<ClassDetail["students"]>([]);
  const [map, setMap] = useState<Record<string, (typeof statuses)[number]>>({});
  const [msg, setMsg] = useState("");

  useEffect(() => {
    void (async () => {
      const res = await api<{ items: ClassRow[] }>("/api/classes?pageSize=100");
      setClasses(res.items);
      if (res.items[0] && !classId) {
        setClassId(res.items[0].id);
      }
    })();
  }, []);

  useEffect(() => {
    if (!classId) {
      return;
    }
    void (async () => {
      const c = await api<ClassDetail>(`/api/classes/${classId}`);
      setStudents(c.students);
      const init: Record<string, (typeof statuses)[number]> = {};
      for (const s of c.students) {
        init[s.id] = "PRESENT";
      }
      setMap(init);
    })();
  }, [classId]);

  async function save(): Promise<void> {
    setMsg("");
    const entries = students.map((s) => ({
      studentId: s.id,
      status: map[s.id] ?? "PRESENT",
    }));
    try {
      await api("/api/attendance/bulk", {
        method: "POST",
        body: JSON.stringify({ classId, date, entries }),
      });
      setMsg("Saved.");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Error");
    }
  }

  function exportXlsx(): void {
    if (!classId) {
      return;
    }
    const from = date;
    const to = date;
    const url = `/api/export/attendance.xlsx?classId=${classId}&from=${from}&to=${to}`;
    const token = getToken();
    void (async () => {
      const res = await fetch(url, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const blob = await res.blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "attendance.xlsx";
      a.click();
    })();
  }

  return (
    <div>
      <PageHeader
        title="Attendance"
        description="Mark the selected day for each learner. Exports include a branded cover row, frozen headers, filters, and color-coded statuses."
      />

      <div className="flex flex-wrap items-end gap-4 rounded-2xl border border-slate-200/80 bg-white/60 p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/40">
        <label>
          <div className={labelCls}>Class</div>
          <select className={`mt-1 min-w-[200px] ${selectCls}`} value={classId} onChange={(e) => setClassId(e.target.value)}>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <div className={labelCls}>Date</div>
          <input type="date" className={`mt-1 ${inputCls}`} value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <button type="button" onClick={() => void save()} className={btnPrimary}>
          Save day
        </button>
        <div className="flex flex-col gap-1">
          <button type="button" onClick={exportXlsx} className={btnSecondary}>
            Download Excel report
          </button>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Styled workbook: title, date range, filters, zebra rows
          </span>
        </div>
      </div>
      {msg ? (
        <p className="mt-3 text-sm font-medium text-emerald-600 dark:text-emerald-400" role="status">
          {msg}
        </p>
      ) : null}

      <div className="mt-8 space-y-2">
        {students.map((s) => (
          <div
            key={s.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white/80 px-4 py-3 shadow-sm dark:border-slate-800 dark:bg-slate-900/50"
          >
            <span className="font-medium text-slate-800 dark:text-slate-200">
              {s.user.lastName}, {s.user.firstName}
            </span>
            <select
              className={`min-w-[140px] ${selectCls}`}
              value={map[s.id] ?? "PRESENT"}
              onChange={(e) =>
                setMap((m) => ({
                  ...m,
                  [s.id]: e.target.value as (typeof statuses)[number],
                }))
              }
            >
              {statuses.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>
    </div>
  );
}
