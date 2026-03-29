import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { api, getToken } from "../api/client";
import { useAuth } from "../context/AuthContext";

type Detail = {
  id: string;
  studentNumber: string;
  user: { firstName: string; lastName: string; email: string };
  class?: { name: string; academicYear: string } | null;
  grades: {
    id: string;
    title: string;
    score: string;
    maxScore: string;
    subject: { name: string };
  }[];
  fees: { id: string; title: string; amount: string; status: string; dueDate: string }[];
};

export function StudentDetail(): React.ReactElement {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [data, setData] = useState<Detail | null>(null);

  useEffect(() => {
    if (!id) {
      return;
    }
    void (async () => {
      const d = await api<Detail>(`/api/students/${id}`);
      setData(d);
    })();
  }, [id]);

  if (!data) {
    return <p className="text-slate-500">Loading…</p>;
  }

  async function downloadPdf(): Promise<void> {
    if (!id || !getToken() || !data) {
      return;
    }
    const res = await fetch(`/api/grades/report-card/${id}/pdf`, {
      headers: { Authorization: `Bearer ${getToken()}` },
    });
    if (!res.ok) {
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `report-${data.studentNumber}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold dark:text-white">
        {data.user.lastName}, {data.user.firstName}
      </h1>
      <p className="text-slate-600 dark:text-slate-400">
        {data.studentNumber} · {data.user.email}
      </p>
      {data.class ? (
        <p className="mt-2 text-sm text-slate-500">
          Class: {data.class.name} ({data.class.academicYear})
        </p>
      ) : null}

      <div className="mt-6 flex flex-wrap gap-2">
        {user?.role === "ADMIN" || user?.role === "TEACHER" || user?.role === "STUDENT" ? (
          <button
            type="button"
            onClick={() => void downloadPdf()}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm text-white dark:bg-indigo-500"
          >
            Download report card (PDF)
          </button>
        ) : null}
      </div>

      <h2 className="mt-8 text-lg font-medium dark:text-white">Recent grades</h2>
      <ul className="mt-2 space-y-2">
        {data.grades.map((g) => (
          <li key={g.id} className="rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-800">
            <span className="font-medium">{g.subject.name}</span> — {g.title}: {g.score} / {g.maxScore}
          </li>
        ))}
      </ul>

      <h2 className="mt-8 text-lg font-medium dark:text-white">Fees</h2>
      <ul className="mt-2 space-y-2">
        {data.fees.map((f) => (
          <li key={f.id} className="rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-800">
            {f.title} · {f.status} · due {f.dueDate.slice(0, 10)}
          </li>
        ))}
      </ul>
    </div>
  );
}
