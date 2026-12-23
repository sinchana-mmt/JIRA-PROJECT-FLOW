import { z } from "zod";

export const customerStatusEnum = z.enum(["ACTIVE", "INACTIVE"]);

const optionalShortText = (maxLen: number, label: string) =>
  z
    .string()
    .trim()
    .max(maxLen, `${label} must be ${maxLen} characters or fewer.`)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null));

const optionalPhoneField = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v && v.length > 0 ? v : null))
  .refine(
    (v) => {
      if (!v) return true;
      return v.length >= 7 && v.length <= 24 && /^[+\d][\d\s().-]{5,22}$/.test(v);
    },
    { message: "Please enter a valid phone number (7–24 characters)." }
  );

const optionalEmailField = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v && v.length > 0 ? v.toLowerCase() : null))
  .refine(
    (v) => {
      if (!v) return true;
      return z.string().email().safeParse(v).success;
    },
    { message: "Please enter a valid branch email address." }
  );

const optionalWebsiteField = z
  .string()
  .trim()
  .max(255, "Website URL must be 255 characters or fewer.")
  .optional()
  .transform((v) => {
    if (!v || v.length === 0) return null;
    if (/^https?:\/\//i.test(v)) return v;
    return `https://${v}`;
  })
  .refine(
    (v) => {
      if (!v) return true;
      try {
        const parsed = new URL(v);
        return Boolean(parsed.hostname && parsed.hostname.includes("."));
      } catch {
        return false;
      }
    },
    { message: "Please enter a valid website URL (e.g., https://example.com)." }
  );

export const branchInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Branch name must be at least 2 characters.")
    .max(120, "Branch name must be 120 characters or fewer."),
  address: optionalShortText(500, "Branch address"),
  city: optionalShortText(80, "City"),
  state: optionalShortText(80, "State"),
  country: optionalShortText(80, "Country"),
  contactPerson: optionalShortText(100, "Branch contact person"),
  email: optionalEmailField,
  phone: optionalPhoneField,
  status: customerStatusEnum.default("ACTIVE"),
  story: optionalShortText(2000, "Story"),
  subBranches: z
    .array(
      z.object({
        name: z
          .string()
          .trim()
          .min(2, "Sub-branch name must be at least 2 characters.")
          .max(120, "Sub-branch name must be 120 characters or fewer."),
        address: optionalShortText(500, "Address"),
        city: optionalShortText(80, "City"),
        state: optionalShortText(80, "State"),
        country: optionalShortText(80, "Country"),
        contactPerson: optionalShortText(100, "Contact person"),
        email: optionalEmailField,
        phone: optionalPhoneField,
        status: customerStatusEnum.default("ACTIVE"),
        story: optionalShortText(2000, "Sub-branch story"),
      })
    )
    .optional()
    .default([]),
});

export const createCustomerBranchSchema = z.object({
  customerId: z.string().trim().min(1, "Customer ID is required."),
  parentBranchId: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  name: z
    .string()
    .trim()
    .min(2, "Branch / sub-branch name must be at least 2 characters.")
    .max(120, "Name must be 120 characters or fewer."),
  address: optionalShortText(500, "Branch address"),
  city: optionalShortText(80, "City"),
  state: optionalShortText(80, "State"),
  country: optionalShortText(80, "Country"),
  contactPerson: optionalShortText(100, "Branch contact person"),
  email: optionalEmailField,
  phone: optionalPhoneField,
  status: customerStatusEnum.default("ACTIVE"),
  story: optionalShortText(2000, "Story"),
});

export const updateCustomerBranchSchema = z.object({
  branchId: z.string().trim().min(1, "Branch ID is required."),
  name: z
    .string()
    .trim()
    .min(2, "Branch / sub-branch name must be at least 2 characters.")
    .max(120, "Name must be 120 characters or fewer."),
  address: optionalShortText(500, "Branch address"),
  city: optionalShortText(80, "City"),
  state: optionalShortText(80, "State"),
  country: optionalShortText(80, "Country"),
  contactPerson: optionalShortText(100, "Branch contact person"),
  email: optionalEmailField,
  phone: optionalPhoneField,
  status: customerStatusEnum.default("ACTIVE"),
  story: optionalShortText(2000, "Story"),
});

const baseCustomerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Customer / company name must be at least 2 characters.")
    .max(120, "Customer / company name must be 120 characters or fewer."),
  contactPerson: optionalShortText(100, "Contact person"),
  email: z
    .string()
    .trim()
    .min(1, "Email address is required.")
    .email("Please enter a valid email address.")
    .transform((value) => value.toLowerCase()),
  phone: optionalPhoneField,
  industry: optionalShortText(80, "Industry"),
  address: optionalShortText(500, "Address"),
  website: optionalWebsiteField,
  notes: optionalShortText(2000, "Notes"),
  status: customerStatusEnum.default("ACTIVE"),
});

export const createCustomerSchema = baseCustomerSchema.extend({
  branches: z.array(branchInputSchema).optional().default([]),
});

export const updateCustomerSchema = baseCustomerSchema.extend({
  customerId: z.string().trim().min(1, "Customer ID is required."),
});

export type BranchDraftInput = z.infer<typeof branchInputSchema>;
export type CreateCustomerInput = z.infer<typeof createCustomerSchema>;
export type UpdateCustomerInput = z.infer<typeof updateCustomerSchema>;
