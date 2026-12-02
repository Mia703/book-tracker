"use client";

import { Trash2 } from "lucide-react";
import { useActionState } from "react";
import { deleteAccount, updateDetails, type DeleteState, type DetailsState } from "@/actions/account";

const NAME_FIELDS = [
  ["firstName", "First name", "given-name"],
  ["lastName", "Last name", "family-name"],
] as const;

export function DetailsForm({ firstName, lastName, email }: { firstName: string; lastName: string; email: string }) {
  const [state, action, pending] = useActionState<DetailsState, FormData>(updateDetails, { status: "idle" });
  const errors = state.fieldErrors ?? {};
  const values = { firstName, lastName };

  return (
    <form action={action} noValidate className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        {NAME_FIELDS.map(([name, label, autoComplete]) => (
          <div key={name}>
            <label className="label" htmlFor={name}>
              {label}
            </label>
            <input
              id={name}
              name={name}
              className="field"
              defaultValue={values[name]}
              autoComplete={autoComplete}
              required
              aria-invalid={errors[name] ? true : undefined}
              aria-describedby={errors[name] ? `${name}-error` : undefined}
            />
            {errors[name] && (
              <p id={`${name}-error`} className="error-text">
                {errors[name]}
              </p>
            )}
          </div>
        ))}
      </div>
      <div>
        <label className="label" htmlFor="account-email">
          Email
        </label>
        <input
          id="account-email"
          className="field bg-panel"
          value={email}
          readOnly
          aria-describedby="account-email-hint"
        />
        <p id="account-email-hint" className="text-muted mt-1 text-xs">
          Only your main and backup emails can sign in. Change them with the ALLOWED_EMAILS setting in Vercel.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? "Saving…" : "Save changes"}
        </button>
        <p role="status" className={state.status === "error" ? "text-danger text-sm" : "text-success text-sm"}>
          {state.message}
        </p>
      </div>
    </form>
  );
}

export function DeleteAccountForm({ email }: { email: string }) {
  const [state, action, pending] = useActionState<DeleteState, FormData>(deleteAccount, {});

  return (
    <form action={action} noValidate className="mt-3 space-y-2">
      <div>
        <label className="label" htmlFor="confirmEmail">
          Type {email} to confirm
        </label>
        <input
          id="confirmEmail"
          name="confirmEmail"
          type="email"
          className="field"
          autoComplete="off"
          spellCheck={false}
          placeholder={email}
          aria-invalid={state.error ? true : undefined}
          aria-describedby={state.error ? "confirmEmail-error" : undefined}
        />
        {state.error && (
          <p id="confirmEmail-error" role="alert" className="error-text">
            {state.error}
          </p>
        )}
      </div>
      <button type="submit" className="btn btn-danger" disabled={pending}>
        <Trash2 aria-hidden size={16} /> {pending ? "Deleting…" : "Delete my account"}
      </button>
    </form>
  );
}
