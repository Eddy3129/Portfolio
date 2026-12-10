"use client";

// The contact page is the front desk: the room is in the 3D world behind, and this is its HTML. There is no card
// laid over the room. Standing in it, a title sits over the scene (the address, the links, the invitation to sit
// down). Seated, you type straight onto the paper in the typewriter: the form's fields are still the source of
// truth (real, labelled, focusable inputs, mirrored keystroke by keystroke to the 3D sheet), but they are not drawn;
// what you see is the typed letter, and a slim bar along the bottom says which line you are on and holds the
// controls. Posting keeps the Web3Forms submission (access key, hCaptcha, honeypot) exactly as before; the captcha
// runs invisibly and only shows a challenge if it needs one.
import { useEffect, useRef, useState } from "react";
import HCaptcha from "@hcaptcha/react-hcaptcha";
import { setCentre, useCentre } from "@/lib/centre/store";
import { SFX } from "@/lib/sfx";
import CopyEmail from "./CopyEmail";
import { ArrowRightIcon, ArrowUpRightIcon, ArrowLeftIcon, EnvelopeSimpleIcon, GithubLogoIcon, LinkedinLogoIcon, PenNibIcon, CheckIcon } from "../PhosphorIcons";

const EMAIL = "eddylim095@protonmail.com";
const LINKS = [
  { name: "GitHub", href: "https://github.com/Eddy3129", handle: "Eddy3129", Icon: GithubLogoIcon },
  { name: "LinkedIn", href: "https://www.linkedin.com/in/eddy-limfy/", handle: "eddy-limfy", Icon: LinkedinLogoIcon },
];
const ACCESS_KEY = "2547556b-b432-436a-abbb-5df814268c6c";
const SITE_KEY = "50b2fe65-b00b-4b9e-ad62-3ba471098be2";
const BLANK = { message: "", name: "", email: "" };
// the letter's three lines, in the order they're typed
const FIELDS = [
  { name: "message", label: "Letter", hint: "Type your letter" },
  { name: "name", label: "Signed", hint: "Sign it with your name" },
  { name: "email", label: "Reply to", hint: "Your email, for my reply" },
];
const validEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

