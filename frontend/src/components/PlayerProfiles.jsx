import { useState, useEffect } from 'react'

const API_URL = 'http://localhost:8000'

export default function PlayerProfiles({ player, data, api }) {
  const [profiles, setProfiles] = useState({})
  const [showDropdown, setShowDropdown] = useState(false)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    fetchProfiles()
  }, [])

  async function fetchProfiles() {
    const res = await fetch(`${API_URL}/profiles`)
    const data = await res.json()
    setProfiles(data)
  }

  async function saveProfile() {
    if (!data?.name || data.name === 'Joueur 1' || data.name === 'Joueur 2') return
    await fetch(`${API_URL}/profiles`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: data.name })
    })
    await fetchProfiles()
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  async function loadProfile(profileName) {
    await fetch(`${API_URL}/profiles/${encodeURIComponent(profileName)}/load`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ player })
    })
    setShowDropdown(false)
  }

  async function deleteProfile(profileName, e) {
    e.stopPropagation()
    await fetch(`${API_URL}/profiles/${encodeURIComponent(profileName)}`, {
      method: 'DELETE'
    })
    await fetchProfiles()
  }

  const profileList = Object.values(profiles)
  const color = player === 1 ? '#3b82f6' : '#ef4444'
  

  return (
    <div style={styles.wrap}>
      {/* Bouton sauvegarder */}
      <button
        style={{
          ...styles.saveBtn,
          borderColor: saved ? '#16a34a88' : 'var(--border)',
          color: saved ? '#16a34a' : 'var(--text-secondary)',
        }}
        onClick={saveProfile}
        title={`Sauvegarder ${data?.name || ''}`}
      >
        {saved ? '✓ Sauvegardé' : '💾 Sauvegarder'}
      </button>

      {/* Bouton charger */}
      <div style={styles.relative}>
        <button
          style={{ ...styles.loadBtn, borderColor: color + '44', color }}
          onClick={() => { setShowDropdown(!showDropdown); fetchProfiles() }}
        >
          ↓ Charger
        </button>

        {showDropdown && (
          <div style={styles.dropdown}>
            {profileList.length === 0 ? (
              <div style={styles.empty}>Aucun profil sauvegardé</div>
            ) : (
              profileList.map(p => (
                <div
                  key={p.name}
                  style={styles.profileItem}
                  onClick={() => loadProfile(p.name)}
                >
                  <div style={styles.profileInfo}>
                    <span style={styles.profileName}>{p.name}</span>
                  </div>
                  <button
                    style={styles.deleteBtn}
                    onClick={e => deleteProfile(p.name, e)}
                    title="Supprimer"
                  >✕</button>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  )
}

const styles = {
  wrap: {
    display: 'flex',
    gap: 6,
    marginBottom: 8,
    alignItems: 'center',
  },
  saveBtn: {
    fontSize: 11, padding: '4px 10px',
    border: '0.5px solid',
    borderRadius: 6, background: 'transparent',
    cursor: 'pointer', transition: 'all 0.2s',
    whiteSpace: 'nowrap',
  },
  loadBtn: {
    fontSize: 11, padding: '4px 10px',
    border: '0.5px solid',
    borderRadius: 6, background: 'transparent',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
    fontWeight: 500,
  },
  relative: { position: 'relative' },
  dropdown: {
    position: 'absolute',
    top: '100%',
    left: 0,
    zIndex: 200,
    background: 'var(--card)',
    border: '0.5px solid var(--border)',
    borderRadius: 8,
    boxShadow: '0 4px 16px rgba(0,0,0,0.4)',
    minWidth: 220,
    maxHeight: 240,
    overflowY: 'auto',
    marginTop: 4,
  },
  empty: {
    padding: '10px 14px',
    fontSize: 12,
    color: 'var(--text-tertiary)',
    textAlign: 'center',
  },
  profileItem: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '8px 12px',
    cursor: 'pointer',
    borderBottom: '0.5px solid var(--border)',
    transition: 'background 0.1s',
  },
  profileInfo: {
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
    flex: 1,
    minWidth: 0,
  },
  profileName: {
    fontSize: 13,
    fontWeight: 500,
    color: 'var(--text-primary)',
  },
  profileDeck: {
    fontSize: 10,
    color: 'var(--text-tertiary)',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  deleteBtn: {
    fontSize: 11,
    padding: '2px 6px',
    border: '0.5px solid var(--border)',
    borderRadius: 4,
    background: 'transparent',
    color: '#ef4444',
    cursor: 'pointer',
    marginLeft: 8,
    flexShrink: 0,
  },
}