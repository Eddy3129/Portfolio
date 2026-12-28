"use client";

import { useState, ViewTransition } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ListIcon, XIcon } from "../PhosphorIcons";

const NAV_LINKS = [
  { name: "About", href: "/about", colorClass: "text-neon-green" },
  { name: "Experience", href: "/experience", colorClass: "text-blue-400" },
  { name: "Projects", href: "/projects", colorClass: "text-neon-purple" },
  { name: "Contact", href: "/contact", colorClass: "text-neon-green" },
];

// The site comes in two: this one, and the immersive 3D one, deployed by itself from its own branch. The switch goes to the
// same page of the other; until NEXT_PUBLIC_IMMERSIVE_URL says where that is, there is no switch.
const IMMERSIVE = process.env.NEXT_PUBLIC_IMMERSIVE_URL;

function VersionSwitch({ pathname, className = "" }) {
  if (!IMMERSIVE) return null;
  return (
    <div role="group" aria-label="Version of this site" className={`rounded border border-white/15 p-0.5 font-mono text-xs ${className}`}>
      <span aria-current="true" className="rounded-sm bg-white/10 px-3 py-1.5 text-center text-white">Sleek</span>
      <a href={IMMERSIVE + pathname} className="px-3 py-1.5 text-center text-gray-400 transition-colors hover:text-white">
        Immersive <span className="ml-1 text-[10px] text-neon-green">[New]</span>
      </a>
    </div>
  );
}

export default function Navbar() {
  const pathname = usePathname();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const getNavStyle = () => {
    switch (pathname) {
      case "/about":
      case "/contact":
        return "from-black/90 to-neon-green/10 border-neon-green/20";
      case "/experience":
        return "from-black/90 to-blue-400/10 border-blue-400/20";
      case "/projects":
        return "from-black/90 to-neon-purple/10 border-neon-purple/20";
      default:
        return "from-black/90 to-transparent border-white/5";
    }
  };

  const getLinkStyle = (path, colorClass) => {
    const isActive = pathname === path;
    return isActive
      ? `${colorClass} font-bold shadow-[0_0_10px_rgba(255,255,255,0.1)]`
      : "hover:text-white transition-colors";
  };

  const getLogoColor = () => {
    switch (pathname) {
      case "/about":
      case "/contact":
        return "text-neon-green";
      case "/experience":
        return "text-blue-400";
      case "/projects":
        return "text-purple-400";
      default:
        return "text-neon-green";
    }
  };

  return (
    <nav
      style={{ viewTransitionName: "site-header" }}
      className={`fixed w-full z-50 top-0 backdrop-blur-md border-b bg-linear-to-b transition-all duration-500 ${getNavStyle()}`}
    >
      <div className="max-w-7xl mx-auto px-6">
        <div className="flex items-center justify-between h-20">
          <Link
            href="/"
            className="font-mono text-2xl font-bold text-white tracking-tighter cursor-pointer hover:opacity-80 transition-opacity"
            onClick={() => setIsMobileMenuOpen(false)}
          >
            <span className={getLogoColor()}>Eddy</span>Lim
          </Link>

          {/* Desktop Menu */}
          <div className="hidden md:flex space-x-8 font-mono text-sm text-gray-400">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.name}
                href={link.href}
                className={`relative py-1 ${getLinkStyle(link.href, link.colorClass)}`}
              >
                {link.name}
                {pathname === link.href && (
                  <ViewTransition name="nav-indicator">
                    <span className="absolute -bottom-1 left-0 h-px w-full bg-current" />
                  </ViewTransition>
                )}
              </Link>
            ))}
          </div>
          <VersionSwitch pathname={pathname} className="hidden md:flex" />

          {/* Mobile Menu Button */}
          <button
            className="md:hidden text-white p-2"
            aria-label={isMobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={isMobileMenuOpen}
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          >
            {isMobileMenuOpen ? <XIcon size={24} /> : <ListIcon size={24} />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Overlay */}
      {isMobileMenuOpen && (
        <div className="md:hidden absolute top-20 left-0 w-full bg-black/95 border-b border-white/10 backdrop-blur-xl p-6 flex flex-col gap-6 shadow-2xl">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.name}
              href={link.href}
              className={`font-mono text-lg ${getLinkStyle(
                link.href,
                link.colorClass
              )}`}
              onClick={() => setIsMobileMenuOpen(false)}
            >
              {link.name}
            </Link>
          ))}
          <VersionSwitch pathname={pathname} className="grid grid-cols-2 text-sm" />
        </div>
      )}
    </nav>
  );
}
