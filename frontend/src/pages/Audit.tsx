import { useEffect, useState } from "react";
import { api } from "../api/client";

type Row = {
  id: string;
  action: string;
  entity: string;
  entityId: string | null;
  createdAt: string;
  ip: string | null;
  user: { email: string; firstName: string; lastName: string } | null;
  metadata: unknown;
};

export function Audit(): React.ReactElement {
  const [items, setItems] = useState<Row[]>([]);

  useEffect(() => {
    void (async () => {
      const res = await api<{ items: Row[] }>("/api/audit?pageSize=100");
      setItems(res.items);
    })();
  }, []);

  return (
    <div>
      <h1 className="text-2xl font-semibold dark:text-white">Audit log</h1>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
        Immutable history of administrative actions (admin only).
      </p>
      <div className="mt-6 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
        <table className="min-w-full text-left text-xs md:text-sm">
          <thead className="bg-slate-50 dark:bg-slate-900">
            <tr>
              <th className="px-2 py-2">When</th>
              <th className="px-2 py-2">User</th>
              <th className="px-2 py-2">Action</th>
              <th className="px-2 py-2">Entity</th>
              <th className="px-2 py-2">Id</th>
              <th className="px-2 py-2">IP</th>
            </tr>
          </thead>
          <tbody>
            {items.map((a) => (
              <tr key={a.id} className="border-t border-slate-100 dark:border-slate-800">
                <td className="px-2 py-2 whitespace-nowrap">{new Date(a.createdAt).toLocaleString()}</td>
                <td className="px-2 py-2">
                  {a.user ? `${a.user.lastName} (${a.user.email})` : "—"}
                </td>
                <td className="px-2 py-2">{a.action}</td>
                <td className="px-2 py-2">{a.entity}</td>
                <td className="px-2 py-2 font-mono">
                  {a.entityId?.slice(0, 8) ?? "—"}
                </td>
                <td className="px-2 py-2">{a.ip ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
