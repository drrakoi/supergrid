import { useRef, useState } from "react";

/** Real files, so the type check covers every example. */
const files = import.meta.glob<string>("./examples/*", {
  query: "?raw",
  import: "default",
  eager: true,
});

const NOTES: Record<string, string> = {
  headless:
    "useTable gives you the rows, columns and actions. You draw everything yourself, here as cards.",
  translated:
    "Pass labels for the texts and locale for numbers and dates. Change colors with CSS variables such as --sg-accent.",
  arabic:
    "Tables follow the direction of the page. Use dir to set it for one table.",
  virtual:
    "Only the rows in view are drawn, so thousands of rows stay fast. useGrid lets your own buttons control the table.",
  server:
    "Pass a function instead of rows. It runs again when the page, search, order or filters change.",
  error:
    "A server function that throws shows this state by itself. If you load the data yourself, pass error and onRetry.",
  loading:
    "Shows placeholder rows during the first load. A server function does this by itself.",
  fetching:
    "Shows a moving line while rows are being updated. A server function does this by itself.",
  empty:
    "Shown when there are no rows. Use states.noResults for the message when filters match nothing.",
  disabled:
    "Shows the table without letting anyone use it, for example while it is locked.",
  edits:
    "Double-click a cell, or press Enter. Each edit is saved before the editor closes.",
  optimistic:
    "The new value shows right away and is saved in the background. If that fails, people can try again.",
  drafts:
    "Edits collect until someone presses Save or Discard. Ctrl+S or ⌘S saves too.",
  folded:
    "Columns without any value shrink to a thin strip. Click one to open it.",
  nested:
    "Each row opens a table of its own, with the same options as the outer one.",
  legacy:
    "Grid keeps its earlier options and draws a SuperTable. Use SuperTable for new tables.",
};

const TOKENS =
  /(\/\/.*)|("[^"\n]*"|`[^`]*`)|\b(import|export|from|type|const|function|return|async|await|if|throw|new)\b(?!:)/g;

function highlight(code: string) {
  const parts = [];
  let end = 0;
  for (const match of code.matchAll(TOKENS)) {
    const kind = match[1] ? "comment" : match[2] ? "string" : "keyword";
    parts.push(
      code.slice(end, match.index),
      <span key={match.index} data-token={kind}>
        {match[0]}
      </span>,
    );
    end = match.index + match[0].length;
  }
  return [...parts, code.slice(end)];
}

function Code({ name }: { name: string }) {
  const code = files["./examples/" + name].trimEnd();
  const block = useRef<HTMLPreElement>(null);
  const [status, setStatus] = useState("");

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setStatus("Copied");
    } catch {
      // Without access to the clipboard, the code is ready to copy by hand.
      getSelection()?.selectAllChildren(block.current!);
      setStatus("Selected");
    }
    setTimeout(() => setStatus(""), 2000);
  }

  return (
    <figure className="demo-code">
      <figcaption>
        {name}
        <button type="button" aria-label={`Copy ${name}`} onClick={copy}>
          <span aria-live="polite">{status || "Copy"}</span>
        </button>
      </figcaption>
      <pre ref={block} dir="ltr" tabIndex={0} aria-label={`Code of ${name}`}>
        <code>{highlight(code)}</code>
      </pre>
    </figure>
  );
}

/** Explains a state and shows the code for it. */
export function Usage({ name }: { name: string }) {
  return (
    <section className="demo-usage" aria-labelledby="usage">
      <h2 id="usage">How to use it</h2>
      <p>{NOTES[name]}</p>
      <div>
        <Code name={name + ".tsx"} />
        <Code name="orders.ts" />
      </div>
    </section>
  );
}
