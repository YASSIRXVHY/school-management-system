import { useEffect, useState } from "react";
import { api, getToken } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { PageHeader } from "../components/PageHeader";
import { btnPrimary, btnSecondary, cardCls, inputCls, selectCls, tableWrap } from "../components/formStyles";

type FeeRow = {
  id: string;
  title: string;
  amount: string;
  paidAmount: string;
  status: string;
  dueDate: string;
  student?: { user: { firstName: string; lastName: string } };
};

export function Fees(): React.ReactElement {
  const { user } = useAuth();
  const [items, setItems] = useState<FeeRow[]>([]);
  const [students, setStudents] = useState<{ id: string; studentNumber: string; user: { firstName: string; lastName: string } }[]>([]);
  const [form, setForm] = useState({
    studentId: "",
    title: "",
    amount: "",
    dueDate: "",
  });
  const [pay, setPay] = useState<{ id: string; amount: string } | null>(null);
  const [msg, setMsg] = useState("");

  async function reload(): Promise<void> {
    const res = await api<{ items: FeeRow[] }>("/api/fees?pageSize=100");
    setItems(res.items);
  }

  useEffect(() => {
    void reload();
  }, []);

  useEffect(() => {
    if (user?.role !== "ADMIN") {
      return;
    }
    void (async () => {
      const res = await api<{ items: (typeof students)[number][] }>("/api/students?pageSize=200");
      setStudents(res.items);
    });
  }, [user?.role]);

  async function createFee(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setMsg("");
    try {
      await api("/api/fees", {
        method: "POST",
        body: JSON.stringify({
          studentId: form.studentId,
          title: form.title,
          amount: Number(form.amount),
          dueDate: new Date(form.dueDate).toISOString(),
        }),
      });
      setForm({ studentId: "", title: "", amount: "", dueDate: "" });
      await reload();
      setMsg("Fee created.");
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Error");
    }
  }

  async function submitPay(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (!pay) {
      return;
    }
    setMsg("");
    try {
      await api(`/api/fees/${pay.id}/pay`, {
        method: "POST",
        body: JSON.stringify({ amount: Number(pay.amount) }),
      });
      setPay(null);
      await reload();
      setMsg("Payment recorded.");
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Error");
    }
  }

  function exportFees(): void {
    const token = getToken();
    void (async () => {
      const res = await fetch("/api/export/fees.xlsx", {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const blob = await res.blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "fees.xlsx";
      a.click();
    })();
  }

  return (
    <div>
      <PageHeader
        title="Fees & billing"
        description={
          user?.role === "ADMIN"
            ? "Post charges, record payments, and export a finance-ready spreadsheet with currency formatting and status colors."
            : "Your posted fees and payment status."
        }
      />

      {user?.role === "ADMIN" ? (
        <div className="mb-6 flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-4">
          <button type="button" onClick={exportFees} className={btnSecondary}>
            Export fees summary (Excel)
          </button>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Includes totals row, $ formatting, balance column, and filters
          </span>
        </div>
      ) : null}

      {user?.role === "ADMIN" ? (
        <form
          onSubmit={(e) => void createFee(e)}
          className={`mb-8 max-w-xl space-y-3 ${cardCls}`}
        >
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">New fee</h2>
          <select
            required
            className={selectCls}
            value={form.studentId}
            onChange={(e) => setForm((f) => ({ ...f, studentId: e.target.value }))}
          >
            <option value="">Student</option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.user.lastName}, {s.user.firstName} ({s.studentNumber})
              </option>
            ))}
          </select>
          <input
            required
            placeholder="Title"
            className={inputCls}
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
          />
          <input
            required
            type="number"
            step="0.01"
            placeholder="Amount"
            className={inputCls}
            value={form.amount}
            onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
          />
          <input
            required
            type="date"
            className={inputCls}
            value={form.dueDate}
            onChange={(e) => setForm((f) => ({ ...f, dueDate: e.target.value }))}
          />
          <button type="submit" className={btnPrimary}>
            Create fee
          </button>
        </form>
      ) : null}

      {msg ? <p className="mt-4 text-sm text-slate-600 dark:text-emerald-400">{msg}</p> : null}

      <div className={tableWrap}>
        <table className="min-w-full text-left text-sm">
          <thead className="bg-slate-50 dark:bg-slate-900">
            <tr>
              {user?.role === "ADMIN" ? <th className="px-3 py-2">Student</th> : null}
              <th className="px-3 py-2">Title</th>
              <th className="px-3 py-2">Amount</th>
              <th className="px-3 py-2">Paid</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">Due</th>
              {user?.role === "ADMIN" ? <th className="px-3 py-2"></th> : null}
            </tr>
          </thead>
          <tbody>
            {items.map((f) => (
              <tr key={f.id} className="border-t border-slate-100 dark:border-slate-800">
                {user?.role === "ADMIN" ? (
                  <td className="px-3 py-2">
                    {f.student ? `${f.student.user.lastName}, ${f.student.user.firstName}` : "—"}
                  </td>
                ) : null}
                <td className="px-3 py-2">{f.title}</td>
                <td className="px-3 py-2">{f.amount}</td>
                <td className="px-3 py-2">{f.paidAmount}</td>
                <td className="px-3 py-2">{f.status}</td>
                <td className="px-3 py-2">{f.dueDate.slice(0, 10)}</td>
                {user?.role === "ADMIN" && f.status !== "PAID" && f.status !== "WAIVED" ? (
                  <td className="px-3 py-2">
                    <button
                      type="button"
                      className="text-indigo-600 dark:text-indigo-400"
                      onClick={() => setPay({ id: f.id, amount: "" })}
                    >
                      Pay
                    </button>
                  </td>
                ) : user?.role === "ADMIN" ? (
                  <td className="px-3 py-2" />
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pay ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <form
            onSubmit={(e) => void submitPay(e)}
            className="w-full max-w-sm rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
          >
            <h3 className="font-semibold text-slate-900 dark:text-white">Record payment</h3>
            <input
              required
              type="number"
              step="0.01"
              placeholder="Amount"
              className={`mt-3 ${inputCls}`}
              value={pay.amount}
              onChange={(e) => setPay({ ...pay, amount: e.target.value })}
            />
            <div className="mt-4 flex gap-2">
              <button type="submit" className={`${btnPrimary} flex-1`}>
                Save
              </button>
              <button type="button" className={`${btnSecondary} flex-1`} onClick={() => setPay(null)}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
