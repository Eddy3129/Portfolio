"use client";

// The contact page is the front desk: the room is in the 3D world behind, and this is its HTML. At first a printed
// label (the address, the links, and the invitation to sit down); seated, the letter form. The form is the source
// of truth: every keystroke is mirrored to the store, and the typewriter's sheet, carriage and typebars follow it.
// Posting keeps the Web3Forms submission (access key, hCaptcha, honeypot) exactly as before.
import { Fragment, useEffect, useRef, useState } from "react";
import HCaptcha from "@hcaptcha/react-hcaptcha";
import { setCentre, useCentre } from "@/lib/centre/store";
import { SFX } from "@/lib/sfx";
import CopyEmail from "./CopyEmail";

const EMAIL = "eddylim095@protonmail.com";
const LINKS = [
  { name: "GitHub", href: "https://github.com/Eddy3129", handle: "Eddy3129" },
  { name: "LinkedIn", href: "https://www.linkedin.com/in/eddy-limfy/", handle: "eddy-limfy" },
];
const ACCESS_KEY = "2547556b-b432-436a-abbb-5df814268c6c";
const SITE_KEY = "50b2fe65-b00b-4b9e-ad62-3ba471098be2";
const BLANK = { message: "", name: "", email: "" };

export default function FrontDesk() {
  const mode = useCentre((s) => s.desk);
  const [letter, setLetter] = useState(BLANK);
  const [field, setField] = useState("message");
  const [token, setToken] = useState(null);
  const [error, setError] = useState("");
  const sitButton = useRef(null);
  const messageBox = useRef(null);
  const wasSeated = useRef(false);

  // arrive in the room; leaving the page stands the visitor up
  useEffect(() => {
    setCentre({ desk: "lobby" });
    return () => setCentre({ desk: "lobby", letter: null });
  }, []);
  // the typewriter mirrors the form
  useEffect(() => {
    setCentre({ letter: { ...letter, field } });
  }, [letter, field]);
  // seated: the cursor goes to the letter; standing up: back to the button that sat you down
  useEffect(() => {
    if (mode === "typing") messageBox.current?.focus({ preventScroll: true });
    if (mode === "lobby" && wasSeated.current) sitButton.current?.focus();
    wasSeated.current = mode !== "lobby";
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
  const edit = (e) => setLetter((l) => ({ ...l, [e.target.name]: e.target.value }));
  const fieldProps = (name) => ({ id: `letter-${name}`, name, value: letter[name], onChange: edit, onFocus: () => setField(name), required: true });

  const submit = async (e) => {
    e.preventDefault();
    if (!token) {
      setError("Please complete the captcha verification.");
      return;
    }
    const object = Object.fromEntries(new FormData(e.currentTarget));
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
        body: JSON.stringify({ access_key: ACCESS_KEY, ...object, "h-captcha-response": token }),
      });
      const result = await response.json();
      if (!result.success) throw new Error(result.message || "Transmission Failed");
      setCentre({ desk: "posted" });
    } catch (err) {
      console.error("Error submitting form:", err);
      setError(err instanceof TypeError ? "Connection interrupted. Please try again." : err.message);
      setToken(null);
      setCentre({ desk: "typing" });
    }
  };
  // after posting: a fresh sheet, at the typewriter or back in the room
  const fresh = (desk) => {
    SFX.play("tick");
    setLetter(BLANK);
    setField("message");
    setToken(null);
    setCentre({ desk });
  };

  return (
    <section className="desk" aria-label="The front desk: write Eddy a letter">
      {mode === "lobby" && (
        <article className="hall-label desk-label">
          <div className="hall-label-sheet">
            <p className="hall-label-no">The Eddy Lim Centre · Front desk</p>
            <h1 className="hall-label-title">Write me a letter</h1>
            <p className="hall-label-sub">Sit at the typewriter; it goes straight to my inbox.</p>
            <p className="hall-label-lede">I’m open to new roles, collaborative projects, and connecting with inspiring people. If you’re working on something interesting, write.</p>
            <dl className="hall-label-facts">
              <dt>Email</dt>
              <dd><CopyEmail email={EMAIL} /></dd>
              {LINKS.map((l) => (
                <Fragment key={l.name}>
                  <dt>{l.name}</dt>
                  <dd><a href={l.href} target="_blank" rel="noopener noreferrer">{l.handle} ↗</a></dd>
                </Fragment>
              ))}
            </dl>
            <button ref={sitButton} type="button" className="desk-cta" onClick={sit}>
              Sit at the typewriter <span aria-hidden="true">→</span>
            </button>
            <p className="hall-label-credit">Or click the typewriter on the table</p>
          </div>
        </article>
      )}

      {mode === "typing" && (
        <form className="hall-label desk-form" onSubmit={submit} aria-labelledby="desk-form-title">
          <div className="hall-label-sheet">
            <div className="desk-form-head">
              <h1 id="desk-form-title" className="hall-label-no">At the typewriter</h1>
              <button type="button" className="desk-stand" onClick={standUp}>Stand up <kbd>Esc</kbd></button>
            </div>
            <input type="checkbox" name="botcheck" className="hidden" style={{ display: "none" }} tabIndex={-1} aria-hidden="true" />
            <label className="desk-field" htmlFor="letter-message">
              <span>Your letter</span>
              <span className="desk-salute" aria-hidden="true">Dear Eddy,</span>
            </label>
            <textarea ref={messageBox} rows={6} className="desk-input desk-message" maxLength={4000} placeholder="Hi Eddy, …" {...fieldProps("message")} />
            <label className="desk-field" htmlFor="letter-name"><span>Signed</span></label>
            <input type="text" className="desk-input" autoComplete="name" placeholder="Your name" {...fieldProps("name")} />
            <label className="desk-field" htmlFor="letter-email"><span>Reply to</span></label>
            <input type="email" className="desk-input" autoComplete="email" placeholder="you@example.com" {...fieldProps("email")} />
            <div className="desk-captcha">
              <HCaptcha sitekey={SITE_KEY} reCaptchaCompat={false} onVerify={setToken} onExpire={() => setToken(null)} />
            </div>
            {error && <p className="desk-error" role="alert">{error}</p>}
            <button type="submit" className="desk-cta">Post the letter</button>
          </div>
        </form>
      )}

      {(mode === "posting" || mode === "posted") && (
        <article className="hall-label desk-label desk-done" aria-live="polite">
          <div className="hall-label-sheet">
            <p className="hall-label-no">The Eddy Lim Centre · Post</p>
            {mode === "posting" ? (
              <>
                <h1 className="hall-label-title">Posting…</h1>
                <p className="hall-label-sub">Folding your letter into its envelope.</p>
              </>
            ) : (
              <>
                <h1 className="hall-label-title">Your letter is posted</h1>
                <p className="hall-label-sub">Thank you, {letter.name || "friend"}. It’s in the post tray, and I’ll reply to {letter.email || "you"}.</p>
                <div className="desk-done-actions">
                  <button type="button" className="desk-cta" onClick={() => fresh("typing")}>Write another</button>
                  <button type="button" className="desk-stand" onClick={() => fresh("lobby")}>Stand up</button>
                </div>
              </>
            )}
          </div>
        </article>
      )}
    </section>
  );
}
