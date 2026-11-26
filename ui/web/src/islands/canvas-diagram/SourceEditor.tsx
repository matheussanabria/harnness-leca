// Text editor with a line gutter; the line with the syntax error is marked (aria-label for screen readers), and the
// lines an action of the panel has just written are highlighted for a few seconds (EP-21.14).
import { type Ref, useRef } from "react";

function lineClass(line: number, errorLine: number | undefined, marked: readonly number[]): string {
  if (line === errorLine) return "diagram-editor__line diagram-editor__line--bad";
  return marked.includes(line) ? "diagram-editor__line diagram-editor__line--new" : "diagram-editor__line";
}

export function SourceEditor({
  value,
  errorLine,
  onChange,
  locked = false,
  marked = [],
  textRef,
}: {
  value: string;
  errorLine: number | undefined;
  onChange: (next: string) => void;
  /** True while a chat change is under review: the text stays visible but cannot change. */
  locked?: boolean;
  /** 1-based lines to highlight. */
  marked?: readonly number[];
  textRef?: Ref<HTMLTextAreaElement>;
}) {
  const gutter = useRef<HTMLDivElement>(null);
  const marks = useRef<HTMLDivElement>(null);
  const count = value.split("\n").length;
  return (
    <div className="diagram-editor__code">
      <div className="diagram-editor__gutter" ref={gutter} aria-hidden="true">
        {Array.from({ length: count }, (_, index) => (
          <div key={index} className={lineClass(index + 1, errorLine, marked)}>
            {index + 1}
          </div>
        ))}
      </div>
      <div className="diagram-editor__codewrap">
        <div className="diagram-editor__marks" ref={marks} aria-hidden="true">
          {marked.length > 0 &&
            Array.from({ length: count }, (_, index) => (
              <div
                key={index}
                className={
                  marked.includes(index + 1) ? "diagram-editor__mark diagram-editor__mark--on" : "diagram-editor__mark"
                }
              />
            ))}
        </div>
        <textarea
          ref={textRef}
          className="diagram-editor__text"
          aria-label="Código do diagrama (Mermaid)"
          aria-invalid={errorLine !== undefined}
          spellCheck={false}
          value={value}
          readOnly={locked}
          onChange={(event) => onChange(event.target.value)}
          onScroll={(event) => {
            const top = event.currentTarget.scrollTop;
            if (gutter.current) gutter.current.scrollTop = top;
            if (marks.current) marks.current.scrollTop = top;
          }}
        />
      </div>
    </div>
  );
}
