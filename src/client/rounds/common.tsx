import { useState } from "react";

/** Textfält + knapp för kaptenens svar. Tömmer sig efter att svaret skickats. */
export function AnswerForm({
  onSubmit,
  button,
  placeholder = "Skriv ert svar",
  className = "primary",
}: {
  onSubmit: (text: string) => void;
  button: string;
  placeholder?: string;
  className?: string;
}) {
  const [text, setText] = useState("");
  return (
    <form
      className="answer-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (!text.trim()) return;
        onSubmit(text.trim());
        setText("");
      }}
    >
      <input value={text} maxLength={60} placeholder={placeholder} onChange={(e) => setText(e.target.value)} autoComplete="off" />
      <button className={className} disabled={!text.trim()}>
        {button}
      </button>
    </form>
  );
}

export function TeamDot({ color }: { color: string }) {
  return <span className="dot" style={{ background: color }} />;
}
