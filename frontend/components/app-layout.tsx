"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useEffect, Suspense } from "react";

function SearchBar() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [search, setSearch] = useState(searchParams.get("q") || "");

  useEffect(() => {
    setSearch(searchParams.get("q") || "");
  }, [searchParams]);

  const handleSearch = (val: string) => {
    setSearch(val);
    const params = new URLSearchParams(window.location.search);
    if (val) {
      params.set("q", val);
    } else {
      params.delete("q");
    }
    router.replace(`${window.location.pathname}?${params.toString()}`);
  };

  return (
    <div className="relative mb-6">
      <svg className="absolute top-3.5 left-4 h-4 w-4 text-ink/30" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
      </svg>
      <input
        type="text"
        value={search}
        onChange={(e) => handleSearch(e.target.value)}
        placeholder="Search order runs..."
        className="w-full rounded-2xl border border-black/5 bg-canvas py-3 pr-4 pl-11 text-xs text-ink outline-none transition placeholder:text-ink/30 focus:border-clay/50 focus:bg-white"
      />
    </div>
  );
}

export function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [backendStatus, setBackendStatus] = useState<"connecting" | "online" | "offline">("connecting");
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const saved = localStorage.getItem("theme") as "light" | "dark" | null;
    const systemDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const initial = saved || (systemDark ? "dark" : "light");
    setTheme(initial);
    if (initial === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, []);

  const toggleTheme = () => {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    localStorage.setItem("theme", next);
    if (next === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  };

  useEffect(() => {
    async function checkHealth() {
      try {
        const res = await fetch("/backend-api/health");
        if (res.ok) {
          setBackendStatus("online");
        } else {
          setBackendStatus("offline");
        }
      } catch {
        setBackendStatus("offline");
      }
    }
    void checkHealth();
  }, []);

  const navItems = [
    {
      name: "Dashboard",
      href: "/",
      icon: (
        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v4a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v4a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v4a2 2 0 01-2 2H6a2 2 0 01-2-2v-4zM14 16a2 2 0 012-2h2a2 2 0 012 2v4a2 2 0 01-2 2h-2a2 2 0 01-2-2v-4z" />
        </svg>
      ),
    },
    {
      name: "Active Workflows",
      href: "/active",
      icon: (
        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
        </svg>
      ),
    },
    {
      name: "History Log",
      href: "/history",
      icon: (
        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
    },
    {
      name: "Temporal Admin",
      href: "http://localhost:8080",
      external: true,
      icon: (
        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
        </svg>
      ),
    },
  ];

  return (
    <div className="flex min-h-screen bg-canvas text-ink font-[var(--font-body)]">
      {/* Mobile Menu Bar */}
      <header className="fixed top-0 left-0 right-0 z-40 flex h-16 items-center justify-between border-b border-black/5 bg-white/90 px-6 backdrop-blur-md lg:hidden">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-clay text-white shadow-md shadow-clay/20">
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 11c0 3.517-1.009 6.799-2.753 9.571m-3.44-2.04l.054-.09A13.916 13.916 0 009 11.5V10a5 5 0 00-5-5H3m14 9.085a13.931 13.931 0 01-3 3.558m0 0a15.849 15.849 0 01-4.243-2.765m4.243 2.765L15 21a2 2 0 002-2v-3.582M7 21a2 2 0 002-2v-3.582m0 0a15.85 15.85 0 008.243-2.765M15 11.5a4.5 4.5 0 00-9 0v.5H3m14 0V11a5 5 0 00-5-5h-1" />
            </svg>
          </div>
          <span className="font-[var(--font-heading)] text-lg font-bold tracking-tight text-ink">OrbitFlow</span>
        </div>
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="rounded-xl border border-black/5 bg-white p-2 text-ink/75 hover:bg-black/5"
        >
          {mobileMenuOpen ? (
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          ) : (
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          )}
        </button>
      </header>

      {/* Sidebar - Desktop & Mobile Drawer */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 flex w-72 flex-col border-r border-black/5 bg-white p-6 shadow-xl transition-transform duration-300 lg:sticky lg:h-screen lg:shadow-none ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        {/* Logo / Header */}
        <div className="flex items-center gap-3 pb-8">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-clay text-white shadow-md shadow-clay/20">
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 11c0 3.517-1.009 6.799-2.753 9.571m-3.44-2.04l.054-.09A13.916 13.916 0 009 11.5V10a5 5 0 00-5-5H3m14 9.085a13.931 13.931 0 01-3 3.558m0 0a15.849 15.849 0 01-4.243-2.765m4.243 2.765L15 21a2 2 0 002-2v-3.582M7 21a2 2 0 002-2v-3.582m0 0a15.85 15.85 0 008.243-2.765M15 11.5a4.5 4.5 0 00-9 0v.5H3m14 0V11a5 5 0 00-5-5h-1" />
            </svg>
          </div>
          <div>
            <h1 className="font-[var(--font-heading)] text-xl font-bold tracking-tight text-ink">OrbitFlow</h1>
            <p className="text-[10px] uppercase tracking-wider text-ink/40 font-semibold">AI Workflow Supervisor</p>
          </div>
        </div>

        {/* Search */}
        {(pathname === "/active" || pathname === "/history") && (
          <Suspense fallback={<div className="h-10 mb-6 bg-canvas rounded-2xl animate-pulse" />}>
            <SearchBar />
          </Suspense>
        )}

        {/* Navigation */}
        <nav className="flex-1 space-y-1">
          <p className="px-3 mb-2 text-[10px] uppercase tracking-widest text-ink/35 font-bold">Navigation</p>
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            return item.external ? (
              <a
                key={item.name}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3.5 rounded-2xl px-4 py-3.5 text-sm font-medium text-ink/65 transition hover:bg-canvas hover:text-ink"
              >
                <span className="text-ink/40">{item.icon}</span>
                <span>{item.name}</span>
                <svg className="ml-auto h-3 w-3 text-ink/30" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                </svg>
              </a>
            ) : (
              <Link
                key={item.name}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center gap-3.5 rounded-2xl px-4 py-3.5 text-sm font-medium transition ${
                  isActive
                    ? "bg-clay/10 text-clay font-semibold"
                    : "text-ink/65 hover:bg-canvas hover:text-ink"
                }`}
              >
                <span className={isActive ? "text-clay" : "text-ink/40"}>{item.icon}</span>
                <span>{item.name}</span>
              </Link>
            );
          })}
        </nav>

        {/* Footer Info & Connection Status */}
        <div className="mt-auto border-t border-black/5 pt-6">
          <div className="mb-4 flex items-center justify-between rounded-2xl bg-canvas px-4 py-3">
            <span className="text-[11px] font-semibold text-ink/50">Service State</span>
            <div className="flex items-center gap-2">
              <span className={`h-2.5 w-2.5 rounded-full ${
                backendStatus === "online" ? "bg-emerald-500 animate-pulse" :
                backendStatus === "offline" ? "bg-rose-500" : "bg-amber-500 animate-pulse"
              }`} />
              <span className="text-[11px] font-semibold uppercase tracking-wider text-ink/60">
                {backendStatus}
              </span>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-pine text-white font-bold text-sm shadow-md shadow-pine/10">
              OU
            </div>
            <div>
              <p className="text-sm font-semibold text-ink leading-none">Operator User</p>
              <p className="mt-1 text-xs text-ink/40">operator@orbitflow.ai</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Overlay for mobile drawer */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-30 bg-black/20 backdrop-blur-sm lg:hidden"
        />
      )}

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col pt-16 lg:pt-0">
        {/* Dark Mode Toggle */}
        <div className="fixed top-5 right-6 z-50">
          {mounted ? (
            <button
              onClick={toggleTheme}
              className="flex h-10 w-10 items-center justify-center rounded-2xl border border-black/5 bg-white shadow-sm hover:bg-canvas transition text-ink dark:border-white/10 dark:bg-canvas"
              aria-label="Toggle theme"
            >
              {theme === "dark" ? (
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364-6.364l-.707.707M6.343 17.657l-.707.707m0-11.314l.707.707m11.314 11.314l.707.707M12 7a5 5 0 100 10 5 5 0 000-10z" />
                </svg>
              ) : (
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
                </svg>
              )}
            </button>
          ) : (
            <div className="h-10 w-10 rounded-2xl border border-black/5 bg-white/50" />
          )}
        </div>
        {children}
      </div>
    </div>
  );
}
