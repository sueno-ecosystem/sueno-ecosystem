export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { assertAdminStripeKey } = await import("@/lib/stripe");
    assertAdminStripeKey();
  }
}
