/**
 * Self-service password reset. On since FEAT-12 (plan 68b): `/forgot-password` resets a forgotten password with
 * a recovery code (`RecoveryResetView`), and the "Forgot password?" and "reset your password" links show on log
 * in. FEAT-02 (plan 69b) adds reset by email link: when the BE reports `emailEnabled`, `/forgot-password` shows
 * the tabs "Email me a link" (R2's `ForgotPasswordView`) and "Use a recovery code".
 */
export const PASSWORD_RESET_ENABLED: boolean = true;

/** The Terms and Privacy links for the signup small print (plan 54 §0.3). LEGAL-01: on since Rence approved the pages (Dec 24). */
export const LEGAL_LINKS: { terms: string; privacy: string } | null = { terms: "/terms", privacy: "/privacy" };
