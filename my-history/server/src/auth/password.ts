import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

/**
 * scrypt at N = 2^15, r = 8, p = 3: one of OWASP's equivalent scrypt settings, using 32 MiB per
 * hash and a few hundred milliseconds of CPU. The app runs on Cloudflare Workers, which bound
 * both of the stronger-looking options: a Worker gets 128 MiB in all, which rules out
 * N = 2^17, and Workers refuse PBKDF2 above 100,000 iterations, a sixth of OWASP's figure.
 * Workers also refuse scrypt when N * r * p exceeds 2^20; this setting is 786,432.
 */
const COST = { log2N: 15, r: 8, p: 3 };
const SALT_BYTES = 16;
const KEY_BYTES = 32;

/** Workers' cap on N * r * p. */
const MAX_COST_PRODUCT = 2 ** 20;
/** Memory per hash is 128 * N * r bytes; half a Worker's memory is the most a hash may take. */
const MAX_MEMORY_BYTES = 64 * 2 ** 20;
/** The least work, in N * r * p, a hash may ask for: the cost above. */
const MIN_COST_PRODUCT = 2 ** COST.log2N * COST.r * COST.p;

type Parameters = { log2N: number; r: number; p: number; salt: Buffer; key: Buffer };

// Colons, not the usual "$": Vite expands "$name" in .env files, which would mangle the hash.
const HASH_PATTERN = /^scrypt:(\d{1,2}):(\d{1,2}):(\d{1,2}):([\w-]+):([\w-]+)$/;

/**
 * Hashes a password for AUTH_PASSWORD_HASH as `scrypt:<log2 N>:<r>:<p>:<salt>:<key>`, with the
 * salt and key in base64url. The cost travels with the hash, so changing it later still verifies
 * hashes made before, as long as they stay within the bounds parseHash checks.
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const key = await derive(password, { ...COST, salt, key: Buffer.alloc(KEY_BYTES) });
  return [
    "scrypt",
    COST.log2N,
    COST.r,
    COST.p,
    salt.toString("base64url"),
    key.toString("base64url"),
  ].join(":");
}

/**
 * Whether `password` matches a hash from hashPassword, compared in constant time. A malformed
 * hash never matches; check it at startup with isPasswordHash.
 */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  const parameters = parseHash(hash);
  if (parameters === undefined) {
    return false;
  }
  const key = await derive(password, parameters);
  return timingSafeEqual(key, parameters.key);
}

/** Whether a string has the shape hashPassword produces, with a cost Workers can compute. */
export function isPasswordHash(hash: string): boolean {
  return parseHash(hash) !== undefined;
}

function parseHash(hash: string): Parameters | undefined {
  const match = HASH_PATTERN.exec(hash);
  if (match === null) {
    return undefined;
  }
  const [, log2N, r, p, salt, key] = match;
  const parameters = {
    log2N: Number(log2N),
    r: Number(r),
    p: Number(p),
    salt: Buffer.from(salt ?? "", "base64url"),
    key: Buffer.from(key ?? "", "base64url"),
  };
  // Bounds keep a hand-edited hash from asking for too little work, or for more than a Worker
  // will compute, which would fail every sign-in instead of failing at startup.
  const n = 2 ** parameters.log2N;
  const product = n * parameters.r * parameters.p;
  const sane =
    parameters.log2N >= 10 &&
    parameters.r >= 1 &&
    parameters.p >= 1 &&
    product >= MIN_COST_PRODUCT &&
    product <= MAX_COST_PRODUCT &&
    memoryBytes(parameters) <= MAX_MEMORY_BYTES &&
    parameters.salt.length >= SALT_BYTES &&
    parameters.key.length >= KEY_BYTES;
  return sane ? parameters : undefined;
}

function memoryBytes({ log2N, r }: { log2N: number; r: number }): number {
  return 128 * 2 ** log2N * r;
}

function derive(password: string, parameters: Parameters): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(
      password.normalize("NFKC"),
      parameters.salt,
      parameters.key.length,
      {
        N: 2 ** parameters.log2N,
        r: parameters.r,
        p: parameters.p,
        // Node's default limit is 32 MiB, which the cost above just reaches; allow the bound.
        maxmem: MAX_MEMORY_BYTES + 2 ** 20,
      },
      (error, key) => (error ? reject(error) : resolve(key)),
    );
  });
}
