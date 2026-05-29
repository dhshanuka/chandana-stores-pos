'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTheme } from './ThemeProvider';
import { Sun, Moon, Store, LayoutDashboard } from 'lucide-react';

export default function Header() {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border/40 bg-background/95 backdrop-blur-md supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto flex h-16 items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6 md:gap-10">
          <Link href="/" className="flex items-center space-x-2 text-primary font-bold text-xl tracking-tight">
            <Store className="h-6 w-6" />
            <span className="bg-gradient-to-r from-primary to-emerald-500 bg-clip-text text-transparent dark:from-primary dark:to-emerald-400">
              Chandana Stores
            </span>
          </Link>
          <nav className="hidden md:flex gap-6">
            <Link
              href="/"
              className={`flex items-center text-sm font-medium transition-colors hover:text-primary ${
                pathname === '/' ? 'text-primary' : 'text-muted-foreground'
              }`}
            >
              Catalog & POS
            </Link>
            <Link
              href="/admin"
              className={`flex items-center text-sm font-medium transition-colors hover:text-primary ${
                pathname.startsWith('/admin') ? 'text-primary' : 'text-muted-foreground'
              }`}
            >
              Admin Dashboard
            </Link>
          </nav>
        </div>

        <div className="flex items-center space-x-4">
          {/* Theme Toggle Button */}
          <button
            onClick={toggleTheme}
            className="rounded-lg p-2 hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
            title="Toggle theme"
          >
            {theme === 'dark' ? <Sun className="h-5 w-5 text-amber-500" /> : <Moon className="h-5 w-5 text-slate-700" />}
          </button>

          {/* Admin Dashboard mobile shortcut */}
          <Link
            href="/admin"
            className="md:hidden rounded-lg p-2 hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
            title="Admin Dashboard"
          >
            <LayoutDashboard className="h-5 w-5" />
          </Link>
        </div>
      </div>

      {/* Mobile nav indicator bar */}
      <div className="md:hidden flex border-t border-border/40 bg-background/50 text-xs justify-around py-2">
        <Link
          href="/"
          className={`flex flex-col items-center gap-1 transition-colors hover:text-primary ${
            pathname === '/' ? 'text-primary' : 'text-muted-foreground'
          }`}
        >
          <Store className="h-4 w-4" />
          <span>Catalog & POS</span>
        </Link>
        <Link
          href="/admin"
          className={`flex flex-col items-center gap-1 transition-colors hover:text-primary ${
            pathname.startsWith('/admin') ? 'text-primary' : 'text-muted-foreground'
          }`}
        >
          <LayoutDashboard className="h-4 w-4" />
          <span>Admin</span>
        </Link>
      </div>
    </header>
  );
}
