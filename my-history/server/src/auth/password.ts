import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const COST = { log2N: 15, r: 8, p: 3 };
const SALT_BYTES = 16;
const KEY_BYTES = 32;

const MAX_COST_PRODUCT = 2 ** 20;
const MAX_MEMORY_BYTES = 64 * 2 ** 20;
const MIN_COST_PRODUCT = 2 ** COST.log2N * COST.r * COST.p;

type Parameters = { log2N: number; r: number; p: number; salt: Buffer; key: Buffer };

// Colons, not the usual "$": Vite expands "$name" in .env files: https://vite.dev/guide/env-and-mode#env-files
const HASH_PATTERN = /^scrypt:(\d{1,2}):(\d{1,2}):(\d{1,2}):([\w-]+):([\w-]+)$/;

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

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  const parameters = parseHash(hash);
  if (parameters === undefined) {
    return false;
  }
  const key = await derive(password, parameters);
  return timingSafeEqual(key, parameters.key);
}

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
        maxmem: MAX_MEMORY_BYTES + 2 ** 20,
      },
      (error, key) => (error ? reject(error) : resolve(key)),
    );
  });
}
