"use client";

import { useState } from "react";

export default function Home() {
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");

  async function greet() {
    setState("busy");
    try {
      const audio = new Audio("/api/hello");
      audio.onended = () => setState("idle");
      audio.onerror = () => setState("failed");
      await audio.play();
    } catch {
      setState("failed");
    }
  }

  return (
    <main>
      <h1>कहानी साथी</h1>
      <button onClick={greet} disabled={state === "busy"} aria-label="सुनिए">
        <svg viewBox="0 0 24 24" width="72" height="72" fill="currentColor" aria-hidden="true">
          <path d="M7 4v16l13-8z" />
        </svg>
      </button>
      <p role="status">{state === "failed" ? "आवाज़ नहीं आई, फिर से दबाइए" : ""}</p>
    </main>
  );
}
