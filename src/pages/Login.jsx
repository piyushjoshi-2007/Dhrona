import { useState } from "react";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
} from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";
import { auth, db } from "../firebase/config";
import LightParticles from "../components/LightParticles";
import toast from "react-hot-toast";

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

export default function Login() {
  const [isSignup, setIsSignup] = useState(false);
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
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (isSignup) {
        const res = await createUserWithEmailAndPassword(auth, email, password);

        const baseUser = {
          uid: res.user.uid,
          name: name.trim(),
          email: email.trim().toLowerCase(),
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
        toast.success(
          signupType === "faculty"
            ? "Account created! Waiting for coordinator approval."
            : "Account ban gaya bhai!"
        );
      } else {
        await signInWithEmailAndPassword(auth, email, password);
        toast.success("Welcome back!");
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-[#fafafa] text-zinc-900">
      {/* Left Column */}
      <div className="relative hidden lg:flex flex-col justify-between p-12 bg-[#f4f4f5] border-r border-zinc-200 overflow-hidden">
        <LightParticles />

        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-md bg-zinc-900 text-white flex items-center justify-center font-bold text-sm shadow-sm">
              P
            </div>
            <span className="font-semibold text-zinc-900 tracking-tight">
              PBL Portal
            </span>
          </div>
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

      {/* Right Column */}
      <div className="relative flex items-center justify-center p-6 sm:p-10 overflow-y-auto">
        <div className="lg:hidden">
          <LightParticles />
        </div>

        <div className="relative z-10 w-full max-w-md py-4">
          <div className="flex lg:hidden items-center gap-2 mb-6">
            <div className="h-7 w-7 rounded-md bg-zinc-900 text-white flex items-center justify-center font-bold text-xs">
              P
            </div>
            <span className="font-semibold text-zinc-900 tracking-tight">
              PBL Portal
            </span>
          </div>

          <h2 className="text-2xl font-semibold tracking-tight text-zinc-900">
            {isSignup
              ? signupType === "faculty"
                ? "Faculty registration"
                : "Create student account"
              : "Welcome back"}
          </h2>
          <p className="text-sm text-zinc-500 mt-1">
            {isSignup
              ? signupType === "faculty"
                ? "Register once. Coordinator will verify and enable faculty access."
                : "Fill in your verified academic details once for all PBLs."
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
                College email
              </label>
              <input
                type="email"
                placeholder="name@college.edu.in"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="input-clean w-full px-3.5 py-2 rounded-lg text-sm"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-zinc-700">
                Password
              </label>
              <input
                type="password"
                placeholder="Minimum 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                className="input-clean w-full px-3.5 py-2 rounded-lg text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="btn-primary w-full py-2.5 rounded-lg text-sm mt-2 disabled:opacity-50 cursor-pointer"
            >
              {busy
                ? "Please wait..."
                : isSignup
                ? signupType === "faculty"
                  ? "Request faculty account"
                  : "Create student account"
                : "Sign in"}
            </button>
          </form>

          <p className="text-sm text-zinc-500 text-center mt-5">
            {isSignup ? "Already have an account?" : "Don't have an account?"}{" "}
            <button
              onClick={() => setIsSignup(!isSignup)}
              className="text-zinc-900 font-medium underline underline-offset-4 hover:text-blue-700 cursor-pointer transition-colors"
            >
              {isSignup ? "Sign in" : "Sign up"}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}