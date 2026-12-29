import { useState } from "react";
import styles from "./styles.module.css";

const ENDPOINT = "https://buttondown.com/api/emails/embed-subscribe/payjoin";

export function SubscribeForm() {
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [email, setEmail] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("loading");
    try {
      const body = new URLSearchParams({ email, embed: "1" });
      const res = await fetch(ENDPOINT, { method: "POST", body });
      setStatus(res.ok ? "success" : "error");
    } catch {
      setStatus("error");
    }
  }

  return (
    <>
      {status !== "success" && (
        // Without JavaScript the browser posts this form to Buttondown and shows its confirmation page.
        <form action={ENDPOINT} method="post" onSubmit={handleSubmit} className={`pj-squircle ${styles.form}`}>
          <input type="hidden" name="embed" value="1" />
          <input
            type="email"
            name="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@email.com"
            aria-label="Email"
            autoComplete="email"
            required
          />
          <button type="submit" disabled={status === "loading"} className="pj-btn pj-squircle">
            {status === "loading" ? "..." : "Subscribe"}
          </button>
        </form>
      )}
      <p className={styles.message} role="status">
        {status === "success" && "Check your email to confirm."}
        {status === "error" && "Something went wrong. Try again."}
      </p>
    </>
  );
}
