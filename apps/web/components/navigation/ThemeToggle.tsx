"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";

export function ThemeToggle({ initialTheme }: { initialTheme: "dark" | "light" }) {
  const [theme, setTheme] = useState(initialTheme);
  const isHome = usePathname() === "/";
  const nextTheme = theme === "dark" ? "light" : "dark";
  const label = `Switch to ${nextTheme} mode`;

  function toggleTheme() {
    document.documentElement.dataset.theme = nextTheme;
    setTheme(nextTheme);
    document.cookie = `theme=${nextTheme}; Path=/; Max-Age=31536000; SameSite=Lax`;
  }

  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={toggleTheme}
      className={`fixed top-4 right-4 z-[90] grid size-10 cursor-pointer place-items-center rounded-full text-foreground transition-colors hover:bg-foreground/10 focus-visible:outline-2 focus-visible:outline-offset-2 md:top-8 ${isHome ? "md:right-8" : "md:right-20"}`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="size-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {theme === "dark" ? (
          <>
            <circle cx="12" cy="12" r="4.5" />
            <path d="M12 1v2.5M12 20.5V23M1 12h2.5M20.5 12H23M4.2 4.2 6 6m12 12 1.8 1.8M4.2 19.8 6 18M18 6l1.8-1.8" />
          </>
        ) : (
          <path d="M20.8 14.2A9.2 9.2 0 0 1 9.8 3.2a9.2 9.2 0 1 0 11 11Z" />
        )}
      </svg>
    </button>
  );
}
