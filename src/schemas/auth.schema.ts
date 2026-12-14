import { z } from "zod";

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .email("البريد الإلكتروني غير صالح")
    .transform((value) => value.toLowerCase()),
  password: z
    .string()
    .min(12, "كلمة المرور يجب أن تكون 12 حرفًا على الأقل"),
});
