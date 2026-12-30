import { useState } from "react";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
} from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";
import { auth, db } from "../firebase/config";
import LightParticles from "../components/LightParticles";
import BrandLogo from "../components/BrandLogo";
import toast from "react-hot-toast";

const ALLOWED_DOMAINS = ["gehu.ac.in"];

const COURSE_OPTIONS = [
  "B.Tech CSE",
  "B.Tech IT",
  "B.Tech ECE",
  "BCA",
  "MCA",
  "BBA",
  "MBA",
];

const DEPT_OPTIONS = [
  "Computer Science & Engineering",
  "Information Technology",
  "Electronics & Communication",
  "Computer Applications",
  "Management Studies",
  "Other",
];

const getFriendlyAuthError = (err) => {
  const code = err?.code || "";
  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Invalid email or password. Please check and try again.";
    case "auth/email-already-in-use":
      return "This email is already registered. Please sign in instead.";
    case "auth/invalid-email":
      return "Please enter a valid email address.";
    case "auth/weak-password":
      return "Password is too weak. Use at least 6 characters.";
    case "auth/too-many-requests":
      return "Too many attempts. Please wait a moment and try again.";
    case "auth/network-request-failed":
      return "Network error. Please check your internet connection and try again.";
    case "auth/user-disabled":
      return "This account has been disabled. Please contact your coordinator.";
    case "auth/missing-email":
      return "Please enter your email address.";
    default:
      return err?.message || "Something went wrong. Please try again.";
  }
};

function EyeIcon({ open }) {
  if (open) {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        className="h-4 w-4"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
        <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
        <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
        <line x1="1" y1="1" x2="23" y2="23" />
      </svg>
    );
  }
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      className="h-4 w-4"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

