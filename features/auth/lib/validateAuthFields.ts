import { authContent } from "@/lib/content/auth";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface LoginFieldErrors {
  email?: string;
  password?: string;
}

export interface RegisterFieldErrors {
  name?: string;
  email?: string;
  password?: string;
}

/** Client-side login checks — UX only; server still validates. */
export function validateLoginFields(input: {
  email: string;
  password: string;
}): LoginFieldErrors | null {
  const errors: LoginFieldErrors = {};
  const email = input.email.trim();
  const password = input.password;

  if (!email) {
    errors.email = authContent.validation.required;
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.email = authContent.validation.emailInvalid;
  }

  if (!password) {
    errors.password = authContent.validation.required;
  } else if (password.length < 8) {
    errors.password = authContent.validation.passwordMin;
  }

  return Object.keys(errors).length > 0 ? errors : null;
}

/** Client-side register checks — UX only; server still validates. */
export function validateRegisterFields(input: {
  name: string;
  email: string;
  password: string;
}): RegisterFieldErrors | null {
  const errors: RegisterFieldErrors = {};
  const name = input.name.trim();
  const email = input.email.trim();
  const password = input.password;

  if (!name) {
    errors.name = authContent.validation.required;
  } else if (name.length < 2) {
    errors.name = authContent.validation.nameMin;
  }

  if (!email) {
    errors.email = authContent.validation.required;
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.email = authContent.validation.emailInvalid;
  }

  if (!password) {
    errors.password = authContent.validation.required;
  } else if (password.length < 8) {
    errors.password = authContent.validation.passwordMin;
  }

  return Object.keys(errors).length > 0 ? errors : null;
}
