"use client";

import React, { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Volume2,
  VolumeX,
  Play,
  RotateCcw,
  ChevronRight,
  ChevronLeft,
  Music,
} from "lucide-react";
import {
  supabase,
  SlideRecord,
  SlideSubItem,
  extractYouTubeId,
} from "@/lib/supabase";

type SfxType = "open" | "next" | "back" | "pop";

export default function CousinGift() {
  const [slides, setSlides] = useState<SlideRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [started, setStarted] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [subIndex, setSubIndex] = useState(0);
  const [volume, setVolume] = useState(45);
  const [isMuted, setIsMuted] = useState(false);
  const [activeVoiceIndex, setActiveVoiceIndex] = useState<number | null>(null);
  const [iframeUrl, setIframeUrl] = useState<string>("");

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const fadeIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const stopTimerRef = useRef<NodeJS.Timeout | null>(null);
  const fadeOutEndTimerRef = useRef<NodeJS.Timeout | null>(null);
  const currentVolRef = useRef(0);
  const maxVolRef = useRef(45);
  const isMutedRef = useRef(false);
  const currentTrackKeyRef = useRef<string>("");

  const playSfx = (type: SfxType) => {
    if (isMutedRef.current || maxVolRef.current === 0) return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === "suspended") ctx.resume();

      const now = ctx.currentTime;
      const masterGain = (maxVolRef.current / 100) * 0.25;

      if (type === "open") {
        const notes = [523.25, 659.25, 783.99];
        notes.forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(freq, now + i * 0.08);

          gain.gain.setValueAtTime(0.001, now + i * 0.08);
          gain.gain.exponentialRampToValueAtTime(
            masterGain,
            now + i * 0.08 + 0.03
          );
          gain.gain.exponentialRampToValueAtTime(
            0.0001,
            now + i * 0.08 + 0.45
          );

          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + i * 0.08);
          osc.stop(now + i * 0.08 + 0.48);
        });
      } else if (type === "next" || type === "back") {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        const startFreq = type === "next" ? 260 : 420;
        const endFreq = type === "next" ? 520 : 240;

        osc.frequency.setValueAtTime(startFreq, now);
        osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.14);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(masterGain * 0.7, now + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.18);
      } else if (type === "pop") {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(480, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.07);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(masterGain * 0.85, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.1);
      }
    } catch {
      // Ignore if blocked
    }
  };

  const sendYTCommand = (func: string, args: unknown[] = []) => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(
      JSON.stringify({ event: "command", func, args }),
      "*"
    );
  };

  useEffect(() => {
    maxVolRef.current = volume;
    isMutedRef.current = isMuted;

    if (isMuted || volume === 0) {
      sendYTCommand("mute");
    } else {
      sendYTCommand("unMute");
      if (fadeIntervalRef.current) clearInterval(fadeIntervalRef.current);
      currentVolRef.current = volume;
      sendYTCommand("setVolume", [volume]);
    }
  }, [volume, isMuted]);

  useEffect(() => {
    async function load() {
      const { data } = await supabase
        .from("slides")
        .select("*")
        .order("sort_order", { ascending: true });
      if (data) setSlides(data);
      setLoading(false);
    }
    load();
    return () => clearAllTimers();
  }, []);

  const clearAllTimers = () => {
    if (fadeIntervalRef.current) clearInterval(fadeIntervalRef.current);
    if (stopTimerRef.current) clearTimeout(stopTimerRef.current);
    if (fadeOutEndTimerRef.current) clearTimeout(fadeOutEndTimerRef.current);
  };

  const fadeVolumeTo = (
    target: number,
    durationMs: number,
    onComplete?: () => void
  ) => {
    if (fadeIntervalRef.current) clearInterval(fadeIntervalRef.current);

    const startVol = currentVolRef.current;
    const steps = 15;
    const stepTime = Math.max(20, Math.floor(durationMs / steps));
    let currentStep = 0;

    fadeIntervalRef.current = setInterval(() => {
      currentStep++;
      const progress = currentStep / steps;
      const nextVol = Math.round(startVol + (target - startVol) * progress);
      currentVolRef.current = nextVol;

      if (!isMutedRef.current && maxVolRef.current > 0) {
        sendYTCommand("unMute");
        sendYTCommand("setVolume", [nextVol]);
      }

      if (currentStep >= steps) {
        if (fadeIntervalRef.current) clearInterval(fadeIntervalRef.current);
        currentVolRef.current = target;
        if (onComplete) onComplete();
      }
    }, stepTime);
  };

  const playSmoothClip = (
    url: string,
    startSec: number,
    durationSec: number,
    onDone?: () => void,
    forceRestart = false
  ) => {
    const videoId = extractYouTubeId(url);
    const start = Math.max(0, Number(startSec) || 0);
    const duration = Math.max(2, Number(durationSec) || 30);
    const trackKey = videoId ? `${videoId}-${start}-${duration}` : "";

    // Keep playing seamlessly if the exact same background song is already active
    if (
      !forceRestart &&
      trackKey &&
      iframeUrl &&
      currentTrackKeyRef.current === trackKey
    ) {
      return;
    }

    clearAllTimers();

    if (!videoId) {
      currentTrackKeyRef.current = "";
      if (iframeUrl && currentVolRef.current > 2) {
        fadeVolumeTo(0, 350, () => setIframeUrl(""));
      } else {
        setIframeUrl("");
        currentVolRef.current = 0;
      }
      return;
    }

    const launchIframe = () => {
      currentVolRef.current = 0;
      currentTrackKeyRef.current = trackKey;
      const embedBase = ["https://www.", "youtube.com", "/embed/"].join("");
      const params = new URLSearchParams({
        autoplay: "1",
        enablejsapi: "1",
        start: String(start),
        end: String(start + duration),
        mute: isMutedRef.current || maxVolRef.current === 0 ? "1" : "0",
        playsinline: "1",
        rel: "0",
        t: String(Date.now()),
      });
      setIframeUrl(`${embedBase}${videoId}?${params.toString()}`);

      setTimeout(() => {
        sendYTCommand("setVolume", [0]);
        if (!isMutedRef.current && maxVolRef.current > 0) {
          sendYTCommand("unMute");
          fadeVolumeTo(maxVolRef.current, 900);
        }
      }, 500);

      const fadeOutDelay = Math.max(800, (duration - 0.9) * 1000);
      fadeOutEndTimerRef.current = setTimeout(() => {
        fadeVolumeTo(0, 800);
      }, fadeOutDelay);

      stopTimerRef.current = setTimeout(() => {
        setIframeUrl("");
        currentVolRef.current = 0;
        currentTrackKeyRef.current = "";
        if (onDone) onDone();
      }, duration * 1000);
    };

    if (iframeUrl && currentVolRef.current > 2) {
      fadeVolumeTo(0, 350, launchIframe);
    } else {
      launchIframe();
    }
  };

  const triggerAudioForSlide = (
    slide: SlideRecord | undefined,
    itemIdx = 0,
    forceRestart = false
  ) => {
    if (!slide) return;
    const items: SlideSubItem[] = Array.isArray(slide.characters)
      ? slide.characters
      : [];
    if (slide.type === "carousel" && items.length > 0) {
      const chosen = items[itemIdx] || items[0];
      if (chosen?.youtubeUrl) {
        playSmoothClip(
          chosen.youtubeUrl,
          chosen.startSeconds,
          chosen.durationSeconds,
          undefined,
          forceRestart
        );
        return;
      }
    }
    playSmoothClip(
      slide.youtube_url,
      slide.start_seconds,
      slide.duration_seconds,
      undefined,
      forceRestart
    );
  };

  const handleOpenGift = () => {
    playSfx("open");
    setStarted(true);
    setCurrentIndex(0);
    setSubIndex(0);
    triggerAudioForSlide(slides[0], 0, true);
  };

  const handleChangeSlide = (nextIdx: number, sfx: SfxType = "next") => {
    playSfx(sfx);
    setActiveVoiceIndex(null);
    setSubIndex(0);
    setCurrentIndex(nextIdx);
    triggerAudioForSlide(slides[nextIdx], 0, false);
  };

  const handleChangeCarouselItem = (nextSubIdx: number) => {
    playSfx("pop");
    setSubIndex(nextSubIdx);
    triggerAudioForSlide(slides[currentIndex], nextSubIdx, false);
  };

  const playCharacterVoice = (
    url: string,
    startSec: number,
    durationSec: number,
    idx: number
  ) => {
    playSfx("pop");
    setActiveVoiceIndex(idx);
    playSmoothClip(
      url,
      startSec,
      durationSec,
      () => {
        setActiveVoiceIndex(null);
      },
      true
    );
  };

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-black text-white">
        <p className="text-sm tracking-widest uppercase text-white/60">
          Loading...
        </p>
      </main>
    );
  }

  if (slides.length === 0) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-black p-6 text-center text-white">
        <p className="text-lg font-bold">No slides created yet!</p>
        <a
          href="/admin"
          className="rounded-full bg-emerald-400 px-6 py-2.5 text-sm font-bold text-black"
        >
          Go to Admin Dashboard
        </a>
      </main>
    );
  }

  const currentSlide = slides[currentIndex];
  const subItems: SlideSubItem[] = Array.isArray(currentSlide?.characters)
    ? currentSlide.characters
    : [];
  const activeCarouselItem =
    currentSlide?.type === "carousel" && subItems.length > 0
      ? subItems[subIndex] || subItems[0]
      : null;

  return (
    <main className="relative flex min-h-screen w-full items-center justify-center bg-black text-white overflow-hidden select-none">
      {iframeUrl && (
        <iframe
          ref={iframeRef}
          key={iframeUrl}
          src={iframeUrl}
          allow="autoplay; encrypted-media"
          className="pointer-events-none fixed bottom-4 right-4 z-0 h-[200px] w-[200px]"
          title="Song Player"
        />
      )}

      <div className="relative z-10 h-[100dvh] w-full max-w-md overflow-hidden bg-black sm:h-[820px] sm:rounded-3xl sm:border sm:border-white/15 shadow-2xl">
        {!started ? (
          <div className="flex h-full flex-col items-center justify-center bg-gradient-to-br from-emerald-500 via-zinc-900 to-black p-8 text-center">
            <h1 className="mb-8 text-3xl font-black tracking-tight leading-snug">
              A special gift made just for you.
            </h1>
            <button
              onClick={handleOpenGift}
              className="flex items-center gap-2 rounded-full bg-emerald-400 px-8 py-4 text-base font-bold text-black transition hover:scale-105 active:scale-95"
            >
              <Play className="h-5 w-5 fill-black" />
              Tap to Open
            </button>
          </div>
        ) : (
          <div
            className={`relative flex h-full flex-col justify-between bg-gradient-to-b ${currentSlide.bg_gradient} p-6 transition-colors duration-700`}
          >
            {/* Top Progress & Volume Controls */}
            <div className="z-20 space-y-3">
              <div className="flex gap-1.5">
                {slides.map((s, idx) => (
                  <div
                    key={s.id}
                    className="h-1 flex-1 overflow-hidden rounded-full bg-white/25"
                  >
                    <div
                      className={`h-full bg-white transition-all duration-300 ${
                        idx <= currentIndex ? "w-full" : "w-0"
                      }`}
                    />
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold tracking-widest text-white/70 uppercase shrink-0">
                  For You
                </span>

                <div className="flex items-center gap-2">
                  {(currentSlide.youtube_url ||
                    activeCarouselItem?.youtubeUrl) && (
                    <button
                      onClick={() => {
                        playSfx("pop");
                        triggerAudioForSlide(currentSlide, subIndex, true);
                      }}
                      className="flex items-center gap-1 rounded-full bg-white/20 px-3 py-1.5 text-xs font-bold backdrop-blur-md hover:bg-white/30 shrink-0"
                    >
                      <Music className="h-3.5 w-3.5" /> Replay
                    </button>
                  )}

                  {/* Volume Slider + Mute Pill */}
                  <div className="flex items-center gap-1.5 rounded-full bg-black/35 px-2.5 py-1.5 backdrop-blur-md">
                    <button
                      onClick={() => setIsMuted(!isMuted)}
                      className="hover:opacity-80"
                      aria-label="Toggle Mute"
                    >
                      {isMuted || volume === 0 ? (
                        <VolumeX className="h-4 w-4 text-white/70" />
                      ) : (
                        <Volume2 className="h-4 w-4" />
                      )}
                    </button>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={isMuted ? 0 : volume}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setVolume(val);
                        if (val > 0 && isMuted) setIsMuted(false);
                      }}
                      aria-label="Volume"
                      className="h-1 w-16 cursor-pointer accent-white bg-white/30 rounded-lg"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Slide Body */}
            <AnimatePresence mode="wait">
              <motion.div
                key={currentSlide.id}
                initial={{ opacity: 0, y: 24, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -24, scale: 0.96 }}
                transition={{ duration: 0.35 }}
                className="z-10 my-auto flex flex-col gap-3 overflow-y-auto py-2"
              >
                {currentSlide.tag && (
                  <span className="w-fit rounded-full bg-white/15 px-3 py-1 text-xs font-extrabold tracking-widest uppercase">
                    {currentSlide.tag}
                  </span>
                )}

                {currentSlide.type !== "carousel" && (
                  <>
                    {currentSlide.image_url && (
                      <img
                        src={currentSlide.image_url}
                        alt={currentSlide.title}
                        className="h-48 w-full rounded-2xl object-cover border border-white/15 shadow-lg"
                      />
                    )}
                    <h2 className="text-3xl font-black leading-tight tracking-tight">
                      {currentSlide.title}
                    </h2>
                    <p className="text-sm text-white/85 leading-relaxed">
                      {currentSlide.subtitle}
                    </p>
                  </>
                )}

                {currentSlide.type === "carousel" && activeCarouselItem && (
                  <div className="space-y-3">
                    <h2 className="text-2xl font-black leading-tight tracking-tight">
                      {currentSlide.title}
                    </h2>
                    {currentSlide.subtitle && (
                      <p className="text-xs text-white/75">
                        {currentSlide.subtitle}
                      </p>
                    )}

                    <div className="relative rounded-2xl border border-white/15 bg-black/35 p-4 backdrop-blur-md space-y-3">
                      {activeCarouselItem.imageUrl && (
                        <img
                          src={activeCarouselItem.imageUrl}
                          alt={activeCarouselItem.title}
                          className="h-44 w-full rounded-xl object-cover"
                        />
                      )}
                      <div>
                        <h3 className="text-xl font-extrabold">
                          {activeCarouselItem.title}
                        </h3>
                        {activeCarouselItem.subtitle && (
                          <p className="text-xs font-semibold text-emerald-300">
                            {activeCarouselItem.subtitle}
                          </p>
                        )}
                        {activeCarouselItem.note && (
                          <p className="mt-1.5 text-sm text-white/85 leading-relaxed">
                            {activeCarouselItem.note}
                          </p>
                        )}
                      </div>

                      {subItems.length > 1 && (
                        <div className="flex items-center justify-between pt-2 border-t border-white/10">
                          <button
                            onClick={() =>
                              handleChangeCarouselItem(
                                subIndex === 0 ? subItems.length - 1 : subIndex - 1
                              )
                            }
                            className="flex items-center gap-1 rounded-full bg-white/15 px-3 py-1.5 text-xs font-bold hover:bg-white/25"
                          >
                            <ChevronLeft className="h-4 w-4" /> Prev
                          </button>
                          <span className="text-xs font-bold text-white/70">
                            {subIndex + 1} / {subItems.length}
                          </span>
                          <button
                            onClick={() =>
                              handleChangeCarouselItem(
                                subIndex === subItems.length - 1 ? 0 : subIndex + 1
                              )
                            }
                            className="flex items-center gap-1 rounded-full bg-white/15 px-3 py-1.5 text-xs font-bold hover:bg-white/25"
                          >
                            Next <ChevronRight className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {currentSlide.type === "characters" && subItems.length > 0 && (
                  <div className="mt-1 flex flex-col gap-2.5">
                    {subItems.map((char, idx) => {
                      const isPlaying = activeVoiceIndex === idx;
                      const charName = char.title || (char as any).name || "";
                      const charFrom = char.subtitle || (char as any).from || "";
                      return (
                        <button
                          key={idx}
                          onClick={() =>
                            playCharacterVoice(
                              char.youtubeUrl,
                              char.startSeconds || 0,
                              char.durationSeconds || 10,
                              idx
                            )
                          }
                          className={`flex items-center gap-3 rounded-2xl border p-3 text-left transition ${
                            isPlaying
                              ? "border-amber-300 bg-white/25 scale-[1.02]"
                              : "border-white/15 bg-black/30 hover:bg-black/45"
                          }`}
                        >
                          {char.imageUrl && (
                            <img
                              src={char.imageUrl}
                              alt={charName}
                              className="h-12 w-12 shrink-0 rounded-xl object-cover"
                            />
                          )}
                          <div className="flex-1">
                            <div className="flex items-center justify-between">
                              <span className="text-base font-extrabold">
                                {charName}
                              </span>
                              <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-bold">
                                {isPlaying ? "Playing..." : "Tap Voice"}
                              </span>
                            </div>
                            <span className="block text-xs font-medium text-amber-200">
                              {charFrom}
                            </span>
                            <p className="mt-1 text-xs text-white/80">
                              {char.note}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {currentSlide.type === "outro" && (
                  <button
                    onClick={() => handleChangeSlide(0, "open")}
                    className="mt-2 flex w-fit items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-bold text-black transition hover:scale-105"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Replay
                  </button>
                )}
              </motion.div>
            </AnimatePresence>

            {/* Main Slide Navigation */}
            <div className="z-20 flex items-center justify-between pt-3">
              <button
                onClick={() =>
                  handleChangeSlide(Math.max(0, currentIndex - 1), "back")
                }
                disabled={currentIndex === 0}
                className="flex items-center gap-1 rounded-full bg-white/10 px-4 py-2 text-sm font-semibold disabled:opacity-25"
              >
                <ChevronLeft className="h-4 w-4" />
                Back
              </button>
              <span className="text-xs font-medium text-white/60">
                {currentIndex + 1} / {slides.length}
              </span>
              <button
                onClick={() =>
                  handleChangeSlide(
                    Math.min(slides.length - 1, currentIndex + 1),
                    "next"
                  )
                }
                disabled={currentIndex === slides.length - 1}
                className="flex items-center gap-1 rounded-full bg-white px-5 py-2 text-sm font-bold text-black disabled:opacity-25"
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
