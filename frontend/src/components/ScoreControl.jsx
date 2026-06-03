const FINISH_TYPES = [
  { label: 'Spin Finish',   points: 1, color: '#16a34a', short: 'SF', type: 'SF' },
  { label: 'Over Finish',   points: 2, color: '#2563eb', short: 'OF', type: 'OF' },
  { label: 'Burst Finish',  points: 2, color: '#9333ea', short: 'BF', type: 'BF' },
  { label: 'Xtreme Finish', points: 3, color: '#dc2626', short: 'XF', type: 'XF' },
]

export default function ScoreControl({ state, api }) {
  if (!state) return null

  const p1Won = state.score1 >= state.win_at
  const p2Won = state.score2 >= state.win_at

  function score(player, points, finish_type) {
    if (p1Won || p2Won) return
    api('/score', { player, points, finish_type })
  }

  return (
    <div style={styles.card}>
      <div style={styles.label}>Score du set</div>

      <div style={styles.scoreRow}>
        <div style={styles.scoreBlock}>
          <div style={{ ...styles.scoreNum, color: '#3b82f6' }}>{state.score1}</div>
          <div style={styles.scoreSub}>{state.player1.name}</div>
        </div>
        <div style={styles.sep}>—</div>
        <div style={styles.scoreBlock}>
          <div style={{ ...styles.scoreNum, color: '#ef4444' }}>{state.score2}</div>
          <div style={styles.scoreSub}>{state.player2.name}</div>
        </div>
      </div>

      <div style={styles.winAt}>Premier à {state.win_at} points</div>

      {(p1Won || p2Won) && (
        <div style={styles.winBanner}>
          🏆 {p1Won ? state.player1.name : state.player2.name} remporte le set !
        </div>
      )}

      <div style={styles.finishGrid}>
        {FINISH_TYPES.map(ft => (
          <div key={ft.short} style={styles.finishCol}>
            <div style={{ ...styles.finishLabel, color: ft.color }}>{ft.label}</div>
            <div style={styles.finishPoints}>+{ft.points} pt{ft.points > 1 ? 's' : ''}</div>
            <div style={styles.finishBtns}>
              <button style={{ ...styles.finishBtn, borderColor: '#3b82f644', color: '#3b82f6' }}
                onClick={() => score(1, ft.points, ft.type)}>P1</button>
              <button style={{ ...styles.finishBtn, borderColor: '#ef444444', color: '#ef4444' }}
                onClick={() => score(2, ft.points, ft.type)}>P2</button>
            </div>
          </div>
        ))}
      </div>

      <div style={styles.resetRow}>
        <button style={styles.resetBtn} onClick={() => api('/reset-score')}>
          ↺ Réinitialiser le score
        </button>
      </div>
    </div>
  )
}

const styles = {
  card: { background: 'var(--card)', border: '0.5px solid var(--border)', borderRadius: 12, padding: '1rem 1.25rem' },
  label: { fontSize: 12, color: 'var(--text-secondary)', marginBottom: 10 },
  scoreRow: { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 16, padding: '8px 0' },
  scoreBlock: { textAlign: 'center' },
  scoreNum: { fontSize: 36, fontWeight: 500, lineHeight: 1 },
  scoreSub: { fontSize: 11, color: 'var(--text-secondary)', marginTop: 4 },
  sep: { fontSize: 24, color: 'var(--text-tertiary)', fontWeight: 500 },
  winAt: { textAlign: 'center', fontSize: 11, color: 'var(--text-tertiary)', marginBottom: 10 },
  winBanner: { textAlign: 'center', fontSize: 13, fontWeight: 500, padding: '6px', borderRadius: 8, background: '#16a34a22', color: '#16a34a', marginBottom: 10 },
  finishGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 8, marginBottom: 10 },
  finishCol: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, padding: '8px 4px', border: '0.5px solid var(--border)', borderRadius: 8 },
  finishLabel: { fontSize: 10, fontWeight: 500, textAlign: 'center' },
  finishPoints: { fontSize: 11, color: 'var(--text-tertiary)' },
  finishBtns: { display: 'flex', gap: 4, marginTop: 2 },
  finishBtn: { fontSize: 11, padding: '3px 8px', border: '0.5px solid', borderRadius: 6, background: 'transparent', cursor: 'pointer', fontWeight: 500 },
  resetRow: { display: 'flex', justifyContent: 'center' },
  resetBtn: { fontSize: 12, padding: '5px 14px', border: '0.5px solid var(--border)', borderRadius: 8, background: 'transparent', color: 'var(--text-secondary)', cursor: 'pointer' }
}