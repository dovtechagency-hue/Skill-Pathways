import { Outlet } from "react-router-dom";
import { SubmissionProvider } from "./SubmissionContext";

export function SubmissionLayout() {
  return (
    <SubmissionProvider>
      <Outlet />
    </SubmissionProvider>
  );
}
