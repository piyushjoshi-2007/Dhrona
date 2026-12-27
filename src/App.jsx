import { Toaster } from "react-hot-toast";
import { AuthProvider, useAuth } from "./context/AuthContext";
import Login from "./pages/Login";
import StudentDashboard from "./pages/StudentDashboard";
import FacultyDashboard from "./pages/FacultyDashboard";
import AdminDashboard from "./pages/AdminDashboard";

function AppContent() {
  const { user, userData } = useAuth();

  if (!user) return <Login />;
 if (!userData) {
    return (
      <div className="min-h-screen bg-[#fafafa] text-zinc-500 text-sm flex items-center justify-center">
        Loading profile...
      </div>
    );
  }

  if (userData.role === "admin") return <AdminDashboard />;
  if (userData.role === "faculty") return <FacultyDashboard />;
  return <StudentDashboard />;
}

export default function App() {
  return (
    <AuthProvider>
      <Toaster position="top-right" />
      <AppContent />
    </AuthProvider>
  );
}