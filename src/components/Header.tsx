
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Menu, X } from 'lucide-react';
import { Logo } from './Logo';

export function Header() {
  const [open, setOpen] = useState(false);

  const links = [
    ['Find Workers', '/workers'],
    ['Find Jobs', '/jobs'],
    ['For Businesses', '/register?role=employer'],
    ['How It Works', '/how-it-works'],
    ['About Us', '/about'],
  ];

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200/70 bg-white/95 backdrop-blur">
      <div className="container-shell flex h-[76px] items-center justify-between">
        {/* Logo */}
        <Logo />

        {/* Desktop Navigation */}
        <nav className="hidden items-center gap-7 lg:flex">
          {links.map(([label, href]) => (
            <Link
              key={href}
              to={href}
              className="text-sm font-semibold text-muted transition hover:text-navy"
            >
              {label}
            </Link>
          ))}
        </nav>

        {/* Desktop Authentication Buttons */}
        <div className="hidden items-center gap-3 sm:flex">
          <Link
            to="/login"
            className="px-3 py-2 text-sm font-bold text-navy"
          >
            Log in
          </Link>

          <Link
            to="/register"
            className="btn-primary px-4 py-2.5 text-sm"
          >
            Get started
            <ArrowRight size={16} />
          </Link>
        </div>

        {/* Mobile Menu Button */}
        <button
          type="button"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="rounded-lg p-2 text-navy sm:hidden"
        >
          {open ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>

      {/* Mobile Navigation */}
      {open && (
        <div className="border-t border-slate-100 bg-white px-5 py-4 sm:hidden">
          {links.map(([label, href]) => (
            <Link
              onClick={() => setOpen(false)}
              key={href}
              to={href}
              className="block border-b border-slate-100 py-3 text-sm font-semibold text-navy"
            >
              {label}
            </Link>
          ))}

          <Link
            onClick={() => setOpen(false)}
            to="/login"
            className="mt-3 block py-3 text-sm font-bold text-navy"
          >
            Log in
          </Link>

          <Link
            onClick={() => setOpen(false)}
            to="/register"
            className="btn-primary w-full"
          >
            Get started
            <ArrowRight size={16} />
          </Link>
        </div>
      )}
    </header>
  );
}
