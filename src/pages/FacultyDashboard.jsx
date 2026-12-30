import { useEffect, useState } from "react";
import {
  collection,
  query,
  where,
  getDocs,
  doc,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { signOut } from "firebase/auth";
import { auth, db } from "../firebase/config";
import { useAuth } from "../context/AuthContext";
import FacultySidebar from "../components/FacultySidebar";
import BrandLogo from "../components/BrandLogo";
import toast from "react-hot-toast";
import EvaluationModal from "../components/EvaluationModal";

const QUICK_FEEDBACK = [
  "Drive link access denied — enable Anyone with link.",
  "Repo link broken or empty — please update.",
  "Add clearer problem scope and objectives.",
  "Include testing screenshots and deployment link.",
];

export default function FacultyDashboard() {
  const { user, userData } = useAuth();

  // Navigation state
  const [activeTab, setActiveTab] = useState("overview"); // overview | review | teams | subjects
  const [selectedSubject, setSelectedSubject] = useState("all");
  const [mobileOpen, setMobileOpen] = useState(false);

  // Data state
  const [teams, setTeams] = useState([]);
  const [p1Subs, setP1Subs] = useState({});
  const [p2Subs, setP2Subs] = useState({});
  const [p3Subs, setP3Subs] = useState({});
  const [gradesMap, setGradesMap] = useState({});
  const [feedbackMap, setFeedbackMap] = useState({});
  const [marksMap, setMarksMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  // Admin-assigned subjects only
  const allowedSubjects = userData?.subjects || [];

  // Subject PBL Start / Manage state
  const [pblSubjects, setPblSubjects] = useState([]);
  const [newSubjectName, setNewSubjectName] = useState(
    allowedSubjects[0] || ""
  );
  const [startDate, setStartDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [savingSubject, setSavingSubject] = useState(false);

  // UX controls
  const [searchQuery, setSearchQuery] = useState("");
  const [filterTab, setFilterTab] = useState("all"); // all | review | waiting | completed
  const [editingMarksTeamId, setEditingMarksTeamId] = useState(null);
  const [editMid, setEditMid] = useState("");
  const [editFinal, setEditFinal] = useState("");

  const [evaluatingTeam, setEvaluatingTeam] = useState(null);

  useEffect(() => {
    if (allowedSubjects.length > 0) {
      setNewSubjectName((prev) =>
        allowedSubjects.includes(prev) ? prev : allowedSubjects[0]
      );
    } else {
      setNewSubjectName("");
    }
  }, [userData?.subjects]);

  const fetchAssignedTeams = async () => {
    try {
      const q = query(
        collection(db, "teams"),
        where("facultyId", "==", user.uid)
      );
      const snap = await getDocs(q);
      const teamList = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setTeams(teamList);

      const s1 = {},
        s2 = {},
        s3 = {},
        gMap = {};

      const teamIds = teamList.map((t) => t.teamId);
      for (let i = 0; i < teamIds.length; i += 30) {
        const chunk = teamIds.slice(i, i + 30);

        const [subsSnap, gradesSnap] = await Promise.all([
          getDocs(
            query(collection(db, "submissions"), where("teamId", "in", chunk))
          ),
          getDocs(query(collection(db, "grades"), where("teamId", "in", chunk))),
        ]);

        subsSnap.docs.forEach((d) => {
          const data = d.data();
          if (data.phase === 1) s1[data.teamId] = data;
          if (data.phase === 2) s2[data.teamId] = data;
          if (data.phase === 3) s3[data.teamId] = data;
        });

        gradesSnap.docs.forEach((d) => {
          gMap[d.id] = d.data();
        });
      }

      setP1Subs(s1);
      setP2Subs(s2);
      setP3Subs(s3);
      setGradesMap(gMap);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAssignedTeams();
  }, [user.uid]);

  useEffect(() => {
    const loadSubjects = async () => {
      try {
        const snap = await getDocs(collection(db, "subjects"));
        setPblSubjects(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      } catch (err) {
        console.error(err);
      }
    };
    loadSubjects();
  }, []);

  const makeSubjectId = (name) =>
    name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_");

  const handleStartSubjectPbl = async (e) => {
    e.preventDefault();
    const cleanName = newSubjectName.trim();
    if (!cleanName || !startDate) return;

    if (!allowedSubjects.includes(cleanName)) {
      toast.error("You do not have access to start this subject.");
      return;
    }

    setSavingSubject(true);
    try {
      const id = makeSubjectId(cleanName);
      const payload = {
        id,
        name: cleanName,
        isActive: true,
        startDate,
        startedBy: user.uid,
        startedByName: userData?.name || "Faculty",
        updatedAt: new Date().toISOString(),
      };
      await setDoc(doc(db, "subjects", id), payload, { merge: true });
      setPblSubjects((prev) => {
        const exists = prev.some((s) => s.id === id);
        return exists
          ? prev.map((s) => (s.id === id ? payload : s))
          : [...prev, payload];
      });
      toast.success(`${cleanName} PBL started!`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingSubject(false);
    }
  };

  const handleToggleSubject = async (sub) => {
    if (!allowedSubjects.includes(sub.name)) {
      toast.error("You do not have access to modify this subject.");
      return;
    }

    try {
      const nextState = !sub.isActive;
      await updateDoc(doc(db, "subjects", sub.id), {
        isActive: nextState,
        updatedAt: new Date().toISOString(),
      });
      setPblSubjects((prev) =>
        prev.map((s) => (s.id === sub.id ? { ...s, isActive: nextState } : s))
      );
      toast.success(
        `${sub.name} PBL ${nextState ? "resumed" : "paused"} for students.`
      );
    } catch (err) {
      toast.error(err.message);
    }
  };

  const getTeamState = (team) => {
    if (team.status === "completed") return "completed";
    const sub =
      team.currentPhase === 1
        ? p1Subs[team.teamId]
        : team.currentPhase === 2
        ? p2Subs[team.teamId]
        : p3Subs[team.teamId];
    if (sub && sub.status === "pending") return "review";
    return "waiting";
  };

  const handleApproveP1 = async (teamId) => {
    setBusyId(teamId);
    try {
      await Promise.all([
        updateDoc(doc(db, "submissions", `${teamId}_p1`), {
          status: "approved",
          feedback: feedbackMap[teamId]?.trim() || "Approved! Move to Phase 2.",
        }),
        updateDoc(doc(db, "teams", teamId), { currentPhase: 2 }),
      ]);

      setTeams((prev) =>
        prev.map((t) => (t.teamId === teamId ? { ...t, currentPhase: 2 } : t))
      );
      setP1Subs((prev) => ({
        ...prev,
        [teamId]: { ...prev[teamId], status: "approved" },
      }));
      toast.success("Phase 1 approved! Phase 2 unlocked.");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleRequestChanges = async (teamId, phase) => {
    const comment = feedbackMap[teamId]?.trim();
    if (!comment) {
      toast.error("Please add feedback or click a quick chip first.");
      return;
    }

    setBusyId(teamId);
    try {
      await updateDoc(doc(db, "submissions", `${teamId}_p${phase}`), {
        status: "changes_requested",
        feedback: comment,
      });

      const setter =
        phase === 1 ? setP1Subs : phase === 2 ? setP2Subs : setP3Subs;
      setter((prev) => ({
        ...prev,
        [teamId]: {
          ...prev[teamId],
          status: "changes_requested",
          feedback: comment,
        },
      }));
      toast.success("Feedback sent to team.");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleApproveP2 = async (teamId) => {
    const score = Number(marksMap[teamId]);
    if (
      marksMap[teamId] === undefined ||
      marksMap[teamId] === "" ||
      score < 0 ||
      score > 20
    ) {
      toast.error("Enter valid marks between 0 and 20.");
      return;
    }

    setBusyId(teamId);
    try {
      await Promise.all([
        setDoc(
          doc(db, "grades", teamId),
          {
            teamId,
            midEvalMarks: score,
            updatedBy: user.uid,
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        ),
        updateDoc(doc(db, "submissions", `${teamId}_p2`), {
          status: "approved",
          feedback:
            feedbackMap[teamId]?.trim() ||
            "Mid-Eval approved! Proceed to Final Report.",
        }),
        updateDoc(doc(db, "teams", teamId), {
          currentPhase: 3,
        }),
      ]);

      setGradesMap((prev) => ({
        ...prev,
        [teamId]: { ...(prev[teamId] || {}), midEvalMarks: score },
      }));
      setTeams((prev) =>
        prev.map((t) => (t.teamId === teamId ? { ...t, currentPhase: 3 } : t))
      );
      setP2Subs((prev) => ({
        ...prev,
        [teamId]: { ...prev[teamId], status: "approved" },
      }));
      setMarksMap((prev) => ({ ...prev, [teamId]: "" }));
      toast.success("Phase 2 approved! Marks saved privately.");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleApproveP3 = async (teamId) => {
    const score = Number(marksMap[teamId]);
    if (
      marksMap[teamId] === undefined ||
      marksMap[teamId] === "" ||
      score < 0 ||
      score > 50
    ) {
      toast.error("Enter valid final marks between 0 and 50.");
      return;
    }

    setBusyId(teamId);
    try {
      await Promise.all([
        setDoc(
          doc(db, "grades", teamId),
          {
            teamId,
            finalMarks: score,
            updatedBy: user.uid,
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        ),
        updateDoc(doc(db, "submissions", `${teamId}_p3`), {
          status: "approved",
          feedback: feedbackMap[teamId]?.trim() || "Final evaluation complete!",
        }),
        updateDoc(doc(db, "teams", teamId), {
          status: "completed",
        }),
      ]);

      setGradesMap((prev) => ({
        ...prev,
        [teamId]: { ...(prev[teamId] || {}), finalMarks: score },
      }));
      setTeams((prev) =>
        prev.map((t) =>
          t.teamId === teamId ? { ...t, status: "completed" } : t
        )
      );
      setP3Subs((prev) => ({
        ...prev,
        [teamId]: { ...prev[teamId], status: "approved" },
      }));
      toast.success("Final evaluation completed & marks locked!");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const startEditMarks = (teamId) => {
    const g = gradesMap[teamId] || {};
    setEditingMarksTeamId(teamId);
    setEditMid(String(g.midEvalMarks ?? 0));
    setEditFinal(String(g.finalMarks ?? 0));
  };

  const handleSaveEditedMarks = async (teamId) => {
    const mid = Number(editMid);
    const fin = Number(editFinal);
    if (editMid === "" || mid < 0 || mid > 20) {
      toast.error("Mid-Eval marks must be between 0 and 20.");
      return;
    }
    if (editFinal === "" || fin < 0 || fin > 50) {
      toast.error("Final marks must be between 0 and 50.");
      return;
    }

    setBusyId(teamId);
    try {
      await setDoc(
        doc(db, "grades", teamId),
        {
          teamId,
          midEvalMarks: mid,
          finalMarks: fin,
          updatedBy: user.uid,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
      setGradesMap((prev) => ({
        ...prev,
        [teamId]: { ...(prev[teamId] || {}), midEvalMarks: mid, finalMarks: fin },
      }));
      setEditingMarksTeamId(null);
      toast.success("Marks updated.");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const formatTime = (iso) => {
    if (!iso) return "";
    return new Date(iso).toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#fafafa] text-zinc-500 text-sm flex items-center justify-center">
        Loading assigned teams...
      </div>
    );
  }

  const myStartedSubjects = pblSubjects.filter((s) =>
    allowedSubjects.includes(s.name)
  );

  // Unique subjects from teams for the sidebar dropdown
  const teamSubjects = Array.from(
    new Set(teams.map((t) => t.subject || "General"))
  ).sort();

  const counts = {
    all: teams.length,
    review: teams.filter((t) => getTeamState(t) === "review").length,
    waiting: teams.filter((t) => getTeamState(t) === "waiting").length,
    completed: teams.filter((t) => getTeamState(t) === "completed").length,
  };

  const q = searchQuery.trim().toLowerCase();

  const filterTeams = (baseTeams, forceReviewOnly = false) =>
    baseTeams
      .filter((team) => {
        if (forceReviewOnly && getTeamState(team) !== "review") return false;
        if (
          !forceReviewOnly &&
          selectedSubject !== "all" &&
          (team.subject || "General") !== selectedSubject
        ) {
          return false;
        }
        if (
          !forceReviewOnly &&
          filterTab !== "all" &&
          getTeamState(team) !== filterTab
        ) {
          return false;
        }
        if (!q) return true;
        const detailsText = (team.memberDetails || [])
          .map(
            (m) =>
              `${m.name} ${m.classRollNo} ${m.studentId} ${m.universityRollNo}`
          )
          .join(" ");
        const haystack = `${team.name} ${team.subject || ""} ${(
          team.memberNames || []
        ).join(" ")} ${detailsText}`.toLowerCase();
        return haystack.includes(q);
      })
      .sort((a, b) => {
        const order = { review: 0, waiting: 1, completed: 2 };
        return order[getTeamState(a)] - order[getTeamState(b)];
      });

  const renderQuickChips = (teamId) => (
    <div className="flex flex-wrap gap-1.5">
      {QUICK_FEEDBACK.map((chip) => (
        <button
          key={chip}
          type="button"
          onClick={() =>
            setFeedbackMap((prev) => ({
              ...prev,
              [teamId]: chip,
            }))
          }
          className="px-2.5 py-1 rounded-md text-[11px] bg-zinc-50 text-zinc-600 border border-zinc-200 hover:border-zinc-400 hover:text-zinc-900 transition cursor-pointer"
        >
          + {chip}
        </button>
      ))}
    </div>
  );

  const renderTeamCard = (team) => {
    const s1 = p1Subs[team.teamId];
    const s2 = p2Subs[team.teamId];
    const s3 = p3Subs[team.teamId];
    const g = gradesMap[team.teamId] || {};
    const details = team.memberDetails || [];
    const state = getTeamState(team);
    const hasAnySubmission = Boolean(s1 || s2 || s3);

    return (
      <div
        key={team.teamId}
        className={`card-clean p-6 rounded-xl space-y-4 ${
          state === "review" ? "border-blue-300/80" : ""
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-zinc-100">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold text-zinc-900">
                {team.name}
              </h2>
              <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-zinc-100 text-zinc-700 border border-zinc-200">
                {team.subject || "General"}
              </span>
              {team.course && (
                <span className="text-[11px] text-zinc-500">
                  {team.course} · {team.year} Yr · Sec {team.section}
                </span>
              )}
            </div>

            {details.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {details.map((m) => (
                  <span
                    key={m.uid}
                    className="px-2.5 py-1 rounded-md text-[11px] bg-zinc-50 border border-zinc-200 text-zinc-700"
                  >
                    <strong className="text-zinc-900">{m.name}</strong>{" "}
                    <span className="font-mono text-zinc-500">
                      (C:{m.classRollNo} · U:{m.universityRollNo})
                    </span>
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-zinc-500">
                Members ({team.members?.length || 0}/4):{" "}
                {team.memberNames?.join(", ")}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={!hasAnySubmission}
              onClick={() =>
                setEvaluatingTeam({
                  ...team,
                  id: team.id || team.teamId,
                  evaluations: g.evaluations || {},
                  submittedPhases: {
                    proposal: Boolean(s1),
                    midEval: Boolean(s2),
                    finalViva: Boolean(s3),
                  },
                })
              }
              title={
                !hasAnySubmission
                  ? "No submissions from this team yet"
                  : "Evaluate submitted phases"
              }
              className="px-3 py-1 rounded-lg text-xs font-medium border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50 transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              {hasAnySubmission ? "Evaluate" : "No submission"}
            </button>

            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-medium border shrink-0 ${
                team.status === "completed"
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : state === "review"
                  ? "bg-amber-50 text-amber-800 border-amber-200"
                  : "bg-blue-50 text-blue-700 border-blue-200"
              }`}
            >
              {team.status === "completed"
                ? "Completed"
                : state === "review"
                ? `Phase ${team.currentPhase} · Needs Review`
                : `Phase ${team.currentPhase} · Waiting`}
            </span>
          </div>
        </div>

        {/* Phase 1 Review */}
        {team.currentPhase === 1 &&
          (!s1 ? (
            <p className="text-sm text-zinc-500">
              Waiting for Phase 1 proposal submission.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-sm font-semibold text-zinc-900">
                    Phase 1: {s1.title}
                  </h3>
                  <p className="text-sm text-zinc-600 mt-1">{s1.problem}</p>
                  <p className="text-xs text-zinc-500 mt-2">
                    <span className="font-medium text-zinc-700">
                      Tech stack:
                    </span>{" "}
                    {s1.techStack}
                    {s1.submittedAt && (
                      <span className="ml-3 text-zinc-400">
                        · Submitted {formatTime(s1.submittedAt)}
                      </span>
                    )}
                  </p>
                </div>
                <span className="shrink-0 px-2 py-0.5 rounded-full text-[11px] font-medium capitalize bg-amber-50 text-amber-700 border border-amber-200">
                  {s1.status.replace("_", " ")}
                </span>
              </div>

              {renderQuickChips(team.teamId)}
              <textarea
                rows="2"
                placeholder="Optional approval note or required feedback..."
                value={feedbackMap[team.teamId] || ""}
                onChange={(e) =>
                  setFeedbackMap((prev) => ({
                    ...prev,
                    [team.teamId]: e.target.value,
                  }))
                }
                className="input-clean w-full px-3.5 py-2.5 rounded-lg text-sm"
              />
              <div className="flex flex-wrap gap-2.5">
                <button
                  onClick={() => handleApproveP1(team.teamId)}
                  disabled={busyId === team.teamId}
                  className="btn-primary px-4 py-2 rounded-lg text-xs disabled:opacity-50 cursor-pointer"
                >
                  Approve &amp; unlock Phase 2
                </button>
                <button
                  onClick={() => handleRequestChanges(team.teamId, 1)}
                  disabled={busyId === team.teamId}
                  className="px-4 py-2 rounded-lg text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 transition disabled:opacity-50 cursor-pointer"
                >
                  Request changes
                </button>
              </div>
            </div>
          ))}

        {/* Phase 2 Review */}
        {team.currentPhase === 2 &&
          (!s2 ? (
            <p className="text-sm text-zinc-500">
              Phase 1 approved. Waiting for Phase 2 mid-eval submission.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <h3 className="text-sm font-semibold text-zinc-900">
                    Phase 2: Mid-Evaluation
                  </h3>
                  <p className="text-sm text-zinc-600">{s2.progressNote}</p>
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <a
                      href={s2.repoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-blue-700 hover:underline"
                    >
                      Open submitted repository / link ↗
                    </a>
                    {s2.submittedAt && (
                      <span className="text-zinc-400">
                        Submitted {formatTime(s2.submittedAt)}
                      </span>
                    )}
                  </div>
                </div>
                <span className="shrink-0 px-2 py-0.5 rounded-full text-[11px] font-medium capitalize bg-amber-50 text-amber-700 border border-amber-200">
                  {s2.status.replace("_", " ")}
                </span>
              </div>

              <div className="pt-2 space-y-3">
                <input
                  type="number"
                  min="0"
                  max="20"
                  placeholder="Mid-Eval marks (0–20)"
                  value={marksMap[team.teamId] ?? ""}
                  onChange={(e) =>
                    setMarksMap((prev) => ({
                      ...prev,
                      [team.teamId]: e.target.value,
                    }))
                  }
                  className="input-clean w-48 px-3.5 py-2 rounded-lg text-sm"
                />
                {renderQuickChips(team.teamId)}
                <textarea
                  rows="2"
                  placeholder="Optional note or required feedback..."
                  value={feedbackMap[team.teamId] || ""}
                  onChange={(e) =>
                    setFeedbackMap((prev) => ({
                      ...prev,
                      [team.teamId]: e.target.value,
                    }))
                  }
                  className="input-clean w-full px-3.5 py-2.5 rounded-lg text-sm"
                />
                <div className="flex flex-wrap gap-2.5">
                  <button
                    onClick={() => handleApproveP2(team.teamId)}
                    disabled={busyId === team.teamId}
                    className="btn-primary px-4 py-2 rounded-lg text-xs disabled:opacity-50 cursor-pointer"
                  >
                    Approve &amp; unlock Phase 3
                  </button>
                  <button
                    onClick={() => handleRequestChanges(team.teamId, 2)}
                    disabled={busyId === team.teamId}
                    className="px-4 py-2 rounded-lg text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 transition disabled:opacity-50 cursor-pointer"
                  >
                    Request changes
                  </button>
                </div>
              </div>
            </div>
          ))}

        {/* Phase 3 Review */}
        {team.currentPhase === 3 &&
          team.status !== "completed" &&
          (!s3 ? (
            <p className="text-sm text-zinc-500">
              Mid-Eval approved ({g.midEvalMarks ?? 0}/20). Waiting for Phase 3
              final report.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <h3 className="text-sm font-semibold text-zinc-900">
                    Phase 3: Final Report &amp; Viva
                  </h3>
                  <p className="text-sm text-zinc-600">{s3.finalSummary}</p>
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <a
                      href={s3.reportUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-blue-700 hover:underline"
                    >
                      Open final report PDF ↗
                    </a>
                    {s3.submittedAt && (
                      <span className="text-zinc-400">
                        Submitted {formatTime(s3.submittedAt)}
                      </span>
                    )}
                  </div>
                </div>
                <span className="shrink-0 px-2 py-0.5 rounded-full text-[11px] font-medium capitalize bg-amber-50 text-amber-700 border border-amber-200">
                  {s3.status.replace("_", " ")}
                </span>
              </div>

              <div className="pt-2 space-y-3">
                <input
                  type="number"
                  min="0"
                  max="50"
                  placeholder="Final marks (0–50)"
                  value={marksMap[team.teamId] ?? ""}
                  onChange={(e) =>
                    setMarksMap((prev) => ({
                      ...prev,
                      [team.teamId]: e.target.value,
                    }))
                  }
                  className="input-clean w-48 px-3.5 py-2 rounded-lg text-sm"
                />
                {renderQuickChips(team.teamId)}
                <textarea
                  rows="2"
                  placeholder="Optional note or required feedback..."
                  value={feedbackMap[team.teamId] || ""}
                  onChange={(e) =>
                    setFeedbackMap((prev) => ({
                      ...prev,
                      [team.teamId]: e.target.value,
                    }))
                  }
                  className="input-clean w-full px-3.5 py-2.5 rounded-lg text-sm"
                />
                <div className="flex flex-wrap gap-2.5">
                  <button
                    onClick={() => handleApproveP3(team.teamId)}
                    disabled={busyId === team.teamId}
                    className="btn-primary px-4 py-2 rounded-lg text-xs disabled:opacity-50 cursor-pointer"
                  >
                    Complete &amp; save final marks
                  </button>
                  <button
                    onClick={() => handleRequestChanges(team.teamId, 3)}
                    disabled={busyId === team.teamId}
                    className="px-4 py-2 rounded-lg text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 transition disabled:opacity-50 cursor-pointer"
                  >
                    Request changes
                  </button>
                </div>
              </div>
            </div>
          ))}

        {/* Completed with inline Edit Marks */}
        {team.status === "completed" && (
          <div className="p-4 rounded-lg bg-emerald-50/70 border border-emerald-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-emerald-900">
              <span className="font-medium">Evaluation complete</span>
              <div className="flex items-center gap-3">
                <span className="font-mono text-xs">
                  Mid: <strong>{g.midEvalMarks ?? 0}/20</strong> · Final:{" "}
                  <strong>{g.finalMarks ?? 0}/50</strong> · Total:{" "}
                  <strong>
                    {(g.midEvalMarks ?? 0) + (g.finalMarks ?? 0)}/70
                  </strong>
                </span>
                {editingMarksTeamId !== team.teamId && (
                  <button
                    onClick={() => startEditMarks(team.teamId)}
                    className="px-2.5 py-1 rounded-md text-xs font-medium bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-100 transition cursor-pointer"
                  >
                    Edit marks
                  </button>
                )}
              </div>
            </div>

            {editingMarksTeamId === team.teamId && (
              <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-emerald-200">
                <input
                  type="number"
                  min="0"
                  max="20"
                  value={editMid}
                  onChange={(e) => setEditMid(e.target.value)}
                  placeholder="Mid (0–20)"
                  className="input-clean w-28 px-3 py-1.5 rounded-lg text-xs"
                />
                <input
                  type="number"
                  min="0"
                  max="50"
                  value={editFinal}
                  onChange={(e) => setEditFinal(e.target.value)}
                  placeholder="Final (0–50)"
                  className="input-clean w-28 px-3 py-1.5 rounded-lg text-xs"
                />
                <button
                  onClick={() => handleSaveEditedMarks(team.teamId)}
                  disabled={busyId === team.teamId}
                  className="btn-primary px-3 py-1.5 rounded-lg text-xs disabled:opacity-50 cursor-pointer"
                >
                  Save
                </button>
                <button
                  onClick={() => setEditingMarksTeamId(null)}
                  className="px-3 py-1.5 rounded-lg text-xs bg-white border border-zinc-300 text-zinc-700 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  const pageTitles = {
    overview: "Overview",
    review: "Needs Review",
    teams:
      selectedSubject === "all"
        ? "Mentored Teams"
        : `Teams · ${selectedSubject}`,
    subjects: "Subject Controls",
  };

  const reviewTeams = filterTeams(teams, true);
  const visibleTeams = filterTeams(teams, false);

  return (
    <div className="min-h-screen bg-[#fafafa] text-zinc-900 flex">
      <FacultySidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        subjects={teamSubjects}
        selectedSubject={selectedSubject}
        onSelectSubject={setSelectedSubject}
        reviewCount={counts.review}
        totalTeams={counts.all}
        userProfile={userData}
        onLogout={() => signOut(auth)}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
      />

      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 bg-white/85 backdrop-blur border-b border-zinc-200 h-16 px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-2 rounded-lg border border-zinc-200 text-zinc-700 hover:bg-zinc-50 cursor-pointer"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="w-4 h-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            </button>
            <div className="hidden sm:block lg:hidden">
              <BrandLogo badge="Faculty" />
            </div>
            <h1 className="text-base sm:text-lg font-semibold text-zinc-900 truncate">
              {pageTitles[activeTab] || "Faculty Workspace"}
            </h1>
          </div>

          <span className="text-xs text-zinc-500 hidden sm:inline truncate">
            {userData?.name}
          </span>
        </header>

        <main className="max-w-5xl w-full mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-6">
          {/* OVERVIEW TAB */}
          {activeTab === "overview" && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="card-clean p-5 rounded-xl">
                  <p className="text-xs font-medium text-zinc-500">
                    Total Teams
                  </p>
                  <p className="text-2xl font-semibold text-zinc-900 mt-1 font-mono">
                    {counts.all}
                  </p>
                </div>
                <div className="card-clean p-5 rounded-xl border-amber-200 bg-amber-50/30">
                  <p className="text-xs font-medium text-amber-800">
                    Needs Review
                  </p>
                  <p className="text-2xl font-semibold text-amber-900 mt-1 font-mono">
                    {counts.review}
                  </p>
                </div>
                <div className="card-clean p-5 rounded-xl">
                  <p className="text-xs font-medium text-zinc-500">Waiting</p>
                  <p className="text-2xl font-semibold text-zinc-900 mt-1 font-mono">
                    {counts.waiting}
                  </p>
                </div>
                <div className="card-clean p-5 rounded-xl border-emerald-200 bg-emerald-50/30">
                  <p className="text-xs font-medium text-emerald-800">
                    Completed
                  </p>
                  <p className="text-2xl font-semibold text-emerald-900 mt-1 font-mono">
                    {counts.completed}
                  </p>
                </div>
              </div>

              {counts.review > 0 ? (
                <div className="card-clean p-5 rounded-xl border-amber-200 bg-amber-50/40 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-amber-900">
                      {counts.review} submission
                      {counts.review === 1 ? "" : "s"} waiting for your review
                    </p>
                    <p className="text-xs text-amber-800 mt-0.5">
                      Review pending proposals, mid-evaluations, or final
                      reports to unlock the next phase.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab("review")}
                    className="btn-primary px-4 py-2 rounded-lg text-xs cursor-pointer"
                  >
                    Review Queue
                  </button>
                </div>
              ) : (
                <div className="card-clean p-5 rounded-xl text-sm text-zinc-600">
                  All caught up! No pending submissions require review right
                  now.
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => setActiveTab("teams")}
                  className="card-clean p-5 rounded-xl text-left hover:border-zinc-400 transition cursor-pointer space-y-1"
                >
                  <h2 className="text-sm font-semibold text-zinc-900">
                    Browse Mentored Teams
                  </h2>
                  <p className="text-xs text-zinc-500">
                    Filter by subject, search roll numbers, or edit completed
                    marks.
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("subjects")}
                  className="card-clean p-5 rounded-xl text-left hover:border-zinc-400 transition cursor-pointer space-y-1"
                >
                  <h2 className="text-sm font-semibold text-zinc-900">
                    Start / Pause Subject PBLs
                  </h2>
                  <p className="text-xs text-zinc-500">
                    Manage active PBL cycles for your{" "}
                    {allowedSubjects.length} assigned subject
                    {allowedSubjects.length === 1 ? "" : "s"}.
                  </p>
                </button>
              </div>
            </div>
          )}

          {/* NEEDS REVIEW TAB */}
          {activeTab === "review" && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-zinc-500">
                  Showing {reviewTeams.length} pending team
                  {reviewTeams.length === 1 ? "" : "s"}.
                </p>
                <input
                  type="text"
                  placeholder="Search team, student, roll no..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="input-clean w-full sm:w-64 px-3.5 py-2 rounded-lg text-xs"
                />
              </div>

              {reviewTeams.length === 0 ? (
                <div className="card-clean p-12 rounded-xl text-center text-sm text-zinc-500">
                  No submissions are waiting for review right now.
                </div>
              ) : (
                reviewTeams.map(renderTeamCard)
              )}
            </div>
          )}

          {/* MENTORED TEAMS TAB */}
          {activeTab === "teams" && (
            <div className="space-y-4">
              {teams.length > 0 && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { id: "all", label: "All" },
                      { id: "review", label: "Needs Review" },
                      { id: "waiting", label: "Waiting" },
                      { id: "completed", label: "Completed" },
                    ].map((tab) => {
                      const active = filterTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          onClick={() => setFilterTab(tab.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
                            active
                              ? "bg-zinc-900 text-white border-zinc-900"
                              : "bg-white text-zinc-600 border-zinc-200 hover:border-zinc-300"
                          }`}
                        >
                          {tab.label} ({counts[tab.id]})
                        </button>
                      );
                    })}
                  </div>

                  <input
                    type="text"
                    placeholder="Search team, student, roll no..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="input-clean w-full sm:w-64 px-3.5 py-2 rounded-lg text-xs"
                  />
                </div>
              )}

              {visibleTeams.length === 0 ? (
                <div className="card-clean p-12 rounded-xl text-center text-sm text-zinc-500">
                  {teams.length === 0
                    ? "No teams have been assigned to you yet."
                    : "No teams match your current filter or search."}
                </div>
              ) : (
                visibleTeams.map(renderTeamCard)
              )}
            </div>
          )}

          {/* SUBJECT CONTROLS TAB */}
          {activeTab === "subjects" && (
            <div className="card-clean p-6 rounded-xl space-y-5">
              <div>
                <h2 className="text-base font-semibold text-zinc-900">
                  Start / Manage Subject PBL
                </h2>
                <p className="text-xs text-zinc-500 mt-1">
                  You can only start or pause subjects assigned to you by the
                  Admin.
                </p>
              </div>

              {allowedSubjects.length === 0 ? (
                <div className="px-4 py-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
                  Admin has not assigned any subjects to your account yet. Once
                  assigned under <strong>Faculty subjects &amp; load</strong>,
                  they will appear here.
                </div>
              ) : (
                <form
                  onSubmit={handleStartSubjectPbl}
                  className="flex flex-wrap items-end gap-3"
                >
                  <div className="space-y-1 flex-1 min-w-[200px]">
                    <label className="block text-xs font-medium text-zinc-700">
                      Assigned subject
                    </label>
                    <select
                      value={newSubjectName}
                      onChange={(e) => setNewSubjectName(e.target.value)}
                      required
                      className="input-clean w-full px-3 py-2 rounded-lg text-xs cursor-pointer"
                    >
                      {allowedSubjects.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-zinc-700">
                      Start date
                    </label>
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      required
                      className="input-clean px-3 py-2 rounded-lg text-xs"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={savingSubject}
                    className="btn-primary px-4 py-2 rounded-lg text-xs disabled:opacity-50 cursor-pointer"
                  >
                    {savingSubject ? "Starting..." : "Start PBL"}
                  </button>
                </form>
              )}

              {myStartedSubjects.length > 0 && (
                <div className="space-y-2 pt-4 border-t border-zinc-100">
                  <p className="text-xs font-medium text-zinc-500">
                    Active &amp; paused subjects
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {myStartedSubjects.map((sub) => (
                      <div
                        key={sub.id}
                        className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-zinc-50 border border-zinc-200 text-xs"
                      >
                        <span
                          className={`h-2 w-2 rounded-full ${
                            sub.isActive ? "bg-emerald-500" : "bg-zinc-400"
                          }`}
                        />
                        <span className="font-medium text-zinc-900">
                          {sub.name}
                        </span>
                        <span className="text-[11px] text-zinc-500 font-mono">
                          {sub.startDate}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleToggleSubject(sub)}
                          className="ml-1 text-[11px] font-medium underline text-zinc-700 hover:text-zinc-900 cursor-pointer"
                        >
                          {sub.isActive ? "Pause" : "Resume"}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {evaluatingTeam && (
        <EvaluationModal
          team={evaluatingTeam}
          evaluatorName={userData?.name}
          onClose={() => {
            setEvaluatingTeam(null);
            fetchAssignedTeams();
          }}
        />
      )}
    </div>
  );
}