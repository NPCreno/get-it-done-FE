/**
 * FEAT-01 phase 1: self-service password reset. Off until FEAT-02 (the reset email through Brevo) works.
 * While it is off, the "Forgot password?" link, the "reset your password" link in the login alert and the
 * `/forgot-password` page are unreachable (the page redirects to `/login`). R2 built the page as board 06
 * draws it; `/dev/auth?page=forgot` shows it in development.
 */
export const PASSWORD_RESET_ENABLED: boolean = false;

/** The Terms and Privacy links for the signup small print; null until real pages exist (plan 54 §0.3). */
export const LEGAL_LINKS: { terms: string; privacy: string } | null = null;
