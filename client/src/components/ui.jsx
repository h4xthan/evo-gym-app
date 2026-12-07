export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  ...props
}) {
  return (
    <button type={type} className={`btn btn--${variant} btn--${size} ${className}`} {...props}>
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

export function ProgressBar({ value = 0, tone = 'accent', className = '', label }) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div
      className={`progress ${className}`}
      role="progressbar"
      aria-label={label || 'Progreso'}
      aria-valuenow={pct}
      aria-valuemin="0"
      aria-valuemax="100"
    >
      <div className={`progress__fill progress__fill--${tone}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Chip({ children, active = false, className = '', as: Tag = 'span', ...props }) {
  return (
    <Tag className={`chip ${active ? 'chip--active' : ''} ${className}`} {...props}>
      {children}
    </Tag>
  );
}

export function Field({ label, hint, children, htmlFor }) {
  return (
    <label className="field" htmlFor={htmlFor}>
      {label && <span className="field__label">{label}</span>}
      {children}
      {hint && <span className="field__hint">{hint}</span>}
    </label>
  );
}

export function Input({ className = '', ...props }) {
  return <input className={`input ${className}`} {...props} />;
}

export function Select({ children, className = '', ...props }) {
  return (
    <select className={`input input--select ${className}`} {...props}>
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
      role="switch"
      aria-checked={checked}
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

export function StatTile({ value, label, hint, tone = 'default' }) {
  return (
    <div className={`stat-tile stat-tile--${tone}`}>
      <div className="stat-tile__value">{value}</div>
      <div className="stat-tile__label">{label}</div>
      {hint && <div className="stat-tile__hint">{hint}</div>}
    </div>
  );
}

export function Banner({ children, tone = 'info', className = '' }) {
  return <div className={`banner banner--${tone} ${className}`} role="status">{children}</div>;
}

const DIAS = [
  { id: 1, label: 'L' },
  { id: 2, label: 'M' },
  { id: 3, label: 'X' },
  { id: 4, label: 'J' },
  { id: 5, label: 'V' },
  { id: 6, label: 'S' },
  { id: 0, label: 'D' },
];

export function DayPicker({ value = [], onChange, label = 'Días' }) {
  function toggle(id) {
    const has = value.includes(id);
    const next = has ? value.filter((d) => d !== id) : [...value, id];
    onChange(next);
  }
  return (
    <div className="day-picker" aria-label={label}>
      {DIAS.map((dia) => {
        const active = value.includes(dia.id);
        return (
          <button
            key={dia.id}
            type="button"
            className={`day-picker__day ${active ? 'day-picker__day--active' : ''}`}
            aria-pressed={active}
            aria-label={`Día ${dia.label}`}
            onClick={() => toggle(dia.id)}
          >
            {dia.label}
          </button>
        );
      })}
    </div>
  );
}

export function ThemeToggle({ value = 'light', onChange }) {
  const opciones = [
    { id: 'light', label: 'Claro' },
    { id: 'dark', label: 'Oscuro' },
    { id: 'auto', label: 'Auto' },
  ];
  return (
    <div className="theme-toggle" role="radiogroup" aria-label="Tema de apariencia">
      {opciones.map((op) => (
        <button
          key={op.id}
          type="button"
          role="radio"
          aria-checked={value === op.id}
          className={`theme-toggle__btn ${value === op.id ? 'theme-toggle__btn--active' : ''}`}
          onClick={() => onChange(op.id)}
        >
          {op.label}
        </button>
      ))}
    </div>
  );
}
