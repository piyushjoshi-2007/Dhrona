import { useEffect, useState } from "react";
import {
  collection,
  getDocs,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  query,
  where,
  writeBatch,
} from "firebase/firestore";
import { signOut } from "firebase/auth";
import { auth, db } from "../firebase/config";
import AdminSidebar from "../components/AdminSidebar";
import BrandLogo from "../components/BrandLogo";
import toast from "react-hot-toast";

const SUBJECT_OPTIONS = [
  "DBMS",
  "Operating Systems",
  "Computer Networks",
  "Machine Learning",
  "Data Structures",
  "System Design",
  "Web Development",
  "Microprocessors",
];

const csvEscape = (value) => {
  const str = String(value ?? "");
  return `"${str.replace(/"/g, '""').replace(/\r?\n/g, " ")}"`;
};

const getRubricMetrics = (gradeDoc) => {
  const evaluations = gradeDoc?.evaluations || {};
  const proposal = evaluations.proposal?.total ?? "";
  const midEval = evaluations.midEval?.total ?? "";
  const finalViva = evaluations.finalViva?.total ?? "";

  const hasAnyScore =
    proposal !== "" || midEval !== "" || finalViva !== "";

  const grandTotal = hasAnyScore
    ? Number(proposal || 0) + Number(midEval || 0) + Number(finalViva || 0)
    : "";

  return {
    proposal,
    midEval,
    finalViva,
    grandTotal,
    hasAnyScore,
    proposalRemark: evaluations.proposal?.remark ?? "",
    midEvalRemark: evaluations.midEval?.remark ?? "",
    finalVivaRemark: evaluations.finalViva?.remark ?? "",
  };
};

