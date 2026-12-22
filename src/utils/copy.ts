// "Copy as" formats for rows and cells, shared by the data grid and query results.
import type { Meta, ResultCol } from './api'

export const COPY_FORMATS = ['Plain', 'JSON', 'HTML', 'Markdown Table', 'CSV', 'CSV with Header', 'INSERT Statement'] as const
export type CopyFormat = (typeof COPY_FORMATS)[number]
type Cells = (string | null)[][]

// the same rule as export.CSVField: quote_mode "always" quotes every non-empty field, otherwise only fields that need it
const csvLine = (cells: (string | null)[], c: Meta['config']['csv']) => {
  const q = c.Quote || '"', d = c.Delimiter || ','
  return cells.map((v) => {
    const t = v ?? ''
    return (c.QuoteMode === 'always' && t !== '') || t.includes(d) || t.includes(q) || /[\r\n]/.test(t) ? q + t.split(q).join(q + q) + q : t
  }).join(d)
}
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const md = (s: string | null) => (s ?? 'NULL').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ')

// plainText is rows as tab separated text. A value with a tab or a line break in it, or one that starts with a quote, is quoted as spreadsheets do,
// so that a paste gives the same cells back. One value alone is copied as it is.
export function plainText(rows: Cells): string {
  if (rows.length === 1 && rows[0].length === 1) return rows[0][0] ?? 'NULL'
  return rows.map((r) => r.map((v) => (v === null ? 'NULL' : /^"|[\t\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v)).join('\t')).join('\n')
}

// parseTabs reads such text back (parseTabs of the terminal, internal/ui/grid.go): split at tabs only, a comma in a name must not split it. A field
// quoted as a whole is unquoted; a quote inside a field is text. NULL without quotes is null.
export function parseTabs(text: string): Cells {
  const recs: Cells = []
  let rec: (string | null)[] = [], rest = text.replace(/\r\n/g, '\n').replace(/\n+$/, '') // every trailing blank line, or each becomes an empty row
  if (!rest) return []
  for (;;) {
    const q = /^"((?:[^"]|"")*)"(?=[\t\n]|$)/.exec(rest), raw = q ? q[0] : /^[^\t\n]*/.exec(rest)![0]
    rec.push(q ? q[1].replace(/""/g, '"') : raw === 'NULL' ? null : raw)
    const sep = rest[raw.length]
    rest = rest.slice(raw.length + 1)
    if (sep !== '\t') { recs.push(rec); rec = [] }
    if (sep === undefined) return recs
  }
}

export function formatRows(fmt: CopyFormat, cols: ResultCol[], rows: Cells, csv: Meta['config']['csv'], dialect: string, table = 'table_name'): string {
  const names = cols.map((c) => c.name)
  const nl = csv.LineBreak || '\n'
  switch (fmt) {
    case 'Plain': return plainText(rows)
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
      const bs = dialect === 'mysql' || dialect === 'mariadb' || dialect === 'clickhouse' || dialect === 'snowflake' || dialect === 'bigquery' // these read \ as an escape, like db.Bind
      const lit = (v: string | null) => (v === null ? 'NULL' : "'" + (bs ? v.replace(/\\/g, '\\\\') : v).replace(/'/g, "''") + "'")
      return rows.map((r) => `INSERT INTO ${q(table)} (${names.map(q).join(', ')}) VALUES (${r.map(lit).join(', ')});`).join('\n')
    }
  }
}

// a refused write (no permission, no secure context) says what to do instead of the browser's DOM text
const NO_COPY = 'Could not copy to the clipboard. Select the text and copy it yourself.'
export const copyText = (t: string) => (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).catch(() => { throw Object.assign(new Error(NO_COPY), { toString: () => NO_COPY }) }) // callers show String(e) or e.message
