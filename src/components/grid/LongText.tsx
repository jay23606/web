// The text box of the cell editor for a value with thousands of lines. CodeMirror draws only the lines in view; a <textarea> lays out all
// of them and freezes the page. Loaded when it is first needed.
import CodeMirror from '@uiw/react-codemirror'
import { EditorView } from '@codemirror/view'
import { cmTheme } from '../query/cmtheme'

const OFF = { lineNumbers: false, foldGutter: false, highlightActiveLine: false, highlightActiveLineGutter: false, autocompletion: false, closeBrackets: false, bracketMatching: false, indentOnInput: false, highlightSelectionMatches: false }

export default function LongText({ label, value, readOnly, onChange }: { label: string; value: string; readOnly: boolean; onChange: (t: string) => void }) {
  return <CodeMirror value={value} height="50vh" theme={cmTheme} autoFocus readOnly={readOnly} indentWithTab={false} basicSetup={OFF} onChange={onChange}
    className="font-mono text-[12.5px] border border-rule" extensions={[EditorView.lineWrapping, EditorView.contentAttributes.of({ 'aria-label': label })]} />
}
