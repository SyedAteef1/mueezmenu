import { adminPassword, usingDevPassword } from "@/lib/auth";
import LoginForm from "./LoginForm";
import "../admin.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin login", robots: { index: false } };

export default function LoginPage() {
  return <LoginForm configured={!!adminPassword()} devHint={usingDevPassword()} />;
}
