"use client";

import { useState } from "react";
import Link from "next/link";
import { usePath } from "@/lib/usePath";
import { ListIcon, SpeakerHighIcon, SpeakerSlashIcon, XIcon } from "../PhosphorIcons";
import { ROOMS } from "@/lib/centre/world";
import { setCentre } from "@/lib/centre/store";
import { SFX } from "@/lib/sfx";
import { useSound } from "@/lib/settings";
import Settings from "./Settings";

// Each page is a room in the building, in the order you are shown round it: reception, then where the guide leads.
const PLAN = ["desk", "museum", "cinema", "studio"].map((k) => ({ k, ...ROOMS[k] }));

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

// sound, one press away on every page (WCAG 1.4.2); its volume is in the settings
function SoundToggle() {
  const on = useSound();
  return (
    <button type="button" className="nav-icon" aria-label="Sound" aria-pressed={on} title={on ? "Sound on" : "Sound off"} onClick={() => SFX.setOn(!SFX.on)}>
      {on ? <SpeakerHighIcon size={22} /> : <SpeakerSlashIcon size={22} />}
    </button>
  );
}

// the site comes in two: this one, and the plain pages it grew out of (the master branch, deployed by itself). The switch
// goes to the same page of the other
const SLEEK = process.env.NEXT_PUBLIC_SLEEK_URL ?? "https://eddylim.vercel.app";
function Version({ pathname }) {
  return (
    <div className="ver" role="group" aria-label="Version of this site">
      <a href={SLEEK + pathname}>Sleek</a>
      <span aria-current="true">Immersive <small>New</small></span>
    </div>
  );
}

export default function Navbar() {
  const pathname = usePath();
  const [open, setOpen] = useState(false);
  return (
    <nav className="nav" aria-label="Rooms">
      <div className="nav-in">
        <Link href="/" className="nav-logo" onClick={() => setOpen(false)}><span>Eddy</span> Lim</Link>
        <Plan pathname={pathname} className="plan" />
        <div className="nav-end">
          <Version pathname={pathname} />
          <SoundToggle />
          <Settings />
          <button type="button" className="nav-icon nav-menu" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? <XIcon size={24} /> : <ListIcon size={24} />}
          </button>
        </div>
      </div>
      {open && (
        <div className="nav-drop">
          <Plan pathname={pathname} className="plan-phone" onGo={() => setOpen(false)} />
          <div className="nav-foot"><span>Version</span><Version pathname={pathname} /></div>
        </div>
      )}
    </nav>
  );
}
