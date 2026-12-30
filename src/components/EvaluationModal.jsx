import { useMemo, useState } from "react";
import { doc, setDoc } from "firebase/firestore";
import { db } from "../firebase/config";
import toast from "react-hot-toast";

const RUBRICS = {
  proposal: {
    label: "01. Proposal",
    maxTotal: 20,
    criteria: [
      { key: "problem", label: "Problem Statement & Clarity", max: 10 },
      { key: "feasibility", label: "Feasibility & Tech Stack", max: 10 },
    ],
  },
  midEval: {
    label: "02. Mid-Eval",
    maxTotal: 30,
    criteria: [
      { key: "progress", label: "Implementation Progress", max: 15 },
      { key: "understanding", label: "Technical Understanding", max: 10 },
      { key: "docs", label: "Documentation & Demo", max: 5 },
    ],
  },
  finalViva: {
    label: "03. Final Viva",
    maxTotal: 50,
    criteria: [
      { key: "execution", label: "Working App & Execution", max: 20 },
      { key: "codeQuality", label: "Code Quality", max: 10 },
      { key: "report", label: "Project Report", max: 10 },
      { key: "viva", label: "Viva & Presentation", max: 10 },
    ],
  },
};

export default function EvaluationModal({ team, evaluatorName, onClose }) {
  const phaseKeys = Object.keys(RUBRICS);
  const submittedPhases = team?.submittedPhases || {
    proposal: false,
    midEval: false,
    finalViva: false,
  };

  // Default to the first phase that has a student submission
  const firstSubmitted =
    phaseKeys.find((k) => submittedPhases[k]) || phaseKeys[0];

  const [activePhase, setActivePhase] = useState(firstSubmitted);
  const [saving, setSaving] = useState(false);

  const [scores, setScores] = useState(() => {
    const initial = {};
    phaseKeys.forEach((pKey) => {
      const saved = team?.evaluations?.[pKey]?.scores || {};
      initial[pKey] = {};
      RUBRICS[pKey].criteria.forEach((c) => {
        initial[pKey][c.key] = saved[c.key] ?? "";
      });
    });
    return initial;
  });

  const [remarks, setRemarks] = useState(() => {
    const initial = {};
    phaseKeys.forEach((pKey) => {
      initial[pKey] = team?.evaluations?.[pKey]?.remark || "";
    });
    return initial;
  });

  const phase = RUBRICS[activePhase];
  const isCurrentPhaseSubmitted = Boolean(submittedPhases[activePhase]);

  const total = useMemo(() => {
    return phase.criteria.reduce((sum, c) => {
      const val = Number(scores[activePhase]?.[c.key]);
      return sum + (Number.isFinite(val) ? val : 0);
    }, 0);
  }, [activePhase, phase, scores]);

  const handleScore = (key, max, raw) => {
    if (!isCurrentPhaseSubmitted) return;
    if (raw === "") {
      setScores((prev) => ({
        ...prev,
        [activePhase]: { ...prev[activePhase], [key]: "" },
      }));
      return;
    }
    const num = Number(raw);
    if (!Number.isFinite(num)) return;
    setScores((prev) => ({
      ...prev,
      [activePhase]: {
        ...prev[activePhase],
        [key]: Math.max(0, Math.min(max, num)),
      },
    }));
  };

  const handleSave = async () => {
    if (!isCurrentPhaseSubmitted) {
      toast.error("Submission pending. Marks cannot be entered yet.");
      return;
    }

    setSaving(true);
    try {
      const formattedScores = {};
      phase.criteria.forEach((c) => {
        const val = Number(scores[activePhase]?.[c.key]);
        formattedScores[c.key] = Number.isFinite(val) ? val : 0;
      });

      const now = new Date().toISOString();

      await setDoc(
        doc(db, "grades", team.id),
        {
          teamId: team.id,
          evaluations: {
            [activePhase]: {
              scores: formattedScores,
              total,
              maxTotal: phase.maxTotal,
              remark: (remarks[activePhase] || "").trim(),
              evaluatedBy: evaluatorName || "Faculty",
              updatedAt: now,
            },
          },
          updatedAt: now,
        },
        { merge: true }
      );

      toast.success(`${phase.label} evaluation saved.`);
      onClose();
    } catch (err) {
      toast.error(err?.message || "Failed to save evaluation. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white border border-zinc-200 rounded-2xl shadow-xl w-full max-w-lg overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-zinc-100 flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-zinc-900">
              Evaluate Team
            </h3>
            <p className="text-xs text-zinc-500">
              {team?.name || team?.teamName || team?.id}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close evaluation modal"
            className="text-zinc-400 hover:text-zinc-700 cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Phase Tabs */}
        <div className="px-6 pt-4">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-zinc-100 border border-zinc-200">
            {phaseKeys.map((pKey) => {
              const isSubmitted = Boolean(submittedPhases[pKey]);
              return (
                <button
                  key={pKey}
                  type="button"
                  onClick={() => setActivePhase(pKey)}
                  className={`py-1.5 px-2 rounded-md text-[11px] font-medium cursor-pointer truncate ${
                    activePhase === pKey
                      ? "bg-white text-zinc-900 shadow-xs"
                      : isSubmitted
                      ? "text-zinc-600 hover:text-zinc-900"
                      : "text-zinc-400"
                  }`}
                >
                  {RUBRICS[pKey].label} {!isSubmitted && "🔒"}
                </button>
              );
            })}
          </div>
        </div>

        {/* Criteria Form */}
        <div className="px-6 py-4 space-y-3 max-h-[55vh] overflow-y-auto">
          {!isCurrentPhaseSubmitted ? (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 text-center">
              This team has not submitted work for this phase yet. Marks can
              only be entered once a submission is received.
            </div>
          ) : (
            <>
              {phase.criteria.map((c) => (
                <div
                  key={c.key}
                  className="flex items-center justify-between gap-4 p-3 rounded-xl bg-zinc-50 border border-zinc-200"
                >
                  <div>
                    <p className="text-xs font-medium text-zinc-800">
                      {c.label}
                    </p>
                    <p className="text-[11px] text-zinc-400">
                      Max: {c.max} marks
                    </p>
                  </div>
                  <input
                    type="number"
                    min={0}
                    max={c.max}
                    step="0.5"
                    value={scores[activePhase]?.[c.key] ?? ""}
                    onChange={(e) => handleScore(c.key, c.max, e.target.value)}
                    placeholder={`0–${c.max}`}
                    className="w-20 px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white text-sm text-right font-mono"
                  />
                </div>
              ))}

              <textarea
                rows={2}
                value={remarks[activePhase] || ""}
                onChange={(e) =>
                  setRemarks((prev) => ({
                    ...prev,
                    [activePhase]: e.target.value,
                  }))
                }
                placeholder="Optional feedback or remarks..."
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-xs resize-none"
              />
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-zinc-50 border-t border-zinc-200 flex items-center justify-between">
          <div className="text-xs">
            Total:{" "}
            <span className="text-base font-semibold font-mono">
              {isCurrentPhaseSubmitted ? total : "—"} / {phase.maxTotal}
            </span>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-2 rounded-lg text-xs text-zinc-600 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || !isCurrentPhaseSubmitted}
              className="btn-primary px-4 py-2 rounded-lg text-xs disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {saving ? "Saving..." : "Save Marks"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}