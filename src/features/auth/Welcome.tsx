import { Link, Navigate } from "react-router-dom";
import { Backdrop } from "../../components/Backdrop";
import { InstallHint } from "../../components/InstallHint";
import { useNavyBody } from "../../components/useNavyBody";
import { useAuth } from "./AuthProvider";

export function Welcome() {
  useNavyBody();
  const { loading, user, isAdmin } = useAuth();

  // People who are already signed in go straight to their saved work.
  if (!loading && user) return <Navigate to={isAdmin ? "/admin" : "/plan"} replace />;
  if (loading) return <main className="screen" aria-busy="true" />;

  return (
    <main className="screen hero has-globe">
      <Backdrop variant="hero" />
      <p className="eyebrow">The Victor Olubodun</p>
      <div className="hero-body">
        <h1>
          My inner world is my <em>greatest project</em>, and I refuse to build on an <em>unstable foundation.</em>
        </h1>
        <p className="pill">Welcome to The Inner World Project.</p>
        <Link className="btn" to="/signin">Begin</Link>
        <p className="note">By invitation only. You will sign in with the email I invited.</p>
        <InstallHint dark />
      </div>
    </main>
  );
}
