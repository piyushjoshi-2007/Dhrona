    import { useRef, useState } from "react";
import { doc, updateDoc } from "firebase/firestore";
import { db } from "../firebase/config";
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

// Resize & compress image client-side so it fits safely in Firestore (~15 KB)
const compressAvatar = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const size = 220;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");

        // Center-crop into a square
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };
      img.onerror = () => reject(new Error("Could not read image."));
      img.src = e.target.result;
    };
    reader.onerror = () => reject(new Error("File read failed."));
    reader.readAsDataURL(file);
  });

export default function ProfileCard({
  user,
  userData,
  setUserData,
  isProfileComplete,
  onClose,
}) {
  const fileInputRef = useRef(null);
  const [name, setName] = useState(userData?.name || "");
  const [course, setCourse] = useState(userData?.course || COURSE_OPTIONS[0]);
  const [year, setYear] = useState(userData?.year || "2");
  const [section, setSection] = useState(userData?.section || "A");
  const [classRollNo, setClassRollNo] = useState(userData?.classRollNo || "");
  const [studentId, setStudentId] = useState(userData?.studentId || "");
  const [universityRollNo, setUniversityRollNo] = useState(
    userData?.universityRollNo || ""
  );
  const [photoURL, setPhotoURL] = useState(userData?.photoURL || "");
  const [busy, setBusy] = useState(false);

  const initials = (name || userData?.name || "S")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");

  const handlePhotoChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file (JPG, PNG, WebP).");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be smaller than 5 MB.");
      return;
    }

    try {
      const compressed = await compressAvatar(file);
      setPhotoURL(compressed);
      toast.success("Photo ready — click Save profile to apply.");
    } catch (err) {
      toast.error(err.message);
    } finally {
      e.target.value = "";
    }
  };

  const handleRemovePhoto = () => {
    setPhotoURL("");
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const updates = {
        name: name.trim(),
        course,
        year,
        section: section.trim().toUpperCase(),
        classRollNo: classRollNo.trim().toUpperCase(),
        studentId: studentId.trim().toUpperCase(),
        universityRollNo: universityRollNo.trim().toUpperCase(),
        photoURL: photoURL || "",
      };
      await updateDoc(doc(db, "users", user.uid), updates);
      if (setUserData) {
        setUserData({ ...userData, ...updates });
      }
      toast.success("Profile updated!");
      if (onClose) onClose();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      onSubmit={handleSave}
      className={`card-clean rounded-2xl overflow-hidden ${
        !isProfileComplete ? "border-amber-300" : ""
      }`}
    >
      {/* Gradient Cover Banner */}
      <div className="relative h-28 bg-gradient-to-r from-zinc-900 via-zinc-800 to-blue-900">
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              "radial-gradient(rgba(255,255,255,0.6) 1px, transparent 1px)",
            backgroundSize: "18px 18px",
          }}
        />
        {isProfileComplete && onClose && (
          <button
            type="button"
            onClick={onClose}
            className="absolute top-3.5 right-4 px-3 py-1 rounded-lg text-xs font-medium bg-white/15 text-white border border-white/20 backdrop-blur hover:bg-white/25 transition cursor-pointer"
          >
            Close
          </button>
        )}
      </div>

      {/* Avatar + Header Info */}
      <div className="px-6 pb-6">
        <div className="flex flex-wrap items-end justify-between gap-4 -mt-12 mb-5">
          <div className="flex items-end gap-4">
            <div className="relative group">
              <div className="h-24 w-24 rounded-2xl bg-white p-1 shadow-md border border-zinc-200 overflow-hidden">
                {photoURL ? (
                  <img
                    src={photoURL}
                    alt={name || "Profile"}
                    className="h-full w-full rounded-xl object-cover"
                  />
                ) : (
                  <div className="h-full w-full rounded-xl bg-gradient-to-br from-zinc-800 to-blue-700 text-white flex items-center justify-center text-2xl font-semibold">
                    {initials}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="Upload profile photo"
                className="absolute inset-1 rounded-xl bg-black/55 text-white text-[11px] font-medium flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition cursor-pointer"
              >
                <span>Change</span>
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                className="hidden"
              />
            </div>

            <div className="pb-1">
              <h2 className="text-lg font-semibold text-zinc-900 leading-tight">
                {name || "Your Name"}
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                {userData?.email}
              </p>
              <div className="flex flex-wrap items-center gap-1.5 mt-2">
                <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-zinc-100 text-zinc-700 border border-zinc-200">
                  {course}
                </span>
                <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-blue-50 text-blue-700 border border-blue-200">
                  {year} Yr · Sec {section || "—"}
                </span>
                {!isProfileComplete && (
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200">
                    Incomplete
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 pb-1">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white border border-zinc-300 text-zinc-800 hover:bg-zinc-50 transition cursor-pointer"
            >
              {photoURL ? "Change photo" : "Upload photo"}
            </button>
            {photoURL && (
              <button
                type="button"
                onClick={handleRemovePhoto}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 hover:bg-rose-100 transition cursor-pointer"
              >
                Remove
              </button>
            )}
          </div>
        </div>

        {/* Academic Fields Grid */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5 pt-4 border-t border-zinc-100">
          <div className="space-y-1 sm:col-span-2">
            <label className="block text-xs font-medium text-zinc-700">
              Full name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="input-clean w-full px-3 py-2 rounded-lg text-sm"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-zinc-700">
              Course
            </label>
            <select
              value={course}
              onChange={(e) => setCourse(e.target.value)}
              className="input-clean w-full px-3 py-2 rounded-lg text-sm cursor-pointer"
            >
              {COURSE_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-zinc-700">
                Year
              </label>
              <select
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="input-clean w-full px-2.5 py-2 rounded-lg text-sm cursor-pointer"
              >
                <option value="1">1st</option>
                <option value="2">2nd</option>
                <option value="3">3rd</option>
                <option value="4">4th</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-zinc-700">
                Section
              </label>
              <input
                type="text"
                maxLength={4}
                value={section}
                onChange={(e) => setSection(e.target.value)}
                required
                className="input-clean w-full px-3 py-2 rounded-lg text-sm uppercase"
              />
            </div>
          </div>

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
              className="input-clean w-full px-3 py-2 rounded-lg text-sm uppercase font-mono"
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
              className="input-clean w-full px-3 py-2 rounded-lg text-sm uppercase font-mono"
            />
          </div>

          <div className="space-y-1 sm:col-span-2">
            <label className="block text-xs font-medium text-zinc-700">
              University Roll No
            </label>
            <input
              type="text"
              placeholder="e.g. 2418456"
              value={universityRollNo}
              onChange={(e) => setUniversityRollNo(e.target.value)}
              required
              className="input-clean w-full px-3 py-2 rounded-lg text-sm uppercase font-mono"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-5">
          <p className="text-[11px] text-zinc-500">
            JPG, PNG or WebP up to 5 MB. Auto-cropped cleanly into a square avatar.
          </p>
          <button
            type="submit"
            disabled={busy}
            className="btn-primary px-5 py-2 rounded-lg text-xs disabled:opacity-50 cursor-pointer"
          >
            {busy ? "Saving..." : "Save profile"}
          </button>
        </div>
      </div>
    </form>
  );
}