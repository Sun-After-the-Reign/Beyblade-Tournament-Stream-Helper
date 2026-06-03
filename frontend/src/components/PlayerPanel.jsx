import { useState, useEffect } from 'react'
import PlayerProfiles from './PlayerProfiles'

const API_URL = 'http://localhost:8000'

const CX_TYPES = ['MAIN', 'ASSIST', 'LOCK']

export default function PlayerPanel({ player, data, api, round }) {
  const [db, setDb] = useState({ blades: [], ratchets: [], bits: [] })
  const [suggestions, setSuggestions] = useState([])
  const [activeField, setActiveField] = useState(null)
  const [nameValue, setNameValue] = useState(data?.name || '')

  useEffect(() => {
    fetch(`${API_URL}/beyblades`)
      .then(r => r.json())
      .then(setDb)
      .catch(console.error)
  }, [])

  useEffect(() => {
    if (data?.name) setNameValue(data.name)
  }, [data?.name])

  const color = player === 1 ? '#3b82f6' : '#ef4444'
  const initials = (nameValue || '')
    .split(' ').map(w => w[0] || '').join('').substring(0, 2).toUpperCase() || `J${player}`

  function updateName(e) {
    api('/players', { player, name: e.target.value })
  }

  function updatePiece(beyIndex, field, value) {
    api('/deck', { player, bey_index: beyIndex, [field]: value })
  }

  function selectActiveBey(index) {
    api('/players', { player, current_bey: index })
  }

  function moveBey(fromIndex, toIndex) {
    api('/reorder-deck', { player, index_a: fromIndex, index_b: toIndex })
  }

  function getList(field) {
    if (field === 'blade') return db.blades.filter(b => 
      b.cx_type === 'NO' || b.cx_type === 'MAIN' || b.cx_type === 'OVER' || !b.cx_type
    )
    if (field === 'cx_main') return db.blades.filter(b => b.cx_type === 'MAIN')
    if (field === 'assist_blade') return db.blades.filter(b => b.cx_type === 'ASSIST')
    if (field === 'over_blade') return db.blades.filter(b => b.cx_type === 'OVER')
    if (field === 'metal_blade') return db.blades.filter(b => b.cx_type === 'METAL')
    if (field === 'lock_chip') return db.blades.filter(b => b.cx_type === 'LOCK')
    if (field === 'ratchet') return db.ratchets
    if (field === 'bit') return db.bits
    return []
  }

  function onPieceInput(beyIndex, field, value) {
    const list = getList(field)
    const filtered = list.filter(item =>
      item.name.toLowerCase().includes(value.toLowerCase()) ||
      (item.short && item.short.toLowerCase().includes(value.toLowerCase()))
    ).slice(0, 8)
    setSuggestions(filtered)
    setActiveField({ beyIndex, field })
  }

  function pickSuggestion(beyIndex, searchField, value, saveField) {
    const actualField = saveField || searchField

    // Si on sélectionne un OVER blade dans le champ blade → redirige vers over_blade
    if (actualField === 'blade') {
      const bladeInfo = db.blades.find(b => b.name === value)
      if (bladeInfo?.cx_type === 'OVER') {
        updatePiece(beyIndex, 'over_blade', value)
        updatePiece(beyIndex, 'blade', '')
        setSuggestions([])
        setActiveField(null)
        return
      }
    }

    updatePiece(beyIndex, actualField, value)
    setSuggestions([])
    setActiveField(null)
    const el = document.getElementById(`input-${player}-${beyIndex}-${actualField}`)
    if (el) el.value = value
  }

  function onPieceBlur(beyIndex, field, value) {
    setTimeout(() => { setSuggestions([]); setActiveField(null) }, 150)
    updatePiece(beyIndex, field, value)
  }

  // Détermine si le blade sélectionné est CX ou CXE
  function getBladeInfo(bladeName) {
    if (!bladeName) return null
    return db.blades.find(b => b.name === bladeName) || null
  }

  function getComboType(bey) {
    const info = getBladeInfo(bey.blade)
    if (info?.cx_type === 'MAIN') return 'cx'
    if (info?.cx_type === 'OVER') return 'cxe'
    if (bey.over_blade || bey.metal_blade) return 'cxe'
    return 'standard'
  }

  function isNoRatchetBit(bitName) {
    if (!bitName) return false
    const info = db.bits.find(b => b.name === bitName)
    return info?.no_ratchet || false
  }

  function isNoRatchetBlade(bladeName) {
    if (!bladeName) return false
    const info = db.blades.find(b => b.name === bladeName)
    return info?.no_ratchet || false
  }

  function renderInput(beyIndex, searchField, placeholder, bey, saveField = null) {
    const actualField = saveField || searchField
    return (
      <div key={searchField} style={styles.pieceWrap}>
        <input
          key={`${player}-${beyIndex}-${actualField}-${bey[actualField] || ''}`}
          id={`input-${player}-${beyIndex}-${actualField}`}
          style={styles.pieceInput}
          defaultValue={bey[actualField] || ''}
          placeholder={placeholder}
          onChange={e => onPieceInput(beyIndex, searchField, e.target.value)}
          onBlur={e => {
            const val = e.target.value
            setTimeout(() => { setSuggestions([]); setActiveField(null) }, 150)
            // Redirige OVER blade vers over_blade au blur aussi
            if (actualField === 'blade') {
              const bladeInfo = db.blades.find(b => b.name === val)
              if (bladeInfo?.cx_type === 'OVER') {
                updatePiece(beyIndex, 'over_blade', val)
                updatePiece(beyIndex, 'blade', '')
                return
              }
            }
            updatePiece(beyIndex, actualField, val)
          }}
          autoComplete="off"
        />
        {activeField?.beyIndex === beyIndex && activeField?.field === searchField && suggestions.length > 0 && (
          <div style={styles.dropdown}>
            {suggestions.map(s => (
              <div
                key={s.name}
                style={styles.dropdownItem}
                onMouseDown={() => pickSuggestion(beyIndex, searchField, s.name, saveField)}
              >
                {s.image && <img src={s.image} alt="" style={{ width: 20, height: 20, marginRight: 6, verticalAlign: 'middle', borderRadius: 3 }} onError={e => e.target.style.display = 'none'} />}
                <span>{s.name}</span>
                {s.short && s.short !== s.name && <span style={{ fontSize: 10, color: 'var(--text-tertiary)', marginLeft: 4 }}>({s.short})</span>}
              </div>
            ))}
          </div>
        )}
      </div>
    )
  }

  function renderBeyFields(bey, i) {
    const comboType = getComboType(bey)
    const noRatchet = isNoRatchetBit(bey.bit) || isNoRatchetBlade(bey.blade)

    if (comboType === 'cx') {
      return (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6 }}>
            <div style={styles.subGroup}>
              <div style={styles.subLabel}>Lock</div>
              {renderInput(i, 'lock_chip', 'Lock Chip', bey)}
            </div>
            <div style={styles.subGroup}>
              <div style={styles.subLabel}>Main</div>
              {renderInput(i, 'cx_main', 'Main Blade', bey, 'blade')}
            </div>
            <div style={styles.subGroup}>
              <div style={styles.subLabel}>Assist</div>
              {renderInput(i, 'assist_blade', 'Assist Blade', bey)}
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            {!noRatchet && renderInput(i, 'ratchet', 'Ratchet', bey)}
            {renderInput(i, 'bit', 'Bit', bey)}
          </div>
        </div>
      )
    }

    if (comboType === 'cxe') {
      return (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 6 }}>
            <div style={styles.subGroup}>
              <div style={styles.subLabel}>Lock</div>
              {renderInput(i, 'lock_chip', 'Lock Chip', bey)}
            </div>
            <div style={styles.subGroup}>
              <div style={styles.subLabel}>Over</div>
              {renderInput(i, 'over_blade', 'Over Blade', bey)}
            </div>
            <div style={styles.subGroup}>
              <div style={styles.subLabel}>Metal</div>
              {renderInput(i, 'metal_blade', 'Metal Blade', bey)}
            </div>
            <div style={styles.subGroup}>
              <div style={styles.subLabel}>Assist</div>
              {renderInput(i, 'assist_blade', 'Assist Blade', bey)}
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            {!noRatchet && renderInput(i, 'ratchet', 'Ratchet', bey)}
            {renderInput(i, 'bit', 'Bit', bey)}
          </div>
        </div>
      )
    }

    // Standard
    return (
      <>
        {renderInput(i, 'blade', 'Blade', bey)}
        {!noRatchet && renderInput(i, 'ratchet', 'Ratchet', bey)}
        {renderInput(i, 'bit', 'Bit', bey)}
      </>
    )
  }

  const currentBey = data?.current_bey ?? 0
  const showReorder = (round ?? 1) >= 4

  return (
    <div style={styles.card}>
      <div style={styles.label}>Joueur {player}</div>

      <div style={styles.playerRow}>
        <div style={{ ...styles.avatar, background: color + '22', color }}>{initials}</div>
        <input
          style={styles.nameInput}
          value={nameValue}
          onChange={e => setNameValue(e.target.value)}
          onBlur={e => api('/players', { player, name: e.target.value })}
          placeholder={`Nom joueur ${player}`}
        />
      </div>
      <PlayerProfiles player={player} data={data} api={api} />
      <div style={styles.deckTitle}>
        Deck — Toupie active
        {showReorder && <span style={{ marginLeft: 8, fontSize: 10, color: '#f59e0b' }}>↑↓ réordonnage actif</span>}
      </div>

      {(data?.deck || []).map((bey, i) => (
        <div key={`${i}-${bey.blade}-${bey.ratchet}-${bey.bit}`} style={{
          ...styles.beyRow,
          background: currentBey === i ? color + '11' : 'transparent',
          borderRadius: 8,
          border: currentBey === i ? `0.5px solid ${color}44` : '0.5px solid transparent',
        }}>
          <button
            style={{
              ...styles.activateBtn,
              background: currentBey === i ? color + '33' : 'transparent',
              color: currentBey === i ? color : 'var(--text-tertiary)',
              border: `0.5px solid ${currentBey === i ? color + '88' : 'var(--border)'}`,
            }}
            onClick={() => selectActiveBey(i)}
          >
            {currentBey === i ? '▶' : `${i + 1}`}
          </button>

          <div style={{ display: 'flex', flex: 1, gap: 6, flexWrap: 'wrap' }}>
            {renderBeyFields(bey, i)}
          </div>

          {showReorder && (
            <div style={styles.reorderBtns}>
              {i > 0 && <button style={styles.reorderBtn} onClick={() => moveBey(i, i - 1)} title="Monter">↑</button>}
              {i < (data?.deck?.length ?? 3) - 1 && <button style={styles.reorderBtn} onClick={() => moveBey(i, i + 1)} title="Descendre">↓</button>}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

const styles = {
  card: { background: 'var(--card)', border: '0.5px solid var(--border)', borderRadius: 12, padding: '1rem 1.25rem' },
  label: { fontSize: 12, color: 'var(--text-secondary)', marginBottom: 10 },
  playerRow: { display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 },
  avatar: { width: 32, height: 32, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 500, fontSize: 12, flexShrink: 0 },
  nameInput: { flex: 1, fontSize: 14, fontWeight: 500, border: 'none', borderBottom: '0.5px solid var(--border)', background: 'transparent', color: 'var(--text-primary)', padding: '2px 0', outline: 'none' },
  deckTitle: { fontSize: 11, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8, display: 'flex', alignItems: 'center' },
  beyRow: { display: 'flex', gap: 6, marginBottom: 6, alignItems: 'center', padding: '4px 6px' },
  activateBtn: { fontSize: 11, fontWeight: 600, borderRadius: 6, padding: '4px 6px', cursor: 'pointer', transition: 'all 0.15s', flexShrink: 0 },
  pieceWrap: { position: 'relative', flex: 1, minWidth: 70 },
  pieceInput: { fontSize: 12, padding: '5px 7px', border: '0.5px solid var(--border)', borderRadius: 6, background: 'var(--surface)', color: 'var(--text-primary)', outline: 'none', width: '100%' },
  dropdown: { position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 100, background: 'var(--card)', border: '0.5px solid var(--border)', borderRadius: 6, boxShadow: '0 4px 12px rgba(0,0,0,0.3)', maxHeight: 180, overflowY: 'auto' },
  dropdownItem: { fontSize: 12, padding: '6px 10px', cursor: 'pointer', color: 'var(--text-primary)', borderBottom: '0.5px solid var(--border)', display: 'flex', alignItems: 'center' },
  reorderBtns: { display: 'flex', flexDirection: 'column', gap: 2, alignItems: 'center', flexShrink: 0 },
  reorderBtn: { fontSize: 11, padding: '2px 5px', border: '0.5px solid var(--border)', borderRadius: 4, background: 'transparent', color: 'var(--text-secondary)', cursor: 'pointer', lineHeight: 1 },
  subGroup: { display: 'flex', flexDirection: 'column', gap: 2 },
  subLabel: { fontSize: 9, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.05em' },
}