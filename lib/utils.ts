export const TUNISIA_DIAL_CODE = "+216";
export const TUNISIA_FLAG = "🇹🇳";
export const TUNISIA_LOCAL_PHONE_DIGITS = 8;

export function normalizePhone(input: string) {
  const compact = input.replace(/[^\d+]/g, "");

  if (compact.startsWith("+")) {
    return compact;
  }

  if (compact.startsWith("00")) {
    return `+${compact.slice(2)}`;
  }

  const digitsOnly = compact.replace(/\D/g, "");

  if (digitsOnly.startsWith("216")) {
    return `+${digitsOnly}`;
  }

  return `${TUNISIA_DIAL_CODE}${digitsOnly}`;
}

export function formatPhoneDisplay(phone: string) {
  const normalized = normalizePhone(phone);
  const digits = normalized.replace(/\D/g, "");

  if (digits.startsWith("216") && digits.length === 11) {
    return `${TUNISIA_DIAL_CODE} ${digits.slice(3, 5)} ${digits.slice(5, 8)} ${digits.slice(8, 11)}`;
  }

  return normalized;
}

export function isValidTunisianPhone(input: string) {
  return new RegExp(`^\\${TUNISIA_DIAL_CODE}\\d{${TUNISIA_LOCAL_PHONE_DIGITS}}$`).test(
    normalizePhone(input)
  );
}

export function getLocalPhoneDigits(input: string) {
  const normalized = normalizePhone(input);
  const prefixDigits = TUNISIA_DIAL_CODE.replace("+", "");

  if (normalized.startsWith(TUNISIA_DIAL_CODE)) {
    return normalized.slice(TUNISIA_DIAL_CODE.length);
  }

  const digitsOnly = normalized.replace(/\D/g, "");
  return digitsOnly.startsWith(prefixDigits)
    ? digitsOnly.slice(prefixDigits.length)
    : digitsOnly;
}

export function validateWalletPhone(input: string) {
  if (!input.trim()) {
    return "Phone number is required.";
  }

  if (!isValidTunisianPhone(input)) {
    return `Use a valid Tunisian number in the format ${TUNISIA_DIAL_CODE}12345678.`;
  }

  return null;
}

export function validateEmail(input: string) {
  const normalized = input.trim().toLowerCase();

  if (!normalized) {
    return "Email is required.";
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    return "Enter a valid email address.";
  }

  return null;
}

export function validateName(input: string) {
  const value = input.trim();

  if (!value) {
    return "Name is required.";
  }

  if (value.length < 2) {
    return "Name must be at least 2 characters.";
  }

  if (value.length > 40) {
    return "Name must stay under 40 characters.";
  }

  return null;
}

export function validateOptionalContactField(
  input: string,
  fieldLabel: string,
  maxLength = 40
) {
  const value = input.trim();

  if (!value) {
    return null;
  }

  if (value.length > maxLength) {
    return `${fieldLabel} must stay under ${maxLength} characters.`;
  }

  return null;
}

export function validateTransferNote(input: string) {
  const value = input.trim();

  if (!value) {
    return null;
  }

  if (value.length > 80) {
    return "Note must stay under 80 characters.";
  }

  return null;
}

export function formatContactName(input: {
  name: string;
  last_name?: string | null;
}) {
  return [input.name, input.last_name].filter(Boolean).join(" ").trim();
}

export function sanitizeAmountInput(input: string) {
  const cleaned = input.replace(",", ".").replace(/[^0-9.]/g, "");
  const [whole = "", fraction = ""] = cleaned.split(".");
  const hasTrailingSeparator = cleaned.endsWith(".") && cleaned.indexOf(".") === cleaned.length - 1;

  if (hasTrailingSeparator) {
    return `${whole}.`;
  }

  return fraction ? `${whole}.${fraction.slice(0, 2)}` : whole;
}

export function validateTransferAmount(input: string) {
  if (!input.trim()) {
    return "Amount is required.";
  }

  const parsed = Number(input);

  if (!Number.isFinite(parsed)) {
    return "Enter a valid amount.";
  }

  if (parsed <= 0) {
    return "Amount must be greater than zero.";
  }

  if (parsed > 5000) {
    return "Demo transfers are limited to 5000 TND.";
  }

  if (!/^\d+(\.\d{1,2})?$/.test(input)) {
    return "Use at most two decimal places.";
  }

  return null;
}

const PAYMENT_QR_PREFIX = "tunicash-pay:";

export function validatePaymentLabel(input: string) {
  const value = input.trim();

  if (!value) {
    return "Payment label is required.";
  }

  if (value.length > 60) {
    return "Payment label must stay under 60 characters.";
  }

  return null;
}

export function buildPaymentRequestQrPayload(input: {
  phone: string;
  amount: string;
  label: string;
}) {
  const payload = {
    phone: normalizePhone(input.phone),
    amount: Number(input.amount),
    label: input.label.trim(),
  };

  return `${PAYMENT_QR_PREFIX}${encodeURIComponent(JSON.stringify(payload))}`;
}

export function parsePaymentRequestQrPayload(value: string) {
  const trimmed = value.trim();

  if (!trimmed.startsWith(PAYMENT_QR_PREFIX)) {
    return null;
  }

  try {
    const decoded = decodeURIComponent(trimmed.slice(PAYMENT_QR_PREFIX.length));
    const parsed = JSON.parse(decoded) as {
      phone?: string;
      amount?: number;
      label?: string;
    };

    if (!parsed.phone || !isValidTunisianPhone(parsed.phone)) {
      return null;
    }

    if (!parsed.amount || parsed.amount <= 0) {
      return null;
    }

    if (!parsed.label || validatePaymentLabel(parsed.label)) {
      return null;
    }

    return {
      phone: normalizePhone(parsed.phone),
      amount: parsed.amount.toFixed(2).replace(/\.00$/, ""),
      label: parsed.label.trim(),
    };
  } catch {
    return null;
  }
}

export function formatCurrency(amount: number) {
  return `${new Intl.NumberFormat("en-TN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)} TND`;
}

export function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function groupActivityForHistory(items: ActivityRow[]): ActivityHistoryItem[] {
  const grouped = new Map<string, ActivityHistoryItem>();
  const results: ActivityHistoryItem[] = [];

  for (const item of items) {
    if (item.source === "bulk" && item.direction === "sent" && item.bulk_batch_id) {
      const existing = grouped.get(item.bulk_batch_id);

      if (existing) {
        existing.amount += item.amount;
        existing.grouped_transaction_ids.push(item.id);
        existing.grouped_recipients.push({
          phone: item.other_phone,
          name: item.other_name,
        });
        continue;
      }

      const groupedItem: ActivityHistoryItem = {
        ...item,
        label:
          item.label?.trim() ||
          `Bulk send to ${item.bulk_recipient_count ?? 1} contact${(item.bulk_recipient_count ?? 1) > 1 ? "s" : ""}`,
        grouped_transaction_ids: [item.id],
        grouped_recipients: [
          {
            phone: item.other_phone,
            name: item.other_name,
          },
        ],
      };

      grouped.set(item.bulk_batch_id, groupedItem);
      results.push(groupedItem);
      continue;
    }

    results.push({
      ...item,
      grouped_transaction_ids: [item.id],
      grouped_recipients: [
        {
          phone: item.other_phone,
          name: item.other_name,
        },
      ],
    });
  }

  return results;
}
import { ActivityHistoryItem, ActivityRow } from "@/types";
