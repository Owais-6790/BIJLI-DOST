"use client";

import { useEffect, useState } from "react";
import { MAX_QUESTION_CHARS } from "@/lib/billAsk";

const SAMPLE_QUESTIONS = [
  "Why did my units change?",
  "When is the due date?",
  "اس بل کی خاص بات کیا ہے؟",
];

function hasUrduScript(text) {
  return typeof text === "string" && /[\u0600-\u06FF]/.test(text);
}

export default function BillQuestionBox({ confirmedBill, comparison }) {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  // Clear previous Q&A answer whenever the confirmed bill changes
  const billSignature = JSON.stringify({
    billingMonth: confirmedBill?.billingMonth ?? null,
    unitsConsumed: confirmedBill?.unitsConsumed ?? null,
    amountDue: confirmedBill?.amountDue ?? null,
    dueDate: confirmedBill?.dueDate ?? null,
    history: confirmedBill?.history ?? [],
  });

  useEffect(() => {
    setAnswer("");
    setError("");
  }, [billSignature]);

  async function handleAsk(event) {
    event.preventDefault();
    const trimmed = question.trim();
    setError("");

    if (!trimmed) {
      setError("Please type a question in Urdu or English.");
      return;
    }

    if (trimmed.length > MAX_QUESTION_CHARS) {
      setError(
        `Question is too long (maximum ${MAX_QUESTION_CHARS} characters).`
      );
      return;
    }

    setIsLoading(true);
    try {
      // Send ONLY confirmed non-PII bill fields and plain-JS comparison
      const payload = {
        question: trimmed,
        bill: {
          billingMonth: confirmedBill.billingMonth ?? null,
          unitsConsumed: confirmedBill.unitsConsumed ?? null,
          amountDue: confirmedBill.amountDue ?? null,
          dueDate: confirmedBill.dueDate ?? null,
          history: Array.isArray(confirmedBill.history)
            ? confirmedBill.history
            : [],
        },
        comparison: comparison || null,
      };

      const response = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(
          data?.error ||
            "Could not get an answer right now. Please try again."
        );
      }

      if (!data?.answer) {
        throw new Error("No answer was returned. Please try again.");
      }

      setAnswer(data.answer);
    } catch (err) {
      setAnswer("");
      setError(
        err?.message ||
          "Could not get an answer right now. Please check your connection and try again."
      );
    } finally {
      setIsLoading(false);
    }
  }

  const answerIsUrdu = hasUrduScript(answer);

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 flex flex-col gap-3">
      <div>
        <h3 className="text-sm font-bold text-[#0f2147]">
          Ask About This Bill (Urdu or English)
        </h3>
        <p dir="rtl" lang="ur" className="mt-0.5 text-xs text-slate-700">
          تصدیق شدہ بل کے بارے میں اردو یا انگریزی میں سوال پوچھیں۔
        </p>
        <p className="mt-0.5 text-[11px] text-slate-500 leading-relaxed">
          Only your confirmed bill numbers and calculated comparison are sent —
          never your photo or personal identifiers.
        </p>
      </div>

      {/* Quick starter prompts */}
      <div className="flex flex-wrap gap-1.5">
        {SAMPLE_QUESTIONS.map((sample) => (
          <button
            key={sample}
            type="button"
            disabled={isLoading}
            onClick={() => {
              setQuestion(sample);
              setError("");
            }}
            dir={hasUrduScript(sample) ? "rtl" : "ltr"}
            className="min-h-[34px] rounded-lg border border-slate-300 bg-white px-2.5 text-[11px] font-medium text-[#0f2147] hover:bg-slate-100 disabled:opacity-60"
          >
            {sample}
          </button>
        ))}
      </div>

      <form onSubmit={handleAsk} className="flex flex-col gap-2">
        <div>
          <div className="flex items-center justify-between mb-1">
            <label
              htmlFor="bill-qa-input"
              className="text-xs font-medium text-slate-700"
            >
              Your question
            </label>
            <span className="text-[11px] text-slate-400">
              {question.length}/{MAX_QUESTION_CHARS}
            </span>
          </div>
          <textarea
            id="bill-qa-input"
            rows={2}
            dir="auto"
            maxLength={MAX_QUESTION_CHARS}
            disabled={isLoading}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="e.g. Why is this bill higher? / میرے یونٹس کیوں بڑھے؟"
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-[#0f2147]/20 disabled:bg-slate-100"
          />
        </div>

        <button
          type="submit"
          disabled={isLoading || !question.trim()}
          className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#0f2147] px-4 text-sm font-bold text-white transition active:scale-[0.99] hover:bg-[#173066] disabled:opacity-60"
        >
          {isLoading ? (
            <>
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#f5a623] border-t-transparent" />
              <span>Checking confirmed bill...</span>
            </>
          ) : (
            <span>Ask Question</span>
          )}
        </button>
      </form>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800"
        >
          {error}
        </div>
      )}

      {answer && (
        <div className="rounded-xl border border-emerald-200 bg-white p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
            Answer (Based on Confirmed Bill)
          </p>
          <p
            dir={answerIsUrdu ? "rtl" : "ltr"}
            lang={answerIsUrdu ? "ur" : "en"}
            className="mt-1 text-sm text-slate-800 leading-relaxed whitespace-pre-line"
          >
            {answer}
          </p>
        </div>
      )}
    </div>
  );
}
