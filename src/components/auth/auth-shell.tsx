"use client";

import type { ReactNode } from "react";

type AuthShellProps = {
  eyebrow: string;
  title: string;
  highlight: string;
  description: string;
  wide?: boolean;
  children: ReactNode;
};

export function AuthShell({
  eyebrow,
  title,
  highlight,
  description,
  wide = false,
  children,
}: AuthShellProps) {
  return (
    <section className={`auth-page${wide ? " auth-page--wide" : ""}`}>
      <div className="auth-layout">
        <div className="auth-story">
          <p className="auth-eyebrow"><span aria-hidden="true" />{eyebrow}</p>
          <h2>{title} <span>{highlight}</span></h2>
          <p className="auth-description">{description}</p>
          <div className="auth-note">
            <span className="auth-note-icon" aria-hidden="true">✦</span>
            <span>Good people. Great places. Unforgettable nights.</span>
          </div>
        </div>
        <div className="auth-form-wrap">{children}</div>
      </div>
    </section>
  );
}
