import type { Field } from "./operations";

export type FormResult = { error?: string; fields?: Record<string, string> };

const lengths: Record<string, number> = {
  phone: 32, recipient_phone: 32, password: 128, confirmation: 128, old_password: 128,
  first_name: 150, last_name: 150, email: 254, label: 60, recipient_name: 150,
  province: 100, city: 100, address_line: 500, postal_code: 24, notes: 500,
};

export const fieldLimit = (field: Field) => lengths[field.name];

const digits = (value: string) => value.replace(/[۰-۹٠-٩]/g, char => String(char.charCodeAt(0) & 15));

export function fieldError(field: Field, form: FormData, registration = false): string {
  const raw = form.get(field.name);
  if (typeof raw !== "string" || field.type === "checkbox" || field.type === "hidden") return "";
  const value = ["password", "confirmation", "old_password"].includes(field.name) ? raw : raw.trim();
  if (field.required && !value) return "وارد کردن این فیلد الزامی است.";
  if (!value) return "";
  if (raw.length > (fieldLimit(field) ?? Infinity)) return "تعداد نویسه‌ها بیش از حد مجاز است.";
  if (field.type === "tel") {
    const normalized = digits(value).replace(/[\s()-]/g, "").replace(/^00/, "+");
    const mobile = /^(?:0|\+98)9[0-9]{9}$/.test(normalized);
    if (!mobile && (field.name === "recipient_phone" || !/^\+(?!98)[1-9][0-9]{7,14}$/.test(normalized))) {
      return field.name === "recipient_phone" ? "شماره موبایل ایران را وارد کنید." : "شماره موبایل معتبر وارد کنید.";
    }
  }
  if (field.name === "postal_code" && !/^[0-9]{10}$/.test(digits(value).replace(/[\s-]/g, ""))) {
    return "کد پستی باید ۱۰ رقم باشد.";
  }
  if (field.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return "ایمیل معتبر وارد کنید.";
  if (registration && field.name === "password" && value.length < 8) return "گذرواژه باید حداقل ۸ نویسه داشته باشد.";
  if (field.name === "confirmation" && value !== form.get("password")) return "تکرار گذرواژه یکسان نیست.";
  if (field.type === "select" && !field.options?.some(([key]) => key === value)) return "یکی از گزینه‌ها را انتخاب کنید.";
  return "";
}

export function backendFieldErrors(body: unknown, names: string[]): FormResult {
  const fields: Record<string, string> = {};
  const messages: Record<string, string> = {
    phone: "شماره موبایل نامعتبر است یا قبلاً ثبت شده است.",
    password: "گذرواژه شرایط امنیتی را ندارد.",
    old_password: "گذرواژه فعلی صحیح نیست.",
    email: "ایمیل را بررسی کنید.",
    postal_code: "کد پستی باید ۱۰ رقم باشد.",
    recipient_phone: "شماره موبایل ایران را وارد کنید.",
    address_id: "یکی از آدرس‌های معتبر را انتخاب کنید.",
  };
  if (body && typeof body === "object") {
    for (const name of names) {
      if (Object.hasOwn(body, name)) fields[name] = messages[name] ?? "مقدار این فیلد را بررسی کنید.";
    }
  }
  return Object.keys(fields).length ? { fields } : { error: "اطلاعات فرم پذیرفته نشد. مقادیر را بررسی کنید." };
}
