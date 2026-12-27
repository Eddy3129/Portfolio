"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ListIcon, XIcon } from "../PhosphorIcons";
import { ROOMS } from "@/lib/centre/world";
import { setCentre } from "@/lib/centre/store";
import { SFX } from "@/lib/sfx";

// Each page is a room in the building, in the order of its plan: back row, then the street side.
const PLAN = ["cinema", "museum", "studio", "desk"].map((k) => ({ k, ...ROOMS[k] }));

function Plan({ pathname, className, onGo }) {
  const light = (k) => () => setCentre({ hoverRoom: k });
  return (
    <div className={className}>
      {PLAN.map((r) => (
        <Link
          key={r.k}
          href={r.route}
          className="plan-room"
          aria-current={pathname === r.route ? "page" : undefined}
          onPointerEnter={light(r.k)}
          onPointerLeave={light(null)}
          onClick={() => {
            setCentre({ hoverRoom: null });
            onGo?.();
          }}
        >
          <span className="plan-name">{r.name}</span>
          <span className="plan-page">{r.page}</span>
        </Link>
      ))}
    </div>
  );
}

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
      <span aria-hidden="true">{on ? "♪" : "♪̸"}</span> {on ? "Sound on" : "Sound off"}
    </button>
  );
}

export default function Navbar() {
  const pathname = usePathname();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const getNavStyle = () => "from-black/90 to-black/45 border-white/5";

  const getLogoColor = () => "text-[var(--lamp)]";

  return (
    <nav
      style={{ viewTransitionName: "site-header" }}
      className={`fixed w-full z-50 top-0 border-b bg-linear-to-b transition-all duration-500 ${getNavStyle()}`}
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
          <Plan pathname={pathname} className="plan" />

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
          <Plan pathname={pathname} className="plan-phone" onGo={() => setIsMobileMenuOpen(false)} />
          <div><SoundToggle /></div>
        </div>
      )}
    </nav>
  );
}
