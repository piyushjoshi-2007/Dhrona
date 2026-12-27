import { useEffect, useState } from "react";
import {
  collection,
  query,
  where,
  getDocs,
  doc,
  getDoc,
  updateDoc,
} from "firebase/firestore";
import { signOut } from "firebase/auth";
import { auth, db } from "../firebase/config";
import { useAuth } from "../context/AuthContext";
import toast from "react-hot-toast";

export default function FacultyDashboard() {
  const { user, userData } = useAuth();
  const [teams, setTeams] = useState([]);
  const [p1Subs, setP1Subs] = useState({});
  const [p2Subs, setP2Subs] = useState({});
  const [p3Subs, setP3Subs] = useState({});
  const [feedbackMap, setFeedbackMap] = useState({});
  const [marksMap, setMarksMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const fetchAssignedTeams = async () => {
    try {
      const q = query(
        collection(db, "teams"),
        where("facultyId", "==", user.uid)
      );
      const snap = await getDocs(q);
      const teamList = snap.docs.map((d) => d.data());
      setTeams(teamList);

      const s1 = {}, s2 = {}, s3 = {};
      for (const t of teamList) {
        const sub1 = await getDoc(doc(db, "submissions", `${t.teamId}_p1`));
        if (sub1.exists()) s1[t.teamId] = sub1.data();

        const sub2 = await getDoc(doc(db, "submissions", `${t.teamId}_p2`));
        if (sub2.exists()) s2[t.teamId] = sub2.data();

        const sub3 = await getDoc(doc(db, "submissions", `${t.teamId}_p3`));
        if (sub3.exists()) s3[t.teamId] = sub3.data();
      }
      setP1Subs(s1);
      setP2Subs(s2);
      setP3Subs(s3);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAssignedTeams();
  }, [user.uid]);

  const handleApproveP1 = async (teamId) => {
    setBusyId(teamId);
    try {
      await updateDoc(doc(db, "submissions", `${teamId}_p1`), {
        status: "approved",
        feedback: feedbackMap[teamId]?.trim() || "Approved! Move to Phase 2.",
      });
      await updateDoc(doc(db, "teams", teamId), { currentPhase: 2 });

      setTeams((prev) =>
        prev.map((t) => (t.teamId === teamId ? { ...t, currentPhase: 2 } : t))
      );
      setP1Subs((prev) => ({
        ...prev,
        [teamId]: { ...prev[teamId], status: "approved" },
      }));
      toast.success("Phase 1 Approved! Phase 2 unlocked.");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleRequestChanges = async (teamId, phase) => {
    const comment = feedbackMap[teamId]?.trim();
    if (!comment) {
      toast.error("Feedback likhna zaroori hai bhai!");
      return;
    }

    setBusyId(teamId);
    try {
      await updateDoc(doc(db, "submissions", `${teamId}_p${phase}`), {
        status: "changes_requested",
        feedback: comment,
      });

      const setter = phase === 1 ? setP1Subs : phase === 2 ? setP2Subs : setP3Subs;
      setter((prev) => ({
        ...prev,
        [teamId]: { ...prev[teamId], status: "changes_requested", feedback: comment },
      }));
      toast.success("Feedback sent to student!");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleApproveP2 = async (teamId) => {
    const score = Number(marksMap[teamId]);
    if (marksMap[teamId] === undefined || marksMap[teamId] === "" || score < 0 || score > 20) {
      toast.error("0 se 20 ke beech valid marks daalo!");
      return;
    }

    setBusyId(teamId);
    try {
      await updateDoc(doc(db, "submissions", `${teamId}_p2`), {
        status: "approved",
        marks: score,
        feedback: feedbackMap[teamId]?.trim() || "Mid-Eval approved! Proceed to Final Report.",
      });
      await updateDoc(doc(db, "teams", teamId), {
        currentPhase: 3,
        midEvalMarks: score,
      });

      setTeams((prev) =>
        prev.map((t) =>
          t.teamId === teamId
            ? { ...t, currentPhase: 3, midEvalMarks: score }
            : t
        )
      );
      setP2Subs((prev) => ({
        ...prev,
        [teamId]: { ...prev[teamId], status: "approved", marks: score },
      }));
      setMarksMap((prev) => ({ ...prev, [teamId]: "" }));
      toast.success("Phase 2 Approved! Phase 3 unlocked.");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleApproveP3 = async (teamId) => {
    const score = Number(marksMap[teamId]);
    if (marksMap[teamId] === undefined || marksMap[teamId] === "" || score < 0 || score > 50) {
      toast.error("0 se 50 ke beech valid final marks daalo!");
      return;
    }

    setBusyId(teamId);
    try {
      await updateDoc(doc(db, "submissions", `${teamId}_p3`), {
        status: "approved",
        marks: score,
        feedback: feedbackMap[teamId]?.trim() || "Final evaluation complete!",
      });
      await updateDoc(doc(db, "teams", teamId), {
        finalMarks: score,
        status: "completed",
      });

      setTeams((prev) =>
        prev.map((t) =>
          t.teamId === teamId
            ? { ...t, finalMarks: score, status: "completed" }
            : t
        )
      );
      setP3Subs((prev) => ({
        ...prev,
        [teamId]: { ...prev[teamId], status: "approved", marks: score },
      }));
      toast.success("Final Report Approved! PBL Completed.");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-400 flex items-center justify-center">
        Loading faculty panel...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <header className="flex items-center justify-between p-4 rounded-2xl bg-slate-900 border border-slate-800">
          <div>
            <h1 className="text-xl font-bold text-indigo-400">
              PBL Faculty Panel
            </h1>
            <p className="text-sm text-slate-400">
              Welcome, {userData?.name} | Assigned Teams: {teams.length}
            </p>
          </div>
          <button
            onClick={() => signOut(auth)}
            className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-rose-600 text-sm font-medium transition"
          >
            Logout
          </button>
        </header>

        {teams.length === 0 ? (
          <div className="p-10 rounded-2xl bg-slate-900 border border-slate-800 text-center text-slate-400">
            Abhi tak Admin ne aapko koi team assign nahi ki hai.
          </div>
        ) : (
          <div className="space-y-4">
            {teams.map((team) => {
              const s1 = p1Subs[team.teamId];
              const s2 = p2Subs[team.teamId];
              const s3 = p3Subs[team.teamId];
              return (
                <div
                  key={team.teamId}
                  className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-xl font-bold">{team.name}</h2>
                      <p className="text-sm text-slate-400">
                        Members: {team.memberNames?.join(", ")}
                      </p>
                    </div>
                    <span className="px-3 py-1 rounded-full text-xs font-medium bg-indigo-950 text-indigo-300 border border-indigo-800">
                      {team.status === "completed" ? "Completed" : `Phase ${team.currentPhase}`}
                    </span>
                  </div>

                  {/* Phase 1 Review Card */}
                  {team.currentPhase === 1 && (
                    !s1 ? (
                      <p className="text-sm text-amber-400">
                        Is team ne abhi Phase 1 Proposal submit nahi kiya hai.
                      </p>
                    ) : (
                      <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                        <div className="flex items-center justify-between">
                          <h3 className="font-semibold text-indigo-300">
                            Phase 1: {s1.title}
                          </h3>
                          <span className="px-2.5 py-0.5 rounded-full text-xs uppercase border bg-amber-950 text-amber-300 border-amber-700">
                            {s1.status}
                          </span>
                        </div>
                        <p className="text-sm text-slate-300">{s1.problem}</p>
                        <p className="text-xs text-slate-400">
                          <strong>Tech Stack:</strong> {s1.techStack}
                        </p>

                        <textarea
                          rows="2"
                          placeholder="Optional comment ya required feedback..."
                          value={feedbackMap[team.teamId] || ""}
                          onChange={(e) =>
                            setFeedbackMap((prev) => ({
                              ...prev,
                              [team.teamId]: e.target.value,
                            }))
                          }
                          className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm outline-none focus:border-indigo-500"
                        />
                        <div className="flex gap-3">
                          <button
                            onClick={() => handleApproveP1(team.teamId)}
                            disabled={busyId === team.teamId}
                            className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-sm font-semibold disabled:opacity-50"
                          >
                            Approve & Unlock Phase 2
                          </button>
                          <button
                            onClick={() => handleRequestChanges(team.teamId, 1)}
                            disabled={busyId === team.teamId}
                            className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-sm font-semibold disabled:opacity-50"
                          >
                            Request Changes
                          </button>
                        </div>
                      </div>
                    )
                  )}

                  {/* Phase 2 Review Card */}
                  {team.currentPhase === 2 && (
                    !s2 ? (
                      <p className="text-sm text-amber-400">
                        Phase 1 approved! Abhi team ne Phase 2 Mid-Eval submit nahi kiya hai.
                      </p>
                    ) : (
                      <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                        <div className="flex items-center justify-between">
                          <h3 className="font-semibold text-indigo-300">
                            Phase 2: Mid-Evaluation
                          </h3>
                          <span className="px-2.5 py-0.5 rounded-full text-xs uppercase border bg-amber-950 text-amber-300 border-amber-700">
                            {s2.status}
                          </span>
                        </div>
                        <p className="text-sm text-slate-300">{s2.progressNote}</p>
                        <a
                          href={s2.repoUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-block text-sm text-indigo-400 hover:underline"
                        >
                          Open Submitted Repo / Link →
                        </a>

                        <div className="pt-3 border-t border-slate-800 space-y-3">
                          <input
                            type="number"
                            min="0"
                            max="20"
                            placeholder="Mid-Eval Marks (out of 20)"
                            value={marksMap[team.teamId] ?? ""}
                            onChange={(e) =>
                              setMarksMap((prev) => ({
                                ...prev,
                                [team.teamId]: e.target.value,
                              }))
                            }
                            className="w-56 px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm outline-none focus:border-indigo-500"
                          />
                          <textarea
                            rows="2"
                            placeholder="Optional comment ya required feedback..."
                            value={feedbackMap[team.teamId] || ""}
                            onChange={(e) =>
                              setFeedbackMap((prev) => ({
                                ...prev,
                                [team.teamId]: e.target.value,
                              }))
                            }
                            className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm outline-none focus:border-indigo-500"
                          />
                          <div className="flex gap-3">
                            <button
                              onClick={() => handleApproveP2(team.teamId)}
                              disabled={busyId === team.teamId}
                              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-sm font-semibold disabled:opacity-50"
                            >
                              Approve & Unlock Phase 3
                            </button>
                            <button
                              onClick={() => handleRequestChanges(team.teamId, 2)}
                              disabled={busyId === team.teamId}
                              className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-sm font-semibold disabled:opacity-50"
                            >
                              Request Changes
                            </button>
                          </div>
                        </div>
                      </div>
                    )
                  )}

                  {/* Phase 3 Review Card */}
                  {team.currentPhase === 3 && team.status !== "completed" && (
                    !s3 ? (
                      <p className="text-sm text-amber-400">
                        Mid-Eval Approved ({team.midEvalMarks ?? 0}/20). Waiting for Phase 3 Final Report!
                      </p>
                    ) : (
                      <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                        <div className="flex items-center justify-between">
                          <h3 className="font-semibold text-indigo-300">
                            Phase 3: Final Report & Viva
                          </h3>
                          <span className="px-2.5 py-0.5 rounded-full text-xs uppercase border bg-amber-950 text-amber-300 border-amber-700">
                            {s3.status}
                          </span>
                        </div>
                        <p className="text-sm text-slate-300">{s3.finalSummary}</p>
                        <a
                          href={s3.reportUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-block text-sm text-indigo-400 hover:underline"
                        >
                          Open Final Report PDF →
                        </a>

                        <div className="pt-3 border-t border-slate-800 space-y-3">
                          <input
                            type="number"
                            min="0"
                            max="50"
                            placeholder="Final Marks (out of 50)"
                            value={marksMap[team.teamId] ?? ""}
                            onChange={(e) =>
                              setMarksMap((prev) => ({
                                ...prev,
                                [team.teamId]: e.target.value,
                              }))
                            }
                            className="w-56 px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm outline-none focus:border-indigo-500"
                          />
                          <textarea
                            rows="2"
                            placeholder="Optional comment ya required feedback..."
                            value={feedbackMap[team.teamId] || ""}
                            onChange={(e) =>
                              setFeedbackMap((prev) => ({
                                ...prev,
                                [team.teamId]: e.target.value,
                              }))
                            }
                            className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm outline-none focus:border-indigo-500"
                          />
                          <div className="flex gap-3">
                            <button
                              onClick={() => handleApproveP3(team.teamId)}
                              disabled={busyId === team.teamId}
                              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-sm font-semibold disabled:opacity-50"
                            >
                              Complete & Submit Final Marks
                            </button>
                            <button
                              onClick={() => handleRequestChanges(team.teamId, 3)}
                              disabled={busyId === team.teamId}
                              className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-sm font-semibold disabled:opacity-50"
                            >
                              Request Changes
                            </button>
                          </div>
                        </div>
                      </div>
                    )
                  )}

                  {/* Completed */}
                  {team.status === "completed" && (
                    <div className="p-4 rounded-xl bg-emerald-950/30 border border-emerald-800 text-sm text-emerald-300">
                      Completed! Mid-Eval: <strong>{team.midEvalMarks ?? 0}/20</strong> | Final:{" "}
                      <strong>{team.finalMarks ?? 0}/50</strong> | Total:{" "}
                      <strong>{(team.midEvalMarks ?? 0) + (team.finalMarks ?? 0)}/70</strong>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}