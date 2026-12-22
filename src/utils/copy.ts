// "Copy as" formats for rows and cells, shared by the data grid and query results.
import type { Meta, ResultCol } from './api'

export const COPY_FORMATS = ['Plain', 'JSON', 'HTML', 'Markdown Table', 'CSV', 'CSV with Header', 'INSERT Statement'] as const
export type CopyFormat = (typeof COPY_FORMATS)[number]
type Cells = (string | null)[][]

// clipCell is a cell's text on the clipboard: a value that a spreadsheet would run as a formula gets a ' in front, a number
// stays a number. The same rule as clipCell in the terminal (export.Neutralize). A value that has the ' already gets one
// more, so that unclipCell, for the app's own paste, always gives back the value that was copied.
const FORMULA = /^'*[=+\-@\t\r]/
const isNumber = (s: string) => /^[+-]?((\d+\.?\d*|\.\d+)(e[+-]?\d+)?|inf(inity)?)$/i.test(s.trim())
export const clipCell = (v: string | null) => (v === null ? 'NULL' : FORMULA.test(v) && !isNumber(v) ? "'" + v : v)
export const unclipCell = (s: string) => (s[0] === "'" && FORMULA.test(s) ? s.slice(1) : s)

// the same rule as export.CSVField: quote_mode "always" quotes every non-empty field, otherwise only fields that need it
const csvLine = (cells: (string | null)[], c: Meta['config']['csv']) => {
  const q = c.Quote || '"', d = c.Delimiter || ','
  return cells.map((v) => {
    const t = v === null ? '' : clipCell(v)
    return (c.QuoteMode === 'always' && t !== '') || t.includes(d) || t.includes(q) || /[\r\n]/.test(t) ? q + t.split(q).join(q + q) + q : t
  }).join(d)
}
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const md = (s: string | null) => (s ?? 'NULL').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ')

export function formatRows(fmt: CopyFormat, cols: ResultCol[], rows: Cells, csv: Meta['config']['csv'], dialect: string, table = 'table_name'): string {
  const names = cols.map((c) => c.name)
  const nl = csv.LineBreak || '\n'
  switch (fmt) {
    case 'Plain': return rows.map((r) => r.map(clipCell).join('\t')).join('\n')
    // written by hand: an object would move integer-like column names ("2024") to the front
    case 'JSON': return rows.length ? `[\n${rows.map((r) => `  {\n${names.map((n, i) => `    ${JSON.stringify(n)}: ${JSON.stringify(r[i] ?? null)}`).join(',\n')}\n  }`).join(',\n')}\n]` : '[]'
    case 'HTML': return `<table>\n<tr>${names.map((n) => `<th>${esc(n)}</th>`).join('')}</tr>\n${rows.map((r) => `<tr>${r.map((v) => `<td>${v === null ? '' : esc(v)}</td>`).join('')}</tr>`).join('\n')}\n</table>`
    case 'Markdown Table': return [`| ${names.map(md).join(' | ')} |`, `| ${names.map(() => '---').join(' | ')} |`, ...rows.map((r) => `| ${r.map(md).join(' | ')} |`)].join('\n')
    case 'CSV': return rows.map((r) => csvLine(r, csv)).join(nl)
    case 'CSV with Header': return [csvLine(names, csv), ...rows.map((r) => csvLine(r, csv))].join(nl)
    case 'INSERT Statement': {
      const q = (id: string) => (dialect === 'mssql' ? '[' + id.replace(/]/g, ']]') + ']'
        : dialect === 'bigquery' ? '`' + id.replace(/\\/g, '\\\\').replace(/`/g, '\\`') + '`'
        : dialect === 'mysql' || dialect === 'mariadb' || dialect === 'clickhouse' ? '`' + id.replace(/`/g, '``') + '`' : '"' + id.replace(/"/g, '""') + '"')
      const bs = dialect === 'mysql' || dialect === 'mariadb' || dialect === 'clickhouse' || dialect === 'snowflake' || dialect === 'bigquery' || dialect === 'influxql' // these read \ as an escape, like db.Bind
      const lit = (v: string | null) => (v === null ? 'NULL' : "'" + (bs ? v.replace(/\\/g, '\\\\') : v).replace(/'/g, "''") + "'")
      return rows.map((r) => `INSERT INTO ${q(table)} (${names.map(q).join(', ')}) VALUES (${r.map(lit).join(', ')});`).join('\n')
    }
  }
}

// a refused write (no permission, no secure context) says what to do instead of the browser's DOM text
const NO_COPY = 'Could not copy to the clipboard. Select the text and copy it yourself.'
export const copyText = (t: string) => (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).catch(() => { throw Object.assign(new Error(NO_COPY), { toString: () => NO_COPY }) }) // callers show String(e) or e.message
