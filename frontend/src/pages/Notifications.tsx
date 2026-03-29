import { useEffect, useState } from "react";
import { api } from "../api/client";

type Row = {
  id: string;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
};

export function Notifications(): React.ReactElement {
  const [items, setItems] = useState<Row[]>([]);
  const [unread, setUnread] = useState(0);

  async function load(): Promise<void> {
    const res = await api<{ items: Row[]; unread: number }>("/api/notifications");
    setItems(res.items);
    setUnread(res.unread);
  }

  useEffect(() => {
    void load();
  }, []);

  async function markRead(id: string): Promise<void> {
    await api(`/api/notifications/${id}/read`, { method: "PATCH", body: "{}" });
    await load();
  }

  async function markAll(): Promise<void> {
    await api("/api/notifications/mark-all-read", { method: "POST", body: "{}" });
    await load();
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold dark:text-white">Notifications</h1>
        {unread > 0 ? (
          <button
            type="button"
            onClick={() => void markAll()}
            className="text-sm text-indigo-600 dark:text-indigo-400"
          >
            Mark all read ({unread})
          </button>
        ) : null}
      </div>
      <ul className="mt-6 space-y-3">
        {items.map((n) => (
          <li
            key={n.id}
            className={`rounded-xl border p-4 dark:border-slate-800 ${
              n.read
                ? "border-slate-200 bg-white dark:bg-slate-900"
                : "border-indigo-200 bg-indigo-50/50 dark:border-indigo-900 dark:bg-indigo-950/30"
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="font-medium dark:text-white">{n.title}</div>
              {!n.read ? (
                <button
                  type="button"
                  className="text-xs text-indigo-600 dark:text-indigo-400"
                  onClick={() => void markRead(n.id)}
                >
                  Mark read
                </button>
              ) : null}
            </div>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{n.body}</p>
            <div className="mt-2 text-xs text-slate-400">{new Date(n.createdAt).toLocaleString()}</div>
          </li>
        ))}
      </ul>
    </div>
  );
}
