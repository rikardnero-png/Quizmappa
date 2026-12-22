import { useState } from "react";
import { GameScreen } from "./GameScreen";
import { Icon } from "./icons";
import { newCode } from "./useGame";
import { clearSession, saveSession, SESSION_KEY, SESSION_MAX_AGE_MS } from "./session";

const NAME_KEY = "quizmappa-namn";
function savedSession(): Session | null {
  try {
    const raw = JSON.parse(localStorage.getItem(SESSION_KEY) ?? "null") as { code: string; name: string; at: number } | null;
    if (!raw || Date.now() - raw.at > SESSION_MAX_AGE_MS) return null;
    const urlCode = codeFromUrl();
    if (urlCode && urlCode !== raw.code) return null;
    return { code: raw.code, name: raw.name, create: false };
  } catch {
    return null;
  }
}

interface Session {
  code: string;
  name: string;
  create: boolean;
}

function codeFromUrl(): string {
  return (new URLSearchParams(location.search).get("kod") ?? "").toUpperCase().slice(0, 4);
}

export function App() {
  const [session, setSession] = useState<Session | null>(savedSession);

  if (session) {
    return (
      <GameScreen
        key={session.code}
        {...session}
        onLeave={() => {
          clearSession();
          history.replaceState(null, "", "/");
          setSession(null);
        }}
        onCodeTaken={() => {
          const code = newCode();
          saveSession(code, session.name);
          history.replaceState(null, "", `/?kod=${code}`);
          setSession({ ...session, code });
        }}
      />
    );
  }
  return <Home onStart={setSession} />;
}

function Home({ onStart }: { onStart: (s: Session) => void }) {
  const [name, setName] = useState(() => localStorage.getItem(NAME_KEY) ?? "");
  const [code, setCode] = useState(codeFromUrl);
  const cleanName = name.trim();

  function go(create: boolean) {
    if (!cleanName) return;
    localStorage.setItem(NAME_KEY, cleanName);
    const c = create ? newCode() : code.trim().toUpperCase();
    history.replaceState(null, "", `/?kod=${c}`);
    saveSession(c, cleanName);
    onStart({ code: c, name: cleanName, create });
  }

  return (
    <main className="home">
      <div className="home-hero">
        <Logo />
        <h1>Quizmappa</h1>
        <p className="lead">Frågesport för hela sällskapet. Alla spelar på sin egen mobil.</p>
      </div>

      <label className="field">
        <span>Ditt namn</span>
        <input
          value={name}
          maxLength={20}
          autoComplete="nickname"
          placeholder="Till exempel Anna"
          onChange={(e) => setName(e.target.value)}
          autoFocus={!!code}
        />
      </label>

      <section className="card join-card">
        <h2>Gå med i ett spel</h2>
        <div className="row">
          <input
            className="code-input"
            value={code}
            maxLength={4}
            placeholder="KOD"
            aria-label="Spelkod"
            autoCapitalize="characters"
            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ""))}
          />
          <button className="primary" disabled={!cleanName || code.length !== 4} onClick={() => go(false)}>
            Gå med
          </button>
        </div>
      </section>

      <div className="or">eller</div>

      <button className="secondary big create-btn" disabled={!cleanName} onClick={() => go(true)}>
        <Icon name="plus" size={20} strokeWidth={2.4} /> Skapa ett nytt spel
      </button>
      {!cleanName && <p className="hint">Skriv ditt namn först.</p>}
      <p className="home-foot">2–4 lag · 5 eller 8 omgångar · cirka 30–45 minuter</p>
    </main>
  );
}

/** Logotypen: en mapp med ett frågetecken. Samma som appikonen. */
export function Logo({ size = 64 }: { size?: number }) {
  return (
    <svg className="logo" width={size} height={size} viewBox="0 0 76 76" role="img" aria-label="Quizmappa">
      <rect x="4" y="14" width="68" height="56" rx="16" fill="#ffd23f" />
      <path d="M4 26 V22 a12 12 0 0 1 12 -12 h14 l8 8 h22 a12 12 0 0 1 12 12" fill="#f0b800" />
      <path d="M30 36 a8 8 0 1 1 11 7.4 c-2 .9 -3 2.4 -3 4.6" fill="none" stroke="#14224d" strokeWidth="5" strokeLinecap="round" />
      <circle cx="38" cy="57" r="3.4" fill="#14224d" />
      <circle cx="62" cy="20" r="7" fill="#ff6fb5" />
    </svg>
  );
}
