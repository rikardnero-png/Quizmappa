import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { CrashGuard } from "./CrashGuard";
import "@fontsource-variable/nunito";
import "@fontsource-variable/baloo-2";
import "@fontsource/bungee";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <CrashGuard>
      <App />
    </CrashGuard>
  </StrictMode>,
);
