import { describe, expect, it, vi } from "vitest";
import { recoverPassword } from "./password-recovery";

describe("password recovery", () => {
  it("verifies a recovery token before updating the password without current_password", async () => {
    const auth = { verifyOtp: vi.fn().mockResolvedValue({ error: null }), updateUser: vi.fn().mockResolvedValue({ error: null }) };
    await recoverPassword(auth, "test-token", "new-test-password", { current: false });
    expect(auth.verifyOtp).toHaveBeenCalledWith({ token_hash: "test-token", type: "recovery" });
    expect(auth.updateUser).toHaveBeenCalledWith({ password: "new-test-password" });
    expect(auth.verifyOtp.mock.invocationCallOrder[0]).toBeLessThan(auth.updateUser.mock.invocationCallOrder[0]!);
  });
  it("never changes the password for an expired token or a missing recovery link", async () => {
    const auth = { verifyOtp: vi.fn().mockResolvedValue({ error: { message: "expired" } }), updateUser: vi.fn() };
    await expect(recoverPassword(auth, "expired-token", "test-password", { current: false })).rejects.toThrow("expired");
    await expect(recoverPassword(auth, undefined, "test-password", { current: false })).rejects.toThrow("valid password reset link");
    expect(auth.updateUser).not.toHaveBeenCalled();
  });
  it("allows retrying a rejected password without consuming the token twice", async () => {
    const auth = { verifyOtp: vi.fn().mockResolvedValue({ error: null }), updateUser: vi.fn().mockResolvedValueOnce({ error: { message: "Password rejected" } }).mockResolvedValueOnce({ error: null }) };
    const verified = { current: false };
    await expect(recoverPassword(auth, "test-token", "rejected-password", verified)).rejects.toThrow("Password rejected");
    await recoverPassword(auth, "test-token", "accepted-password", verified);
    expect(auth.verifyOtp).toHaveBeenCalledTimes(1);
    expect(auth.updateUser).toHaveBeenCalledTimes(2);
  });
});