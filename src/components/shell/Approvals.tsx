// The MCP approval sheet: a client sent a statement that may write and waits for an answer. Mounted once at the root, so every page shows it.
import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api, ApiError } from '../../utils/api'
import { visible } from '../../utils/visible'
import { Dialog } from './Dialogs'
import { ACTIONS } from './ui'

type Approval = { id: string; token: string; connection: string; sql: string }

export function Approvals() {
  // signed out (401) or locked (423) it stops asking; signing in and unlocking repeat the calls that failed, and so start it again
  const q = useQuery({ queryKey: ['mcpapprovals'], queryFn: () => api<Approval[]>('GET', '/mcp/approvals'), refetchInterval: (q) => (q.state.error instanceof ApiError && [401, 423].includes(q.state.error.status) ? false : 2000), gcTime: 0 })
  const [err, setErr] = useState('')
  const sent = useRef('') // the request whose answer is on its way: the second click of a double click is not another answer
  const approval = q.data?.[0]
  const answer = async (approve: boolean) => {
    if (!approval || sent.current === approval.id) return
    sent.current = approval.id
    try { await api('POST', `/mcp/approvals/${approval.id}`, { approve, token: approval.token, sql: approval.sql }) } catch (e) { setErr(e instanceof Error ? e.message : String(e)) }
    await q.refetch()
    sent.current = ''
  }
  if (err) return <Dialog title="Your answer was not used" onClose={() => setErr('')}><p className="m-0">{err}</p><div className={ACTIONS}><button className="btn-primary" autoFocus onClick={() => setErr('')}>Close</button></div></Dialog>
  return approval ? <ApprovalDialog key={approval.id} approval={approval} answer={answer} /> : null
}

// ApprovalDialog: Deny has focus, and clicks and keys are ignored for 700 ms so a keystroke meant for the editor cannot approve a write.
function ApprovalDialog({ approval, answer }: { approval: Approval; answer: (ok: boolean) => void }) {
  const [armed, setArmed] = useState(false)
  useEffect(() => { const t = setTimeout(() => setArmed(true), 700); return () => clearTimeout(t) }, [])
  const go = (ok: boolean) => { if (armed || !ok) answer(ok) }
  return (
    <Dialog title="MCP client wants to run a statement" onClose={() => answer(false)}>
      <div className="text-ink-2 mb-2">Token <b>{visible(approval.token)}</b> on connection <b>{visible(approval.connection)}</b></div>
      <pre>{visible(approval.sql)}</pre>
      <div className={ACTIONS}><button autoFocus onClick={() => go(false)}>Deny</button><button className="btn-primary" onClick={() => go(true)}>Approve</button></div>
    </Dialog>
  )
}
