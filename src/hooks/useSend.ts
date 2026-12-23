import { useRef, useState } from 'react'
import { ApiError, api } from '../utils/api'
import { confirm } from '../utils/prompts'

const SLOW = 2000 // how long a commit may take before the page says what it may be waiting for, as in the terminal
export const WAITING = 'Still sending: it may be waiting for a lock of another session, or of an open transaction in a query tab.'
export const SENDING = 'A change is still being sent. Wait for it to finish, or cancel it.'

const sends = new Map<() => void, string>() // the changes on their way -> their session
// stopSends is what the "cancel running queries" key does to them
export function stopSends(sid: string): number { const l = [...sends].filter(([, s]) => s === sid); l.forEach(([stop]) => stop()); return l.length }

// useSend sends a planned change. Closing a dialog does not stop one that is on its way (the server goes on without the page), only
// stop does; what became of the change is always the answer of send, because it may go through before the server hears of the stop.
export function useSend(sid: string, onError: (m: string) => void) {
  const [state, setState] = useState<{ slow?: boolean; stopping?: boolean } | null>(null) // null: nothing is being sent
  const plan = useRef('')
  const stop = async () => {
    const planId = plan.current
    if (!planId) return
    const on = (stopping: boolean) => { if (plan.current === planId) setState((s) => s && { ...s, stopping }) }
    const ask = (confirmed: boolean) => api('POST', `/sessions/${sid}/apply/cancel`, { planId, confirmed })
    on(true)
    try {
      try { await ask(false) } catch (e) {
        if (!(e instanceof ApiError && e.status === 409 && e.body?.partial)) throw e
        if (!(await confirm('Stop sending the change?', e.message, 'Stop'))) return on(false)
        await ask(true)
      }
    } catch (e) {
      on(false) // 409: sent already, the answer of send is on its way
      if (!(e instanceof ApiError && e.status === 409)) onError(`Could not cancel, the change is still being sent: ${e instanceof Error ? e.message : e}`)
    }
  }
  const send = async (planId: string, password?: string) => {
    plan.current = planId; setState({}); sends.set(stop, sid)
    const t = setTimeout(() => setState((s) => s && { ...s, slow: true }), SLOW)
    try { await api('POST', `/sessions/${sid}/apply`, { planId, confirmed: true, password }) } finally { clearTimeout(t); sends.delete(stop); plan.current = ''; setState(null) }
  }
  return { send, stop, sending: state }
}
