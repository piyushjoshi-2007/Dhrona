import { lazy, Suspense, useEffect, useState } from "react";
import { signOut } from "firebase/auth";
import { Toaster } from "react-hot-toast";
import toast from "react-hot-toast";
import { auth } from "./firebase/config";
import { AuthProvider, useAuth } from "./context/AuthContext";
import Login from "./pages/Login";
import VerifyEmail from "./pages/VerifyEmail";

const ALLOWED_DOMAINS = ["gehu.ac.in"];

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
  const [verifiedTick, setVerifiedTick] = useState(0);

  useEffect(() => {
    setVerifiedTick(0);
  }, [user?.uid]);

  const isPrivilegedOrFaculty =
    userData?.role === "admin" ||
    userData?.role === "faculty" ||
    userData?.requestedRole === "faculty";

  const emailDomain = (user?.email || "").toLowerCase().split("@")[1] || "";
  const isAllowedStudentDomain = ALLOWED_DOMAINS.includes(emailDomain);

  // Block existing non-@gehu.ac.in student accounts immediately on login
  useEffect(() => {
    if (user && userData && !isPrivilegedOrFaculty && !isAllowedStudentDomain) {
      toast.error(
        `Student accounts must use an official @${ALLOWED_DOMAINS[0]} email.`
      );
      signOut(auth);
    }
  }, [user, userData, isPrivilegedOrFaculty, isAllowedStudentDomain]);

  if (!user) return <Login />;
  if (!userData) return <PageLoader message="Loading profile..." />;
  if (!isPrivilegedOrFaculty && !isAllowedStudentDomain) {
    return <PageLoader message="Signing out..." />;
  }

  const isVerified = user.emailVerified || verifiedTick > 0;

  // Only require email verification for @gehu.ac.in student accounts
  if (!isPrivilegedOrFaculty && !isVerified) {
    return (
      <VerifyEmail
        user={user}
        onVerified={() => setVerifiedTick((t) => t + 1)}
      />
    );
  }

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