import { useState } from "react";
import BrandLogo from "./BrandLogo";

function Icon({ name, className = "w-4 h-4" }) {
  const props = {
    xmlns: "http://www.w3.org/2000/svg",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "1.9",
    strokeLinecap: "round",
    strokeLinejoin: "round",
    className,
  };

  switch (name) {
    case "home":
      return (
        <svg {...props}>
          <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
        </svg>
      );
    case "book":
      return (
        <svg {...props}>
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
        </svg>
      );
    case "users":
      return (
        <svg {...props}>
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      );
    case "layers":
      return (
        <svg {...props}>
          <polygon points="12 2 2 7 12 12 22 7 12 2" />
          <polyline points="2 17 12 22 22 17" />
          <polyline points="2 12 12 17 22 12" />
        </svg>
      );
    case "user":
      return (
        <svg {...props}>
          <circle cx="12" cy="8" r="4" />
          <path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1" />
        </svg>
      );
    case "chevron":
      return (
        <svg {...props}>
          <polyline points="6 9 12 15 18 9" />
        </svg>
      );
    case "logout":
      return (
        <svg {...props}>
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <polyline points="16 17 21 12 16 7" />
          <line x1="21" y1="12" x2="9" y2="12" />
        </svg>
      );
    case "close":
      return (
        <svg {...props}>
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      );
    default:
      return null;
  }
}

export default function StudentSidebar({
  activeTab,
  setActiveTab,
  subjects = [],
  selectedSubjectId,
  onSelectSubject,
  userProfile,
  onLogout,
  mobileOpen,
  setMobileOpen,
}) {
  const [pblOpen, setPblOpen] = useState(true);

  const handleNav = (tab) => {
    setActiveTab(tab);
    setMobileOpen(false);
  };

  const handleSubjectClick = (subjectId) => {
    if (onSelectSubject) onSelectSubject(subjectId);
    setActiveTab("pbl");
    setMobileOpen(false);
  };

  const initials = (userProfile?.name || "ST")
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const navItemClass = (isActive) =>
    `w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
      isActive
        ? "bg-[#0F1E36] text-white shadow-sm"
        : "text-zinc-600 hover:bg-zinc-200/60 hover:text-[#0F1E36]"
    }`;

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#F6F5F1] border-r border-zinc-200/90">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200/80">
        <div className="flex items-center gap-2">
          <BrandLogo size="sm" />
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
          className="lg:hidden p-1.5 rounded-md text-zinc-500 hover:bg-zinc-200/70 hover:text-zinc-900 cursor-pointer"
        >
          <Icon name="close" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
          Workspace
        </p>

        {/* Overview */}
        <button
          type="button"
          onClick={() => handleNav("overview")}
          className={navItemClass(activeTab === "overview")}
        >
          <Icon name="home" />
          <span>Overview</span>
        </button>

        {/* My PBLs Dropdown */}
        <div>
          <button
            type="button"
            onClick={() => setPblOpen((prev) => !prev)}
            className={navItemClass(activeTab === "pbl" && !pblOpen)}
          >
            <Icon name="book" />
            <span className="flex-1 text-left">My PBLs</span>
            <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-zinc-200/80 text-zinc-600">
              {subjects.length}
            </span>
            <Icon
              name="chevron"
              className={`w-4 h-4 transition-transform duration-200 ${
                pblOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {pblOpen && (
            <div className="mt-1 ml-4 pl-3 border-l border-zinc-300/80 space-y-0.5">
              {subjects.length === 0 ? (
                <p className="px-2.5 py-2 text-xs text-zinc-400 italic">
                  No active PBLs yet
                </p>
              ) : (
                subjects.map((sub) => {
                  const isSelected =
                    activeTab === "pbl" && selectedSubjectId === sub.id;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => handleSubjectClick(sub.id)}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                        isSelected
                          ? "bg-[#A47148]/15 text-[#0F1E36] font-semibold"
                          : "text-zinc-600 hover:bg-zinc-200/60 hover:text-[#0F1E36]"
                      }`}
                    >
                      <span className="truncate">{sub.name || sub.code}</span>
                      {sub.currentPhase && (
                        <span className="ml-2 shrink-0 text-[10px] font-mono text-[#A47148]">
                          P{sub.currentPhase}
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* Team Workspace */}
        <button
          type="button"
          onClick={() => handleNav("team")}
          className={navItemClass(activeTab === "team")}
        >
          <Icon name="users" />
          <span>Team Workspace</span>
        </button>

        {/* Phases & Submissions */}
        <button
          type="button"
          onClick={() => handleNav("phases")}
          className={navItemClass(activeTab === "phases")}
        >
          <Icon name="layers" />
          <span>Phases &amp; Submissions</span>
        </button>

        <div className="pt-4 mt-4 border-t border-zinc-200/80">
          <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            Account
          </p>
          <button
            type="button"
            onClick={() => handleNav("profile")}
            className={navItemClass(activeTab === "profile")}
          >
            <Icon name="user" />
            <span>Profile</span>
          </button>
        </div>
      </nav>

      {/* Footer User Card */}
      <div className="p-3 border-t border-zinc-200/80 bg-white/60">
        <div className="flex items-center gap-2.5 px-2 py-2 rounded-lg">
          {userProfile?.avatar ? (
            <img
              src={userProfile.avatar}
              alt={userProfile?.name || "Student"}
              className="w-8 h-8 rounded-full object-cover border border-zinc-300 shrink-0"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-[#0F1E36] text-white text-xs font-semibold flex items-center justify-center shrink-0">
              {initials}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-[#0F1E36] truncate">
              {userProfile?.name || "Student"}
            </p>
            <p className="text-[11px] font-mono text-zinc-500 truncate">
              {userProfile?.universityRollNo || userProfile?.studentId || ""}
            </p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            title="Sign out"
            aria-label="Sign out"
            className="p-1.5 rounded-md text-zinc-400 hover:text-[orangered] hover:bg-orange-50 transition-colors cursor-pointer"
          >
            <Icon name="logout" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-64 lg:flex-col z-30">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-[#0F1E36]/40 backdrop-blur-[1px] z-40 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Mobile Slide-Out Drawer */}
      <aside
        className={`fixed inset-y-0 left-0 w-72 max-w-[82vw] z-50 transform transition-transform duration-200 ease-out lg:hidden ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {sidebarContent}
      </aside>
    </>
  );
}