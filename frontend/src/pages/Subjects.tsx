import { useEffect, useState } from "react";
import { api } from "../api/client";
import { PageHeader } from "../components/PageHeader";
import { btnPrimary, cardCls, cardTitle, inputCls, labelCls } from "../components/formStyles";

type Subject = { id: string; name: string; code: string | null };

export function Subjects(): React.ReactElement {
  const [items, setItems] = useState<Subject[]>([]);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [loading, setLoading] = useState(true);

  async function load(): Promise<void> {
    setLoading(true);
    try {
      const res = await api<{ items: Subject[] }>("/api/classes/subjects");
      setItems(res.items);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function onSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setMsg(null);
    try {
      await api("/api/classes/subjects", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          code: code.trim() || undefined,
        }),
      });
      setName("");
      setCode("");
      await load();
      setMsg({ type: "ok", text: "Subject added to the catalog." });
    } catch (err) {
      setMsg({ type: "err", text: err instanceof Error ? err.message : "Could not create subject." });
    }
  }

  return (
    <div>
      <PageHeader
        title="Subjects & curriculum"
        description="Maintain your course catalog. Subjects are linked to classes when you assign teachers under Classes."
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className={cardCls}>
          <h2 className={cardTitle}>Add subject</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Use a clear name (e.g. Mathematics) and optional short code (e.g. MATH).
          </p>
          <form onSubmit={(e) => void onSubmit(e)} className="mt-4 space-y-3">
            <div>
              <label className={labelCls} htmlFor="sub-name">
                Subject name
              </label>
              <input
                id="sub-name"
                required
                className={inputCls}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Biology"
              />
            </div>
            <div>
              <label className={labelCls} htmlFor="sub-code">
                Code (optional)
              </label>
              <input
                id="sub-code"
                className={inputCls}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g. BIO"
                maxLength={20}
              />
            </div>
            <button type="submit" className={btnPrimary}>
              Save subject
            </button>
          </form>
          {msg ? (
            <p
              className={`mt-3 text-sm ${msg.type === "ok" ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}
              role={msg.type === "err" ? "alert" : undefined}
            >
              {msg.text}
            </p>
          ) : null}
        </div>

        <div className={`lg:col-span-2 ${cardCls}`}>
          <h2 className={cardTitle}>Catalog ({items.length})</h2>
          {loading ? (
            <p className="mt-4 text-sm text-slate-500">Loading…</p>
          ) : items.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">No subjects yet. Add your first one on the left.</p>
          ) : (
            <div className="mt-4 overflow-x-auto rounded-xl border border-slate-100 dark:border-slate-800">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500 dark:bg-slate-800/80 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Code</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {items.map((s) => (
                    <tr key={s.id} className="bg-white dark:bg-transparent">
                      <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">{s.name}</td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-400">
                        {s.code ?? "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
