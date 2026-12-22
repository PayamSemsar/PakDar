import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import type { Role } from "@/lib/roles";
import { readJson, writeJson } from "./paths";
import { isSecureRequest } from "./http-guard";

const USERS_FILE = "users.json";
const SECRET_FILE = "secret.txt";
// نشست فقط تا بستن برنامه زنده است (کوکی بدون تاریخ انقضا).
// این مقدار فقط سقف امنیتی است تا اگر برنامه روزها باز بماند، کوکی کهنه پذیرفته نشود.
const SESSION_SECONDS = 30 * 24 * 60 * 60;

export type StoredUser = {
  id: string;
  username: string;
  name: string;
  role: Role;
  salt: string;
  hash: string;
  active: boolean;
  createdAt: string;
};

export type PublicUser = Pick<StoredUser, "id" | "username" | "name" | "role" | "active">;

type UsersFile = { users: StoredUser[] };

// خواندن و نوشتن فایل کاربران پشت صف انجام می‌شود تا دو مدیر همزمان همدیگر را بازنویسی نکنند.
let usersQueue: Promise<unknown> = Promise.resolve();

function serial<T>(job: () => Promise<T>): Promise<T> {
  const run = usersQueue.then(job);
  usersQueue = run.catch(() => undefined);
  return run;
}

function hashPassword(password: string, salt: string): string {
  return scryptSync(password, salt, 32).toString("hex");
}

function makeUser(username: string, name: string, role: Role, password: string): StoredUser {
  const salt = randomBytes(16).toString("hex");
  return {
    id: `usr_${randomBytes(5).toString("hex")}`,
    username: username.trim().toLowerCase(),
    name,
    role,
    salt,
    hash: hashPassword(password, salt),
    active: true,
    createdAt: new Date().toISOString(),
  };
}

const DEFAULTS: Array<[string, string, Role, string]> = [
  ["admin", "مدیر سیستم", "admin", "admin123"],
  ["doctor", "دکتر نیما راد", "doctor", "doctor123"],
  ["reception", "زهرا کریمی", "reception", "recept123"],
  ["cashier", "حسین نوری", "cashier", "cashier123"],
];

export async function readUsers(): Promise<StoredUser[]> {
  const file = await readJson<UsersFile>(USERS_FILE);
  if (file?.users?.length) return file.users;
  const users = DEFAULTS.map(([u, n, r, p]) => makeUser(u, n, r, p));
  await writeJson(USERS_FILE, { users });
  return users;
}

export function toPublic(user: StoredUser): PublicUser {
  return { id: user.id, username: user.username, name: user.name, role: user.role, active: user.active };
}

export async function verifyLogin(username: string, password: string): Promise<PublicUser | null> {
  const users = await readUsers();
  const user = users.find((u) => u.username === username.trim().toLowerCase() && u.active);
  if (!user) return null;
  const hash = hashPassword(password, user.salt);
  const a = Buffer.from(hash, "hex");
  const b = Buffer.from(user.hash, "hex");
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return toPublic(user);
}

export async function createUser(input: {
  username: string;
  name: string;
  role: Role;
  password: string;
}): Promise<PublicUser> {
  return serial(async () => {
    const users = await readUsers();
    if (users.some((u) => u.username === input.username.trim().toLowerCase())) {
      throw new Error("این نام کاربری قبلاً ثبت شده است.");
    }
    const user = makeUser(input.username, input.name || input.username, input.role, input.password);
    await writeJson(USERS_FILE, { users: [...users, user] });
    return toPublic(user);
  });
}

export async function updateUser(
  id: string,
  changes: { name?: string; role?: Role; password?: string; active?: boolean }
): Promise<PublicUser | null> {
  return serial(async () => {
    const users = await readUsers();
    const target = users.find((u) => u.id === id);
    if (!target) return null;
    if (changes.name !== undefined) target.name = changes.name;
    if (changes.role) target.role = changes.role;
    if (changes.active !== undefined) target.active = changes.active;
    if (changes.password) target.hash = hashPassword(changes.password, target.salt);
    await writeJson(USERS_FILE, { users });
    return toPublic(target);
  });
}

export async function removeUser(id: string): Promise<void> {
  return serial(async () => {
    const users = await readUsers();
    await writeJson(USERS_FILE, { users: users.filter((u) => u.id !== id) });
  });
}

async function secret(): Promise<string> {
  const { readFile, writeFile, mkdir } = await import("fs/promises");
  const path = await import("path");
  const { dataDir } = await import("./paths");
  const file = path.join(dataDir(), SECRET_FILE);
  try {
    return (await readFile(file, "utf8")).trim();
  } catch {
    const value = randomBytes(32).toString("hex");
    await mkdir(dataDir(), { recursive: true });
    await writeFile(file, value, "utf8");
    return value;
  }
}

/** ویژگی‌های کوکی نشست. secure فقط روی HTTPS روشن می‌شود تا شبکه داخلی HTTP هم کار کند. */
export function sessionCookie(request: Request): {
  httpOnly: boolean;
  sameSite: "lax";
  path: string;
  secure: boolean;
} {
  return { httpOnly: true, sameSite: "lax", path: "/", secure: isSecureRequest(request) };
}

/** مقایسه دو رشته با زمان ثابت. */
function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a, "utf8");
  const right = Buffer.from(b, "utf8");
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export async function createToken(user: PublicUser): Promise<string> {
  const payload = Buffer.from(
    JSON.stringify({ uid: user.id, exp: Math.floor(Date.now() / 1000) + SESSION_SECONDS })
  ).toString("base64url");
  const sig = createHmac("sha256", await secret()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export async function userFromRequest(request: Request): Promise<PublicUser | null> {
  const cookie = request.headers.get("cookie") ?? "";
  const raw = cookie
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith("pakdar_session="))
    ?.slice("pakdar_session=".length);
  if (!raw) return null;
  const [payload, sig] = raw.split(".");
  if (!payload || !sig) return null;
  const expected = createHmac("sha256", await secret()).update(payload).digest("base64url");
  if (!safeEqual(sig, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { uid: string; exp: number };
    if (!data.exp || data.exp < Math.floor(Date.now() / 1000)) return null;
    const users = await readUsers();
    const user = users.find((u) => u.id === data.uid && u.active);
    return user ? toPublic(user) : null;
  } catch {
    return null;
  }
}

