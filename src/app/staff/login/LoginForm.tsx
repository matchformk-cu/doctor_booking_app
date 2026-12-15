"use client";

import { useActionState } from "react";
import { logIn, type LoginState } from "../actions";

const initial: LoginState = { error: null };

export default function LoginForm() {
  const [state, action, pending] = useActionState(logIn, initial);

  return (
    <form action={action} className="mt-8 space-y-5">
      <div>
        <label htmlFor="email" className="mb-2 block text-xl font-semibold text-slate-900">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          className="block min-h-14 w-full rounded-xl border-2 border-slate-400 bg-white px-4 text-lg text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-4 focus:ring-blue-200"
        />
      </div>
      <div>
        <label htmlFor="password" className="mb-2 block text-xl font-semibold text-slate-900">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="block min-h-14 w-full rounded-xl border-2 border-slate-400 bg-white px-4 text-lg text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-4 focus:ring-blue-200"
        />
      </div>

      {state.error && (
        <p role="alert" className="rounded-xl bg-red-50 p-4 text-lg font-medium text-red-800">
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="min-h-14 w-full rounded-xl bg-blue-700 px-6 text-xl font-bold text-white active:bg-blue-800 disabled:bg-slate-400"
      >
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
