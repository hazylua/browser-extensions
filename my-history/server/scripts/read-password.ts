import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";

export async function readHidden(prompt: string): Promise<string> {
  process.stdout.write(prompt);
  let muted = true;
  const output = new Writable({
    write(chunk, encoding, done) {
      if (!muted) process.stdout.write(chunk, encoding);
      done();
    },
  });
  const reader = createInterface({ input: process.stdin, output, terminal: true });
  try {
    return await reader.question("");
  } finally {
    muted = false;
    reader.close();
    process.stdout.write("\n");
  }
}

export async function readPiped(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) {
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks)
    .toString("utf8")
    .replace(/\r?\n$/, "");
}
