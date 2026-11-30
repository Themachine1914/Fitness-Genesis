/** Paths the auth proxy must never redirect — iOS fetches icons without a session. */
export function isPublicAsset(pathname: string): boolean {
  if (pathname === "/login") return true;
  if (pathname === "/manifest.webmanifest" || pathname === "/manifest.json") return true;
  if (
    pathname === "/favicon.ico" ||
    pathname === "/favicon-32.png" ||
    pathname === "/icon.png" ||
    pathname === "/apple-icon.png" ||
    pathname === "/apple-touch-icon.png" ||
    pathname === "/apple-touch-icon-precomposed.png"
  ) {
    return true;
  }
  if (
    pathname.startsWith("/icon") ||
    pathname.startsWith("/apple-icon") ||
    pathname.startsWith("/apple-touch-icon") ||
    pathname.startsWith("/favicon")
  ) {
    return true;
  }
  return /\.(?:png|ico|webmanifest|svg)$/i.test(pathname);
}
