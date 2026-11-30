export default function Logo({ size = 28, wordmark = true, onClick }) {
  return (
    <span
      className="logo"
      onClick={onClick}
      style={{ fontSize: size }}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
    >
      <svg
        width={size * 1.15}
        height={size}
        viewBox="0 0 34 30"
        aria-hidden="true"
        className="logo__bars"
      >
        <rect x="2" y="3" width="8" height="27" rx="2" transform="rotate(14 6 16)" fill="var(--evo-green)" />
        <rect x="16" y="3" width="8" height="27" rx="2" transform="rotate(14 20 16)" fill="var(--evo-green)" />
      </svg>
      {wordmark && <span className="logo__text">EVO</span>}
    </span>
  );
}
