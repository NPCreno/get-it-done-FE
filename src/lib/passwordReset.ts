/**
 * Self-service password reset. On since FEAT-12 (plan 68b): `/forgot-password` resets a forgotten password with
 * a recovery code (`RecoveryResetView`), and the "Forgot password?" and "reset your password" links show on log
 * in. FEAT-02 (the reset email through Brevo) will add R2's email form (`ForgotPasswordView`, kept unused).
 */
export const PASSWORD_RESET_ENABLED: boolean = true;

/** The Terms and Privacy links for the signup small print; null until real pages exist (plan 54 §0.3). */
export const LEGAL_LINKS: { terms: string; privacy: string } | null = null;
