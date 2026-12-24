"use client";

import { useEffect, useRef, useState } from "react";

const TTS_CACHE_VERSION = "v2-verbatim";

export default function ListenButton({ text }) {
  const audioRef = useRef(null);
  const cachedRef = useRef({ key: "", url: "" });
  const cacheKey = text ? `${TTS_CACHE_VERSION}:${text}` : "";

  const [status, setStatus] = useState("idle"); // "idle" | "loading" | "playing" | "paused" | "error"
  const [error, setError] = useState("");

  useEffect(() => {
    // If summary text or cache version changes, stop playback and clear stale cached audio URL
    if (cachedRef.current.key && cachedRef.current.key !== cacheKey) {
      cleanupAudio();
      setStatus("idle");
      setError("");
    }
  }, [cacheKey]);

  useEffect(() => {
    return () => {
      cleanupAudio();
    };
  }, []);

  function cleanupAudio() {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = "";
      audioRef.current = null;
    }
    if (cachedRef.current.url) {
      URL.revokeObjectURL(cachedRef.current.url);
    }
    cachedRef.current = { key: "", url: "" };
  }

  function attachAndPlay(url) {
    if (!audioRef.current) {
      const audio = new Audio();
      audio.onended = () => setStatus("idle");
      audio.onerror = () => {
        setStatus("error");
        setError("Could not play the generated audio.");
      };
      audioRef.current = audio;
    }

    const audio = audioRef.current;
    if (audio.src !== url) {
      audio.src = url;
      audio.currentTime = 0;
    }

    audio
      .play()
      .then(() => setStatus("playing"))
      .catch(() => {
        setStatus("error");
        setError("Playback was blocked or failed. Tap Retry to play.");
      });
  }

  async function handlePlay() {
    if (!text || !text.trim()) return;
    setError("");

    // Resume if paused on existing audio
    if (status === "paused" && audioRef.current) {
      audioRef.current
        .play()
        .then(() => setStatus("playing"))
        .catch(() => {
          setStatus("error");
          setError("Could not resume audio playback.");
        });
      return;
    }

    // Reuse already-generated audio for the same text & cache version
    if (cachedRef.current.key === cacheKey && cachedRef.current.url) {
      if (audioRef.current) {
        audioRef.current.currentTime = 0;
      }
      attachAndPlay(cachedRef.current.url);
      return;
    }

    setStatus("loading");
    try {
      const response = await fetch("/api/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => null);
        throw new Error(
          errData?.error || "Voice playback is unavailable right now."
        );
      }

      const blob = await response.blob();
      if (!blob || blob.size === 0) {
        throw new Error("Received empty audio response.");
      }

      if (cachedRef.current.url) {
        URL.revokeObjectURL(cachedRef.current.url);
      }
      const objectUrl = URL.createObjectURL(blob);
      cachedRef.current = { key: cacheKey, url: objectUrl };
      attachAndPlay(objectUrl);
    } catch (err) {
      setStatus("error");
      setError(
        err?.message || "Voice playback is unavailable right now. You can still read the Urdu summary above."
      );
    }
  }

  function handlePause() {
    if (audioRef.current) {
      audioRef.current.pause();
      setStatus("paused");
    }
  }

  function handleStop() {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setStatus("idle");
  }

  return (
    <div className="mt-3 flex flex-col gap-2">
      <div className="flex items-center gap-2">
        {(status === "idle" || status === "error") && (
          <button
            type="button"
            onClick={handlePlay}
            className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#f5a623] px-4 text-sm font-bold text-[#0f2147] transition active:scale-[0.99] hover:bg-[#e59819]"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="currentColor"
              className="h-4 w-4 shrink-0"
              aria-hidden="true"
            >
              <path d="M11 5L6 9H2v6h4l5 4V5z" />
              <path d="M15.54 8.46a5 5 0 0 1 0 7.07" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" />
            </svg>
            <span>{status === "error" ? "Retry" : "Listen (سنیں)"}</span>
          </button>
        )}

        {status === "loading" && (
          <button
            type="button"
            disabled
            className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-white/15 px-4 text-sm font-semibold text-white"
          >
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#f5a623] border-t-transparent" />
            <span>Generating audio...</span>
          </button>
        )}

        {status === "playing" && (
          <>
            <button
              type="button"
              onClick={handlePause}
              className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#f5a623] px-4 text-sm font-bold text-[#0f2147] transition active:scale-[0.99] hover:bg-[#e59819]"
            >
              <span>Pause</span>
            </button>
            <button
              type="button"
              onClick={handleStop}
              className="min-h-[44px] rounded-xl bg-white/15 px-4 text-sm font-semibold text-white hover:bg-white/25"
            >
              Stop
            </button>
          </>
        )}

        {status === "paused" && (
          <>
            <button
              type="button"
              onClick={handlePlay}
              className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#f5a623] px-4 text-sm font-bold text-[#0f2147] transition active:scale-[0.99] hover:bg-[#e59819]"
            >
              <span>Resume</span>
            </button>
            <button
              type="button"
              onClick={handleStop}
              className="min-h-[44px] rounded-xl bg-white/15 px-4 text-sm font-semibold text-white hover:bg-white/25"
            >
              Stop
            </button>
          </>
        )}
      </div>

      {status === "error" && error && (
        <p role="alert" className="text-xs text-amber-200 leading-relaxed">
          {error}
        </p>
      )}
    </div>
  );
}
