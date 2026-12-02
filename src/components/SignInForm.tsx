"use client";

import { useActionState } from "react";
import { signIn, type SignInState } from "@/actions/auth";

const initialState: SignInState = { step: "email", email: "" };

export default function SignInForm() {
  const [state, action, pending] = useActionState(signIn, initialState);
  const errors = state.fieldErrors ?? {};

  if (state.step === "name") {
    return (
      <form action={action} noValidate className="mt-4 space-y-4">
        <p className="text-muted text-sm">Welcome. Add your name to set up your library.</p>
        <input type="hidden" name="step" value="name" />
        <input type="hidden" name="email" value={state.email} />
        {(["firstName", "lastName"] as const).map((field) => (
          <div key={field}>
            <label className="label" htmlFor={field}>
              {field === "firstName" ? "First name" : "Last name"}
            </label>
            <input
              id={field}
              name={field}
              className="field"
              autoComplete={field === "firstName" ? "given-name" : "family-name"}
              aria-invalid={errors[field] ? true : undefined}
              aria-describedby={errors[field] ? `${field}-error` : undefined}
              autoFocus={field === "firstName"}
              required
            />
            {errors[field] && (
              <p id={`${field}-error`} className="error-text">
                {errors[field]}
              </p>
            )}
          </div>
        ))}
        <button type="submit" className="btn btn-primary w-full" disabled={pending}>
          {pending ? "Setting up…" : "Create my library"}
        </button>
      </form>
    );
  }

  return (
    <form action={action} noValidate className="mt-4 space-y-4">
      <div>
        <label className="label" htmlFor="email">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          className="field"
          autoComplete="email"
          inputMode="email"
          defaultValue={state.email}
          placeholder="you@example.com"
          aria-invalid={errors.email ? true : undefined}
          aria-describedby={errors.email ? "email-error" : undefined}
          required
        />
        {errors.email && (
          <p id="email-error" role="alert" className="error-text">
            {errors.email}
          </p>
        )}
      </div>
      <button type="submit" className="btn btn-primary w-full" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
