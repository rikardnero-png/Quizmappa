import { useState, type ReactNode } from "react";
import "./answer.css";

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

/**
 * Lysande ram runt det man svarar med. Visas bara på telefonen som ska svara just nu,
 * så att det syns direkt att det är dags. Med active={false} ligger innehållet kvar utan ram.
 */
export function AnswerBox({ label, active = true, children }: { label: string; active?: boolean; children: ReactNode }) {
  return (
    <div className={`answer-area ${active ? "answer-box" : ""}`}>
      {active && <AnswerCue label={label} />}
      {children}
    </div>
  );
}

/** Bara skylten, för svar som inte får plats i en ram (kartan). */
export function AnswerCue({ label }: { label: string }) {
  return (
    <p className="answer-cue" role="status">
      {label}
    </p>
  );
}

export function TeamDot({ color }: { color: string }) {
  return <span className="dot" style={{ background: color }} />;
}
