"use server";

import { redirect } from "next/navigation";
import { supabaseSession } from "@/lib/supabase-session";

export type LoginState = { error: string | null };

export async function logIn(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Please enter your email and password." };

  const supabase = await supabaseSession();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    // Same message whether the email or the password is wrong, so it doesn't reveal who has an account.
    return { error: "Wrong email or password." };
  }
  redirect("/staff");
}

export async function logOut() {
  const supabase = await supabaseSession();
  await supabase.auth.signOut();
  redirect("/staff/login");
}
