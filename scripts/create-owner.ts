/**
 * Creates the first owner account (or promotes an existing user with --promote).
 * The password is typed interactively and never stored in code, shell history or env.
 *
 *   pnpm create-owner --email ali@example.com --name "Ali Aldakheel"
 *   pnpm create-owner --email someone@example.com --promote
 *
 *   printf '%s\n' "$PASSWORD" | pnpm create-owner --email … --name …   (non-interactive)
 *
 * The owner must enrol in 2FA on first sign-in at /admin/login.
 */
import { createInterface } from "node:readline";
import { parseArgs } from "node:util";

import { eq } from "drizzle-orm";

import { db, pool } from "@/db";
import { user } from "@/db/schema";
import { auth } from "@/lib/auth/auth";
import { emailField } from "@/lib/validation/auth";

function askHidden(question: string): Promise<string> {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    // Hide typed characters.
    const write = (rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput;
    (rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput = (s: string) => {
      if (s.includes(question)) write.call(rl, s);
    };
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write("\n");
      resolve(answer);
    });
  });
}

async function askTwice() {
  const password = await askHidden("Password (min 10 chars): ");
  if ((await askHidden("Repeat password: ")) !== password) throw new Error("Passwords differ");
  return password;
}

/** Non-interactive use (e.g. a provisioning script): password piped on stdin. */
async function readFirstLine() {
  let data = "";
  for await (const chunk of process.stdin) data += String(chunk);
  return data.split("\n")[0]?.trim() ?? "";
}

async function main() {
  const { values } = parseArgs({
    options: {
      email: { type: "string" },
      name: { type: "string" },
      promote: { type: "boolean", default: false },
    },
  });
  const email = emailField.parse(values.email ?? "");
  const [existing] = await db.select().from(user).where(eq(user.email, email));

  if (existing) {
    if (!values.promote) {
      throw new Error(`${email} already exists. Re-run with --promote to make it the owner.`);
    }
    await db.update(user).set({ role: "owner" }).where(eq(user.id, existing.id));
    console.log(`✓ ${email} is now owner. They must enable 2FA at /admin/login.`);
    return;
  }

  if (!values.name) throw new Error("--name is required for a new account");
  const password = process.stdin.isTTY ? await askTwice() : await readFirstLine();
  if (password.length < 10) throw new Error("Password must be at least 10 characters");

  // Use Better Auth's own hashing and adapter so the account is identical to a normal sign-up.
  const ctx = await auth.$context;
  const created = await ctx.internalAdapter.createUser(
    {
      email,
      name: values.name,
      emailVerified: true,
      role: "owner",
    },
    { method: "admin" },
  );
  await ctx.internalAdapter.linkAccount({
    userId: created.id,
    providerId: "credential",
    accountId: created.id,
    password: await ctx.password.hash(password),
  });
  console.log(`✓ owner ${email} created. Sign in at /admin/login and enable 2FA.`);
}

try {
  await main();
} catch (error) {
  console.error(`✗ ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
} finally {
  await pool.end();
}
