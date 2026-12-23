import { Component, type ReactNode } from "react";
import { reloadIfOutdated } from "./update";

/** Kraschar en vy blir skärmen annars tom. Spelet är sparat, så en omladdning tar en tillbaka. */
export class CrashGuard extends Component<{ children: ReactNode }, { crashed: boolean }> {
  state = { crashed: false };

  static getDerivedStateFromError() {
    return { crashed: true };
  }

  componentDidCatch() {
    reloadIfOutdated();
  }

  render() {
    if (!this.state.crashed) return this.props.children;
    return (
      <main className="center">
        <h2>Något gick fel</h2>
        <p>Din plats i spelet är kvar.</p>
        <button className="primary" onClick={() => location.reload()}>
          Tillbaka till spelet
        </button>
      </main>
    );
  }
}
