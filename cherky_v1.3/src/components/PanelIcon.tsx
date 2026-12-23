/**
 * The "panel-left" icon: a rounded square with a vertical line near its left side, as a sidebar is drawn.
 *   · idle    — the outline, the line at a third of the way across
 *   · active  — the panel is open: the line moves left (the left-hand part becomes narrower) and that part is filled in
 */
export default function PanelIcon({ active = false, size = 20 }: { active?: boolean; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      data-panel-icon={active ? "active" : "idle"}
    >
      <rect x="3" y="3" width="18" height="18" rx="2.5" />
      {active ? (
        <>
          {/* the narrower left-hand part, filled */}
          <path d="M7.5 3v18" />
          <path d="M7.5 3H5.5A2.5 2.5 0 0 0 3 5.5v13A2.5 2.5 0 0 0 5.5 21h2z" fill="currentColor" stroke="none" />
        </>
      ) : (
        <path d="M9 3v18" />
      )}
    </svg>
  );
}
