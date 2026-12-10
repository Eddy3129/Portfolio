"use client";

import { useState, useSyncExternalStore, ViewTransition } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ListIcon, XIcon, SpeakerHighIcon, SpeakerSlashIcon } from "../PhosphorIcons";
import { SFX } from "@/lib/sfx";

// Each page is a room in the building; the label says which.
const NAV_LINKS = [
  { name: "Experience", room: "Cinema", href: "/experience", colorClass: "text-[var(--lamp)]" },
  { name: "Projects", room: "Museum", href: "/projects", colorClass: "text-[var(--lamp)]" },
  { name: "About", room: "Studio", href: "/about", colorClass: "text-[var(--lamp)]" },
  { name: "Contact", room: "Front desk", href: "/contact", colorClass: "text-[var(--lamp)]" },
];

const onSfx = (fn) => {
  document.addEventListener("sfx", fn);
  return () => document.removeEventListener("sfx", fn);
};

function SoundToggle() {
  const on = useSyncExternalStore(onSfx, () => SFX.on, () => true);
  return (
    <button
      type="button"
      className="nav-sound"
      aria-pressed={on}
      aria-label={on ? "Turn sound off" : "Turn sound on"}
      onClick={() => SFX.setOn(!SFX.on)}
    >
      {on ? <SpeakerHighIcon size={15} weight="duotone" aria-hidden="true" /> : <SpeakerSlashIcon size={15} aria-hidden="true" />}
      <span>{on ? "Sound on" : "Sound off"}</span>
      {/* a level meter that breathes while the room is playing */}
      <span className="nav-sound-meter" aria-hidden="true"><i /><i /><i /></span>
    </button>
  );
}

export default function Navbar() {
  const pathname = usePathname();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const getNavStyle = () => "from-black/70 to-transparent border-white/5";

  const getLinkStyle = (path, colorClass) => {
    const isActive = pathname === path;
    return isActive
      ? `${colorClass} font-bold shadow-[0_0_10px_rgba(255,255,255,0.1)]`
      : "hover:text-white transition-colors";
  };

  const getLogoColor = () => "text-[var(--lamp)]";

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
                <span className="nav-room">{link.room}</span>
                {link.name}
                {pathname === link.href && (
                  <ViewTransition name="nav-indicator">
                    <span className="absolute -bottom-1 left-0 h-px w-full bg-current" />
                  </ViewTransition>
                )}
              </Link>
            ))}
          </div>

          <div className="hidden md:block"><SoundToggle /></div>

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
        </div>
      )}
    </nav>
  );
}
