import { hasAnyBillData, sanitizeExtractedBill } from "./billValidation.js";
import { compareWithPreviousMonth } from "./calc.js";

export const MAX_QUESTION_CHARS = 300;

/**
 * Validates and sanitizes a bill-aware Q&A request payload.
 * Ensures ONLY non-PII confirmed bill fields and plain-JS calculated
 * comparison values are retained (no image, no personal identifiers).
 */
export function sanitizeAskPayload(body) {
  const rawQuestion =
    typeof body?.question === "string" ? body.question.trim() : "";

  if (!rawQuestion) {
    return {
      valid: false,
      error: "Please type a question in Urdu or English.",
    };
  }

  if (rawQuestion.length > MAX_QUESTION_CHARS) {
    return {
      valid: false,
      error: `Question is too long (maximum ${MAX_QUESTION_CHARS} characters).`,
    };
  }

  const confirmedBill = sanitizeExtractedBill(body?.bill);
  if (!hasAnyBillData(confirmedBill)) {
    return {
      valid: false,
      error: "Please confirm at least one bill value before asking a question.",
    };
  }

  const comparison = compareWithPreviousMonth(confirmedBill);

  return {
    valid: true,
    error: null,
    question: rawQuestion,
    confirmedBill,
    comparison,
  };
}

/**
 * Builds the strict prompt payload for Gemini Q&A.
 * Gemini receives only confirmed bill JSON + code-calculated comparison JSON
 * and is explicitly instructed never to calculate or invent missing facts.
 */
export function buildAskPrompt({ question, confirmedBill, comparison }) {
  const contextData = {
    confirmedBill: {
      billingMonth: confirmedBill.billingMonth,
      unitsConsumed: confirmedBill.unitsConsumed,
      amountDuePKR: confirmedBill.amountDue,
      dueDate: confirmedBill.dueDate,
      monthlyHistory: confirmedBill.history,
    },
    codeCalculatedComparison: comparison
      ? {
          currentMonth: comparison.currentMonth,
          currentUnits: comparison.currentUnits,
          previousMonth: comparison.previousMonth,
          previousUnits: comparison.previousUnits,
          unitDifference: comparison.unitDiff,
          percentChange: comparison.percentChange,
          direction: comparison.direction,
        }
      : null,
  };

  return [
    "You are Bijli Dost's helpful electricity bill assistant for households in Pakistan.",
    "STRICT RULES:",
    "1. Answer ONLY using the JSON data provided below (confirmedBill and codeCalculatedComparison). Do NOT assume or invent any facts.",
    "2. NEVER perform arithmetic or calculations (never divide amountDuePKR by unitsConsumed, never compute averages, taxes, slabs, or savings). Only reference numbers already given in the JSON.",
    "3. If the provided JSON does not contain enough data to answer the question (such as tariff rates, taxes, meter readings, specific appliances, or missing/null fields), state clearly that the supplied bill data does not support answering that.",
    "4. Frame any possible reasons for usage changes as possibilities (e.g. weather or appliance usage), not confirmed facts.",
    "5. Reply in the same language as the user's question (simple Urdu script if asked in Urdu, or simple English if asked in English). Keep your reply clear and concise (2 to 4 sentences).",
    "",
    "CONFIRMED_AND_CALCULATED_DATA_JSON:",
    JSON.stringify(contextData),
    "",
    `USER_QUESTION: ${question}`,
  ].join("\n");
}
