import { useEffect, useState } from "react";
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  getDocs,
  arrayUnion,
  arrayRemove,
  runTransaction,
} from "firebase/firestore";
import { signOut } from "firebase/auth";
import { auth, db } from "../firebase/config";
import { useAuth } from "../context/AuthContext";
import ProfileCard from "../components/ProfileCard";
import toast from "react-hot-toast";

export default function StudentDashboard() {
  const { user, userData, setUserData } = useAuth();
  const [teams, setTeams] = useState([]);
  const [selectedTeamId, setSelectedTeamId] = useState(null);
  const [showNewTeamPanel, setShowNewTeamPanel] = useState(false);
  const [showProfilePanel, setShowProfilePanel] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const [p1Sub, setP1Sub] = useState(null);
  const [p2Sub, setP2Sub] = useState(null);
  const [p3Sub, setP3Sub] = useState(null);
  const [deadlines, setDeadlines] = useState({ p1: "", p2: "", p3: "" });
  const [activeSubjects, setActiveSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  // Create / Join team forms
  const [teamName, setTeamName] = useState("");
  const [subject, setSubject] = useState("");
  const [joinCode, setJoinCode] = useState("");

  // Phase forms
  const [title, setTitle] = useState("");
  const [problem, setProblem] = useState("");
  const [techStack, setTechStack] = useState("");
  const [repoUrl, setRepoUrl] = useState("");
  const [progressNote, setProgressNote] = useState("");
  const [reportUrl, setReportUrl] = useState("");
  const [finalSummary, setFinalSummary] = useState("");

  const isProfileComplete = Boolean(
    userData?.name &&
      userData?.course &&
      userData?.year &&
      userData?.section &&
      userData?.classRollNo &&
      userData?.studentId &&
      userData?.universityRollNo
  );

  const activeTeam = teams.find((t) => t.teamId === selectedTeamId) || null;

  const memberLabel = userData?.universityRollNo
    ? `${userData.name} (${userData.universityRollNo})`
    : userData?.name || "Student";

  const buildMemberDetail = () => ({
    uid: user.uid,
    name: userData.name || "",
    course: userData.course || "",
    year: userData.year || "",
    section: userData.section || "",
    classRollNo: userData.classRollNo || "",
    studentId: userData.studentId || "",
    universityRollNo: userData.universityRollNo || "",
  });

  const formatTime = (iso) => {
    if (!iso) return "";
    return new Date(iso).toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const getDeadlineInfo = (phaseId) => {
    const dateStr = deadlines[`p${phaseId}`];
    if (!dateStr) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const due = new Date(`${dateStr}T00:00:00`);
    const diffDays = Math.round((due - today) / (1000 * 60 * 60 * 24));
    if (diffDays < 0) {
      return {
        label: `Overdue by ${Math.abs(diffDays)}d`,
        cls: "text-rose-700 bg-rose-50 border-rose-200",
      };
    }
    if (diffDays === 0) {
      return {
        label: "Due today",
        cls: "text-amber-800 bg-amber-50 border-amber-200",
      };
    }
    return {
      label: `Due in ${diffDays}d`,
      cls: "text-zinc-600 bg-zinc-50 border-zinc-200",
    };
  };

  const isPhase1DeadlineOver = () => {
    if (!deadlines.p1) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const due = new Date(`${deadlines.p1}T00:00:00`);
    return today > due;
  };

  const isLocalOrInvalidUrl = (url) => {
    try {
      const parsed = new URL(url.trim());
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:")
        return true;
      const host = parsed.hostname.toLowerCase();
      return (
        host === "localhost" ||
        host === "127.0.0.1" ||
        host === "0.0.0.0" ||
        host.endsWith(".local")
      );
    } catch {
      return true;
    }
  };

  const getNextAction = () => {
    if (!activeTeam) return null;
    if (activeTeam.status === "completed") {
      return {
        tone: "bg-emerald-50 border-emerald-200 text-emerald-900",
        tag: "Completed",
        text: "All 3 phases are evaluated. Official grades will be published by the department.",
      };
    }

    const phase = activeTeam.currentPhase;
    const sub = phase === 1 ? p1Sub : phase === 2 ? p2Sub : p3Sub;
    const phaseLabel =
      phase === 1
        ? "Phase 1 Proposal"
        : phase === 2
        ? "Phase 2 Mid-Eval"
        : "Phase 3 Final Report";

    if (!sub) {
      return {
        tone: "bg-blue-50 border-blue-200 text-blue-900",
        tag: "Action required",
        text: `Submit your ${phaseLabel} below.${
          !activeTeam.facultyName
            ? " A mentor will be assigned by the coordinator soon."
            : ""
        }`,
      };
    }
    if (sub.status === "changes_requested") {
      return {
        tone: "bg-rose-50 border-rose-200 text-rose-900",
        tag: "Changes requested",
        text: `Review mentor feedback on ${phaseLabel}, update your work, and resubmit.`,
      };
    }
    return {
      tone: "bg-amber-50 border-amber-200 text-amber-900",
      tag: "Under review",
      text: `${phaseLabel} submitted on ${formatTime(
        sub.submittedAt
      )}. Waiting for ${activeTeam.facultyName || "your mentor"} to review.`,
    };
  };

  useEffect(() => {
    const loadDeadlines = async () => {
      try {
        const snap = await getDoc(doc(db, "settings", "deadlines"));
        if (snap.exists()) setDeadlines(snap.data());
      } catch {
        // ignore if not configured yet
      }
    };
    loadDeadlines();
  }, []);

  useEffect(() => {
    const loadActiveSubjects = async () => {
      try {
        const snap = await getDocs(
          query(collection(db, "subjects"), where("isActive", "==", true))
        );
        const todayStr = new Date().toISOString().split("T")[0];
        const started = snap.docs
          .map((d) => d.data())
          .filter((s) => !s.startDate || s.startDate <= todayStr)
          .map((s) => s.name);

        setActiveSubjects(started);
        if (started.length > 0) {
          setSubject((prev) => (started.includes(prev) ? prev : started[0]));
        } else {
          setSubject("");
        }
      } catch (err) {
        console.error(err);
      }
    };
    loadActiveSubjects();
  }, []);

  const fetchMyTeams = async (preferredId = null) => {
    try {
      const q = query(
        collection(db, "teams"),
        where("members", "array-contains", user.uid)
      );
      const snap = await getDocs(q);
      const list = snap.docs
        .map((d) => d.data())
        .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));

      setTeams(list);
      if (list.length > 0) {
        const nextId =
          preferredId && list.some((t) => t.teamId === preferredId)
            ? preferredId
            : list[0].teamId;
        setSelectedTeamId(nextId);
        setShowNewTeamPanel(false);
      } else {
        setSelectedTeamId(null);
        setShowNewTeamPanel(true);
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMyTeams();
  }, [user.uid]);

  useEffect(() => {
    const fetchSubmissions = async () => {
      setShowHistory(false);
      setP1Sub(null);
      setP2Sub(null);
      setP3Sub(null);
      setTitle("");
      setProblem("");
      setTechStack("");
      setRepoUrl("");
      setProgressNote("");
      setReportUrl("");
      setFinalSummary("");

      if (!selectedTeamId) return;

      const [sub1Snap, sub2Snap, sub3Snap] = await Promise.all([
        getDoc(doc(db, "submissions", `${selectedTeamId}_p1`)),
        getDoc(doc(db, "submissions", `${selectedTeamId}_p2`)),
        getDoc(doc(db, "submissions", `${selectedTeamId}_p3`)),
      ]);

      if (sub1Snap.exists()) {
        const d1 = sub1Snap.data();
        setP1Sub(d1);
        setTitle(d1.title || "");
        setProblem(d1.problem || "");
        setTechStack(d1.techStack || "");
      }
      if (sub2Snap.exists()) {
        const d2 = sub2Snap.data();
        setP2Sub(d2);
        setRepoUrl(d2.repoUrl || "");
        setProgressNote(d2.progressNote || "");
      }
      if (sub3Snap.exists()) {
        const d3 = sub3Snap.data();
        setP3Sub(d3);
        setReportUrl(d3.reportUrl || "");
        setFinalSummary(d3.finalSummary || "");
      }
    };
    fetchSubmissions();
  }, [selectedTeamId]);

  const handleCopyCode = () => {
    if (!activeTeam?.inviteCode) return;
    navigator.clipboard.writeText(activeTeam.inviteCode);
    toast.success("Invite code copied!");
  };

  const generateUniqueInviteCode = async () => {
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = Math.random().toString(36).substring(2, 8).toUpperCase();
      if (code.length !== 6) continue;
      const existing = await getDocs(
        query(collection(db, "teams"), where("inviteCode", "==", code))
      );
      if (existing.empty) return code;
    }
    throw new Error("Could not generate a unique invite code. Try again.");
  };

  const handleCreateTeam = async (e) => {
    e.preventDefault();
    if (!isProfileComplete) {
      toast.error("Please complete your academic profile first.");
      setShowProfilePanel(true);
      return;
    }

    const finalSubject = subject.trim();
    if (!finalSubject || !activeSubjects.includes(finalSubject)) {
      toast.error("Please select an active subject started by faculty.");
      return;
    }

    const alreadyInSubject = teams.some(
      (t) => (t.subject || "").toLowerCase() === finalSubject.toLowerCase()
    );
    if (alreadyInSubject) {
      toast.error(`You already have a team for ${finalSubject}.`);
      return;
    }

    setBusy(true);
    try {
      const inviteCode = await generateUniqueInviteCode();
      const teamId = `team_${Date.now()}`;
      const myDetail = buildMemberDetail();

      const newTeam = {
        teamId,
        name: teamName.trim(),
        subject: finalSubject,
        course: userData.course,
        year: userData.year,
        section: userData.section,
        inviteCode,
        members: [user.uid],
        memberNames: [memberLabel],
        memberDetails: [myDetail],
        facultyId: null,
        facultyName: null,
        currentPhase: 1,
        status: "pending",
        createdAt: new Date().toISOString(),
      };

      await setDoc(doc(db, "teams", teamId), newTeam);
      setTeamName("");
      setTeams((prev) => [newTeam, ...prev]);
      setSelectedTeamId(teamId);
      setShowNewTeamPanel(false);
      toast.success(`Team created for ${finalSubject}! Code: ${inviteCode}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleJoinTeam = async (e) => {
    e.preventDefault();
    if (!isProfileComplete) {
      toast.error("Please complete your academic profile first.");
      setShowProfilePanel(true);
      return;
    }

    setBusy(true);
    try {
      const q = query(
        collection(db, "teams"),
        where("inviteCode", "==", joinCode.trim().toUpperCase())
      );
      const snap = await getDocs(q);

      if (snap.empty) {
        toast.error("Invalid invite code!");
        return;
      }

      const targetRef = doc(db, "teams", snap.docs[0].id);
      const myDetail = buildMemberDetail();

      const updatedTeam = await runTransaction(db, async (transaction) => {
        const freshSnap = await transaction.get(targetRef);
        if (!freshSnap.exists()) {
          throw new Error("Team no longer exists.");
        }

        const teamData = freshSnap.data();

        if (teamData.members.includes(user.uid)) {
          throw new Error("You are already in this team.");
        }

        if (teamData.members.length >= 4) {
          throw new Error("Team is full (maximum 4 members allowed).");
        }
        if (teamData.currentPhase > 1 || teamData.status === "completed") {
          throw new Error(
            "Team joining is closed — this team has already moved past Phase 1."
          );
        }

        if (isPhase1DeadlineOver()) {
          throw new Error(
            `Team joining closed — Phase 1 deadline (${deadlines.p1}) has passed.`
          );
        }

        const alreadyInSubject = teams.some(
          (t) =>
            (t.subject || "").toLowerCase() ===
            (teamData.subject || "").toLowerCase()
        );
        if (alreadyInSubject) {
          throw new Error(
            `You already have a PBL team for ${
              teamData.subject || "this subject"
            }.`
          );
        }

        const updatedDetails = [...(teamData.memberDetails || []), myDetail];

        transaction.update(targetRef, {
          members: arrayUnion(user.uid),
          memberNames: arrayUnion(memberLabel),
          memberDetails: updatedDetails,
        });

        return {
          ...teamData,
          members: [...teamData.members, user.uid],
          memberNames: [...teamData.memberNames, memberLabel],
          memberDetails: updatedDetails,
        };
      });

      setJoinCode("");
      setTeams((prev) => [updatedTeam, ...prev]);
      setSelectedTeamId(updatedTeam.teamId);
      setShowNewTeamPanel(false);
      toast.success(`Joined ${updatedTeam.name} (${updatedTeam.subject})!`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleLeaveTeam = async () => {
    if (!activeTeam) return;
    if (p1Sub) {
      toast.error("Cannot leave after Phase 1 has been submitted.");
      return;
    }
    const ok = window.confirm(
      `Leave "${activeTeam.name}" (${activeTeam.subject})?`
    );
    if (!ok) return;

    setBusy(true);
    try {
      if (activeTeam.members.length === 1) {
        await deleteDoc(doc(db, "teams", activeTeam.teamId));
      } else {
        const filteredDetails = (activeTeam.memberDetails || []).filter(
          (m) => m.uid !== user.uid
        );
        await updateDoc(doc(db, "teams", activeTeam.teamId), {
          members: arrayRemove(user.uid),
          memberNames: arrayRemove(memberLabel),
          memberDetails: filteredDetails,
        });
      }
      toast.success("Left team.");
      await fetchMyTeams();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handlePhase1Submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const subId = `${activeTeam.teamId}_p1`;
      const payload = {
        subId,
        teamId: activeTeam.teamId,
        teamName: activeTeam.name,
        subject: activeTeam.subject,
        phase: 1,
        title: title.trim(),
        problem: problem.trim(),
        techStack: techStack.trim(),
        status: "pending",
        feedback: "",
        submittedAt: new Date().toISOString(),
      };
      await setDoc(doc(db, "submissions", subId), payload);
      setP1Sub(payload);
      toast.success("Phase 1 Proposal submitted!");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handlePhase2Submit = async (e) => {
    e.preventDefault();
    if (isLocalOrInvalidUrl(repoUrl)) {
      toast.error("Please enter a valid public URL (not localhost).");
      return;
    }
    setBusy(true);
    try {
      const subId = `${activeTeam.teamId}_p2`;
      const payload = {
        subId,
        teamId: activeTeam.teamId,
        teamName: activeTeam.name,
        subject: activeTeam.subject,
        phase: 2,
        repoUrl: repoUrl.trim(),
        progressNote: progressNote.trim(),
        status: "pending",
        feedback: "",
        submittedAt: new Date().toISOString(),
      };
      await setDoc(doc(db, "submissions", subId), payload);
      setP2Sub(payload);
      toast.success("Phase 2 Mid-Eval submitted!");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handlePhase3Submit = async (e) => {
    e.preventDefault();
    if (isLocalOrInvalidUrl(reportUrl)) {
      toast.error("Please enter a valid public PDF URL (not localhost).");
      return;
    }
    setBusy(true);
    try {
      const subId = `${activeTeam.teamId}_p3`;
      const payload = {
        subId,
        teamId: activeTeam.teamId,
        teamName: activeTeam.name,
        subject: activeTeam.subject,
        phase: 3,
        reportUrl: reportUrl.trim(),
        finalSummary: finalSummary.trim(),
        status: "pending",
        feedback: "",
        submittedAt: new Date().toISOString(),
      };
      await setDoc(doc(db, "submissions", subId), payload);
      setP3Sub(payload);
      toast.success("Phase 3 Final Report submitted!");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const statusBadge = (status) => {
    if (status === "approved") {
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    }
    if (status === "changes_requested") {
      return "bg-rose-50 text-rose-700 border-rose-200";
    }
    return "bg-amber-50 text-amber-700 border-amber-200";
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#fafafa] text-zinc-500 text-sm flex items-center justify-center">
        Loading workspace...
      </div>
    );
  }

  if (userData?.requestedRole === "faculty" && userData?.role !== "faculty") {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="card-clean max-w-md w-full p-8 rounded-xl text-center space-y-4">
          <span className="inline-block px-3 py-1 rounded-full text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200">
            Verification pending
          </span>
          <h1 className="text-xl font-semibold text-zinc-900">
            Faculty account awaiting approval
          </h1>
          <p className="text-sm text-zinc-600">
            Hi <strong>{userData.name}</strong>, your registration (
            {userData.email}) is received. Once the PBL Coordinator verifies and
            activates your account, refresh this page to access the Faculty
            Dashboard.
          </p>
          <button
            onClick={() => signOut(auth)}
            className="btn-primary px-4 py-2 rounded-lg text-xs cursor-pointer"
          >
            Sign out
          </button>
        </div>
      </div>
    );
  }

  const nextAction = getNextAction();
  const hasHistory =
    activeTeam &&
    ((activeTeam.currentPhase > 1 && p1Sub) ||
      (activeTeam.currentPhase > 2 && p2Sub) ||
      (activeTeam.status === "completed" && (p1Sub || p2Sub || p3Sub)));

  return (
    <div className="min-h-screen bg-[#fafafa] text-zinc-900">
      <nav className="sticky top-0 z-20 bg-white/85 backdrop-blur border-b border-zinc-200">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-7 w-7 rounded-md bg-zinc-900 text-white flex items-center justify-center font-bold text-xs">
              P
            </div>
            <span className="font-semibold tracking-tight text-zinc-900">
              PBL Portal
            </span>
            <span className="hidden sm:inline-block ml-1 px-2 py-0.5 rounded text-[11px] font-medium bg-zinc-100 text-zinc-600 border border-zinc-200">
              Student
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="text-xs text-zinc-500 hidden md:inline">
              {userData?.course ? `${userData.course} · ` : ""}
              {userData?.year ? `${userData.year} Yr ` : ""}
              {userData?.section ? `Sec ${userData.section}` : ""}
            </span>

            <button
              onClick={() => setShowProfilePanel((v) => !v)}
              className={`pl-1.5 pr-3 py-1 rounded-full text-xs font-medium border transition cursor-pointer flex items-center gap-2 ${
                showProfilePanel
                  ? "bg-zinc-900 text-white border-zinc-900"
                  : !isProfileComplete
                  ? "bg-amber-50 text-amber-800 border-amber-300"
                  : "bg-white text-zinc-700 border-zinc-300 hover:bg-zinc-50"
              }`}
            >
              {userData?.photoURL ? (
                <img
                  src={userData.photoURL}
                  alt="Avatar"
                  className="h-6 w-6 rounded-full object-cover"
                />
              ) : (
                <span className="h-6 w-6 rounded-full bg-zinc-200 text-zinc-700 flex items-center justify-center text-[10px] font-semibold">
                  {(userData?.name || "S").charAt(0).toUpperCase()}
                </span>
              )}
              <span>{!isProfileComplete ? "Complete profile" : "Profile"}</span>
            </button>

            <button
              onClick={() => signOut(auth)}
              className="px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-700 bg-white border border-zinc-300 hover:bg-zinc-50 transition cursor-pointer"
            >
              Sign out
            </button>
          </div>
        </div>
      </nav>

      <main className="max-w-5xl mx-auto px-6 py-8 space-y-6">
        {/* Upgraded Profile Card with Avatar Upload */}
        {(showProfilePanel || !isProfileComplete) && (
          <ProfileCard
            user={user}
            userData={userData}
            setUserData={setUserData}
            isProfileComplete={isProfileComplete}
            onClose={() => setShowProfilePanel(false)}
          />
        )}

        {/* Subject / PBL Switcher Bar */}
        {teams.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {teams.map((t) => {
                const isSelected =
                  !showNewTeamPanel && t.teamId === selectedTeamId;
                return (
                  <button
                    key={t.teamId}
                    onClick={() => {
                      setSelectedTeamId(t.teamId);
                      setShowNewTeamPanel(false);
                    }}
                    className={`px-3.5 py-2 rounded-lg text-xs font-medium border transition cursor-pointer flex items-center gap-2 ${
                      isSelected
                        ? "bg-zinc-900 text-white border-zinc-900"
                        : "bg-white text-zinc-700 border-zinc-200 hover:border-zinc-300"
                    }`}
                  >
                    <span>{t.subject || "General"}</span>
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        t.status === "completed"
                          ? "bg-emerald-500"
                          : isSelected
                          ? "bg-blue-400"
                          : "bg-zinc-300"
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            <button
              onClick={() => setShowNewTeamPanel((v) => !v)}
              className="px-3.5 py-2 rounded-lg text-xs font-medium bg-white border border-zinc-300 text-zinc-900 hover:bg-zinc-50 transition cursor-pointer"
            >
              {showNewTeamPanel ? "Back to my PBL" : "+ Add another subject PBL"}
            </button>
          </div>
        )}

        {/* Create / Join Panel */}
        {showNewTeamPanel || !activeTeam ? (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
                {teams.length === 0
                  ? "Start your first PBL team"
                  : "Join or create a PBL for another subject"}
              </h1>
              <p className="text-sm text-zinc-500 mt-1">
                One team per subject. Maximum 4 members allowed per team.
              </p>
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              <form
                onSubmit={handleCreateTeam}
                className="card-clean p-6 rounded-xl space-y-4"
              >
                <div>
                  <h2 className="text-base font-semibold text-zinc-900">
                    Create a new team
                  </h2>
                  <p className="text-xs text-zinc-500 mt-1">
                    Pick an active subject and share the generated invite code
                    with up to 3 teammates.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-zinc-700">
                    Subject
                  </label>
                  {activeSubjects.length === 0 ? (
                    <div className="px-3.5 py-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
                      Abhi kisi faculty ne PBL start nahi kiya hai. Jaise hi
                      start hoga, subject yahan dikh jayega.
                    </div>
                  ) : (
                    <select
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      className="input-clean w-full px-3.5 py-2.5 rounded-lg text-sm cursor-pointer"
                    >
                      {activeSubjects.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-zinc-700">
                    Team name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. ByteBuilders"
                    value={teamName}
                    onChange={(e) => setTeamName(e.target.value)}
                    required
                    className="input-clean w-full px-3.5 py-2.5 rounded-lg text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={
                    busy || !isProfileComplete || activeSubjects.length === 0
                  }
                  className="btn-primary w-full py-2.5 rounded-lg text-sm disabled:opacity-50 cursor-pointer"
                >
                  Create team
                </button>
              </form>

              <form
                onSubmit={handleJoinTeam}
                className="card-clean p-6 rounded-xl space-y-4"
              >
                <div>
                  <h2 className="text-base font-semibold text-zinc-900">
                    Join an existing team
                  </h2>
                  <p className="text-xs text-zinc-500 mt-1">
                    Enter the 6-character code shared by your teammate. Subject
                    will be matched automatically.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-zinc-700">
                    Invite code
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. A1B2C3"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value)}
                    required
                    className="input-clean w-full px-3.5 py-2.5 rounded-lg text-sm uppercase font-mono tracking-wider"
                  />
                </div>

                {isPhase1DeadlineOver() && (
                  <div className="px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
                    Team joining is closed because the Phase 1 deadline ({deadlines.p1}) has passed.
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy || !isProfileComplete || isPhase1DeadlineOver()}
                  className="w-full py-2.5 rounded-lg text-sm font-medium bg-white border border-zinc-300 text-zinc-900 hover:bg-zinc-50 transition disabled:opacity-50 cursor-pointer"
                >
                  {isPhase1DeadlineOver() ? "Joining closed" : "Join team"}
                </button>
                
                {/* <button
                  type="submit"
                  disabled={busy || !isProfileComplete}
                  className="w-full py-2.5 rounded-lg text-sm font-medium bg-white border border-zinc-300 text-zinc-900 hover:bg-zinc-50 transition disabled:opacity-50 cursor-pointer"
                >
                  Join team
                </button> */}
              </form>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Next Action Banner */}
            {nextAction && (
              <div
                className={`px-4 py-3 rounded-xl border text-sm flex flex-wrap items-center gap-2.5 ${nextAction.tone}`}
              >
                <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold uppercase tracking-wide bg-white/75 border border-current/15">
                  {nextAction.tag}
                </span>
                <span className="text-xs sm:text-sm font-medium">
                  {nextAction.text}
                </span>
              </div>
            )}

            {/* Team Summary Card */}
            <div className="card-clean p-6 rounded-xl flex flex-wrap gap-6 justify-between items-center">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-md text-xs font-medium bg-zinc-100 text-zinc-800 border border-zinc-200">
                    {activeTeam.subject || "General"}
                  </span>
                  {activeTeam.course && (
                    <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-zinc-50 text-zinc-600 border border-zinc-200">
                      {activeTeam.course} · {activeTeam.year} Yr · Sec{" "}
                      {activeTeam.section}
                    </span>
                  )}
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                      activeTeam.status === "completed"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-blue-50 text-blue-700 border-blue-200"
                    }`}
                  >
                    {activeTeam.status === "completed"
                      ? "Completed"
                      : `Phase ${activeTeam.currentPhase} of 3`}
                  </span>
                </div>

                <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
                  {activeTeam.name}
                </h1>
                <p className="text-sm text-zinc-600">
                  <span className="text-zinc-400">
                    Members ({activeTeam.members?.length || 0}/4):
                  </span>{" "}
                  {activeTeam.memberNames?.join(", ")}
                </p>
                <p className="text-sm text-zinc-600">
                  <span className="text-zinc-400">Faculty mentor:</span>{" "}
                  <span className="font-medium text-zinc-900">
                    {activeTeam.facultyName || "Awaiting assignment"}
                  </span>
                </p>
              </div>

              <div className="flex flex-col items-end gap-2">
                <button
                  onClick={handleCopyCode}
                  title="Click to copy"
                  className="px-4 py-2.5 rounded-lg bg-zinc-50 border border-zinc-200 hover:border-zinc-300 text-left transition cursor-pointer"
                >
                  <p className="text-[11px] uppercase tracking-wider text-zinc-500 font-medium">
                    Invite code (copy)
                  </p>
                  <p className="text-lg font-mono font-semibold text-zinc-900 tracking-widest mt-0.5">
                    {activeTeam.inviteCode}
                  </p>
                </button>
                {!p1Sub && activeTeam.currentPhase === 1 && (
                  <button
                    onClick={handleLeaveTeam}
                    disabled={busy}
                    className="text-xs text-rose-600 hover:underline cursor-pointer"
                  >
                    Leave team
                  </button>
                )}
              </div>
            </div>

            {/* 3-Phase Stepper with Live Deadline Badges */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[
                { id: 1, name: "Proposal", desc: "Title & problem statement" },
                { id: 2, name: "Mid-Evaluation", desc: "Repo link & progress" },
                { id: 3, name: "Final Report", desc: "PDF link & summary" },
              ].map((step) => {
                const isDone =
                  activeTeam.currentPhase > step.id ||
                  activeTeam.status === "completed";
                const isActive = !isDone && activeTeam.currentPhase === step.id;
                const dl = !isDone ? getDeadlineInfo(step.id) : null;
                return (
                  <div
                    key={step.id}
                    className={`p-4 rounded-xl border transition ${
                      isDone
                        ? "bg-emerald-50/50 border-emerald-200"
                        : isActive
                        ? "bg-white border-zinc-900 shadow-sm"
                        : "bg-zinc-50 border-zinc-200 opacity-70"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono text-zinc-500">
                        0{step.id}
                      </span>
                      <span
                        className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${
                          isDone
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : isActive
                            ? "bg-blue-50 text-blue-700 border-blue-200"
                            : "bg-zinc-100 text-zinc-500 border-zinc-200"
                        }`}
                      >
                        {isDone
                          ? "Approved"
                          : isActive
                          ? "In progress"
                          : "Locked"}
                      </span>
                    </div>
                    <p className="font-semibold text-sm text-zinc-900 mt-2">
                      {step.name}
                    </p>
                    <p className="text-xs text-zinc-500 mt-0.5">{step.desc}</p>
                    {dl && (
                      <span
                        className={`inline-block mt-2 px-2 py-0.5 rounded text-[10px] font-medium border ${dl.cls}`}
                      >
                        {dl.label}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Phase 1 Form */}
            {activeTeam.currentPhase === 1 && (
              <form
                onSubmit={handlePhase1Submit}
                className="card-clean p-6 rounded-xl space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-zinc-900">
                      Phase 1: Project Proposal
                    </h2>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      Submit your topic and tech stack for {activeTeam.subject}.
                      {p1Sub?.submittedAt && (
                        <span className="ml-2 text-zinc-400">
                          · Last submitted {formatTime(p1Sub.submittedAt)}
                        </span>
                      )}
                    </p>
                  </div>
                  {p1Sub && (
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-medium capitalize border ${statusBadge(
                        p1Sub.status
                      )}`}
                    >
                      {p1Sub.status.replace("_", " ")}
                    </span>
                  )}
                </div>

                {p1Sub?.feedback && (
                  <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-800">
                    <span className="font-semibold">Mentor feedback:</span>{" "}
                    {p1Sub.feedback}
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-zinc-700">
                    Project title
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Standardized PBL Management Portal"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    disabled={p1Sub?.status === "pending"}
                    required
                    className="input-clean w-full px-3.5 py-2.5 rounded-lg text-sm disabled:bg-zinc-50 disabled:text-zinc-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-zinc-700">
                    Problem statement
                  </label>
                  <textarea
                    rows="3"
                    placeholder="Briefly explain what problem your project solves."
                    value={problem}
                    onChange={(e) => setProblem(e.target.value)}
                    disabled={p1Sub?.status === "pending"}
                    required
                    className="input-clean w-full px-3.5 py-2.5 rounded-lg text-sm disabled:bg-zinc-50 disabled:text-zinc-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-zinc-700">
                    Tech stack
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. React, Tailwind CSS, Firebase"
                    value={techStack}
                    onChange={(e) => setTechStack(e.target.value)}
                    disabled={p1Sub?.status === "pending"}
                    required
                    className="input-clean w-full px-3.5 py-2.5 rounded-lg text-sm disabled:bg-zinc-50 disabled:text-zinc-500"
                  />
                </div>

                {p1Sub?.status !== "pending" && (
                  <button
                    type="submit"
                    disabled={busy}
                    className="btn-primary px-5 py-2.5 rounded-lg text-sm disabled:opacity-50 cursor-pointer"
                  >
                    {p1Sub ? "Resubmit proposal" : "Submit proposal"}
                  </button>
                )}
              </form>
            )}

            {/* Phase 2 Form */}
            {activeTeam.currentPhase === 2 && (
              <form
                onSubmit={handlePhase2Submit}
                className="card-clean p-6 rounded-xl space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-zinc-900">
                      Phase 2: Mid-Evaluation Check
                    </h2>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      Share your repository or prototype link along with current
                      progress.
                      {p2Sub?.submittedAt && (
                        <span className="ml-2 text-zinc-400">
                          · Last submitted {formatTime(p2Sub.submittedAt)}
                        </span>
                      )}
                    </p>
                  </div>
                  {p2Sub && (
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-medium capitalize border ${statusBadge(
                        p2Sub.status
                      )}`}
                    >
                      {p2Sub.status.replace("_", " ")}
                    </span>
                  )}
                </div>

                {p2Sub?.feedback && (
                  <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-800">
                    <span className="font-semibold">Mentor feedback:</span>{" "}
                    {p2Sub.feedback}
                  </div>
                )}

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-medium text-zinc-700">
                      GitHub / Figma / Demo URL
                    </label>
                    {repoUrl && !isLocalOrInvalidUrl(repoUrl) && (
                      <a
                        href={repoUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs font-medium text-blue-700 hover:underline"
                      >
                        Test link ↗
                      </a>
                    )}
                  </div>
                  <input
                    type="url"
                    placeholder="https://github.com/username/project"
                    value={repoUrl}
                    onChange={(e) => setRepoUrl(e.target.value)}
                    disabled={p2Sub?.status === "pending"}
                    required
                    className="input-clean w-full px-3.5 py-2.5 rounded-lg text-sm disabled:bg-zinc-50 disabled:text-zinc-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-zinc-700">
                    Progress update
                  </label>
                  <textarea
                    rows="3"
                    placeholder="Summarize completed modules and upcoming milestones."
                    value={progressNote}
                    onChange={(e) => setProgressNote(e.target.value)}
                    disabled={p2Sub?.status === "pending"}
                    required
                    className="input-clean w-full px-3.5 py-2.5 rounded-lg text-sm disabled:bg-zinc-50 disabled:text-zinc-500"
                  />
                </div>

                {p2Sub?.status !== "pending" && (
                  <button
                    type="submit"
                    disabled={busy}
                    className="btn-primary px-5 py-2.5 rounded-lg text-sm disabled:opacity-50 cursor-pointer"
                  >
                    {p2Sub ? "Resubmit mid-eval" : "Submit mid-eval"}
                  </button>
                )}
              </form>
            )}

            {/* Phase 3 Form */}
            {activeTeam.currentPhase === 3 &&
              activeTeam.status !== "completed" && (
                <form
                  onSubmit={handlePhase3Submit}
                  className="card-clean p-6 rounded-xl space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h2 className="text-base font-semibold text-zinc-900">
                        Phase 3: Final Report Submission
                      </h2>
                      <p className="text-xs text-zinc-500 mt-0.5">
                        Submit your final PDF report link and executive summary.
                        {p3Sub?.submittedAt && (
                          <span className="ml-2 text-zinc-400">
                            · Last submitted {formatTime(p3Sub.submittedAt)}
                          </span>
                        )}
                      </p>
                    </div>
                    {p3Sub && (
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-medium capitalize border ${statusBadge(
                          p3Sub.status
                        )}`}
                      >
                        {p3Sub.status.replace("_", " ")}
                      </span>
                    )}
                  </div>

                  {p3Sub?.feedback && (
                    <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-800">
                      <span className="font-semibold">Mentor feedback:</span>{" "}
                      {p3Sub.feedback}
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-medium text-zinc-700">
                        Final PDF Report URL
                      </label>
                      {reportUrl && !isLocalOrInvalidUrl(reportUrl) && (
                        <a
                          href={reportUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs font-medium text-blue-700 hover:underline"
                        >
                          Test link ↗
                        </a>
                      )}
                    </div>
                    <input
                      type="url"
                      placeholder="https://drive.google.com/... or public PDF link"
                      value={reportUrl}
                      onChange={(e) => setReportUrl(e.target.value)}
                      disabled={p3Sub?.status === "pending"}
                      required
                      className="input-clean w-full px-3.5 py-2.5 rounded-lg text-sm disabled:bg-zinc-50 disabled:text-zinc-500"
                    />
                    <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-md px-2.5 py-1.5">
                      Google Drive users: set access to{" "}
                      <strong>&ldquo;Anyone with the link → Viewer&rdquo;</strong>{" "}
                      so faculty can open it during viva.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-zinc-700">
                      Final summary
                    </label>
                    <textarea
                      rows="3"
                      placeholder="Highlight key features, outcomes, and live deployment link."
                      value={finalSummary}
                      onChange={(e) => setFinalSummary(e.target.value)}
                      disabled={p3Sub?.status === "pending"}
                      required
                      className="input-clean w-full px-3.5 py-2.5 rounded-lg text-sm disabled:bg-zinc-50 disabled:text-zinc-500"
                    />
                  </div>

                  {p3Sub?.status !== "pending" && (
                    <button
                      type="submit"
                      disabled={busy}
                      className="btn-primary px-5 py-2.5 rounded-lg text-sm disabled:opacity-50 cursor-pointer"
                    >
                      {p3Sub ? "Resubmit final report" : "Submit final report"}
                    </button>
                  )}
                </form>
              )}

            {/* Completed Banner (Marks hidden from students) */}
            {activeTeam.status === "completed" && (
              <div className="card-clean p-8 rounded-xl border-emerald-200 bg-emerald-50/40 text-center space-y-3">
                <span className="inline-block px-3 py-1 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800 border border-emerald-200">
                  {activeTeam.subject} · Completed
                </span>
                <h3 className="text-xl font-semibold text-zinc-900">
                  Final evaluation submitted
                </h3>
                <p className="text-sm text-zinc-600 max-w-md mx-auto">
                  Your faculty mentor has completed the review. Official grades
                  will be published by the department.
                </p>
                <div className="pt-1">
                  <button
                    onClick={() => setShowNewTeamPanel(true)}
                    className="btn-primary px-4 py-2 rounded-lg text-xs cursor-pointer"
                  >
                    Start PBL for another subject
                  </button>
                </div>
              </div>
            )}

            {/* Read-only Submission History */}
            {hasHistory && (
              <div className="card-clean rounded-xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowHistory((v) => !v)}
                  className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-zinc-50 transition cursor-pointer"
                >
                  <div>
                    <h3 className="text-sm font-semibold text-zinc-900">
                      Previous phase submissions
                    </h3>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      View approved work, links, and mentor feedback.
                    </p>
                  </div>
                  <span className="text-xs font-medium text-zinc-600">
                    {showHistory ? "Hide" : "Show"}
                  </span>
                </button>

                {showHistory && (
                  <div className="px-6 pb-6 pt-2 border-t border-zinc-100 space-y-4 text-sm">
                    {p1Sub && activeTeam.currentPhase > 1 && (
                      <div className="p-4 rounded-lg bg-zinc-50 border border-zinc-200 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-zinc-900">
                            Phase 1: {p1Sub.title}
                          </span>
                          <span className="text-[11px] text-zinc-500">
                            {formatTime(p1Sub.submittedAt)}
                          </span>
                        </div>
                        <p className="text-xs text-zinc-600">{p1Sub.problem}</p>
                        <p className="text-xs text-zinc-500">
                          Tech stack: {p1Sub.techStack}
                        </p>
                        {p1Sub.feedback && (
                          <p className="text-xs text-emerald-800 pt-1">
                            <strong>Mentor note:</strong> {p1Sub.feedback}
                          </p>
                        )}
                      </div>
                    )}

                    {p2Sub &&
                      (activeTeam.currentPhase > 2 ||
                        activeTeam.status === "completed") && (
                        <div className="p-4 rounded-lg bg-zinc-50 border border-zinc-200 space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-zinc-900">
                              Phase 2: Mid-Evaluation
                            </span>
                            <span className="text-[11px] text-zinc-500">
                              {formatTime(p2Sub.submittedAt)}
                            </span>
                          </div>
                          <p className="text-xs text-zinc-600">
                            {p2Sub.progressNote}
                          </p>
                          <a
                            href={p2Sub.repoUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-block text-xs font-medium text-blue-700 hover:underline"
                          >
                            Open repository / demo link ↗
                          </a>
                          {p2Sub.feedback && (
                            <p className="text-xs text-emerald-800 pt-1">
                              <strong>Mentor note:</strong> {p2Sub.feedback}
                            </p>
                          )}
                        </div>
                      )}

                    {p3Sub && activeTeam.status === "completed" && (
                      <div className="p-4 rounded-lg bg-zinc-50 border border-zinc-200 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-zinc-900">
                            Phase 3: Final Report
                          </span>
                          <span className="text-[11px] text-zinc-500">
                            {formatTime(p3Sub.submittedAt)}
                          </span>
                        </div>
                        <p className="text-xs text-zinc-600">
                          {p3Sub.finalSummary}
                        </p>
                        <a
                          href={p3Sub.reportUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-block text-xs font-medium text-blue-700 hover:underline"
                        >
                          Open final report PDF ↗
                        </a>
                        {p3Sub.feedback && (
                          <p className="text-xs text-emerald-800 pt-1">
                            <strong>Mentor note:</strong> {p3Sub.feedback}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}