export default function Login() {
  const [mode, setMode] = useState("login"); // login | signup | reset
  const [signupType, setSignupType] = useState("student"); // student | faculty

  const [name, setName] = useState("");
  const [course, setCourse] = useState(COURSE_OPTIONS[0]);
  const [year, setYear] = useState("2");
  const [section, setSection] = useState("A");
  const [classRollNo, setClassRollNo] = useState("");
  const [studentId, setStudentId] = useState("");
  const [universityRollNo, setUniversityRollNo] = useState("");
  const [department, setDepartment] = useState(DEPT_OPTIONS[0]);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [busy, setBusy] = useState(false);

  const isSignup = mode === "signup";
  const isReset = mode === "reset";

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setPassword("");
    setConfirmPassword("");
    setShowPassword(false);
    setShowConfirmPassword(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();

    if (isReset) {
      setBusy(true);
      try {
        await sendPasswordResetEmail(auth, cleanEmail);
        toast.success(
          "Password reset link sent! Please check your inbox and spam folder."
        );
        switchMode("login");
      } catch (err) {
        if (err?.code === "auth/user-not-found") {
          toast.error("This email is not registered. Please sign up first.");
          switchMode("signup");
        } else {
          toast.error(getFriendlyAuthError(err));
        }
      } finally {
        setBusy(false);
      }
      return;
    }

    if (isSignup) {
      // Domain lock applies ONLY to student signup; faculty & admin can use any email
      if (signupType === "student") {
        const domain = cleanEmail.split("@")[1] || "";
        if (!ALLOWED_DOMAINS.includes(domain)) {
          toast.error(
            `Only official college emails (${ALLOWED_DOMAINS.map(
              (d) => `@${d}`
            ).join(" or ")}) are allowed for student signup.`
          );
          return;
        }
      }

      if (password !== confirmPassword) {
        toast.error("Passwords do not match. Please check and try again.");
        return;
      }
    }

    setBusy(true);
    try {
      if (isSignup) {
        const res = await createUserWithEmailAndPassword(
          auth,
          cleanEmail,
          password
        );

        const baseUser = {
          uid: res.user.uid,
          name: name.trim(),
          email: cleanEmail,
          role: "student", // Always locked to "student" for security
          requestedRole: signupType,
          createdAt: new Date().toISOString(),
        };

        const profileData =
          signupType === "faculty"
            ? {
                ...baseUser,
                department,
                subjects: [],
              }
            : {
                ...baseUser,
                course,
                year,
                section: section.trim().toUpperCase(),
                classRollNo: classRollNo.trim().toUpperCase(),
                studentId: studentId.trim().toUpperCase(),
                universityRollNo: universityRollNo.trim().toUpperCase(),
                teamId: null,
              };

        await setDoc(doc(db, "users", res.user.uid), profileData);

        if (signupType === "student") {
          try {
            await sendEmailVerification(res.user);
            toast.success(
              "Account created! Check your @gehu.ac.in inbox to verify your email."
            );
          } catch {
            toast.success(
              "Account created! Click Resend on the next screen to verify your email."
            );
          }
        } else {
          toast.success("Account created. Waiting for coordinator approval.");
        }
      } else {
        await signInWithEmailAndPassword(auth, cleanEmail, password);
        toast.success("Welcome back.");
      }
    } catch (err) {
      toast.error(getFriendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-[#fafafa] text-zinc-900">
      {/* Left Column (Desktop Only) */}
      <div className="relative hidden lg:flex flex-col justify-between p-12 bg-[#f4f4f5] border-r border-zinc-200 overflow-hidden">
        <LightParticles />

        <div className="relative z-10 flex items-center justify-between">
          <BrandLogo size="lg" />
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/80 backdrop-blur border border-zinc-200 text-[11px] font-medium text-zinc-600">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Academic Session 2026–27
          </span>
        </div>

        <div className="relative z-10 max-w-md space-y-7">
          <div className="space-y-3">
            <h1 className="text-4xl font-semibold tracking-tight text-zinc-900 leading-[1.12]">
              Project-Based Learning,{" "}
              <span className="text-blue-700">properly organized.</span>
            </h1>
            <p className="text-zinc-600 text-sm leading-relaxed">
              One workspace for teams, faculty mentors, and coordinators. No
              scattered WhatsApp groups or missing Drive links.
            </p>
          </div>

          <div className="rounded-xl bg-white/85 backdrop-blur-sm border border-zinc-200/90 shadow-sm p-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-zinc-900">
                Pipeline Snapshot
              </span>
              <span className="text-zinc-400 font-mono">3 Phases</span>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-zinc-50 border border-zinc-200/70">
                <span className="font-medium text-zinc-800">
                  01. Proposal &amp; Mentor Map
                </span>
                <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium">
                  Approved
                </span>
              </div>
              <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-zinc-50 border border-zinc-200/70">
                <span className="font-medium text-zinc-800">
                  02. Mid-Evaluation Check
                </span>
                <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 font-medium">
                  In Review
                </span>
              </div>
              <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-zinc-50 border border-zinc-200/70">
                <span className="font-medium text-zinc-500">
                  03. Final Report &amp; Viva
                </span>
                <span className="px-2 py-0.5 rounded bg-zinc-100 text-zinc-500 border border-zinc-200 font-medium">
                  Locked
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between text-xs text-zinc-500">
          <span>Department of CSE</span>
          <span className="font-mono">v2.2</span>
        </div>
      </div>

      {/* Right Column (Form) */}
      <div className="relative flex items-center justify-center p-6 sm:p-10 overflow-y-auto">
        <div className="lg:hidden">
          <LightParticles />
        </div>

        <div className="relative z-10 w-full max-w-md py-4">
          <h2 className="text-2xl font-semibold tracking-tight text-zinc-900">
            {isReset
              ? "Reset password"
              : isSignup
              ? signupType === "faculty"
                ? "Faculty registration"
                : "Create student account"
              : "Welcome back"}
          </h2>
          <p className="text-sm text-zinc-500 mt-1">
            {isReset
              ? "Enter your registered email and we will send you a password reset link."
              : isSignup
              ? signupType === "faculty"
                ? "Register once. The coordinator will verify and enable faculty access."
                : "Use your official @gehu.ac.in email and academic details."
              : "Sign in to access your project workspace."}
          </p>

          {/* Student / Faculty Toggle on Signup */}
          {isSignup && (
            <div className="mt-5 p-1 rounded-lg bg-zinc-100 border border-zinc-200 grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => setSignupType("student")}
                className={`py-1.5 rounded-md text-xs font-medium transition cursor-pointer ${
                  signupType === "student"
                    ? "bg-white text-zinc-900 shadow-sm border border-zinc-200/80"
                    : "text-zinc-500 hover:text-zinc-800"
                }`}
              >
                Student
              </button>
              <button
                type="button"
                onClick={() => setSignupType("faculty")}
                className={`py-1.5 rounded-md text-xs font-medium transition cursor-pointer ${
                  signupType === "faculty"
                    ? "bg-white text-zinc-900 shadow-sm border border-zinc-200/80"
                    : "text-zinc-500 hover:text-zinc-800"
                }`}
              >
                Faculty
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
            {isSignup && (
              <>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-zinc-700">
                    Full name
                  </label>
                  <input
                    type="text"
                    placeholder={
                      signupType === "faculty"
                        ? "e.g. Dr. Amit Verma"
                        : "e.g. Rohan Sharma"
                    }
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    className="input-clean w-full px-3.5 py-2 rounded-lg text-sm"
                  />
                </div>

                {signupType === "faculty" ? (
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-zinc-700">
                      Department
                    </label>
                    <select
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      className="input-clean w-full px-3 py-2 rounded-lg text-sm cursor-pointer"
                    >
                      {DEPT_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="space-y-1">
                        <label className="block text-xs font-medium text-zinc-700">
                          Course
                        </label>
                        <select
                          value={course}
                          onChange={(e) => setCourse(e.target.value)}
                          className="input-clean w-full px-2.5 py-2 rounded-lg text-xs cursor-pointer"
                        >
                          {COURSE_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="block text-xs font-medium text-zinc-700">
                          Year
                        </label>
                        <select
                          value={year}
                          onChange={(e) => setYear(e.target.value)}
                          className="input-clean w-full px-2.5 py-2 rounded-lg text-xs cursor-pointer"
                        >
                          <option value="1">1st Year</option>
                          <option value="2">2nd Year</option>
                          <option value="3">3rd Year</option>
                          <option value="4">4th Year</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="block text-xs font-medium text-zinc-700">
                          Section
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. A"
                          maxLength={4}
                          value={section}
                          onChange={(e) => setSection(e.target.value)}
                          required
                          className="input-clean w-full px-3 py-2 rounded-lg text-xs uppercase"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="space-y-1">
                        <label className="block text-xs font-medium text-zinc-700">
                          Class Roll No
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. 42"
                          value={classRollNo}
                          onChange={(e) => setClassRollNo(e.target.value)}
                          required
                          className="input-clean w-full px-3 py-2 rounded-lg text-xs uppercase font-mono"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block text-xs font-medium text-zinc-700">
                          Student ID
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. 24011234"
                          value={studentId}
                          onChange={(e) => setStudentId(e.target.value)}
                          required
                          className="input-clean w-full px-3 py-2 rounded-lg text-xs uppercase font-mono"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block text-xs font-medium text-zinc-700">
                          Univ. Roll No
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. 2418456"
                          value={universityRollNo}
                          onChange={(e) => setUniversityRollNo(e.target.value)}
                          required
                          className="input-clean w-full px-3 py-2 rounded-lg text-xs uppercase font-mono"
                        />
                      </div>
                    </div>
                  </>
                )}
              </>
            )}

            <div className="space-y-1">
              <label className="block text-xs font-medium text-zinc-700">
                {isSignup && signupType === "student"
                  ? "Official college email"
                  : "Email address"}
              </label>
              <input
                type="email"
                placeholder={
                  isSignup && signupType === "faculty"
                    ? "name@gmail.com or college email"
                    : `name@${ALLOWED_DOMAINS[0]}`
                }
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="input-clean w-full px-3.5 py-2 rounded-lg text-sm"
              />
            </div>

            {!isReset && (
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-medium text-zinc-700">
                    Password
                  </label>
                  {!isSignup && (
                    <button
                      type="button"
                      onClick={() => switchMode("reset")}
                      className="text-xs font-medium text-zinc-500 hover:text-[orangered] cursor-pointer transition-colors"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    placeholder="Minimum 6 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={6}
                    className="input-clean w-full px-3.5 py-2 pr-10 rounded-lg text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 p-1 cursor-pointer"
                  >
                    <EyeIcon open={showPassword} />
                  </button>
                </div>
              </div>
            )}

            {isSignup && (
              <div className="space-y-1">
                <label className="block text-xs font-medium text-zinc-700">
                  Confirm password
                </label>
                <div className="relative">
                  <input
                    type={showConfirmPassword ? "text" : "password"}
                    placeholder="Re-enter your password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    minLength={6}
                    className="input-clean w-full px-3.5 py-2 pr-10 rounded-lg text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={
                      showConfirmPassword
                        ? "Hide confirm password"
                        : "Show confirm password"
                    }
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 p-1 cursor-pointer"
                  >
                    <EyeIcon open={showConfirmPassword} />
                  </button>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="btn-primary w-full py-2.5 rounded-lg text-sm mt-2 disabled:opacity-50 cursor-pointer"
            >
              {busy
                ? "Please wait..."
                : isReset
                ? "Send reset link"
                : isSignup
                ? signupType === "faculty"
                  ? "Request faculty account"
                  : "Create student account"
                : "Sign in"}
            </button>
          </form>

          <p className="text-sm text-zinc-500 text-center mt-5">
            {isReset ? (
              <>
                Remembered your password?{" "}
                <button
                  type="button"
                  onClick={() => switchMode("login")}
                  className="text-zinc-900 font-medium underline underline-offset-4 hover:text-[orangered] cursor-pointer transition-colors"
                >
                  Back to sign in
                </button>
              </>
            ) : (
              <>
                {isSignup
                  ? "Already have an account?"
                  : "Don't have an account?"}{" "}
                <button
                  type="button"
                  onClick={() => switchMode(isSignup ? "login" : "signup")}
                  className="text-zinc-900 font-medium underline underline-offset-4 hover:text-[orangered] cursor-pointer transition-colors"
                >
                  {isSignup ? "Sign in" : "Sign up"}
                 
                </button>
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}