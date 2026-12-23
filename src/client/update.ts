import type { Phase } from "../shared/types";

const RELOADED_KEY = "quizmappa-uppdaterad";
/** Här väntar ingen på ett svar, så sidan kan laddas om utan att någon förlorar något. */
const CALM: Phase[] = ["choose", "intro", "standings"];

let serverBuild: string = __BUILD__;

export function shouldReload(own: string, server: string, reloadedFor: string | null): boolean {
  return server !== own && server !== reloadedFor;
}

/** Laddar om sidan om servern har en nyare version. Högst en gång per version, så att det aldrig snurrar. */
export function reloadIfOutdated(): boolean {
  if (!shouldReload(__BUILD__, serverBuild, sessionStorage.getItem(RELOADED_KEY))) return false;
  sessionStorage.setItem(RELOADED_KEY, serverBuild);
  location.reload();
  return true;
}

/** Appen kan ha publicerats om mitt i spelet. Då byter mobilen till den nya versionen i nästa paus. */
export function noteBuild(build: string, phase: Phase): boolean {
  serverBuild = build;
  return CALM.includes(phase) && reloadIfOutdated();
}
