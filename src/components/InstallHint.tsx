import { useEffect, useState } from "react";

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
}

const KEY = "iwp-install-hint-dismissed";
const standalone = () =>
  window.matchMedia?.("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;

/** Offers "install this like an app". Android shows a button; iPhone shows how to add it. Hidden once installed. */
export function InstallHint({ dark }: { dark?: boolean }) {
  const [evt, setEvt] = useState<InstallEvent | null>(null);
  const [hidden, setHidden] = useState(true);
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);

  useEffect(() => {
    let dismissed = false;
    try { dismissed = localStorage.getItem(KEY) === "1"; } catch { /* ignore */ }
    setHidden(dismissed || standalone());
    const on = (e: Event) => { e.preventDefault(); setEvt(e as InstallEvent); };
    window.addEventListener("beforeinstallprompt", on);
    const done = () => setHidden(true);
    window.addEventListener("appinstalled", done);
    return () => {
      window.removeEventListener("beforeinstallprompt", on);
      window.removeEventListener("appinstalled", done);
    };
  }, []);

  if (hidden || (!evt && !ios)) return null;

  const close = () => {
    try { localStorage.setItem(KEY, "1"); } catch { /* ignore */ }
    setHidden(true);
  };

  return (
    <div className="install" role="note" style={{ color: dark ? "#fff" : "var(--ink)" }}>
      {evt ? (
        <button className="btn ghost" type="button" onClick={() => void evt.prompt().then(close)}>Install this as an app</button>
      ) : (
        <p>To keep this on your phone: tap the Share button, then <strong>Add to Home Screen</strong>.</p>
      )}
      <button className="lnk" type="button" onClick={close} style={{ color: "inherit" }}>Not now</button>
    </div>
  );
}
