// Prints the AUTH_PASSWORD_HASH for a password. Reads the password from the terminal without
// echoing it, or from standard input when piped, never from the command line, where it would
// land in the shell history.
import { hashPassword, MIN_PASSWORD_LENGTH } from "../src/auth";
import { readHidden, readPiped } from "./read-password";

let password: string;
if (process.stdin.isTTY) {
  password = await readHidden("Password: ");
  const repeated = await readHidden("Repeat it: ");
  if (password !== repeated) {
    console.error("The passwords differ.");
    process.exit(1);
  }
} else {
  password = await readPiped();
}

if ([...password].length < MIN_PASSWORD_LENGTH) {
  console.error(
    `Use at least ${MIN_PASSWORD_LENGTH} characters. A few random words make a strong passphrase.`,
  );
  process.exit(1);
}

console.log(await hashPassword(password));
