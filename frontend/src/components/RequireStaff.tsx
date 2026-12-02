import { Navigate, useLocation } from "react-router-dom";
import { getOsSession } from "../features/os/osSession";

export default function RequireStaff({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const session = getOsSession();
  if (session?.token) return children;

  const path = location.pathname;
  let roleHint = "doctor";
  if (path === "/triage") roleHint = "nurse";
  else if (path === "/lab" || path === "/radiology") roleHint = "lab";
  else if (path === "/pharmacy") roleHint = "pharmacy";
  else if (path === "/reception") roleHint = "reception";
  else if (path === "/care-team") roleHint = "care_team";
  else if (path === "/inventory") roleHint = "inventory";
  else if (path === "/admin" || path === "/command") roleHint = "admin";

  return <Navigate to={`/login?role=${roleHint}`} replace />;
}
