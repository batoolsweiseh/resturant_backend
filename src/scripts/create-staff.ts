import "dotenv/config";
import bcrypt from "bcryptjs";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { closePool, query } from "../config/database";
import { StaffRole } from "../types/auth.types";

const roles: StaffRole[] = ["admin", "captain", "kitchen", "bar", "shisha"];

function readHiddenPassword(): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!stdin.isTTY || !stdin.setRawMode) {
      reject(new Error("Run this command in an interactive terminal to enter the password securely"));
      return;
    }

    stdout.write("Password (minimum 12 characters): ");
    stdin.setRawMode(true);
    stdin.resume();
    let password = "";
    const cleanup = () => {
      stdin.off("data", onData);
      stdin.setRawMode(false);
      stdin.pause();
      stdout.write("\n");
    };
    const onData = (key: Buffer) => {
      const value = key.toString("utf8");
      if (value === "\u0003") {
        cleanup();
        reject(new Error("Cancelled"));
      } else if (value === "\r" || value === "\n") {
        cleanup();
        resolve(password);
      } else if (value === "\u007f" || value === "\b") {
        password = password.slice(0, -1);
      } else {
        password += value;
      }
    };
    stdin.on("data", onData);
  });
}

async function main(): Promise<void> {
  const prompt = createInterface({ input: stdin, output: stdout });
  let name: string;
  let email: string;
  let role: string;
  try {
    name = (await prompt.question("Staff name: ")).trim();
    email = (await prompt.question("Staff email: ")).trim().toLowerCase();
    role = (await prompt.question("Role (admin/captain/kitchen/bar/shisha): ")).trim();
  } finally {
    prompt.close();
  }
  const password = await readHiddenPassword();

  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      !roles.includes(role as StaffRole) || password.length < 12) {
    throw new Error("Provide a name, valid email, valid role, and password of at least 12 characters");
  }

  const passwordHash = await bcrypt.hash(password, 12);
  await query(
    `INSERT INTO restaurant_staff (name, email, role, password_hash)
     VALUES ($1, $2, $3, $4)`,
    [name, email, role, passwordHash]
  );
  console.log(`Created ${role} account for ${email}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Unable to create staff account");
  process.exitCode = 1;
}).finally(() => closePool());
