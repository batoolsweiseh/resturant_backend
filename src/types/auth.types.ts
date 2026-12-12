export type StaffRole = "admin" | "kitchen" | "bar" | "shisha";

export interface AuthenticatedStaff {
  userId: string;
  role: StaffRole;
}
