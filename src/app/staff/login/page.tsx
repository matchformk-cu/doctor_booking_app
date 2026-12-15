import type { Metadata } from "next";
import LoginForm from "./LoginForm";

export const metadata: Metadata = {
  title: "Staff login",
  robots: { index: false, follow: false },
};

export default function StaffLoginPage() {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 py-6">
      <h1 className="text-3xl font-bold text-slate-900">Staff login</h1>
      <p className="mt-2 text-lg text-slate-700">Sign in to see today&apos;s queue.</p>
      <LoginForm />
    </main>
  );
}
