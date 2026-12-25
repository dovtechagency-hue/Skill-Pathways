import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { Backdrop } from "../../components/Backdrop";
import { useGuideAvailable } from "../guide/useGuide";
import type { SaveStatus } from "../../lib/saveQueue";

const LABEL: Record<SaveStatus, string> = {
  idle: "Saved",
  saving: "Saving…",
  saved: "Saved",
  error: "Not saved yet. Retrying…",
  offline: "Offline. Your answers are kept on this device.",
};

export function Bar({ status, wide, right }: { status?: SaveStatus; wide?: boolean; right?: React.ReactNode }) {
  const { signOut, isAdmin } = useAuth();
  const guide = useGuideAvailable();
  return (
    <header className={`bar${wide ? " wide" : ""}`}>
      <Backdrop variant="calm" />
      <Link className="brand" to={isAdmin ? "/admin" : "/plan"}>The Inner World Project</Link>
      <span className="row">
        {status && (
          <span className={`save${status === "error" || status === "offline" ? " bad" : ""}`} aria-live="polite">{LABEL[status]}</span>
        )}
        {guide && !isAdmin && <Link className="lnk" to="/guide">Guide</Link>}
        {right}
        <button className="lnk" type="button" onClick={() => void signOut()}>Sign out</button>
      </span>
    </header>
  );
}
