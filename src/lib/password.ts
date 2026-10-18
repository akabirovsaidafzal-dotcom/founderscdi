import bcrypt from "bcryptjs";

export async function hashPassword(pw: string) {
  return bcrypt.hash(pw, 10);
}

export async function verifyPassword(pw: string, hash: string | null) {
  return hash ? bcrypt.compare(pw, hash) : false;
}
