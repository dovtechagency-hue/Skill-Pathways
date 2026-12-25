import { Navigate, Route, Routes } from "react-router-dom";
import { RequireAdmin, RequireAuth } from "../features/auth/guards";
import { SignIn } from "../features/auth/SignIn";
import { Welcome } from "../features/auth/Welcome";
import { Done } from "../features/questionnaire/Done";
import { Journey, PlanRedirect } from "../features/questionnaire/Journey";
import { Review } from "../features/questionnaire/Review";
import { SubmissionLayout } from "../features/questionnaire/SubmissionLayout";
import { GuideChapterPage, GuideIndex } from "../features/guide/Guide";
import { AdminGuide } from "../features/admin/AdminGuide";
import { AdminDashboard } from "../features/admin/AdminDashboard";
import { AdminSubmission } from "../features/admin/AdminSubmission";

export function App() {
  return (
    <Routes>
      <Route path="/" element={<Welcome />} />
      <Route path="/signin" element={<SignIn />} />
      <Route element={<RequireAuth />}>
        <Route element={<SubmissionLayout />}>
          <Route path="/guide" element={<GuideIndex />} />
        <Route path="/guide/:slug" element={<GuideChapterPage />} />
        <Route path="/plan" element={<PlanRedirect />} />
          <Route path="/plan/:part" element={<Journey />} />
          <Route path="/review" element={<Review />} />
          <Route path="/done" element={<Done />} />
        </Route>
        <Route element={<RequireAdmin />}>
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/admin/guide" element={<AdminGuide />} />
          <Route path="/admin/:id" element={<AdminSubmission />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
