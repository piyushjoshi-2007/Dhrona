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
    case "users":
      return (
        <svg {...props}>
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      );
    case "shield":
      return (
        <svg {...props}>
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        </svg>
      );
    case "book":
      return (
        <svg {...props}>
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
        </svg>
      );
    case "calendar":
      return (
        <svg {...props}>
          <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
          <line x1="16" y1="2" x2="16" y2="6" />
          <line x1="8" y1="2" x2="8" y2="6" />
          <line x1="3" y1="10" x2="21" y2="10" />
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

export default function AdminSidebar({
  activeTab,
  setActiveTab,
  subjects = [],
  selectedSubject = "All",
  onSelectSubject,
  totalTeams = 0,
  unassignedCount = 0,
  facultyCount = 0,
  onLogout,
  mobileOpen,
  setMobileOpen,
}) {
  const [teamsOpen, setTeamsOpen] = useState(true);

  const handleNav = (tab) => {
    setActiveTab(tab);
    setMobileOpen(false);
  };

  const handleSubjectClick = (sub) => {
    if (onSelectSubject) onSelectSubject(sub);
    setActiveTab("teams");
    setMobileOpen(false);
  };

  const navItemClass = (isActive) =>
    `w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
      isActive
        ? "bg-[#0F1E36] text-white shadow-sm"
        : "text-zinc-600 hover:bg-zinc-200/60 hover:text-[#0F1E36]"
    }`;

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#F6F5F1] border-r border-zinc-200/90">
      <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200/80">
        <BrandLogo size="sm" badge="Admin" />
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
          className="lg:hidden p-1.5 rounded-md text-zinc-500 hover:bg-zinc-200/70 hover:text-zinc-900 cursor-pointer"
        >
          <Icon name="close" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
          Coordinator
        </p>

        <button
          type="button"
          onClick={() => handleNav("overview")}
          className={navItemClass(activeTab === "overview")}
        >
          <Icon name="home" />
          <span>Overview</span>
        </button>

        {/* Teams Dropdown */}
        <div>
          <button
            type="button"
            onClick={() => setTeamsOpen((prev) => !prev)}
            className={navItemClass(activeTab === "teams" && !teamsOpen)}
          >
            <Icon name="users" />
            <span className="flex-1 text-left">All Teams</span>
            {unassignedCount > 0 ? (
              <span className="text-[11px] font-mono px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                {unassignedCount}
              </span>
            ) : (
              <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-zinc-200/80 text-zinc-600">
                {totalTeams}
              </span>
            )}
            <Icon
              name="chevron"
              className={`w-4 h-4 transition-transform duration-200 ${
                teamsOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {teamsOpen && (
            <div className="mt-1 ml-4 pl-3 border-l border-zinc-300/80 space-y-0.5">
              {subjects.map((sub) => {
                const isSelected =
                  activeTab === "teams" && selectedSubject === sub;
                return (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => handleSubjectClick(sub)}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-[#A47148]/15 text-[#0F1E36] font-semibold"
                        : "text-zinc-600 hover:bg-zinc-200/60 hover:text-[#0F1E36]"
                    }`}
                  >
                    <span className="truncate">
                      {sub === "All" ? "All Subjects" : sub}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="pt-4 mt-4 border-t border-zinc-200/80 space-y-1">
          <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            Administration
          </p>

          <button
            type="button"
            onClick={() => handleNav("roles")}
            className={navItemClass(activeTab === "roles")}
          >
            <Icon name="shield" />
            <span className="flex-1 text-left">Faculty Roles</span>
            <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-zinc-200/80 text-zinc-600">
              {facultyCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleNav("subjects")}
            className={navItemClass(activeTab === "subjects")}
          >
            <Icon name="book" />
            <span>Subjects &amp; Load</span>
          </button>

          <button
            type="button"
            onClick={() => handleNav("deadlines")}
            className={navItemClass(activeTab === "deadlines")}
          >
            <Icon name="calendar" />
            <span>Phase Deadlines</span>
          </button>
        </div>
      </nav>

      <div className="p-3 border-t border-zinc-200/80 bg-white/60">
        <div className="flex items-center gap-2.5 px-2 py-2 rounded-lg">
          <div className="w-8 h-8 rounded-full bg-[#0F1E36] text-white text-xs font-semibold flex items-center justify-center shrink-0">
            AD
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-[#0F1E36] truncate">
              PBL Coordinator
            </p>
            <p className="text-[11px] text-zinc-500 truncate">Admin Access</p>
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
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-64 lg:flex-col z-30">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 bg-[#0F1E36]/40 backdrop-blur-[1px] z-40 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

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