type RecoveryAuth = {
  verifyOtp: (input: { token_hash: string; type: "recovery" }) => Promise<{ error: { message: string } | null }>;
  updateUser: (input: { password: string }) => Promise<{ error: { message: string } | null }>;
};

// Keep a verified recovery session when a password is rejected, without replaying
// the single-use email token. Never accept an ordinary session as recovery proof.
export async function recoverPassword(
  auth: RecoveryAuth,
  tokenHash: string | undefined,
  password: string,
  verified: { current: boolean },
) {
  if (!verified.current) {
    if (!tokenHash) throw new Error("Open a valid password reset link from your email.");
    const { error } = await auth.verifyOtp({ token_hash: tokenHash, type: "recovery" });
    if (error) throw new Error("This reset link is invalid or has expired. Request a new link from the sign-in page.");
    verified.current = true;
  }
  const { error } = await auth.updateUser({ password });
  if (error) throw new Error(error.message);
}