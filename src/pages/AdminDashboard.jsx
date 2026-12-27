import { useEffect, useState } from "react";
import {
  collection,
  getDocs,
  doc,
  updateDoc,
  query,
  where,
} from "firebase/firestore";
import { signOut } from "firebase/auth";
import { auth, db } from "../firebase/config";
import toast from "react-hot-toast";

export default function AdminDashboard() {
  const [teams, setTeams] = useState([]);
  const [faculties, setFaculties] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    try {
      const teamSnap = await getDocs(collection(db, "teams"));
      setTeams(teamSnap.docs.map((d) => d.data()));

      const facQuery = query(
        collection(db, "users"),
        where("role", "==", "faculty")
      );
      const facSnap = await getDocs(facQuery);
      setFaculties(facSnap.docs.map((d) => d.data()));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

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
      toast.success(`${selected.name} assigned!`);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleExportCSV = () => {
    if (teams.length === 0) {
      toast.error("Export karne ke liye koi team nahi hai!");
      return;
    }
    const headers = [
      "Team Name",
      "Members",
      "Mentor",
      "Current Phase",
      "Status",
      "Mid-Eval (20)",
      "Final Marks (50)",
      "Total (70)",
    ];
    const rows = teams.map((t) => {
      const mid = t.midEvalMarks ?? 0;
      const fin = t.finalMarks ?? 0;
      return [
        `"${t.name}"`,
        `"${(t.memberNames || []).join(" | ")}"`,
        `"${t.facultyName || "Unassigned"}"`,
        t.currentPhase,
        t.status,
        mid,
        fin,
        mid + fin,
      ].join(",");
    });

    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "pbl_final_marks.csv";
    link.click();
    URL.revokeObjectURL(url);
    toast.success("CSV downloaded!");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-400 flex items-center justify-center">
        Loading admin panel...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <header className="flex flex-wrap gap-3 items-center justify-between p-4 rounded-2xl bg-slate-900 border border-slate-800">
          <div>
            <h1 className="text-xl font-bold text-indigo-400">
              PBL Admin Panel
            </h1>
            <p className="text-sm text-slate-400">
              Total Teams: {teams.length} | Faculties: {faculties.length}
            </p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={handleExportCSV}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-sm font-semibold transition"
            >
              Export Marks CSV
            </button>
            <button
              onClick={() => signOut(auth)}
              className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-rose-600 text-sm font-medium transition"
            >
              Logout
            </button>
          </div>
        </header>

        <div className="rounded-2xl bg-slate-900 border border-slate-800 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-800/60 text-slate-300 uppercase text-xs">
              <tr>
                <th className="p-4">Team</th>
                <th className="p-4">Members</th>
                <th className="p-4">Phase</th>
                <th className="p-4">Mid / Final / Total</th>
                <th className="p-4">Assign Mentor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {teams.length === 0 ? (
                <tr>
                  <td colSpan="5" className="p-6 text-center text-slate-500">
                    Abhi koi team register nahi hui hai.
                  </td>
                </tr>
              ) : (
                teams.map((team) => {
                  const mid = team.midEvalMarks ?? 0;
                  const fin = team.finalMarks ?? 0;
                  return (
                    <tr key={team.teamId} className="hover:bg-slate-800/30">
                      <td className="p-4 font-semibold">{team.name}</td>
                      <td className="p-4 text-slate-400">
                        {team.memberNames?.join(", ")}
                      </td>
                      <td className="p-4">
                        <span className="px-2.5 py-1 rounded-full text-xs bg-indigo-950 text-indigo-300 border border-indigo-800">
                          {team.status === "completed" ? "Completed" : `Phase ${team.currentPhase}`}
                        </span>
                      </td>
                      <td className="p-4 font-mono text-slate-300">
                        {mid}/20 | {fin}/50 | <strong className="text-white">{mid + fin}/70</strong>
                      </td>
                      <td className="p-4">
                        <select
                          value={team.facultyId || ""}
                          onChange={(e) =>
                            handleAssignFaculty(team.teamId, e.target.value)
                          }
                          className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white outline-none focus:border-indigo-500"
                        >
                          <option value="" disabled>
                            Select Faculty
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
    </div>
  );
}