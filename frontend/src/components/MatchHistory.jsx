const TYPE_LABELS = { sf: 'Spin Finish', xf: 'X Finish', os: 'Over Spin' }
const TYPE_CLASS  = { sf: 'badge-sf', xf: 'badge-xf', os: 'badge-os' }

export default function MatchHistory({ history = [], stats = {} }) {
  return (
    <div className="card">
      <div className="card-label">Historique des manches</div>

      {history.length === 0 ? (
        <p className="empty-state">Aucune manche enregistrée</p>
      ) : (
        <ul className="history-list">
          {history.slice(0, 8).map((h, i) => (
            <li key={i} className="history-item">
              <span className="h-num">{i + 1}</span>
              <span className="h-winner">{h.name}</span>
              <span className="h-bey">{h.bey}</span>
              <span className={`badge ${TYPE_CLASS[h.type] || 'badge-sf'}`}>
                {TYPE_LABELS[h.type] || h.type}
              </span>
            </li>
          ))}
        </ul>
      )}

      <div className="stats-row">
        <div className="stat">
          <span className="stat-val">{history.length}</span>
          <span className="stat-lbl">Manches</span>
        </div>
        <div className="stat">
          <span className="stat-val">{stats.sf || 0}</span>
          <span className="stat-lbl">Spin Finish</span>
        </div>
        <div className="stat">
          <span className="stat-val">{stats.xf || 0}</span>
          <span className="stat-lbl">X Finish</span>
        </div>
      </div>
    </div>
  )
}