/**
 * Utilities for validating, normalizing, and formatting Indian mobile phone numbers.
 * Supports optional +91 or 0 prefix, spaces, and hyphens.
 * Normalizes to standard E.164 format (+91XXXXXXXXXX).
 */

export interface PhoneValidationResult {
  isValid: boolean;
  normalized?: string;
  error?: string;
}

/**
 * Validates whether an input string is a valid Indian mobile number.
 * Indian mobile numbers consist of 10 digits starting with 6, 7, 8, or 9.
 * Allowed prefixes: +91, 91, 0, or none.
 * Allowed separators: spaces and hyphens.
 */
export function validateIndianMobile(phone?: string | null): PhoneValidationResult {
  if (!phone || !phone.trim()) {
    return {
      isValid: false,
      error: "Mobile number is required.",
    };
  }

  const trimmed = phone.trim();

  // Check for invalid characters (only digits, +, spaces, hyphens, and parentheses are allowed)
  if (!/^[0-9+\s\-()]+$/.test(trimmed)) {
    return {
      isValid: false,
      error: "Mobile number contains invalid characters. Only digits, +, spaces, and hyphens are allowed.",
    };
  }

  // Remove all non-digits, keeping a leading + if present
  let hasLeadingPlus = trimmed.startsWith("+");
  const digitsOnly = trimmed.replace(/\D/g, "");

  let core10Digits = "";

  if (hasLeadingPlus) {
    if (digitsOnly.startsWith("91") && digitsOnly.length === 12) {
      core10Digits = digitsOnly.slice(2);
    } else {
      return {
        isValid: false,
        error: "Please enter a valid 10-digit Indian mobile number with +91 country code.",
      };
    }
  } else {
    if (digitsOnly.length === 10) {
      core10Digits = digitsOnly;
    } else if (digitsOnly.length === 11 && digitsOnly.startsWith("0")) {
      core10Digits = digitsOnly.slice(1);
    } else if (digitsOnly.length === 12 && digitsOnly.startsWith("91")) {
      core10Digits = digitsOnly.slice(2);
    } else {
      return {
        isValid: false,
        error: "Please enter a valid 10-digit Indian mobile number.",
      };
    }
  }

  // Validate the 10-digit Indian mobile number begins with 6, 7, 8, or 9
  if (!/^[6-9]\d{9}$/.test(core10Digits)) {
    return {
      isValid: false,
      error: "Indian mobile numbers must start with 6, 7, 8, or 9.",
    };
  }

  return {
    isValid: true,
    normalized: `+91${core10Digits}`,
  };
}

/**
 * Normalizes an Indian mobile number to E.164 (+91XXXXXXXXXX) format.
 * Returns null if the number is invalid.
 */
export function normalizeIndianMobile(phone?: string | null): string | null {
  const result = validateIndianMobile(phone);
  return result.isValid && result.normalized ? result.normalized : null;
}

/**
 * Formats a phone number for user-friendly display (e.g. +91 98765 43210).
 */
export function formatDisplayMobile(phone?: string | null): string {
  if (!phone) return "";
  const normalized = normalizeIndianMobile(phone);
  if (!normalized) return phone;

  // Normalized is +91XXXXXXXXXX (length 13)
  const core = normalized.slice(3); // 10 digits
  return `+91 ${core.slice(0, 5)} ${core.slice(5)}`;
}
