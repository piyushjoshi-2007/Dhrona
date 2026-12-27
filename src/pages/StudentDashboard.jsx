import { useEffect, useState } from "react";
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  collection,
  query,
  where,
  getDocs,
  arrayUnion,
} from "firebase/firestore";
import { signOut } from "firebase/auth";
import { auth, db } from "../firebase/config";
import { useAuth } from "../context/AuthContext";
import toast from "react-hot-toast";

export default function StudentDashboard() {
  const { user, userData, setUserData } = useAuth();
  const [team, setTeam] = useState(null);
  const [p1Sub, setP1Sub] = useState(null);
  const [p2Sub, setP2Sub] = useState(null);
  const [p3Sub, setP3Sub] = useState(null);
  const [loadingTeam, setLoadingTeam] = useState(true);

  // Team forms
  const [teamName, setTeamName] = useState("");
  const [joinCode, setJoinCode] = useState("");

  // Phase 1 Proposal form
  const [title, setTitle] = useState("");
  const [problem, setProblem] = useState("");
  const [techStack, setTechStack] = useState("");

  // Phase 2 Mid-Eval form
  const [repoUrl, setRepoUrl] = useState("");
  const [progressNote, setProgressNote] = useState("");

  // Phase 3 Final Report form
  const [reportUrl, setReportUrl] = useState("");
  const [finalSummary, setFinalSummary] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const fetchTeamAndSubs = async () => {
      if (userData?.teamId) {
        const snap = await getDoc(doc(db, "teams", userData.teamId));
        if (snap.exists()) {
          setTeam(snap.data());

          const sub1Snap = await getDoc(
            doc(db, "submissions", `${userData.teamId}_p1`)
          );
          if (sub1Snap.exists()) {
            const data = sub1Snap.data();
            setP1Sub(data);
            setTitle(data.title || "");
            setProblem(data.problem || "");
            setTechStack(data.techStack || "");
          }

          const sub2Snap = await getDoc(
            doc(db, "submissions", `${userData.teamId}_p2`)
          );
          if (sub2Snap.exists()) {
            const data2 = sub2Snap.data();
            setP2Sub(data2);
            setRepoUrl(data2.repoUrl || "");
            setProgressNote(data2.progressNote || "");
          }

          const sub3Snap = await getDoc(
            doc(db, "submissions", `${userData.teamId}_p3`)
          );
          if (sub3Snap.exists()) {
            const data3 = sub3Snap.data();
            setP3Sub(data3);
            setReportUrl(data3.reportUrl || "");
            setFinalSummary(data3.finalSummary || "");
          }
        }
      }
      setLoadingTeam(false);
    };
    fetchTeamAndSubs();
  }, [userData?.teamId]);

  const handleCreateTeam = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const inviteCode = Math.random().toString(36).substring(2, 8).toUpperCase();
      const teamId = `team_${Date.now()}`;

      const newTeam = {
        teamId,
        name: teamName.trim(),
        inviteCode,
        members: [user.uid],
        memberNames: [userData.name],
        facultyId: null,
        facultyName: null,
        currentPhase: 1,
        status: "pending",
        createdAt: new Date().toISOString(),
      };

      await setDoc(doc(db, "teams", teamId), newTeam);
      await updateDoc(doc(db, "users", user.uid), { teamId });

      setUserData({ ...userData, teamId });
      setTeam(newTeam);
      toast.success(`Team ban gayi! Code: ${inviteCode}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleJoinTeam = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const q = query(
        collection(db, "teams"),
        where("inviteCode", "==", joinCode.trim().toUpperCase())
      );
      const snap = await getDocs(q);

      if (snap.empty) {
        toast.error("Invalid invite code bhai!");
        return;
      }

      const teamData = snap.docs[0].data();
      if (teamData.members.length >= 4) {
        toast.error("Yeh team full hai (max 4 members).");
        return;
      }

      await updateDoc(doc(db, "teams", teamData.teamId), {
        members: arrayUnion(user.uid),
        memberNames: arrayUnion(userData.name),
      });
      await updateDoc(doc(db, "users", user.uid), { teamId: teamData.teamId });

      setUserData({ ...userData, teamId: teamData.teamId });
      setTeam({
        ...teamData,
        members: [...teamData.members, user.uid],
        memberNames: [...teamData.memberNames, userData.name],
      });
      toast.success(`Joined ${teamData.name}!`);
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
      const subId = `${team.teamId}_p1`;
      const payload = {
        subId,
        teamId: team.teamId,
        teamName: team.name,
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
    setBusy(true);
    try {
      const subId = `${team.teamId}_p2`;
      const payload = {
        subId,
        teamId: team.teamId,
        teamName: team.name,
        phase: 2,
        repoUrl: repoUrl.trim(),
        progressNote: progressNote.trim(),
        status: "pending",
        marks: null,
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
    setBusy(true);
    try {
      const subId = `${team.teamId}_p3`;
      const payload = {
        subId,
        teamId: team.teamId,
        teamName: team.name,
        phase: 3,
        reportUrl: reportUrl.trim(),
        finalSummary: finalSummary.trim(),
        status: "pending",
        marks: null,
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

  if (loadingTeam) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-400 flex items-center justify-center">
        Loading dashboard...
      </div>
    );
  }

  const totalMarks = (team?.midEvalMarks || 0) + (team?.finalMarks || 0);

  return (
    <div className="min-h-screen bg-slate-950 text-white p-6">
      <div className="max-w-4xl mx-auto space-y-6">
        <header className="flex items-center justify-between p-4 rounded-2xl bg-slate-900 border border-slate-800">
          <div>
            <h1 className="text-xl font-bold text-indigo-400">
              PBL Student Portal
            </h1>
            <p className="text-sm text-slate-400">Welcome, {userData?.name}</p>
          </div>
          <button
            onClick={() => signOut(auth)}
            className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-rose-600 text-sm font-medium transition"
          >
            Logout
          </button>
        </header>

        {!team ? (
          <div className="grid md:grid-cols-2 gap-6">
            <form
              onSubmit={handleCreateTeam}
              className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4"
            >
              <h2 className="text-lg font-semibold">Create New Team</h2>
              <p className="text-sm text-slate-400">
                Apni team banao aur teammates ko invite code bhejo.
              </p>
              <input
                type="text"
                placeholder="Team Name (e.g. ByteBuilders)"
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                required
                className="w-full px-4 py-2.5 rounded-lg bg-slate-950 border border-slate-700 focus:border-indigo-500 outline-none"
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 font-semibold disabled:opacity-50"
              >
                Create Team
              </button>
            </form>

            <form
              onSubmit={handleJoinTeam}
              className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4"
            >
              <h2 className="text-lg font-semibold">Join Existing Team</h2>
              <p className="text-sm text-slate-400">
                Team leader se mila 6-character code yahan daalo.
              </p>
              <input
                type="text"
                placeholder="Invite Code (e.g. A1B2C3)"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value)}
                required
                className="w-full px-4 py-2.5 rounded-lg bg-slate-950 border border-slate-700 focus:border-indigo-500 outline-none uppercase"
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 font-semibold disabled:opacity-50"
              >
                Join Team
              </button>
            </form>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 flex flex-wrap gap-4 justify-between items-center">
              <div>
                <h2 className="text-2xl font-bold">{team.name}</h2>
                <p className="text-sm text-slate-400 mt-1">
                  Members: {team.memberNames?.join(", ")}
                </p>
                <p className="text-sm text-slate-400 mt-1">
                  Mentor:{" "}
                  <span className="text-white font-medium">
                    {team.facultyName || "Not Assigned Yet"}
                  </span>
                </p>
              </div>
              <div className="px-4 py-2 rounded-xl bg-slate-950 border border-slate-700 text-center">
                <p className="text-xs text-slate-400">Invite Code</p>
                <p className="text-xl font-mono font-bold text-indigo-400 tracking-widest">
                  {team.inviteCode}
                </p>
              </div>
            </div>

            {/* 3-Phase Progress Bar */}
            <div className="grid grid-cols-3 gap-4">
              {[1, 2, 3].map((phase) => {
                const isDone = team.currentPhase > phase || team.status === "completed";
                const isActive = !isDone && team.currentPhase === phase;
                return (
                  <div
                    key={phase}
                    className={`p-4 rounded-xl border text-center ${
                      isDone
                        ? "bg-emerald-950/40 border-emerald-700 text-emerald-300"
                        : isActive
                        ? "bg-indigo-950/50 border-indigo-500 text-white"
                        : "bg-slate-900 border-slate-800 text-slate-500"
                    }`}
                  >
                    <p className="text-xs uppercase tracking-wider">
                      Phase {phase}
                    </p>
                    <p className="font-semibold mt-1">
                      {phase === 1
                        ? "Proposal"
                        : phase === 2
                        ? "Mid-Eval"
                        : "Final Report"}
                    </p>
                    <p className="text-xs mt-1">
                      {isDone
                        ? "Approved"
                        : isActive
                        ? "In Progress"
                        : "Locked"}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Phase 1 Proposal Form */}
            {team.currentPhase === 1 && (
              <form
                onSubmit={handlePhase1Submit}
                className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold">
                    Phase 1: Project Proposal
                  </h3>
                  {p1Sub && (
                    <span className="px-3 py-1 rounded-full text-xs font-medium uppercase bg-amber-950 text-amber-300 border border-amber-700">
                      {p1Sub.status}
                    </span>
                  )}
                </div>

                {p1Sub?.feedback && (
                  <div className="p-3 rounded-lg bg-rose-950/50 border border-rose-800 text-sm text-rose-200">
                    <strong>Faculty Feedback:</strong> {p1Sub.feedback}
                  </div>
                )}

                <input
                  type="text"
                  placeholder="Project Title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  disabled={p1Sub?.status === "pending"}
                  required
                  className="w-full px-4 py-2.5 rounded-lg bg-slate-950 border border-slate-700 outline-none focus:border-indigo-500 disabled:opacity-60"
                />
                <textarea
                  rows="3"
                  placeholder="Problem Statement (kya problem solve kar rahe ho?)"
                  value={problem}
                  onChange={(e) => setProblem(e.target.value)}
                  disabled={p1Sub?.status === "pending"}
                  required
                  className="w-full px-4 py-2.5 rounded-lg bg-slate-950 border border-slate-700 outline-none focus:border-indigo-500 disabled:opacity-60"
                />
                <input
                  type="text"
                  placeholder="Tech Stack (e.g. React, Firebase, Tailwind)"
                  value={techStack}
                  onChange={(e) => setTechStack(e.target.value)}
                  disabled={p1Sub?.status === "pending"}
                  required
                  className="w-full px-4 py-2.5 rounded-lg bg-slate-950 border border-slate-700 outline-none focus:border-indigo-500 disabled:opacity-60"
                />

                {p1Sub?.status !== "pending" && (
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-6 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 font-semibold disabled:opacity-50"
                  >
                    {p1Sub ? "Resubmit Proposal" : "Submit Proposal"}
                  </button>
                )}
              </form>
            )}

            {/* Phase 2 Mid-Eval Form */}
            {team.currentPhase === 2 && (
              <form
                onSubmit={handlePhase2Submit}
                className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold">
                    Phase 2: Mid-Evaluation Check
                  </h3>
                  {p2Sub && (
                    <span className="px-3 py-1 rounded-full text-xs font-medium uppercase bg-amber-950 text-amber-300 border border-amber-700">
                      {p2Sub.status}
                    </span>
                  )}
                </div>

                {p2Sub?.feedback && (
                  <div className="p-3 rounded-lg bg-rose-950/50 border border-rose-800 text-sm text-rose-200">
                    <strong>Faculty Feedback:</strong> {p2Sub.feedback}
                  </div>
                )}

                <input
                  type="url"
                  placeholder="GitHub Repo / Figma / Demo URL (https://...)"
                  value={repoUrl}
                  onChange={(e) => setRepoUrl(e.target.value)}
                  disabled={p2Sub?.status === "pending"}
                  required
                  className="w-full px-4 py-2.5 rounded-lg bg-slate-950 border border-slate-700 outline-none focus:border-indigo-500 disabled:opacity-60"
                />
                <textarea
                  rows="3"
                  placeholder="Progress Update (ab tak kitna ban gaya aur next kya bacha hai?)"
                  value={progressNote}
                  onChange={(e) => setProgressNote(e.target.value)}
                  disabled={p2Sub?.status === "pending"}
                  required
                  className="w-full px-4 py-2.5 rounded-lg bg-slate-950 border border-slate-700 outline-none focus:border-indigo-500 disabled:opacity-60"
                />

                {p2Sub?.status !== "pending" && (
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-6 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 font-semibold disabled:opacity-50"
                  >
                    {p2Sub ? "Resubmit Mid-Eval" : "Submit Mid-Eval"}
                  </button>
                )}
              </form>
            )}

            {/* Phase 3 Final Report Form */}
            {team.currentPhase === 3 && team.status !== "completed" && (
              <form
                onSubmit={handlePhase3Submit}
                className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold">
                    Phase 3: Final Report & Viva Submission
                  </h3>
                  {p3Sub && (
                    <span className="px-3 py-1 rounded-full text-xs font-medium uppercase bg-amber-950 text-amber-300 border border-amber-700">
                      {p3Sub.status}
                    </span>
                  )}
                </div>

                {p3Sub?.feedback && (
                  <div className="p-3 rounded-lg bg-rose-950/50 border border-rose-800 text-sm text-rose-200">
                    <strong>Faculty Feedback:</strong> {p3Sub.feedback}
                  </div>
                )}

                <input
                  type="url"
                  placeholder="Final PDF Report Link (Drive / GitHub Release / Public PDF)"
                  value={reportUrl}
                  onChange={(e) => setReportUrl(e.target.value)}
                  disabled={p3Sub?.status === "pending"}
                  required
                  className="w-full px-4 py-2.5 rounded-lg bg-slate-950 border border-slate-700 outline-none focus:border-indigo-500 disabled:opacity-60"
                />
                <textarea
                  rows="3"
                  placeholder="Final Summary (key features, results, aur deployment link)"
                  value={finalSummary}
                  onChange={(e) => setFinalSummary(e.target.value)}
                  disabled={p3Sub?.status === "pending"}
                  required
                  className="w-full px-4 py-2.5 rounded-lg bg-slate-950 border border-slate-700 outline-none focus:border-indigo-500 disabled:opacity-60"
                />

                {p3Sub?.status !== "pending" && (
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-6 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 font-semibold disabled:opacity-50"
                  >
                    {p3Sub ? "Resubmit Final Report" : "Submit Final Report"}
                  </button>
                )}
              </form>
            )}

            {/* Completed Banner */}
           {/* Completed Banner (No marks shown to students) */}
{team.status === "completed" && (
  <div className="p-8 rounded-2xl bg-emerald-950/30 border border-emerald-700 text-center space-y-2">
    <h3 className="text-2xl font-bold text-emerald-300">
      PBL Completed!
    </h3>
    <p className="text-slate-300">
      Your Final Report has been evaluated by your mentor.
      Official grades will be published by the department.
    </p>
  </div>
)}
          </div>
        )}
      </div>
    </div>
  );
}