import { Link } from "react-router-dom";
import { Backdrop } from "../../components/Backdrop";
import { useNavyBody } from "../../components/useNavyBody";
import { useAuth } from "../auth/AuthProvider";
import { PdfButton } from "../pdf/PdfButton";
import { LoadError, Loading } from "./Journey";
import { useSubmission } from "./SubmissionContext";

export function Done() {
  useNavyBody();
  const s = useSubmission();
  const { user, signOut } = useAuth();
  if (s.loading) return <Loading />;
  if (s.error) return <LoadError message={s.error} />;
  const name = (user?.user_metadata?.full_name as string | undefined) ?? "";
  return (
    <main className="screen">
      <Backdrop variant="dim" />
      <h2>Submitted</h2>
      <p style={{ maxWidth: "36ch", margin: "0 0 22px" }}>
        Thank you for taking the time to look inward and plan ahead. Your reflection is ready as a PDF.
      </p>
      <div className="row center">
        <PdfButton name={name || "My plan"} data={s.data} label="Download my PDF" />
        <Link className="btn ghost" to="/review">Review my answers</Link>
      </div>
      <button className="lnk" type="button" style={{ color: "#fff", marginTop: 16 }} onClick={() => void signOut()}>Sign out</button>
    </main>
  );
}
