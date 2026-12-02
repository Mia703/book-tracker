import Link from "next/link";
import ThemeToggle from "./ThemeToggle";

export function Logo() {
  return (
    <span className="font-serif text-2xl leading-none tracking-tight">
      Shelf<span className="text-accent">.</span>
    </span>
  );
}

/** The top row on every signed-in page: logo on the left, actions on the right. */
export default function AppHeader({ children }: { children?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <Link href="/library" className="mr-auto rounded-md" aria-label="Shelf, go to your library">
        <Logo />
      </Link>
      <ThemeToggle />
      {children}
    </div>
  );
}
