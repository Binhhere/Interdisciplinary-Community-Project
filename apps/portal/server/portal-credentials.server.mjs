import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const derive = promisify(scrypt);
const SCRYPT_OPTIONS = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const DUMMY_SALT = randomBytes(16);
const DUMMY_KEY = Buffer.alloc(32);

export function canSetPortalPassword(password) {
  return typeof password === "string" && [...password].length >= 15 && Buffer.byteLength(password) <= 256;
}

export async function createPortalCredential(password) {
  const salt = randomBytes(16);
  const key = await derive(password, salt, 32, SCRYPT_OPTIONS);
  return { version: 1, salt: salt.toString("hex"), key: key.toString("hex") };
}

export async function verifyPortalCredential(password, credential) {
  if (typeof password !== "string" || Buffer.byteLength(password) > 256 || !password) return false;
  const valid = credential?.version === 1 &&
    typeof credential.salt === "string" && /^[a-f0-9]{32}$/.test(credential.salt) &&
    typeof credential.key === "string" && /^[a-f0-9]{64}$/.test(credential.key);
  const salt = valid ? Buffer.from(credential.salt, "hex") : DUMMY_SALT;
  const expected = valid ? Buffer.from(credential.key, "hex") : DUMMY_KEY;
  const actual = await derive(password, salt, 32, SCRYPT_OPTIONS);
  return timingSafeEqual(actual, expected) && valid;
}