export default function FrontDesk() {
  const mode = useCentre((s) => s.desk);
  const [letter, setLetter] = useState(BLANK);
  const [field, setField] = useState("message");
  const [error, setError] = useState("");
  const sitButton = useRef(null);
  const form = useRef(null);
  const captcha = useRef(null);
  const token = useRef(null);
  const wasSeated = useRef(false);
  const focus = (name) => document.getElementById(`letter-${name}`)?.focus({ preventScroll: true });

  // arrive in the room; leaving the page stands the visitor up
  useEffect(() => {
    setCentre({ desk: "lobby" });
    return () => setCentre({ desk: "lobby", letter: null });
  }, []);
  // the typewriter mirrors the form
  useEffect(() => {
    setCentre({ letter: { ...letter, field } });
  }, [letter, field]);
  // seated: the keys go to the letter; standing up: back to the button that sat you down
  useEffect(() => {
    if (mode === "typing") focus(field);
    if (mode === "lobby" && wasSeated.current) sitButton.current?.focus();
    wasSeated.current = mode !== "lobby";
    // only on sitting down or standing up, not on every change of line
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);
  // Esc stands up from the typewriter
  useEffect(() => {
    if (mode !== "typing") return;
    const onKey = (e) => e.key === "Escape" && !e.defaultPrevented && setCentre({ desk: "lobby" });
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [mode]);

  const sit = () => {
    SFX.play("tick");
    setError("");
    setCentre({ desk: "typing" });
  };
  const standUp = () => {
    SFX.play("tick");
    setCentre({ desk: "lobby" });
  };
  const edit = (e) => {
    setError("");
    setLetter((l) => ({ ...l, [e.target.name]: e.target.value }));
  };
  // in the one-line fields Return goes on to the next line of the letter, and from the last one posts it
  const onEnter = (name) => (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    if (name === "name") focus("email");
    else form.current?.requestSubmit();
  };
  const fieldProps = (name) => ({ id: `letter-${name}`, name, value: letter[name], onChange: edit, onFocus: () => setField(name) });

  const send = async () => {
    const object = Object.fromEntries(new FormData(form.current));
    delete object["h-captcha-response"];
    delete object["g-recaptcha-response"];
    // honeypot
    if (object.botcheck) {
      setError("Spam detected");
      return;
    }
    setError("");
    setCentre({ desk: "posting" });
    try {
      const response = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ access_key: ACCESS_KEY, ...object, "h-captcha-response": token.current }),
      });
      const result = await response.json();
      if (!result.success) throw new Error(result.message || "Transmission Failed");
      setCentre({ desk: "posted" });
    } catch (err) {
      console.error("Error submitting form:", err);
      setError(err instanceof TypeError ? "Connection interrupted. Please try again." : err.message);
      setCentre({ desk: "typing" });
    } finally {
      token.current = null;
      captcha.current?.resetCaptcha();
    }
  };
  const submit = (e) => {
    e.preventDefault();
    // the paper says what's missing: go to that line
    const missing = !letter.message.trim() ? ["message", "Write something first."] : !letter.name.trim() ? ["name", "Sign your letter."] : !validEmail(letter.email) ? ["email", "Add an email I can reply to."] : null;
    if (missing) {
      setError(missing[1]);
      focus(missing[0]);
      return;
    }
    if (token.current) send();
    else captcha.current?.execute(); // it answers in onVerify, which sends
  };
  // after posting: a fresh sheet, at the typewriter or back in the room
  const fresh = (desk) => {
    SFX.play("tick");
    setLetter(BLANK);
    setField("message");
    setCentre({ desk });
  };

  return (
    <section className="desk" aria-label="The front desk: write Eddy a letter">
      {mode === "lobby" && (
        <header className="desk-intro">
          <p className="desk-kicker">The Eddy Lim Centre · Front desk</p>
          <h1 className="desk-title">Write me a letter</h1>
          <p className="desk-lede">Open to new roles, collaborations and interesting problems. Sit at the typewriter: it goes straight to my inbox.</p>
          <button ref={sitButton} type="button" className="desk-cta" onClick={sit}>
            <PenNibIcon className="desk-cta-icon" size={20} weight="duotone" aria-hidden="true" />
            Sit at the typewriter
            <ArrowRightIcon className="desk-cta-go" size={18} weight="bold" aria-hidden="true" />
          </button>
          <ul className="desk-cards" aria-label="Or reach me directly">
            <li><CopyEmail email={EMAIL} /></li>
            {LINKS.map((l) => (
              <li key={l.name}>
                <a href={l.href} target="_blank" rel="noopener noreferrer">
                  <l.Icon size={16} weight="fill" aria-hidden="true" />
                  <span>{l.name}</span> {l.handle}
                  <ArrowUpRightIcon className="desk-out" size={12} weight="bold" aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
        </header>
      )}

      {mode === "typing" && (
        <form ref={form} className="desk-bar" onSubmit={submit} noValidate aria-labelledby="desk-bar-title">
          <h1 id="desk-bar-title" className="sr-only">Your letter to Eddy</h1>
          {/* the real fields: present, labelled and focused, but not drawn; the typing shows on the 3D sheet */}
          <div className="desk-keys">
            <input type="checkbox" name="botcheck" tabIndex={-1} aria-hidden="true" style={{ display: "none" }} />
            <label htmlFor="letter-message">Your letter (it begins “Dear Eddy,”)</label>
            <textarea maxLength={4000} {...fieldProps("message")} />
            <label htmlFor="letter-name">Signed, your name</label>
            <input type="text" autoComplete="name" onKeyDown={onEnter("name")} {...fieldProps("name")} />
            <label htmlFor="letter-email">Reply to, your email</label>
            <input type="email" autoComplete="email" onKeyDown={onEnter("email")} {...fieldProps("email")} />
          </div>
          <HCaptcha
            ref={captcha}
            sitekey={SITE_KEY}
            size="invisible"
            reCaptchaCompat={false}
            onVerify={(t) => {
              token.current = t;
              send();
            }}
            onExpire={() => (token.current = null)}
            onError={() => setError("The captcha couldn’t load. Please try again.")}
          />
          <div className="desk-lines" role="group" aria-label="Line of the letter">
            {FIELDS.map((f) => (
              <button
                key={f.name}
                type="button"
                className="desk-line"
                aria-pressed={field === f.name}
                data-done={letter[f.name].trim() ? "" : undefined}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => focus(f.name)}
              >
                {f.label}
                {letter[f.name].trim() && <CheckIcon className="desk-line-done" size={10} weight="bold" aria-hidden="true" />}
              </button>
            ))}
          </div>
          <p className="desk-hint" role={error ? "alert" : undefined} data-error={error ? "" : undefined}>
            {error || FIELDS.find((f) => f.name === field)?.hint}
            {!error && <span aria-hidden="true"> · it types onto the paper</span>}
          </p>
          <div className="desk-actions">
            <button type="button" className="desk-stand" onMouseDown={(e) => e.preventDefault()} onClick={standUp}>
              <ArrowLeftIcon size={12} weight="bold" aria-hidden="true" /> Stand up <kbd>Esc</kbd>
            </button>
            <button type="submit" className="desk-post"><EnvelopeSimpleIcon size={17} weight="duotone" aria-hidden="true" /> Post the letter</button>
          </div>
        </form>
      )}

      {(mode === "posting" || mode === "posted") && (
        <div className="desk-note" aria-live="polite">
          {mode === "posting" ? (
            <p className="desk-note-title">Folding your letter into its envelope…</p>
          ) : (
            <>
              <p className="desk-note-title">Your letter is posted</p>
              <p className="desk-note-sub">Thank you, {letter.name || "friend"}. I’ll reply to {letter.email || "you"}.</p>
              <div className="desk-note-actions">
                <button type="button" className="desk-post" onClick={() => fresh("typing")}><PenNibIcon size={16} weight="duotone" aria-hidden="true" /> Write another</button>
                <button type="button" className="desk-stand" onClick={() => fresh("lobby")}>Stand up</button>
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}
