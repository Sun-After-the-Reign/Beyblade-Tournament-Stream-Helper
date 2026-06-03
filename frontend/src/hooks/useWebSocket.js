import { useEffect, useState, useRef, useCallback } from 'react'

const WS_URL = 'ws://localhost:8000/ws'
const API_URL = 'http://localhost:8000'

export function useWebSocket() {
  const [state, setState] = useState(null)
  const [connected, setConnected] = useState(false)
  const ws = useRef(null)

  useEffect(() => {
    function connect() {
      ws.current = new WebSocket(WS_URL)

      ws.current.onopen = () => setConnected(true)

      ws.current.onmessage = (e) => {
        try {
          setState(JSON.parse(e.data))
        } catch {}
      }

      ws.current.onclose = () => {
        setConnected(false)
        setTimeout(connect, 2000) // reconnexion auto
      }

      ws.current.onerror = () => ws.current.close()
    }

    connect()
    return () => ws.current?.close()
  }, [])

  const call = useCallback(async (endpoint, body = {}) => {
    await fetch(`${API_URL}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  }, [])

  return { state, connected, api: call }
}