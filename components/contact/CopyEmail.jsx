"use client";

import { useState } from "react";

// The address as text you can read, with a button that copies it (or opens the mail client if the clipboard is blocked).
export default function CopyEmail({ email }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      window.location.href = `mailto:${email}`; // clipboard blocked (insecure context / permissions)
    }
  };

  return (
    <span className="copy-email">
      <a href={`mailto:${email}`}>{email}</a>
      <button type="button" onClick={copy} aria-label={`Copy ${email}`}>
        <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
      </button>
    </span>
  );
}
