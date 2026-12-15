export type StaffRole = "admin" | "captain" | "kitchen" | "bar" | "shisha";

export interface AuthenticatedStaff {
  userId: string;
  role: StaffRole;
}
