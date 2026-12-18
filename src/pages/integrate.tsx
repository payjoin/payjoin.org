import { useEffect, useRef, useState } from "react";
import Layout from "@theme/Layout";
import { PROMPT } from "../components/IntegratePrompt/prompt";
import styles from "./integrate.module.css";

type CopyState = "idle" | "copied" | "selected";

// Selects the prompt and tries the older copy command. If that fails too, the selection lets the
// reader copy it with the keyboard.
function selectText(element: HTMLElement): boolean {
  const selection = window.getSelection();
  if (!selection) return false;
  const range = document.createRange();
  range.selectNodeContents(element);
  selection.removeAllRanges();
  selection.addRange(range);
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  }
}

export default function Integrate() {
  const promptRef = useRef<HTMLPreElement>(null);
  const [state, setState] = useState<CopyState>("idle");
  // Counts copies, so a second click restarts the "Copied" timer.
  const [copies, setCopies] = useState(0);

  useEffect(() => {
    if (state === "copied") {
      const timer = window.setTimeout(() => setState("idle"), 2500);
      return () => window.clearTimeout(timer);
    }
    if (state === "selected") {
      // The instruction to press Ctrl+C holds only while the prompt is still selected.
      const onChange = () => {
        if (window.getSelection()?.isCollapsed !== false) setState("idle");
      };
      document.addEventListener("selectionchange", onChange);
      return () => document.removeEventListener("selectionchange", onChange);
    }
  }, [state, copies]);

  function fallBack() {
    const element = promptRef.current;
    if (!element) return;
    if (selectText(element)) {
      setState("copied");
      setCopies((n) => n + 1);
    } else {
      setState("selected");
    }
  }

  async function copy() {
    // Without the clipboard API (an insecure origin), fall back within the click, where the
    // copy command is still allowed.
    if (!navigator.clipboard) return fallBack();
    try {
      await navigator.clipboard.writeText(PROMPT);
      setState("copied");
      setCopies((n) => n + 1);
    } catch {
      fallBack();
    }
  }

  return (
    <Layout
      title="Integrate Payjoin with your AI"
      description="A prompt for your coding agent. It reads your code, asks you what it can't learn there, and designs a Payjoin integration with you before anyone writes integration code."
    >
      <main className={`bg-secondary ${styles.page}`}>
        <div className={styles.column}>
          <h1 className="text-5xl">Integrate Payjoin with your AI</h1>
          <p className="text-xl">
            Paste this into your coding agent (Claude Code, Codex, Cursor or another) from your project's folder. It
            reads your code, asks you what it can't learn there, and works out a spec and clickable mockups with you
            before anyone writes integration code.
          </p>
          <div className={styles.actions}>
            <button
              type="button"
              onClick={copy}
              className="pj-squircle rounded-lg bg-primary hover:bg-pink-500 text-white text-xl border-none cursor-pointer px-8 py-3"
            >
              {state === "copied" ? "Copied" : "Copy prompt"}
            </button>
            <p className={styles.status} role="status">
              {state === "copied" && "Copied the prompt to the clipboard."}
              {state === "selected" && "The prompt is selected. Press Ctrl+C, or ⌘C on a Mac, to copy it."}
            </p>
          </div>
          <pre
            ref={promptRef}
            className={`pj-squircle rounded-lg bg-tertiary ${styles.prompt}`}
            tabIndex={0}
            role="region"
            aria-label="Prompt for your coding agent"
          >
            {PROMPT}
          </pre>
          <p className={styles.more}>
            Library docs are at <a href="https://payjoindevkit.org">payjoindevkit.org</a>, and the protocol is{" "}
            <a href="https://github.com/bitcoin/bips/blob/master/bip-0077.md">BIP 77</a>.
          </p>
        </div>
      </main>
    </Layout>
  );
}
