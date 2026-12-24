export function safeRedirect(path: string | null | undefined): string {
  if (
    !path ||
    !path.startsWith('/') ||
    path.startsWith('//') ||
    path.startsWith('/\\')
  ) {
    return '/dashboard';
  }
  return path;
}
