import { NavLink, Outlet } from "react-router-dom";
import type { ComponentType, SVGProps } from "react";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import type { Role } from "../context/AuthContext";
import {
  IconAcademic,
  IconBell,
  IconBook,
  IconBuilding,
  IconCalendar,
  IconChart,
  IconCurrency,
  IconHome,
  IconMoon,
  IconShield,
  IconSun,
  IconUsers,
} from "./icons";

type IconComp = ComponentType<SVGProps<SVGSVGElement>>;

const nav: { to: string; label: string; roles: Role[]; Icon: IconComp }[] = [
  { to: "/", label: "Dashboard", roles: ["ADMIN", "TEACHER", "STUDENT"], Icon: IconHome },
  { to: "/students", label: "Students", roles: ["ADMIN", "TEACHER", "STUDENT"], Icon: IconUsers },
  { to: "/teachers", label: "Teachers", roles: ["ADMIN"], Icon: IconAcademic },
  { to: "/subjects", label: "Subjects", roles: ["ADMIN"], Icon: IconBook },
  { to: "/classes", label: "Classes", roles: ["ADMIN", "TEACHER"], Icon: IconBuilding },
  { to: "/attendance", label: "Attendance", roles: ["ADMIN", "TEACHER"], Icon: IconCalendar },
  { to: "/grades", label: "Grades", roles: ["ADMIN", "TEACHER", "STUDENT"], Icon: IconChart },
  { to: "/fees", label: "Fees", roles: ["ADMIN", "STUDENT"], Icon: IconCurrency },
  { to: "/notifications", label: "Notifications", roles: ["ADMIN", "TEACHER", "STUDENT"], Icon: IconBell },
  { to: "/audit", label: "Audit log", roles: ["ADMIN"], Icon: IconShield },
];

export function Layout(): React.ReactElement {
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();

  const items = nav.filter((n) => user && n.roles.includes(user.role));

  return (
    <div className="min-h-screen lg:flex">
      <aside className="relative border-b border-white/10 bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 px-4 py-5 shadow-xl shadow-slate-900/20 dark:border-slate-800/80 lg:w-64 lg:flex-shrink-0 lg:border-b-0 lg:border-r lg:px-3">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='1'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
          }}
        />
        <div className="relative">
          <div className="flex items-center justify-between gap-2 px-1 lg:mb-8">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-lg font-bold text-white shadow-lg shadow-indigo-500/30">
                S
              </div>
              <div>
                <div className="text-sm font-bold tracking-tight text-white">Scholaris</div>
                <div className="text-[10px] font-medium uppercase tracking-widest text-slate-400">
                  Management
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={toggle}
              className="rounded-lg border border-white/10 bg-white/5 p-2 text-slate-300 transition hover:bg-white/10 hover:text-white"
              aria-label="Toggle theme"
            >
              {theme === "dark" ? <IconSun className="h-4 w-4" /> : <IconMoon className="h-4 w-4" />}
            </button>
          </div>

          <nav className="flex flex-wrap gap-1 lg:flex-col lg:gap-0.5">
            {items.map((n) => {
              const label = user?.role === "STUDENT" && n.to === "/students" ? "My profile" : n.label;
              return (
                <NavLink
                  key={n.to}
                  to={n.to}
                  end={n.to === "/"}
                  className={({ isActive }) =>
                    [
                      "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200",
                      isActive
                        ? "bg-white text-slate-900 shadow-md shadow-black/10 dark:bg-indigo-500 dark:text-white dark:shadow-indigo-900/40"
                        : "text-slate-400 hover:bg-white/5 hover:text-white",
                    ].join(" ")
                  }
                >
                  {({ isActive }) => (
                    <>
                      <n.Icon
                        className={`h-5 w-5 shrink-0 ${isActive ? "text-indigo-600 dark:text-white" : ""}`}
                      />
                      <span>{label}</span>
                    </>
                  )}
                </NavLink>
              );
            })}
          </nav>

          <div className="mt-8 hidden rounded-xl border border-white/10 bg-white/5 p-3 lg:block">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400 to-teal-600 text-sm font-bold text-white">
                {user?.firstName?.[0]}
                {user?.lastName?.[0]}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold text-white">
                  {user?.firstName} {user?.lastName}
                </div>
                <div className="mt-0.5 inline-block rounded-md bg-indigo-500/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-indigo-200">
                  {user?.role}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => logout()}
              className="mt-3 w-full rounded-lg border border-white/10 py-2 text-xs font-semibold text-slate-300 transition hover:border-white/20 hover:bg-white/5 hover:text-white"
            >
              Sign out
            </button>
          </div>
        </div>
      </aside>

      <main className="relative flex-1 overflow-auto">
        <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_80%_50%_at_50%_-20%,rgba(99,102,241,0.12),transparent)] dark:bg-[radial-gradient(ellipse_80%_50%_at_50%_-20%,rgba(99,102,241,0.08),transparent)]" />
        <div className="mx-auto max-w-6xl px-4 py-6 md:px-8 md:py-10">
          <header className="mb-8 flex items-center justify-between border-b border-slate-200/80 pb-4 dark:border-slate-800/80 lg:hidden">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                Signed in
              </p>
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                {user?.firstName} · {user?.role}
              </p>
            </div>
            <button
              type="button"
              onClick={() => logout()}
              className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white dark:bg-slate-100 dark:text-slate-900"
            >
              Sign out
            </button>
          </header>
          <Outlet />
        </div>
      </main>
    </div>
  );
}
