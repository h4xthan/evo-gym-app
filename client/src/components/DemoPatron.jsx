export default function DemoPatron({ patron = 'press' }) {
  return (
    <div className={`demo-patron demo-patron--${patron}`} aria-hidden="true">
      <svg viewBox="0 0 200 220" role="img">
        <circle className="demo-head" cx="100" cy="26" r="13" />
        <line className="demo-torso" x1="100" y1="42" x2="100" y2="108" />
        <g className="demo-arms">
          <line className="demo-arm demo-arm--l" x1="100" y1="52" x2="68" y2="78" />
          <line className="demo-forearm demo-forearm--l" x1="68" y1="78" x2="62" y2="108" />
          <line className="demo-arm demo-arm--r" x1="100" y1="52" x2="132" y2="78" />
          <line className="demo-forearm demo-forearm--r" x1="132" y1="78" x2="138" y2="108" />
        </g>
        <g className="demo-legs">
          <line className="demo-leg demo-leg--l" x1="100" y1="108" x2="78" y2="154" />
          <line className="demo-shin demo-shin--l" x1="78" y1="154" x2="74" y2="196" />
          <line className="demo-leg demo-leg--r" x1="100" y1="108" x2="122" y2="154" />
          <line className="demo-shin demo-shin--r" x1="122" y1="154" x2="126" y2="196" />
        </g>
      </svg>
    </div>
  );
}
