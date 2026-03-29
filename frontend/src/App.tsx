import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import type { Role } from "./context/AuthContext";
import { Layout } from "./components/Layout";
import { Login } from "./pages/Login";
import { Dashboard } from "./pages/Dashboard";
import { Students } from "./pages/Students";
import { StudentDetail } from "./pages/StudentDetail";
import { Teachers } from "./pages/Teachers";
import { Classes } from "./pages/Classes";
import { Attendance } from "./pages/Attendance";
import { Grades } from "./pages/Grades";
import { Fees } from "./pages/Fees";
import { Notifications } from "./pages/Notifications";
import { Audit } from "./pages/Audit";
import { Subjects } from "./pages/Subjects";

function RequireAuth({ children }: { children: React.ReactElement }): React.ReactElement {
  const { user, ready } = useAuth();
  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center text-slate-500 dark:text-slate-400">
        Loading…
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

function RoleGate({
  roles,
  children,
}: {
  roles: Role[];
  children: React.ReactElement;
}): React.ReactElement {
  const { user } = useAuth();
  if (!user || !roles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }
  return children;
}

export default function App(): React.ReactElement {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        element={
          <RequireAuth>
            <Layout />
          </RequireAuth>
        }
      >
        <Route index element={<Dashboard />} />
        <Route
          path="students"
          element={
            <RoleGate roles={["ADMIN", "TEACHER", "STUDENT"]}>
              <Students />
            </RoleGate>
          }
        />
        <Route
          path="students/:id"
          element={
            <RoleGate roles={["ADMIN", "TEACHER", "STUDENT"]}>
              <StudentDetail />
            </RoleGate>
          }
        />
        <Route
          path="teachers"
          element={
            <RoleGate roles={["ADMIN"]}>
              <Teachers />
            </RoleGate>
          }
        />
        <Route
          path="subjects"
          element={
            <RoleGate roles={["ADMIN"]}>
              <Subjects />
            </RoleGate>
          }
        />
        <Route
          path="classes"
          element={
            <RoleGate roles={["ADMIN", "TEACHER"]}>
              <Classes />
            </RoleGate>
          }
        />
        <Route
          path="attendance"
          element={
            <RoleGate roles={["ADMIN", "TEACHER"]}>
              <Attendance />
            </RoleGate>
          }
        />
        <Route path="grades" element={<Grades />} />
        <Route
          path="fees"
          element={
            <RoleGate roles={["ADMIN", "STUDENT"]}>
              <Fees />
            </RoleGate>
          }
        />
        <Route path="notifications" element={<Notifications />} />
        <Route
          path="audit"
          element={
            <RoleGate roles={["ADMIN"]}>
              <Audit />
            </RoleGate>
          }
        />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
