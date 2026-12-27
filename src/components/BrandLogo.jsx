export default function BrandLogo({ badge, size = "md" }) {
  const isLg = size === "lg";
  const gradId = `dhrona-gold-${size}`;

  return (
    <div className="flex items-center gap-2 select-none">
      {/* Transparent Container — No Background Box */}
      <svg
        viewBox="0 0 32 46"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${isLg ? "h-10 w-7" : "h-8 w-6"} shrink-0`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient
            id={gradId}
            x1="10"
            y1="4"
            x2="25"
            y2="42"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#e5c158" />
            <stop offset="45%" stopColor="#b8860b" />
            <stop offset="80%" stopColor="#d4af37" />
            <stop offset="100%" stopColor="#9a6f1a" />
          </linearGradient>
        </defs>

        {/* Taut Bowstring */}
        <line
          x1="9"
          y1="5.5"
          x2="9"
          y2="30.5"
          stroke={`url(#${gradId})`}
          strokeWidth="1.15"
          strokeLinecap="round"
        />

        {/* Classic Center-Pressed Mythological Recurve Bow */}
        <path
          d="M9 5.5 C14.5 3.5, 22.5 7, 23.5 12 C24.2 15, 20.8 16.5, 20.5 18 C20.8 19.5, 24.2 21, 23.5 24 C22.5 29, 14.5 32.5, 9 30.5"
          stroke={`url(#${gradId})`}
          strokeWidth="2.35"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Subtle Inner Center Grip Band */}
        <path
          d="M20.2 15.8 C19.8 17.2, 19.8 18.8, 20.2 20.2"
          stroke="#9a6f1a"
          strokeWidth="3.2"
          strokeLinecap="round"
        />

        {/* Ornamental Bow Tip Beads */}
        <circle cx="9" cy="5.5" r="1.4" fill="#d4af37" />
        <circle cx="9" cy="30.5" r="1.4" fill="#d4af37" />

        {/* Flowing Wave String Hanging Below (Mythological Style) */}
        <path
          d="M9 30.5 C13.5 33.5, 5.5 36.5, 10 39.5 C12.5 41.2, 11.5 42.8, 9.5 44"
          stroke={`url(#${gradId})`}
          strokeWidth="1.15"
          strokeLinecap="round"
        />
        <circle cx="9.5" cy="44" r="1.1" fill="#b8860b" />
      </svg>

      {/* Brand Name */}
      <span
        className={`${
          isLg ? "text-xl" : "text-[17px]"
        } font-semibold tracking-tight text-zinc-900`}
        style={{ fontFamily: "var(--font-display)" }}
      >
        Dhrona
      </span>

      {/* Optional Role Badge */}
      {badge && (
        <span className="hidden sm:inline-block ml-1 px-2 py-0.5 rounded text-[11px] font-medium bg-zinc-100 text-zinc-600 border border-zinc-200">
          {badge}
        </span>
      )}
    </div>
  );
}