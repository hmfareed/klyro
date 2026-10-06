"use client";

import { useState } from "react";
import { SharkAvatar } from "./SharkAvatar";

export function ChatExample() {
  const [thinking, setThinking] = useState(false);
  const [answer, setAnswer] = useState<string | null>(null);

  async function ask(question: string) {
    setAnswer(null);
    setThinking(true); // swim while waiting
    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
      });
      const data: { answer: string } = await res.json();
      setAnswer(data.answer);
    } finally {
      setThinking(false); // answer arrived (or failed): the shark sits still
    }
  }

  return (
    <div>
      <SharkAvatar thinking={thinking} size={48} />
      <button onClick={() => void ask("Hello")}>Ask</button>
      {answer && <p>{answer}</p>}
    </div>
  );
}
