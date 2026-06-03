import { useState, useEffect } from 'react'

export default function TournamentSettings({ state, api }) {
  const [tournamentName, setTournamentName] = useState('')

  useEffect(() => {
    if (state?.tournament_name !== undefined) {
      setTournamentName(state.tournament_name)
    }
  }, [state?.tournament_name])

  if (!state) return null

  function update(key, value) {
    const val = key === 'format' ? parseInt(value) : value
    api('/settings', { [key]: val })
  }

  return (
    <div className="ts-card">
      <div className="ts-label">⚙ Paramètres du tournoi</div>

      <div className="ts-field">
        <label>Nom du tournoi</label>
        <input
          type="text"
          value={tournamentName}
          placeholder="ex: BeyX Open Paris 2025"
          onChange={e => setTournamentName(e.target.value)}
          onBlur={e => update('tournament_name', e.target.value)}
        />
      </div>

      <div className="ts-field">
        <label>Phase actuelle</label>
        <select value={state.phase || 'Top 8'} onChange={e => update('phase', e.target.value)}>
          {['Poules','Top 16','Top 8','Quarts de finale','Demi-finales','Grande finale'].map(p =>
            <option key={p} value={p}>{p}</option>
          )}
        </select>
      </div>

      <div className="ts-field">
        <label>Format du set</label>
        <select value={state.format || 3} onChange={e => update('format', e.target.value)}>
          <option value={3}>3on3</option>
          <option value={5}>1on1</option>
          <option value={7}>Tag</option>
        </select>
      </div>

      <div className="ts-field">
        <label>Bracket</label>
        <select value={state.bracket || 'WB'} onChange={e => update('bracket', e.target.value)}>
          <option value="WB">Winner's Bracket</option>
          <option value="LB">Loser's Bracket</option>
          <option value="GF">Grand Finals</option>
        </select>
      </div>
    </div>
  )
}