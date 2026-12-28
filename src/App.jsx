import { lazy, Suspense } from "react";
import { Toaster } from "react-hot-toast";
import { AuthProvider, useAuth } from "./context/AuthContext";
import Login from "./pages/Login";

const StudentDashboard = lazy(() => import("./pages/StudentDashboard"));
const FacultyDashboard = lazy(() => import("./pages/FacultyDashboard"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));

function PageLoader({ message = "Loading workspace..." }) {
  return (
    <div className="min-h-screen bg-[#fafafa] text-zinc-500 text-sm flex flex-col items-center justify-center gap-3">
      <div className="h-6 w-6 rounded-full border-2 border-zinc-300 border-t-[#0F1E36] animate-spin" />
      <span>{message}</span>
    </div>
  );
}

function AppContent() {
  const { user, userData } = useAuth();

  if (!user) return <Login />;
  if (!userData) return <PageLoader message="Loading profile..." />;

  const Dashboard =
    userData.role === "admin"
      ? AdminDashboard
      : userData.role === "faculty"
      ? FacultyDashboard
      : StudentDashboard;

  return (
    <Suspense fallback={<PageLoader message="Loading dashboard..." />}>
      <Dashboard />
    </Suspense>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Toaster position="top-right" />
      <AppContent />
    </AuthProvider>
  );
}