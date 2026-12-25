import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "@fontsource/oswald/600.css";
import "@fontsource/oswald/700.css";
import "@fontsource/dm-sans/400.css";
import "@fontsource/dm-sans/600.css";
import "./index.css";
import { App } from "./app/App";
import { AuthProvider } from "./features/auth/AuthProvider";
import { supabaseConfigured } from "./lib/supabase";

function ConfigMissing() {
  return (
    <main className="wrap" style={{ paddingTop: 48 }}>
      <h2>Setup needed</h2>
      <p className="intro">
        This app is missing its two Supabase settings: <code>VITE_SUPABASE_URL</code> and{" "}
        <code>VITE_SUPABASE_ANON_KEY</code>. Add them (see <code>.env.example</code> and{" "}
        <code>docs/SETUP.md</code>), then reload.
      </p>
    </main>
  );
}

if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      /* installing as an app is optional; the site works without it */
    });
  });
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {supabaseConfigured ? (
      <BrowserRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    ) : (
      <ConfigMissing />
    )}
  </StrictMode>,
);