export default function AdminDashboard() {
  // Navigation state
  const [activeTab, setActiveTab] = useState("overview"); // overview | teams | roles | subjects | deadlines
  const [mobileOpen, setMobileOpen] = useState(false);

  // Data state
  const [teams, setTeams] = useState([]);
  const [faculties, setFaculties] = useState([]);
  const [gradesMap, setGradesMap] = useState({});
  const [courseFilter, setCourseFilter] = useState("All");
  const [yearFilter, setYearFilter] = useState("All");
  const [subjectFilter, setSubjectFilter] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");

  // Deadlines state
  const [deadlines, setDeadlines] = useState({ p1: "", p2: "", p3: "" });
  const [savingDeadlines, setSavingDeadlines] = useState(false);

  // Role management state
  const [promoteEmail, setPromoteEmail] = useState("");
  const [promoting, setPromoting] = useState(false);

  const [loading, setLoading] = useState(true);
  const [assigning, setAssigning] = useState(false);

  const fetchData = async () => {
    try {
      const [teamSnap, facSnap, gradesSnap, dlSnap] = await Promise.all([
        getDocs(collection(db, "teams")),
        getDocs(query(collection(db, "users"), where("role", "==", "faculty"))),
        getDocs(collection(db, "grades")),
        getDoc(doc(db, "settings", "deadlines")),
      ]);

      setTeams(teamSnap.docs.map((d) => d.data()));
      setFaculties(
        facSnap.docs.map((d) => ({
          ...d.data(),
          subjects: d.data().subjects || [],
        }))
      );

      const gMap = {};
      gradesSnap.docs.forEach((d) => {
        gMap[d.id] = d.data();
      });
      setGradesMap(gMap);

      if (dlSnap.exists()) {
        setDeadlines({
          p1: dlSnap.data().p1 || "",
          p2: dlSnap.data().p2 || "",
          p3: dlSnap.data().p3 || "",
        });
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSaveDeadlines = async (e) => {
    e.preventDefault();
    setSavingDeadlines(true);
    try {
      await setDoc(doc(db, "settings", "deadlines"), {
        p1: deadlines.p1,
        p2: deadlines.p2,
        p3: deadlines.p3,
        updatedAt: new Date().toISOString(),
      });
      toast.success("Phase deadlines updated!");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingDeadlines(false);
    }
  };

  const handlePromoteToFaculty = async (e) => {
    e.preventDefault();
    const targetEmail = promoteEmail.trim().toLowerCase();
    if (!targetEmail) return;

    setPromoting(true);
    try {
      const snap = await getDocs(
        query(collection(db, "users"), where("email", "==", targetEmail))
      );

      if (snap.empty) {
        toast.error(
          "No user found with that email. Ask them to sign up first."
        );
        return;
      }

      const userDoc = snap.docs[0];
      const data = userDoc.data();

      if (data.role === "admin") {
        toast.error("Cannot change an Admin account role here.");
        return;
      }

      if (data.role === "faculty") {
        toast.error(`${data.name || targetEmail} is already a faculty member.`);
        return;
      }

      await updateDoc(doc(db, "users", userDoc.id), {
        role: "faculty",
        subjects: data.subjects || [],
      });

      setFaculties((prev) => [
        ...prev,
        {
          ...data,
          uid: userDoc.id,
          role: "faculty",
          subjects: data.subjects || [],
        },
      ]);
      setPromoteEmail("");
      toast.success(`${data.name || targetEmail} promoted to Faculty!`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setPromoting(false);
    }
  };

  const handleRevertToStudent = async (faculty) => {
    const ok = window.confirm(
      `Revert ${faculty.name || faculty.email} back to Student?`
    );
    if (!ok) return;

    try {
      await updateDoc(doc(db, "users", faculty.uid), { role: "student" });
      setFaculties((prev) => prev.filter((f) => f.uid !== faculty.uid));
      toast.success(`${faculty.name || faculty.email} reverted to Student.`);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleAssignFaculty = async (teamId, facultyId) => {
    const selected = faculties.find((f) => f.uid === facultyId);
    if (!selected) return;

    try {
      await updateDoc(doc(db, "teams", teamId), {
        facultyId: selected.uid,
        facultyName: selected.name,
      });

      setTeams((prev) =>
        prev.map((t) =>
          t.teamId === teamId
            ? { ...t, facultyId: selected.uid, facultyName: selected.name }
            : t
        )
      );
      toast.success(`${selected.name} assigned.`);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleToggleFacultySubject = async (facultyUid, subjectName) => {
    const faculty = faculties.find((f) => f.uid === facultyUid);
    if (!faculty) return;

    const current = faculty.subjects || [];
    const updated = current.includes(subjectName)
      ? current.filter((s) => s !== subjectName)
      : [...current, subjectName];

    try {
      await updateDoc(doc(db, "users", facultyUid), { subjects: updated });
      setFaculties((prev) =>
        prev.map((f) =>
          f.uid === facultyUid ? { ...f, subjects: updated } : f
        )
      );
    } catch (err) {
      toast.error(err.message);
    }
  };

  const uniqueCourses = [
    "All",
    ...new Set(teams.map((t) => t.course || "Unspecified")),
  ];

  const uniqueSubjects = [
    "All",
    ...new Set(teams.map((t) => t.subject || "General")),
  ];

  const q = searchQuery.trim().toLowerCase();

  const visibleTeams = teams.filter((t) => {
    const matchCourse =
      courseFilter === "All" || (t.course || "Unspecified") === courseFilter;
    const matchYear = yearFilter === "All" || String(t.year) === yearFilter;
    const matchSubject =
      subjectFilter === "All" || (t.subject || "General") === subjectFilter;
    if (!matchCourse || !matchYear || !matchSubject) return false;
    if (!q) return true;
    const detailsText = (t.memberDetails || [])
      .map(
        (m) =>
          `${m.name} ${m.classRollNo} ${m.studentId} ${m.universityRollNo}`
      )
      .join(" ");
    const haystack = `${t.name} ${t.subject || ""} ${
      t.facultyName || ""
    } ${(t.memberNames || []).join(" ")} ${detailsText}`.toLowerCase();
    return haystack.includes(q);
  });

  const handleAutoAssign = async () => {
    if (faculties.length === 0) {
      toast.error("No faculty accounts found.");
      return;
    }

    const targets = visibleTeams.filter((t) => !t.facultyId);
    if (targets.length === 0) {
      toast.error("No unassigned teams in the current view.");
      return;
    }

    setAssigning(true);
    try {
      const loadMap = {};
      faculties.forEach((f) => {
        loadMap[f.uid] = 0;
      });
      teams.forEach((t) => {
        if (t.facultyId && loadMap[t.facultyId] !== undefined) {
          loadMap[t.facultyId] += 1;
        }
      });

      const assignments = [];
      let fallbackCount = 0;

      for (const team of targets) {
        const teamSub = (team.subject || "").toLowerCase();

        let pool = faculties.filter((f) =>
          (f.subjects || []).some((s) => s.toLowerCase() === teamSub)
        );

        if (pool.length === 0) {
          pool = faculties;
          fallbackCount += 1;
        }

        pool.sort((a, b) => (loadMap[a.uid] || 0) - (loadMap[b.uid] || 0));
        const chosen = pool[0];

        loadMap[chosen.uid] = (loadMap[chosen.uid] || 0) + 1;
        assignments.push({
          teamId: team.teamId,
          facultyId: chosen.uid,
          facultyName: chosen.name,
        });
      }

      for (let i = 0; i < assignments.length; i += 450) {
        const batch = writeBatch(db);
        const chunk = assignments.slice(i, i + 450);
        chunk.forEach((item) => {
          batch.update(doc(db, "teams", item.teamId), {
            facultyId: item.facultyId,
            facultyName: item.facultyName,
          });
        });
        await batch.commit();
      }

      const assignmentMap = Object.fromEntries(
        assignments.map((a) => [a.teamId, a])
      );
      setTeams((prev) =>
        prev.map((t) =>
          assignmentMap[t.teamId]
            ? {
                ...t,
                facultyId: assignmentMap[t.teamId].facultyId,
                facultyName: assignmentMap[t.teamId].facultyName,
              }
            : t
        )
      );

      if (fallbackCount > 0) {
        toast.success(
          `Assigned ${assignments.length} teams (${fallbackCount} used general pool).`
        );
      } else {
        toast.success(
          `Auto-assigned ${assignments.length} teams evenly by subject!`
        );
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setAssigning(false);
    }
  };

  const facultyLoadMap = {};
  teams.forEach((t) => {
    if (t.facultyId) {
      facultyLoadMap[t.facultyId] = (facultyLoadMap[t.facultyId] || 0) + 1;
    }
  });

  const handleExportCSV = () => {
    if (visibleTeams.length === 0) {
      toast.error("No teams available to export.");
      return;
    }

    const headers = [
      "Team Name",
      "Subject",
      "Course",
      "Year",
      "Section",
      "Student Name",
      "Class Roll No",
      "Student ID",
      "University Roll No",
      "Mentor",
      "Phase",
      "Status",
      "Mid-Eval (20)",
      "Final Marks (50)",
      "Total (70)",
      "Proposal Rubric (20)",
      "Mid-Eval Rubric (30)",
      "Final Viva Rubric (50)",
      "Rubric Total (100)",
      "Proposal Remark",
      "Mid-Eval Remark",
      "Final Viva Remark",
    ];

    const rows = [];
    visibleTeams.forEach((t) => {
      const g = gradesMap[t.teamId] || {};
      const mid = g.midEvalMarks ?? 0;
      const fin = g.finalMarks ?? 0;
      const rubric = getRubricMetrics(g);
      const details = t.memberDetails || [];

      const rubricCells = [
        rubric.proposal,
        rubric.midEval,
        rubric.finalViva,
        rubric.grandTotal,
        csvEscape(rubric.proposalRemark),
        csvEscape(rubric.midEvalRemark),
        csvEscape(rubric.finalVivaRemark),
      ];

      if (details.length > 0) {
        details.forEach((m) => {
          rows.push(
            [
              csvEscape(t.name),
              csvEscape(t.subject || "General"),
              csvEscape(m.course || t.course || "N/A"),
              csvEscape(m.year || t.year || "N/A"),
              csvEscape(m.section || t.section || "N/A"),
              csvEscape(m.name || "N/A"),
              csvEscape(m.classRollNo || "N/A"),
              csvEscape(m.studentId || "N/A"),
              csvEscape(m.universityRollNo || "N/A"),
              csvEscape(t.facultyName || "Unassigned"),
              t.currentPhase,
              t.status,
              mid,
              fin,
              mid + fin,
              ...rubricCells,
            ].join(",")
          );
        });
      } else {
        rows.push(
          [
            csvEscape(t.name),
            csvEscape(t.subject || "General"),
            csvEscape(t.course || "N/A"),
            csvEscape(t.year || "N/A"),
            csvEscape(t.section || "N/A"),
            csvEscape((t.memberNames || []).join(" | ")),
            "N/A",
            "N/A",
            "N/A",
            csvEscape(t.facultyName || "Unassigned"),
            t.currentPhase,
            t.status,
            mid,
            fin,
            mid + fin,
            ...rubricCells,
          ].join(",")
        );
      }
    });

    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `pbl_marks_${
      yearFilter === "All" ? "all" : `yr${yearFilter}`
    }_${
      subjectFilter === "All"
        ? "all"
        : subjectFilter.toLowerCase().replace(/\s+/g, "_")
    }.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success("Student-wise CSV exported.");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#fafafa] text-zinc-500 text-sm flex items-center justify-center">
        Loading admin dashboard...
      </div>
    );
  }

  const totalUnassigned = teams.filter((t) => !t.facultyId).length;
  const visibleUnassigned = visibleTeams.filter((t) => !t.facultyId).length;
  const totalCompleted = teams.filter((t) => t.status === "completed").length;

  const pageTitles = {
    overview: "Coordinator Overview",
    teams:
      subjectFilter === "All" ? "All Teams" : `Teams · ${subjectFilter}`,
    roles: "Faculty Roles",
    subjects: "Subjects & Workload",
    deadlines: "Phase Deadlines",
  };

  return (
    <div className="min-h-screen bg-[#fafafa] text-zinc-900 flex">
      <AdminSidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        subjects={uniqueSubjects}
        selectedSubject={subjectFilter}
        onSelectSubject={setSubjectFilter}
        totalTeams={teams.length}
        unassignedCount={totalUnassigned}
        facultyCount={faculties.length}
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
              <BrandLogo badge="Admin" />
            </div>
            <h1 className="text-base sm:text-lg font-semibold text-zinc-900 truncate">
              {pageTitles[activeTab] || "Coordinator Overview"}
            </h1>
          </div>

          <button
            type="button"
            onClick={handleExportCSV}
            className="btn-primary px-3.5 py-1.5 rounded-lg text-xs shrink-0 cursor-pointer"
          >
            Export CSV
          </button>
        </header>

        <main className="max-w-6xl w-full mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-6">
          {/* OVERVIEW TAB */}
          {activeTab === "overview" && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="card-clean p-5 rounded-xl">
                  <p className="text-xs font-medium text-zinc-500">
                    Total Teams
                  </p>
                  <p className="text-2xl font-semibold text-zinc-900 mt-1 font-mono">
                    {teams.length}
                  </p>
                </div>
                <div className="card-clean p-5 rounded-xl">
                  <p className="text-xs font-medium text-zinc-500">
                    Faculty Mentors
                  </p>
                  <p className="text-2xl font-semibold text-zinc-900 mt-1 font-mono">
                    {faculties.length}
                  </p>
                </div>
                <div className="card-clean p-5 rounded-xl border-amber-200 bg-amber-50/30">
                  <p className="text-xs font-medium text-amber-800">
                    Unassigned Teams
                  </p>
                  <p className="text-2xl font-semibold text-amber-900 mt-1 font-mono">
                    {totalUnassigned}
                  </p>
                </div>
                <div className="card-clean p-5 rounded-xl border-emerald-200 bg-emerald-50/30">
                  <p className="text-xs font-medium text-emerald-800">
                    Completed
                  </p>
                  <p className="text-2xl font-semibold text-emerald-900 mt-1 font-mono">
                    {totalCompleted}
                  </p>
                </div>
              </div>

              {totalUnassigned > 0 && (
                <div className="card-clean p-5 rounded-xl border-amber-200 bg-amber-50/40 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-amber-900">
                      {totalUnassigned} team
                      {totalUnassigned === 1 ? "" : "s"} need a faculty mentor
                    </p>
                    <p className="text-xs text-amber-800 mt-0.5">
                      Open All Teams to assign mentors manually or use
                      subject-based Auto-Assign.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab("teams")}
                    className="btn-primary px-4 py-2 rounded-lg text-xs cursor-pointer"
                  >
                    Assign Mentors
                  </button>
                </div>
              )}

              <div className="grid sm:grid-cols-3 gap-4">
                <button
                  type="button"
                  onClick={() => setActiveTab("roles")}
                  className="card-clean p-5 rounded-xl text-left hover:border-zinc-400 transition cursor-pointer space-y-1"
                >
                  <h2 className="text-sm font-semibold text-zinc-900">
                    Manage Faculty Roles
                  </h2>
                  <p className="text-xs text-zinc-500">
                    Promote verified signups to faculty or revert access.
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("subjects")}
                  className="card-clean p-5 rounded-xl text-left hover:border-zinc-400 transition cursor-pointer space-y-1"
                >
                  <h2 className="text-sm font-semibold text-zinc-900">
                    Subjects &amp; Workload
                  </h2>
                  <p className="text-xs text-zinc-500">
                    Tag faculty subjects for balanced auto-assignment.
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("deadlines")}
                  className="card-clean p-5 rounded-xl text-left hover:border-zinc-400 transition cursor-pointer space-y-1"
                >
                  <h2 className="text-sm font-semibold text-zinc-900">
                    Phase Deadlines
                  </h2>
                  <p className="text-xs text-zinc-500">
                    {deadlines.p1
                      ? `Phase 1: ${deadlines.p1}`
                      : "Set due dates for Phases 1, 2, and 3."}
                  </p>
                </button>
              </div>
            </div>
          )}

          {/* ALL TEAMS TAB */}
          {activeTab === "teams" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={courseFilter}
                    onChange={(e) => setCourseFilter(e.target.value)}
                    className="input-clean px-3 py-2 rounded-lg text-xs cursor-pointer"
                  >
                    {uniqueCourses.map((c) => (
                      <option key={c} value={c}>
                        {c === "All" ? "All courses" : c}
                      </option>
                    ))}
                  </select>

                  <select
                    value={yearFilter}
                    onChange={(e) => setYearFilter(e.target.value)}
                    className="input-clean px-3 py-2 rounded-lg text-xs cursor-pointer"
                  >
                    <option value="All">All years</option>
                    <option value="1">1st Year</option>
                    <option value="2">2nd Year</option>
                    <option value="3">3rd Year</option>
                    <option value="4">4th Year</option>
                  </select>

                  <select
                    value={subjectFilter}
                    onChange={(e) => setSubjectFilter(e.target.value)}
                    className="input-clean px-3 py-2 rounded-lg text-xs cursor-pointer"
                  >
                    {uniqueSubjects.map((sub) => (
                      <option key={sub} value={sub}>
                        {sub === "All" ? "All subjects" : sub}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={handleAutoAssign}
                    disabled={assigning || visibleUnassigned === 0}
                    className="px-3.5 py-2 rounded-lg text-xs font-medium bg-blue-700 text-white hover:bg-blue-800 transition disabled:opacity-40 cursor-pointer"
                  >
                    {assigning
                      ? "Assigning..."
                      : `Auto-assign (${visibleUnassigned})`}
                  </button>
                </div>

                <input
                  type="text"
                  placeholder="Search team, roll no, mentor..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="input-clean w-full sm:w-64 px-3.5 py-2 rounded-lg text-xs"
                />
              </div>

              <div className="card-clean rounded-xl overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-500 text-xs font-medium">
                    <tr>
                      <th className="py-3 px-5">Team</th>
                      <th className="py-3 px-5">Subject / Batch</th>
                      <th className="py-3 px-5">Members (IDs)</th>
                      <th className="py-3 px-5">Phase</th>
                      <th className="py-3 px-5">Marks</th>
                      <th className="py-3 px-5">Mentor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {visibleTeams.length === 0 ? (
                      <tr>
                        <td
                          colSpan="6"
                          className="p-10 text-center text-sm text-zinc-500"
                        >
                          No teams found for this filter.
                        </td>
                      </tr>
                    ) : (
                      visibleTeams.map((team) => {
                        const g = gradesMap[team.teamId] || {};
                        const mid = g.midEvalMarks ?? 0;
                        const fin = g.finalMarks ?? 0;
                        const rubric = getRubricMetrics(g);
                        const details = team.memberDetails || [];
                        return (
                          <tr
                            key={team.teamId}
                            className="hover:bg-zinc-50/70 transition-colors"
                          >
                            <td className="py-3.5 px-5 font-medium text-zinc-900">
                              {team.name}
                            </td>
                            <td className="py-3.5 px-5">
                              <div className="flex flex-col gap-1 items-start">
                                <span className="px-2 py-0.5 rounded-md text-xs font-medium bg-zinc-100 text-zinc-700 border border-zinc-200">
                                  {team.subject || "General"}
                                </span>
                                <span className="text-[11px] text-zinc-500">
                                  {team.course || "—"} ·{" "}
                                  {team.year ? `${team.year} Yr` : "—"} · Sec{" "}
                                  {team.section || "—"}
                                </span>
                              </div>
                            </td>
                            <td className="py-3.5 px-5 text-xs text-zinc-600">
                              {details.length > 0 ? (
                                <div className="space-y-1">
                                  {details.map((m) => (
                                    <div key={m.uid}>
                                      <span className="font-medium text-zinc-800">
                                        {m.name}
                                      </span>{" "}
                                      <span className="font-mono text-[11px] text-zinc-500">
                                        (C:{m.classRollNo} · ID:{m.studentId} ·
                                        U:{m.universityRollNo})
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                team.memberNames?.join(", ")
                              )}
                            </td>
                            <td className="py-3.5 px-5">
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                                  team.status === "completed"
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                    : "bg-blue-50 text-blue-700 border-blue-200"
                                }`}
                              >
                                {team.status === "completed"
                                  ? "Completed"
                                  : `Phase ${team.currentPhase}`}
                              </span>
                            </td>
                            <td className="py-3.5 px-5 font-mono text-xs text-zinc-600 whitespace-nowrap">
                              <div>
                                {mid}/20 · {fin}/50 ·{" "}
                                <strong className="text-zinc-900">
                                  {mid + fin}/70
                                </strong>
                              </div>
                              {rubric.hasAnyScore && (
                                <div className="text-[11px] text-zinc-500 mt-0.5">
                                  Rubric:{" "}
                                  {rubric.proposal === "" ? "—" : rubric.proposal}
                                  /20 ·{" "}
                                  {rubric.midEval === "" ? "—" : rubric.midEval}
                                  /30 ·{" "}
                                  {rubric.finalViva === ""
                                    ? "—"
                                    : rubric.finalViva}
                                  /50 ·{" "}
                                  <strong className="text-zinc-700">
                                    {rubric.grandTotal}/100
                                  </strong>
                                </div>
                              )}
                            </td>
                            <td className="py-3.5 px-5">
                              <select
                                value={team.facultyId || ""}
                                onChange={(e) =>
                                  handleAssignFaculty(
                                    team.teamId,
                                    e.target.value
                                  )
                                }
                                className="input-clean px-3 py-1.5 rounded-lg text-xs cursor-pointer"
                              >
                                <option value="" disabled>
                                  Assign mentor
                                </option>
                                {faculties.map((f) => (
                                  <option key={f.uid} value={f.uid}>
                                    {f.name}
                                  </option>
                                ))}
                              </select>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* FACULTY ROLES TAB */}
          {activeTab === "roles" && (
            <div className="card-clean p-6 rounded-xl space-y-5">
              <div>
                <h2 className="text-base font-semibold text-zinc-900">
                  Manage Faculty Accounts
                </h2>
                <p className="text-xs text-zinc-500 mt-1">
                  Ask faculty to sign up normally once, then enter their
                  verified email below to promote them.
                </p>
              </div>

              <form
                onSubmit={handlePromoteToFaculty}
                className="flex flex-wrap gap-2.5"
              >
                <input
                  type="email"
                  placeholder="faculty@college.edu.in"
                  value={promoteEmail}
                  onChange={(e) => setPromoteEmail(e.target.value)}
                  required
                  className="input-clean flex-1 min-w-[240px] px-3.5 py-2 rounded-lg text-xs"
                />
                <button
                  type="submit"
                  disabled={promoting}
                  className="btn-primary px-4 py-2 rounded-lg text-xs disabled:opacity-50 cursor-pointer"
                >
                  {promoting ? "Promoting..." : "Promote to Faculty"}
                </button>
              </form>

              {faculties.length === 0 ? (
                <p className="text-xs text-zinc-500 pt-2">
                  No faculty accounts found yet.
                </p>
              ) : (
                <div className="divide-y divide-zinc-100 pt-2 border-t border-zinc-100">
                  {faculties.map((f) => (
                    <div
                      key={f.uid}
                      className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <span className="font-medium text-zinc-900">
                          {f.name || "Unnamed"}
                        </span>{" "}
                        <span className="text-zinc-500 font-mono">
                          ({f.email})
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRevertToStudent(f)}
                        className="px-2.5 py-1 rounded-md text-[11px] font-medium text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 transition cursor-pointer"
                      >
                        Revert to student
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* SUBJECTS & WORKLOAD TAB */}
          {activeTab === "subjects" && (
            <div className="card-clean p-6 rounded-xl space-y-5">
              <div>
                <h2 className="text-base font-semibold text-zinc-900">
                  Faculty Subject Mapping &amp; Workload
                </h2>
                <p className="text-xs text-zinc-500 mt-1">
                  Click subject pills to tag what each faculty member teaches.
                  Auto-assign uses these tags to distribute teams evenly.
                </p>
              </div>

              {faculties.length === 0 ? (
                <p className="text-xs text-zinc-500">No faculty users found.</p>
              ) : (
                <div className="divide-y divide-zinc-100">
                  {faculties.map((f) => (
                    <div
                      key={f.uid}
                      className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="shrink-0">
                        <p className="text-sm font-medium text-zinc-900">
                          {f.name}
                        </p>
                        <p className="text-xs text-zinc-500">
                          Current load:{" "}
                          <strong className="text-zinc-900">
                            {facultyLoadMap[f.uid] || 0} teams
                          </strong>
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {SUBJECT_OPTIONS.map((sub) => {
                          const active = (f.subjects || []).includes(sub);
                          return (
                            <button
                              key={sub}
                              onClick={() =>
                                handleToggleFacultySubject(f.uid, sub)
                              }
                              className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition cursor-pointer ${
                                active
                                  ? "bg-zinc-900 text-white border-zinc-900"
                                  : "bg-white text-zinc-600 border-zinc-200 hover:border-zinc-400"
                              }`}
                            >
                              {sub}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* PHASE DEADLINES TAB */}
          {activeTab === "deadlines" && (
            <form
              onSubmit={handleSaveDeadlines}
              className="card-clean p-6 rounded-xl space-y-5 max-w-3xl"
            >
              <div>
                <h2 className="text-base font-semibold text-zinc-900">
                  Phase Submission Deadlines
                </h2>
                <p className="text-xs text-zinc-500 mt-1">
                  Students see live &ldquo;Due in X days&rdquo; or
                  &ldquo;Overdue&rdquo; badges for each phase.
                </p>
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                {[
                  { key: "p1", label: "Phase 1: Proposal" },
                  { key: "p2", label: "Phase 2: Mid-Eval" },
                  { key: "p3", label: "Phase 3: Final Report" },
                ].map((item) => (
                  <div key={item.key} className="space-y-1.5">
                    <label className="block text-xs font-medium text-zinc-700">
                      {item.label}
                    </label>
                    <input
                      type="date"
                      value={deadlines[item.key]}
                      onChange={(e) =>
                        setDeadlines((prev) => ({
                          ...prev,
                          [item.key]: e.target.value,
                        }))
                      }
                      className="input-clean w-full px-3 py-2.5 rounded-lg text-xs"
                    />
                  </div>
                ))}
              </div>

              <button
                type="submit"
                disabled={savingDeadlines}
                className="btn-primary px-5 py-2.5 rounded-lg text-xs disabled:opacity-50 cursor-pointer"
              >
                {savingDeadlines ? "Saving..." : "Save deadlines"}
              </button>
            </form>
          )}
        </main>
      </div>
    </div>
  );
}