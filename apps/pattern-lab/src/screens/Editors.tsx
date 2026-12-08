import { LexicalComposer } from "@lexical/react/LexicalComposer"
import { ContentEditable } from "@lexical/react/LexicalContentEditable"
import { LexicalErrorBoundary } from "@lexical/react/LexicalErrorBoundary"
import { HistoryPlugin } from "@lexical/react/LexicalHistoryPlugin"
import { OnChangePlugin } from "@lexical/react/LexicalOnChangePlugin"
import { RichTextPlugin } from "@lexical/react/LexicalRichTextPlugin"
import { EditorContent, useEditor } from "@tiptap/react"
import StarterKit from "@tiptap/starter-kit"
import CodeMirror from "@uiw/react-codemirror"
import { $createParagraphNode, $createTextNode, $getRoot } from "lexical"
import { useRef } from "react"
import { lab, same, type ScreenInfo } from "../lab.ts"
import { Screen } from "../Screen.tsx"

const ID = "editors"

const info: Omit<ScreenInfo, "path"> = {
  id: ID,
  pattern: 8,
  patternName: "Rich text and code editors",
  library: "Tiptap 3, Lexical, CodeMirror 6",
  title: "Product page",
  summary: "Three editors as their docs set them up: Tiptap with StarterKit, Lexical's rich text plugin, and CodeMirror through @uiw/react-codemirror. Save stores what each holds.",
  cases: [
    {
      id: "tiptap",
      library: "Tiptap (ProseMirror)",
      task: "Replace the Description with: Ships in two weeks. Then save.",
      check: (s) => same((s.saved as Record<string, string> | undefined)?.description, "Ships in two weeks.", "Saved description"),
    },
    {
      id: "lexical",
      library: "Lexical",
      task: "Replace the Notes with: Call the supplier on Monday. Then save.",
      check: (s) => same((s.saved as Record<string, string> | undefined)?.notes, "Call the supplier on Monday.", "Saved notes"),
    },
    {
      id: "codemirror",
      library: "CodeMirror 6",
      task: 'Replace the Config with: {"retries": 3} Then save.',
      check: (s) => same((s.saved as Record<string, string> | undefined)?.config?.replace(/\s+/g, ""), '{"retries":3}', "Saved config"),
    },
  ],
}

function Editors() {
  const notes = useRef("Ask about the spring catalogue.")
  const config = useRef('{"retries": 1}')
  const editor = useEditor({ extensions: [StarterKit], content: "<p>A short description of the product.</p>" })

  return (
    <Screen title={info.title} summary={info.summary}>
      <div className="stack">
        <div>
          <div className="field-label">Description</div>
          <EditorContent editor={editor} className="editor" />
        </div>
        <div>
          <div className="field-label">Notes</div>
          <LexicalComposer
            initialConfig={{
              namespace: "notes",
              onError: (error) => console.error(error),
              editorState: () => $getRoot().append($createParagraphNode().append($createTextNode(notes.current))),
            }}
          >
            <RichTextPlugin contentEditable={<ContentEditable className="editor" />} ErrorBoundary={LexicalErrorBoundary} />
            <HistoryPlugin />
            <OnChangePlugin onChange={(state) => state.read(() => (notes.current = $getRoot().getTextContent()))} />
          </LexicalComposer>
        </div>
        <div>
          <div className="field-label">Config</div>
          <CodeMirror value={config.current} height="80px" onChange={(value) => (config.current = value)} />
        </div>
        <div>
          <button className="primary" onClick={() => lab.report(ID, { saved: { description: editor?.getText() ?? "", notes: notes.current, config: config.current } })}>
            Save
          </button>
        </div>
      </div>
    </Screen>
  )
}

export { info, Editors as Component }
