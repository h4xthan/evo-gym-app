import { useUi } from '../context/UiContext.jsx';

export default function Origen({ tidb = [], mongo = [], className = '' }) {
  const { origen } = useUi();
  if (!origen || (!tidb.length && !mongo.length)) return null;
  return (
    <div className={`origen ${className}`}>
      {tidb.map((t) => (
        <span key={`t-${t}`} className="origen-chip origen-chip--tidb">
          TiDB · {t}
        </span>
      ))}
      {mongo.map((m) => (
        <span key={`m-${m}`} className="origen-chip origen-chip--mongo">
          MongoDB · {m}
        </span>
      ))}
    </div>
  );
}
