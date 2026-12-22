export type Role = "admin" | "doctor" | "reception" | "cashier";

export type SessionUser = {
  id: string;
  username: string;
  name: string;
  role: Role;
  active: boolean;
};

export const ROLE_LABEL: Record<Role, string> = {
  admin: "مدیر",
  doctor: "پزشک",
  reception: "منشی",
  cashier: "حسابدار",
};

export const ROLES: Role[] = ["admin", "doctor", "reception", "cashier"];

/** دسترسی هر مسیر بر اساس نقش. */
const PAGE_ROLES: Record<string, Role[]> = {
  "/": ["admin", "doctor", "reception", "cashier"],
  "/patients": ["admin", "doctor", "reception", "cashier"],
  "/reception": ["admin", "reception"],
  "/visits": ["admin", "doctor", "reception"],
  "/pharmacy": ["admin", "doctor", "reception"],
  "/services": ["admin", "cashier"],
  "/cashier": ["admin", "cashier"],
  "/reports": ["admin", "cashier"],
  "/settings": ["admin"],
  "/insurance": ["admin"],
  "/help": ["admin", "doctor", "reception", "cashier"],
};

export function canAccess(role: Role, pathname: string): boolean {
  const entry = Object.keys(PAGE_ROLES)
    .filter((path) => (path === "/" ? pathname === "/" : pathname.startsWith(path)))
    .sort((a, b) => b.length - a.length)[0];
  return entry ? PAGE_ROLES[entry].includes(role) : true;
}
