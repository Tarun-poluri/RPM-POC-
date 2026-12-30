/** A `?redirect=` value, if it is a page inside `root`. Anything that could leave the app is dropped. */
export function safeRedirect(value: string | null, root: string): string | null {
  if (!value || !value.startsWith(`${root}/`)) {
    return null;
  }
  return value.includes("//") || value.includes("\\") || value.includes("..") ? null : value;
}
