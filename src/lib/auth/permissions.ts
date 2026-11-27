import type { UserRole } from "@/lib/db/schema";

export type Permission = "dashboard" | "orders" | "customers" | "catalog" | "marketing" | "delivery" | "reviews" | "settings" | "team" | "logs";

const MATRIX: Record<Permission, UserRole[]> = {
  dashboard: ["attendant", "manager", "admin"],
  orders: ["attendant", "manager", "admin"],
  reviews: ["attendant", "manager", "admin"],
  customers: ["manager", "admin"],
  catalog: ["manager", "admin"],
  marketing: ["manager", "admin"],
  delivery: ["manager", "admin"],
  settings: ["admin"],
  team: ["admin"],
  logs: ["admin"],
};

export const STAFF_ROLES: UserRole[] = ["attendant", "manager", "admin"];
export const ROLE_LABELS: Record<UserRole, string> = { customer: "Cliente", attendant: "Atendente", manager: "Gerente", admin: "Administrador" };

export function can(role: UserRole | undefined | null, p: Permission) {
  return !!role && MATRIX[p].includes(role);
}
export function isStaff(role: UserRole | undefined | null) {
  return !!role && STAFF_ROLES.includes(role);
}
