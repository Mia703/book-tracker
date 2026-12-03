import type { Metadata } from "next";
import { Logo } from "@/components/AppHeader";
import SignInForm from "@/components/SignInForm";
import ThemeToggle from "@/components/ThemeToggle";

export const metadata: Metadata = { title: "Sign In" };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  const { deleted } = await searchParams;
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex justify-end p-4">
        <ThemeToggle />
      </header>
      <main id="main" className="flex flex-1 items-start justify-center px-4 pt-[12vh] pb-16">
        <div className="bg-surface border-line w-full max-w-sm rounded-2xl border p-6 sm:p-8">
          <Logo />
          <h1 className="mt-6 font-serif text-2xl">Sign In to Your Library</h1>
          {deleted && (
            <p role="status" className="bg-panel mt-4 rounded-lg p-3 text-sm">
              Your account and books have been deleted.
            </p>
          )}
          <SignInForm />
        </div>
      </main>
    </div>
  );
}
