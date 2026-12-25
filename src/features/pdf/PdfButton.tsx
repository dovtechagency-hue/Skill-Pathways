import { useState } from "react";
import { fileSafe } from "../../lib/format";
import type { SubmissionData } from "../../lib/types";

interface Props {
  name: string;
  data: SubmissionData;
  label?: string;
  ghost?: boolean;
}

/** Builds the PDF in the browser on demand. The PDF library loads only when clicked. */
export function PdfButton({ name, data, label = "Download PDF", ghost }: Props) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function make() {
    setBusy(true);
    setErr("");
    try {
      const { pdf } = await import("@react-pdf/renderer");
      const { ReportDocument } = await import("./ReportDocument");
      let blob: Blob;
      try {
        const { registerFonts } = await import("./fonts");
        registerFonts();
        blob = await pdf(<ReportDocument name={name} data={data} customFonts />).toBlob();
      } catch {
        // If the brand fonts fail for any reason, still give the person their PDF.
        blob = await pdf(<ReportDocument name={name} data={data} customFonts={false} />).toBlob();
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `inner-world-2027-${fileSafe(name)}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch {
      setErr("We could not create the PDF. Try again. If it keeps failing, message TVO.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <span>
      <button className={`btn${ghost ? " ghost" : ""}`} type="button" disabled={busy} onClick={() => void make()}>
        {busy ? "Preparing your PDF…" : label}
      </button>
      {err && <span className="err" role="alert" style={{ display: "block", marginTop: 8 }}>{err}</span>}
    </span>
  );
}
