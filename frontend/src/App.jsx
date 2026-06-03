import { useWebSocket } from './hooks/useWebSocket'
import PlayerPanel from './components/PlayerPanel'
import ScoreControl from './components/ScoreControl'
import TournamentSettings from './components/TournamentSettings'
import ChallongePanel from './components/ChallongePanel'
import './App.css'

export default function App() {
  const { state, connected, api } = useWebSocket()

  function callApi(endpoint, body = null) {
    return api(endpoint, body)
  }

  async function swapPlayers() {
    if (!state) return
    await callApi('/players', { player: 1, name: state.player2.name })
    await callApi('/players', { player: 2, name: state.player1.name })
    await callApi('/deck', { player: 1, ...state.player2.deck[0], bey_index: 0 })
    await callApi('/deck', { player: 1, ...state.player2.deck[1], bey_index: 1 })
    await callApi('/deck', { player: 1, ...state.player2.deck[2], bey_index: 2 })
    await callApi('/deck', { player: 2, ...state.player1.deck[0], bey_index: 0 })
    await callApi('/deck', { player: 2, ...state.player1.deck[1], bey_index: 1 })
    await callApi('/deck', { player: 2, ...state.player1.deck[2], bey_index: 2 })
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="header-left">
          <div className="logo-circle">BX</div>
          <div>
            <h1>Beyblade X Stream Helper</h1>
            <span>{state?.tournament_name || 'Tournoi sans titre'}</span>
          </div>
        </div>
        <div className="header-right">
          {state && (
            <span className="phase-badge">{state.phase} — {state.bracket}</span>
          )}
          <span className={`status-pill ${connected ? 'online' : 'offline'}`}>
            <span className="dot" />
            {connected ? 'Connecté' : 'Déconnecté'}
          </span>
        </div>
      </header>

      {!connected && (
        <div className="alert">
          Backend non connecté — lance <code>uvicorn main:app --reload --port 8000</code>
        </div>
      )}
      <ChallongePanel />

      <div className="players-header">
        <span className="p1-label">{state?.player1.name || 'Joueur 1'}</span>
        <button className="btn-swap" onClick={swapPlayers} title="Inverser les joueurs">
          ⇄ Inverser
        </button>
        <span className="p2-label">{state?.player2.name || 'Joueur 2'}</span>
      </div>

      <div className="grid-2">
        <PlayerPanel 
          key={`p1-${state?.round_number ?? 0}`}
          player={1} 
          data={state?.player1} 
          api={callApi}
          round={state?.round_number ?? 1}
        />
        <PlayerPanel 
          key={`p2-${state?.round_number ?? 0}`}
          player={2} 
          data={state?.player2} 
          api={callApi}
          round={state?.round_number ?? 1}
        />
      </div>

      <div className="grid-2">
        <ScoreControl state={state} api={callApi} />
        <TournamentSettings state={state} api={callApi} />
      </div>

      <div className="action-bar">
        <button className="btn-primary" onClick={() => alert('Overlay mis à jour !')}>
          📡 Envoyer vers l'overlay
        </button>
        <button className="btn-danger" onClick={() => callApi('/new-match')}>
          ➡ Nouveau match
        </button>
      </div>
    </div>
  )
}