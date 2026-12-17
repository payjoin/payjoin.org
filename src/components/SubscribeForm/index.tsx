import { useState } from "react";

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

  if (status === "success") {
    return <span className="text-xl text-primary">Check your email to confirm.</span>;
  }

  return (
    // Without JavaScript the browser posts this form to Buttondown and shows its confirmation page.
    <form
      action={ENDPOINT}
      method="post"
      onSubmit={handleSubmit}
      className="flex flex-col sm:flex-row gap-4 max-w-xl w-full mx-auto"
    >
      <input type="hidden" name="embed" value="1" />
      <input
        type="email"
        name="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="you@email.com"
        required
        className="text-xl text-white py-4 px-6 flex-1 rounded-lg bg-secondary border-solid border-white outline-none placeholder-gray-400"
      />
      <button
        type="submit"
        disabled={status === "loading"}
        className="text-xl text-white cursor-pointer transition-all px-8 py-4 rounded-lg pj-squircle bg-primary hover:bg-pink-500 border-none"
      >
        {status === "loading" ? "..." : "Subscribe"}
      </button>
      {status === "error" && (
        <span className="text-red-400 text-sm self-center ml-2">Something went wrong. Try again.</span>
      )}
    </form>
  );
}
