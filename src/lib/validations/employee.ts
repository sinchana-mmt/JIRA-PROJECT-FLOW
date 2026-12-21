import { z } from "zod";

const LOCAL_AVATAR_URL_PATTERN = /^\/api\/avatars\/[a-f0-9-]{36}\.jpg$/i;

const optionalAvatarImageSchema = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value && value.length > 0 ? value : null))
  .refine(
    (value) => {
      if (!value) return true;
      if (LOCAL_AVATAR_URL_PATTERN.test(value)) return true;
      try {
        const parsed = new URL(value);
        return (
          parsed.protocol === "https:" &&
          (parsed.hostname.endsWith(".googleusercontent.com") ||
            parsed.hostname === "lh3.googleusercontent.com")
        );
      } catch {
        return false;
      }
    },
    {
      message:
        "Please upload a valid JPG profile picture (below 10 MB).",
    }
  );

const employeeCodeSchema = z
  .string()
  .trim()
  .min(2, "Employee ID must be at least 2 characters.")
  .max(32, "Employee ID must be 32 characters or fewer.")
  .regex(
    /^[A-Za-z0-9_-]+$/,
    "Employee ID may only contain letters, numbers, hyphens, and underscores."
  )
  .transform((value) => value.toUpperCase());

const phoneSchema = z
  .string()
  .trim()
  .min(7, "Phone number must be at least 7 characters.")
  .max(24, "Phone number must be 24 characters or fewer.")
  .regex(
    /^[+\d][\d\s().-]{5,22}$/,
    "Please enter a valid phone number."
  );

const optionalPhoneSchema = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value && value.length > 0 ? value : null))
  .refine(
    (value) => {
      if (!value) return true;
      return value.length >= 7 && value.length <= 24 && /^[+\d][\d\s().-]{5,22}$/.test(value);
    },
    { message: "Please enter a valid phone number (7–24 characters)." }
  );

const departmentSchema = z
  .string()
  .trim()
  .min(2, "Department is required (at least 2 characters).")
  .max(64, "Department must be 64 characters or fewer.");

const designationSchema = z
  .string()
  .trim()
  .min(2, "Designation is required (at least 2 characters).")
  .max(64, "Designation must be 64 characters or fewer.");

const joiningDateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Please select a valid joining date.")
  .transform((val) => new Date(`${val}T00:00:00.000Z`))
  .refine((d) => !Number.isNaN(d.getTime()), {
    message: "Invalid joining date.",
  });

export const createEmployeeSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Full name must be at least 2 characters.")
      .max(80, "Full name must be 80 characters or fewer."),
    employeeId: employeeCodeSchema,
    email: z
      .string()
      .trim()
      .min(1, "Email address is required.")
      .email("Please enter a valid email address.")
      .transform((value) => value.toLowerCase()),
    phone: phoneSchema,
    department: departmentSchema,
    designation: designationSchema,
    joiningDate: joiningDateSchema,
    image: optionalAvatarImageSchema,
    isActive: z
      .union([z.boolean(), z.enum(["true", "false"])])
      .transform((value) => value === true || value === "true"),
    onboardingMode: z.enum(["password", "invite", "temp_password"]),
    password: z
      .string()
      .optional()
      .transform((val) => (val && val.length > 0 ? val : undefined)),
  })
  .superRefine((data, ctx) => {
    if (data.onboardingMode === "password") {
      if (!data.password || data.password.length < 8) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["password"],
          message: "Initial password must contain at least 8 characters.",
        });
      } else if (data.password.length > 128) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["password"],
          message: "Password must be 128 characters or fewer.",
        });
      }
    }
  });

export const updateEmployeeSchema = z.object({
  recordId: z.string().trim().min(1, "Employee record ID is required."),
  name: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters.")
    .max(80, "Full name must be 80 characters or fewer."),
  employeeId: employeeCodeSchema,
  email: z
    .string()
    .trim()
    .min(1, "Email address is required.")
    .email("Please enter a valid email address.")
    .transform((value) => value.toLowerCase()),
  phone: phoneSchema,
  department: departmentSchema,
  designation: designationSchema,
  joiningDate: joiningDateSchema,
  image: optionalAvatarImageSchema,
  isActive: z
    .union([z.boolean(), z.enum(["true", "false"])])
    .transform((value) => value === true || value === "true"),
});

export const updateEmployeeProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters.")
    .max(80, "Full name must be 80 characters or fewer."),
  phone: optionalPhoneSchema,
  image: optionalAvatarImageSchema,
});

export const acceptInviteSchema = z
  .object({
    token: z.string().trim().min(1, "Invitation token is missing."),
    password: z
      .string()
      .min(8, "Password must contain at least 8 characters.")
      .max(128, "Password must be 128 characters or fewer."),
    confirmPassword: z.string().min(1, "Please confirm your password."),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export type CreateEmployeeInput = z.infer<typeof createEmployeeSchema>;
export type UpdateEmployeeInput = z.infer<typeof updateEmployeeSchema>;
export type UpdateEmployeeProfileInput = z.infer<typeof updateEmployeeProfileSchema>;
export type AcceptInviteInput = z.infer<typeof acceptInviteSchema>;
