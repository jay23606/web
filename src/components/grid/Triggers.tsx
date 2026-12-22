// The Triggers section of the structure view. Edit and New open the script that replaces or creates a trigger in a query
// tab, as the terminal's trigger editor does; running it goes through the usual safe-mode question.
import { api, type ObjRef } from '../../utils/api'

export function Triggers({ sid, obj, list, notify, onSql }: { sid: string; obj: ObjRef; list?: { Name: string; Timing: string; Event: string }[] | null; /* undefined while loading, null for none */ notify: (m: string) => void; onSql?: (sql: string) => void }) {
  const script = (trigger: string) => api<{ text: string }>('GET', `/sessions/${sid}/object/trigger?${new URLSearchParams({ schema: obj.Schema, name: obj.Name, kind: obj.Kind, trigger })}`)
    .then((r) => onSql?.(r.text), (e) => notify(e instanceof Error ? e.message : String(e)))
  return (
    <>
      <h4 id="sec-triggers">Triggers</h4>
      {list !== undefined && !list?.length ? <p className="m-0 mb-2 text-ink-2 text-[12.5px]">This table has no triggers.</p>
        : <table><tbody>{(list ?? []).map((t) => <tr key={t.Name + t.Event}><td>{t.Name}</td><td>{t.Timing} {t.Event}</td>{onSql && <td><button className="btn-ghost" aria-label={`Edit trigger ${t.Name}`} onClick={() => script(t.Name)}>Edit</button></td>}</tr>)}</tbody></table>}
      {onSql && <button onClick={() => script('')}>New trigger</button>}
    </>
  )
}
