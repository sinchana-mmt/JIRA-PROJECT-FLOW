import Link from "next/link";
import { Mail, MapPin, Clock } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";

const QUICK_LINKS = [
  { label: "Home", href: "#home" },
  { label: "Features", href: "#features" },
  { label: "Solutions", href: "#solutions" },
  { label: "How It Works", href: "#how-it-works" },
  { label: "About Us", href: "#about" },
] as const;

const ACCOUNT_LINKS = [
  { label: "Login", href: "/login" },
  { label: "Register", href: "/register" },
  { label: "Contact", href: "#contact" },
] as const;

/**
 * Site footer with brand summary, quick navigation, contact details, and copyright.
 */
export function Footer() {
  return (
    <footer
      id="contact"
      className="bg-primary text-muted-foreground/60 scroll-mt-16"
    >
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-12">
          {/* Brand column */}
          <div className="lg:col-span-5">
            <BrandLogo variant="light" href="#home" />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted-foreground/80">
              ProjectFlow helps modern organizations plan projects, assign
              tasks, track employee progress, and deliver work on time from one
              centralized workspace.
            </p>
            <p className="mt-3 text-xs font-medium text-accent">
              Plan Better. Work Smarter. Deliver Faster.
            </p>
          </div>

          {/* Quick Links */}
          <div className="lg:col-span-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
              Quick Links
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              {QUICK_LINKS.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    className="text-muted-foreground/80 transition-colors hover:text-white"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Access / Account */}
          <div className="lg:col-span-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
              Account
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              {ACCOUNT_LINKS.map((link) => (
                <li key={link.label}>
                  {link.href.startsWith("/") ? (
                    <Link
                      href={link.href}
                      className="text-muted-foreground/80 transition-colors hover:text-white"
                    >
                      {link.label}
                    </Link>
                  ) : (
                    <a
                      href={link.href}
                      className="text-muted-foreground/80 transition-colors hover:text-white"
                    >
                      {link.label}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {/* Contact details */}
          <div className="lg:col-span-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
              Contact
            </h3>
            <ul className="mt-4 space-y-3 text-sm text-muted-foreground/80">
              <li className="flex items-start gap-2.5">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                <a
                  href="mailto:support@projectflow.app"
                  className="transition-colors hover:text-white"
                >
                  support@projectflow.app
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                <span>Mon – Fri, 9:00 AM – 6:00 PM</span>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                <span>Remote-First SaaS Workspace</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom copyright bar */}
        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-border pt-8 text-xs text-muted-foreground sm:flex-row">
          <p>&copy; 2026 ProjectFlow. All rights reserved.</p>
          <div className="flex items-center gap-6">
            <a href="#features" className="transition-colors hover:text-muted-foreground/60">
              Features
            </a>
            <a href="#about" className="transition-colors hover:text-muted-foreground/60">
              About Us
            </a>
            <Link href="/login" className="transition-colors hover:text-muted-foreground/60">
              Login
            </Link>
            <Link href="/register" className="transition-colors hover:text-muted-foreground/60">
              Register
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
