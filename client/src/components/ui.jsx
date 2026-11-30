export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  ...props
}) {
  return (
    <button className={`btn btn--${variant} btn--${size} ${className}`} {...props}>
      {children}
    </button>
  );
}

export function Card({ children, className = '', as: Tag = 'div', ...props }) {
  return (
    <Tag className={`card ${className}`} {...props}>
      {children}
    </Tag>
  );
}

export function Eyebrow({ children, className = '' }) {
  return <span className={`eyebrow ${className}`}>{children}</span>;
}

export function ProgressBar({ value = 0, tone = 'green', className = '' }) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className={`progress ${className}`} role="progressbar" aria-valuenow={pct} aria-valuemin="0" aria-valuemax="100">
      <div className={`progress__fill progress__fill--${tone}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Chip({ children, active = false, className = '', ...props }) {
  return (
    <span className={`chip ${active ? 'chip--active' : ''} ${className}`} {...props}>
      {children}
    </span>
  );
}

export function Field({ label, hint, children }) {
  return (
    <label className="field">
      {label && <span className="field__label">{label}</span>}
      {children}
      {hint && <span className="field__hint">{hint}</span>}
    </label>
  );
}

export function Input(props) {
  return <input className="input" {...props} />;
}

export function Select({ children, ...props }) {
  return (
    <select className="input input--select" {...props}>
      {children}
    </select>
  );
}

export function Toggle({ checked, onChange, label }) {
  return (
    <button
      type="button"
      className={`toggle ${checked ? 'toggle--on' : ''}`}
      onClick={() => onChange(!checked)}
      aria-pressed={checked}
      aria-label={label}
    >
      <span className="toggle__dot" />
    </button>
  );
}

export function Stat({ value, label, suffix }) {
  return (
    <div className="stat">
      <div className="stat__value">
        {value}
        {suffix && <span className="stat__suffix">{suffix}</span>}
      </div>
      <div className="stat__label">{label}</div>
    </div>
  );
}
