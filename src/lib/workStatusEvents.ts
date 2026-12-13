export interface WorkCompletedEvent {
  type: "completed";
  entryId: string;
  workType?: string;
  location?: string;
  displayText: string;
}

export interface WorkRatedEvent {
  type: "rated";
  entryId: string;
  rating: number;
  review?: string;
  displayText: string;
}

export type WorkStatusEvent = WorkCompletedEvent | WorkRatedEvent;

const EVENT_TAG_REGEX = /\s*\[ks:(completed|rated)\|([^\]]+)\]\s*$/;

function encodeField(value?: string): string {
  return encodeURIComponent((value || "").trim().slice(0, 240));
}

function decodeField(value?: string): string {
  if (!value) return "";
  try {
    return decodeURIComponent(value).trim();
  } catch {
    return value.trim();
  }
}

export function encodeWorkCompletedMessage(params: {
  entryId: string;
  workType?: string;
  location?: string;
}): string {
  const parts = [`id=${encodeField(params.entryId)}`];
  if (params.workType?.trim()) {
    parts.push(`work=${encodeField(params.workType)}`);
  }
  if (params.location?.trim()) {
    parts.push(`loc=${encodeField(params.location)}`);
  }
  return `Work marked as completed [ks:completed|${parts.join("|")}]`;
}

export function encodeWorkRatedMessage(params: {
  entryId: string;
  rating: number;
  review?: string;
}): string {
  const clampedRating = Math.min(5, Math.max(1, Math.round(params.rating)));
  const cleanReview = (params.review || "").trim().slice(0, 300);
  const parts = [`id=${encodeField(params.entryId)}`, `rating=${clampedRating}`];
  if (cleanReview) {
    parts.push(`review=${encodeField(cleanReview)}`);
  }
  const summary = cleanReview
    ? `Rated ${clampedRating}/5 stars — "${cleanReview}"`
    : `Rated ${clampedRating}/5 stars`;
  return `${summary} [ks:rated|${parts.join("|")}]`;
}

export function parseWorkStatusEvent(text?: string | null): WorkStatusEvent | null {
  if (!text) return null;
  const match = text.match(EVENT_TAG_REGEX);
  if (!match) return null;

  const eventType = match[1];
  const rawFields = match[2].split("|");
  const fields: Record<string, string> = {};
  for (const pair of rawFields) {
    const eqIdx = pair.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = pair.slice(0, eqIdx).trim();
    const val = pair.slice(eqIdx + 1);
    fields[key] = decodeField(val);
  }

  const entryId = fields.id || "";
  if (!entryId) return null;

  const strippedText = text.replace(EVENT_TAG_REGEX, "").trim();

  if (eventType === "completed") {
    return {
      type: "completed",
      entryId,
      workType: fields.work || undefined,
      location: fields.loc || undefined,
      displayText: strippedText || "Work marked as completed",
    };
  }

  if (eventType === "rated") {
    const ratingNum = Number(fields.rating);
    if (!Number.isFinite(ratingNum) || ratingNum < 1 || ratingNum > 5) {
      return null;
    }
    const review = fields.review || undefined;
    return {
      type: "rated",
      entryId,
      rating: Math.round(ratingNum),
      review,
      displayText:
        strippedText ||
        (review
          ? `Rated ${Math.round(ratingNum)}/5 stars — "${review}"`
          : `Rated ${Math.round(ratingNum)}/5 stars`),
    };
  }

  return null;
}

export function formatMessagePreview(text?: string | null): string {
  if (!text) return "";
  const parsed = parseWorkStatusEvent(text);
  if (parsed) return parsed.displayText;
  return text.replace(EVENT_TAG_REGEX, "").trim();
}
