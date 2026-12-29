export function readEnv(name, fallback = "") {
  const value = globalThis.Netlify?.env?.get?.(name)?.trim() || process.env[name]?.trim();
  return value || fallback;
}
