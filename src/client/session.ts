/** Pågående spel, så att man kommer tillbaka in om mobilen laddar om sidan (t.ex. efter skärmlås). */
export const SESSION_KEY = "quizmappa-pagaende";
export const SESSION_MAX_AGE_MS = 12 * 60 * 60 * 1000;

export function saveSession(code: string, name: string) {
  localStorage.setItem(SESSION_KEY, JSON.stringify({ code, name, at: Date.now() }));
}

export function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}

