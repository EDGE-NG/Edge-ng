/**
 * Mask an email address to format: h***@example.com (matching Figma screen 2).
 */
export function maskEmail(email: string): string {
  if (!email || !email.includes("@")) return "your email";
  const [local, domain] = email.split("@");
  if (!local || !domain) return email;
  const first = local.charAt(0);
  return `${first}***@${domain}`;
}

/**
 * Ensure destination path is a safe relative path to prevent open redirects.
 * Only allows same-site paths starting with "/" and not "//" or "/\".
 */
export function getSafeDestination(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) {
    return "/checklist";
  }
  return raw;
}
