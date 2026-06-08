import { useState, useEffect, useRef, useCallback } from 'react'

const API_URL = 'http://localhost:8000'

export default function ChallongePanel() {
  const [apiKey, setApiKey] = useState('')
  const [tournamentUrl, setTournamentUrl] = useState('')
  const [connected, setConnected] = useState(false)
  const [tournamentName, setTournamentName] = useState('')
  const [stations, setStations] = useState([])
  const [selectedStation, setSelectedStation] = useState(null)
  const [matches, setMatches] = useState({ in_progress: [], open: [] })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [loadedMatchId, setLoadedMatchId] = useState(null)
  const [autoMode, setAutoMode] = useState(true)
  const lastAutoLoadedRef = useRef(null)
  const pollRef = useRef(null)
  const selectedStationRef = useRef(null)

  // Garde la ref synchronisée avec le state
  useEffect(() => {
    selectedStationRef.current = selectedStation
  }, [selectedStation])

  useEffect(() => {
    return () => { if (pollRef.current) clearInterval(pollRef.current) }
  }, [])

  async function fetchMatchesForStation(station) {
    try {
      let url
      if (station) {
        url = `${API_URL}/challonge/matches/station/${station.id}`
      } else {
        // Sans filtre de station : charge tous les matchs avec station assignée
        url = `${API_URL}/challonge/matches/assigned`
      }
      const res = await fetch(url)
      const data = await res.json()

      let inProgress = []
      let open = []

      if (Array.isArray(data)) {
        inProgress = data.filter(m => m.state === 'in_progress' || m.state === 'underway')
        open = data.filter(m => m.state === 'open' || m.state === 'pending')
      } else if (data.in_progress !== undefined) {
        inProgress = data.in_progress
        open = data.open
      }

      return { in_progress: inProgress, open }
    } catch {
      return { in_progress: [], open: [] }
    }
  }

  const refreshMatches = useCallback(async () => {
    const station = selectedStationRef.current
    const result = await fetchMatchesForStation(station)
    setMatches(result)

    // Auto-chargement : si un match est en cours et différent du dernier chargé
    if (autoMode && result.in_progress.length > 0) {
      const current = result.in_progress[0]
      if (current.id !== lastAutoLoadedRef.current) {
        lastAutoLoadedRef.current = current.id
        await loadMatch(current)
      }
    }
  }, [autoMode])

  async function connect() {
    setLoading(true)
    setError('')
    try {
      const res = await fetch(`${API_URL}/challonge/connect`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ api_key: apiKey, tournament_url: tournamentUrl })
      })
      const data = await res.json()
      if (data.status === 'ok') {
        setConnected(true)
        setTournamentName(data.tournament_name)

        // Charge les stations
        const stRes = await fetch(`${API_URL}/challonge/stations`)
        const stData = await stRes.json()
        if (Array.isArray(stData) && stData.length > 0) {
          setStations(stData)
          // Auto-sélectionne la station avec un livestream_url
          const streamStation = stData.find(s => s.livestream_url) || stData[0]
          setSelectedStation(streamStation)
          selectedStationRef.current = streamStation

          // Charge les matchs de cette station
          const result = await fetchMatchesForStation(streamStation)
          setMatches(result)

          // Auto-charge le premier match en cours
          if (result.in_progress.length > 0) {
            const first = result.in_progress[0]
            lastAutoLoadedRef.current = first.id
            await loadMatch(first)
          }
        } else {
          const result = await fetchMatchesForStation(null)
          setMatches(result)
        }

        // Lance le polling toutes les 30 secondes
        pollRef.current = setInterval(async () => {
          const station = selectedStationRef.current
          const result = await fetchMatchesForStation(station)
          setMatches(result)

          if (autoMode && result.in_progress.length > 0) {
            const current = result.in_progress[0]
            if (current.id !== lastAutoLoadedRef.current) {
              lastAutoLoadedRef.current = current.id
              await loadMatch(current)
            }
          }
        }, 30000)

      } else {
        setError(data.message || 'Erreur de connexion')
      }
    } catch (e) {
      setError('Impossible de joindre Challonge')
    }
    setLoading(false)
  }

  async function loadMatch(match) {
    await fetch(`${API_URL}/challonge/load-match`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        player1_name: match.player1_name,
        player2_name: match.player2_name,
        round_name: match.round_name,
        phase_name: match.phase_name,
        bracket_type: match.bracket_type,
      })
    })
    setLoadedMatchId(match.id)
  }

  async function handleStationChange(station) {
    setSelectedStation(station)
    selectedStationRef.current = station
    const result = await fetchMatchesForStation(station)
    setMatches(result)
  }

  function disconnect() {
    if (pollRef.current) clearInterval(pollRef.current)
    setConnected(false)
    setTournamentName('')
    setStations([])
    setSelectedStation(null)
    setMatches({ in_progress: [], open: [] })
    setLoadedMatchId(null)
    lastAutoLoadedRef.current = null
  }

  const allMatches = [
    ...matches.in_progress.map(m => ({ ...m, _tag: 'in_progress' })),
    ...matches.open.map(m => ({ ...m, _tag: 'open' })),
  ]

  return (
    <div style={styles.card}>
      <div style={styles.header}>
        <span style={styles.label}>🏆 Challonge</span>
        {connected && (
          <span style={styles.connPill}>
            <span style={styles.dot} />{tournamentName}
          </span>
        )}
      </div>

      {!connected ? (
        <div style={styles.form}>
          <div style={styles.field}>
            <label style={styles.fieldLabel}>Clé API Challonge</label>
            <input style={styles.input} type="password" value={apiKey}
              onChange={e => setApiKey(e.target.value)} placeholder="Votre clé API" />
          </div>
          <div style={styles.field}>
            <label style={styles.fieldLabel}>URL du tournoi</label>
            <input style={styles.input} value={tournamentUrl}
              onChange={e => setTournamentUrl(e.target.value)}
              placeholder="https://challonge.com/mon_tournoi" />
          </div>
          {error && <div style={styles.error}>{error}</div>}
          <button style={styles.connectBtn} onClick={connect}
            disabled={loading || !apiKey || !tournamentUrl}>
            {loading ? 'Connexion...' : '⚡ Connecter'}
          </button>
        </div>
      ) : (
        <div>
          {/* Sélecteur de station */}
          {stations.length > 0 && (
            <div style={styles.stationRow}>
              <span style={styles.fieldLabel}>Station :</span>
              <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                <button style={{
                  ...styles.stationBtn,
                  background: !selectedStation ? 'rgba(59,130,246,0.1)' : 'transparent',
                  color: !selectedStation ? '#3b82f6' : 'var(--text-secondary)',
                }} onClick={() => handleStationChange(null)}>Toutes</button>
                {stations.map(s => (
                  <button key={s.id} style={{
                    ...styles.stationBtn,
                    background: selectedStation?.id === s.id ? 'rgba(59,130,246,0.1)' : 'transparent',
                    color: selectedStation?.id === s.id ? '#3b82f6' : 'var(--text-secondary)',
                    borderColor: s.livestream_url
                      ? (selectedStation?.id === s.id ? '#3b82f644' : 'rgba(34,197,94,0.3)')
                      : 'var(--border)',
                  }} onClick={() => handleStationChange(s)}>
                    {s.livestream_url ? '📡 ' : ''}{s.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Mode auto */}
          <div style={styles.autoRow}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontSize: 12 }}>
              <input type="checkbox" checked={autoMode}
                onChange={e => setAutoMode(e.target.checked)} />
              <span style={{ color: autoMode ? '#22c55e' : 'var(--text-secondary)' }}>
                {autoMode ? '⚡ Auto-chargement activé' : 'Auto-chargement désactivé'}
              </span>
            </label>
            <div style={{ display: 'flex', gap: 6 }}>
              <button style={styles.refreshBtn} onClick={() => {
                const station = selectedStationRef.current
                fetchMatchesForStation(station).then(setMatches)
              }}>↺ Actualiser</button>
              <button style={styles.disconnectBtn} onClick={disconnect}>Déconnecter</button>
            </div>
          </div>

          <div style={styles.matchHeader}>
            <span style={styles.matchCount}>
              {matches.in_progress.length} en cours · {matches.open.length} ouverts
            </span>
          </div>

          <div style={styles.matchList}>
            {allMatches.length === 0 && (
              <div style={styles.empty}>Aucun match disponible</div>
            )}
            {allMatches.map(m => (
              <div key={m.id} style={{
                ...styles.matchItem,
                background: m._tag === 'in_progress' ? 'rgba(34,197,94,0.06)'
                  : loadedMatchId === m.id ? 'rgba(59,130,246,0.06)' : 'var(--surface)',
                borderColor: m._tag === 'in_progress' ? 'rgba(34,197,94,0.3)'
                  : loadedMatchId === m.id ? 'rgba(59,130,246,0.3)' : 'var(--border)',
              }}>
                <div style={styles.matchInfo}>
                  <div style={styles.matchRound}>
                    {m._tag === 'in_progress' && <span style={styles.inProgressBadge}>● En cours</span>}
                    <span style={{
                      color: m.bracket_type === 'WB' ? '#60a5fa' :
                            m.bracket_type === 'LB' ? '#f87171' : '#fbbf24',
                      fontWeight: 600,
                    }}>
                      {m.phase_name}
                    </span>
                    {m.station_name && (
                      <span style={{
                        fontSize: 10,
                        padding: '1px 6px',
                        borderRadius: 4,
                        background: m.station_is_stream
                          ? 'rgba(168,85,247,0.15)'
                          : 'rgba(255,255,255,0.06)',
                        color: m.station_is_stream ? '#a855f7' : 'var(--text-tertiary)',
                        border: `0.5px solid ${m.station_is_stream ? 'rgba(168,85,247,0.4)' : 'var(--border)'}`,
                      }}>
                        {m.station_is_stream ? '📡 ' : ''}{m.station_name}
                      </span>
                    )}
                  </div>
                  <div style={styles.matchPlayers}>
                    <span style={{ color: '#60a5fa', fontWeight: 500 }}>{m.player1_name}</span>
                    <span style={{ color: 'var(--text-tertiary)', fontSize: 10 }}>vs</span>
                    <span style={{ color: '#f87171', fontWeight: 500 }}>{m.player2_name}</span>
                  </div>
                </div>
                <div style={styles.matchRound}>
                  {m._tag === 'in_progress' && <span style={styles.inProgressBadge}>● En cours</span>}
                  <span style={{
                    color: m.bracket_type === 'WB' ? '#60a5fa' :
                          m.bracket_type === 'LB' ? '#f87171' : '#fbbf24',
                    fontWeight: 600,
                  }}>
                    {m.phase_name}
                  </span>
                </div>
                <button style={{
                  ...styles.loadBtn,
                  background: loadedMatchId === m.id ? 'rgba(59,130,246,0.1)' : 'transparent',
                  color: loadedMatchId === m.id ? '#3b82f6' : 'var(--text-secondary)',
                }} onClick={() => {
                  lastAutoLoadedRef.current = m.id
                  loadMatch(m)
                }}>
                  {loadedMatchId === m.id ? '✓ Chargé' : '▶ Charger'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

const styles = {
  card: { background: 'var(--card)', border: '0.5px solid var(--border)', borderRadius: 12, padding: '1rem 1.25rem', marginBottom: 12 },
  header: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  label: { fontSize: 13, fontWeight: 500, color: 'var(--text-primary)' },
  connPill: { fontSize: 11, padding: '3px 10px', borderRadius: 8, background: 'rgba(34,197,94,0.1)', color: '#16a34a', display: 'flex', alignItems: 'center', gap: 5 },
  dot: { width: 6, height: 6, borderRadius: '50%', background: '#16a34a' },
  form: { display: 'flex', flexDirection: 'column', gap: 10 },
  field: { display: 'flex', flexDirection: 'column', gap: 4 },
  fieldLabel: { fontSize: 12, color: 'var(--text-secondary)' },
  input: { fontSize: 13, padding: '6px 8px', border: '0.5px solid var(--border)', borderRadius: 8, background: 'var(--surface)', color: 'var(--text-primary)', outline: 'none' },
  error: { fontSize: 12, color: '#ef4444', padding: '6px 8px', background: 'rgba(239,68,68,0.08)', borderRadius: 6 },
  connectBtn: { padding: '7px', borderRadius: 8, border: '0.5px solid rgba(59,130,246,0.4)', background: 'rgba(59,130,246,0.1)', color: '#3b82f6', fontSize: 13, fontWeight: 500, cursor: 'pointer' },
  stationRow: { display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, flexWrap: 'wrap' },
  stationBtn: { fontSize: 11, padding: '3px 10px', border: '0.5px solid var(--border)', borderRadius: 6, background: 'transparent', cursor: 'pointer', transition: 'all 0.15s' },
  autoRow: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8, gap: 8 },
  matchHeader: { marginBottom: 6 },
  matchCount: { fontSize: 12, color: 'var(--text-secondary)' },
  refreshBtn: { fontSize: 11, padding: '3px 8px', border: '0.5px solid var(--border)', borderRadius: 6, background: 'transparent', color: 'var(--text-secondary)', cursor: 'pointer' },
  disconnectBtn: { fontSize: 11, padding: '3px 8px', border: '0.5px solid rgba(239,68,68,0.3)', borderRadius: 6, background: 'transparent', color: '#ef4444', cursor: 'pointer' },
  matchList: { display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 280, overflowY: 'auto' },
  matchItem: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 10px', border: '0.5px solid', borderRadius: 8, transition: 'all 0.15s' },
  matchInfo: { display: 'flex', flexDirection: 'column', gap: 3, flex: 1 },
  matchRound: { fontSize: 10, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: 6 },
  inProgressBadge: { fontSize: 10, color: '#16a34a', fontWeight: 600 },
  matchPlayers: { display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 },
  loadBtn: { fontSize: 11, padding: '4px 10px', border: '0.5px solid var(--border)', borderRadius: 6, cursor: 'pointer', fontWeight: 500, flexShrink: 0 },
  empty: { fontSize: 12, color: 'var(--text-tertiary)', textAlign: 'center', padding: '16px' },
}