"use client";

import React, { useState, useRef, useEffect } from "react";
import Script from "next/script";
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

declare global {
  interface Window {
    YT: any;
    onYouTubeIframeAPIReady: () => void;
  }
}

interface PendingTrack {
  url: string;
  startSec: number;
  durationSec: number;
  onDone?: () => void;
}

export default function CousinGift() {
  const [slides, setSlides] = useState<SlideRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [started, setStarted] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [subIndex, setSubIndex] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [activeVoiceIndex, setActiveVoiceIndex] = useState<number | null>(null);
  const [audioStatus, setAudioStatus] = useState<string>("");
  const [ytScriptLoaded, setYtScriptLoaded] = useState(false);

  const playerRef = useRef<any>(null);
  const playerReadyRef = useRef(false);
  const pendingTrackRef = useRef<PendingTrack | null>(null);
  const fadeIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const stopTimerRef = useRef<NodeJS.Timeout | null>(null);
  const fadeOutEndTimerRef = useRef<NodeJS.Timeout | null>(null);
  const currentVolRef = useRef(0);
  const isMutedRef = useRef(false);

  useEffect(() => {
    isMutedRef.current = isMuted;
    if (!playerRef.current || !playerReadyRef.current) return;
    if (isMuted) {
      playerRef.current.mute();
    } else {
      playerRef.current.unMute();
      playerRef.current.setVolume(currentVolRef.current || 100);
    }
  }, [isMuted]);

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
    if (!playerRef.current || !playerReadyRef.current) {
      if (onComplete) onComplete();
      return;
    }

    const startVol = currentVolRef.current;
    const steps = 15;
    const stepTime = Math.max(20, Math.floor(durationMs / steps));
    let currentStep = 0;

    fadeIntervalRef.current = setInterval(() => {
      currentStep++;
      const progress = currentStep / steps;
      const nextVol = Math.round(startVol + (target - startVol) * progress);
      currentVolRef.current = nextVol;

      if (!isMutedRef.current) {
        playerRef.current?.unMute?.();
        playerRef.current?.setVolume?.(nextVol);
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
    onDone?: () => void
  ) => {
    clearAllTimers();
    const videoId = extractYouTubeId(url);

    if (!videoId) {
      setAudioStatus("");
      if (playerRef.current && playerReadyRef.current) {
        fadeVolumeTo(0, 350, () => {
          playerRef.current?.pauseVideo?.();
        });
      }
      return;
    }

    if (!playerRef.current || !playerReadyRef.current) {
      pendingTrackRef.current = { url, startSec, durationSec, onDone };
      setAudioStatus("Initializing audio...");
      return;
    }

    const player = playerRef.current;

    const startNewTrack = () => {
      const start = Math.max(0, Number(startSec) || 0);
      const duration = Math.max(2, Number(durationSec) || 30);

      setAudioStatus("Playing");
      currentVolRef.current = 0;
      player.setVolume(0);
      if (isMutedRef.current) {
        player.mute();
      } else {
        player.unMute();
      }

      player.loadVideoById({
        videoId,
        startSeconds: start,
      });
      player.playVideo();

      // Smooth 800ms fade-in
      fadeVolumeTo(100, 800);

      // Smooth 800ms fade-out before clip finishes
      const fadeOutDelay = Math.max(500, (duration - 0.8) * 1000);
      fadeOutEndTimerRef.current = setTimeout(() => {
        fadeVolumeTo(0, 750);
      }, fadeOutDelay);

      stopTimerRef.current = setTimeout(() => {
        player.pauseVideo?.();
        currentVolRef.current = 0;
        setAudioStatus("");
        if (onDone) onDone();
      }, duration * 1000);
    };

    if (currentVolRef.current > 5) {
      fadeVolumeTo(0, 350, startNewTrack);
    } else {
      startNewTrack();
    }
  };

  // Poll until window.YT.Player is available and mount immediately
  useEffect(() => {
    if (loading || slides.length === 0) return;

    const tryInit = () => {
      if (playerRef.current) return true;
      if (typeof window !== "undefined" && window.YT && window.YT.Player) {
        const el = document.getElementById("yt-smooth-player");
        if (!el) return false;

        playerRef.current = new window.YT.Player("yt-smooth-player", {
          height: "200",
          width: "200",
          videoId: "PUV6mStF8AY",
          playerVars: {
            autoplay: 0,
            controls: 0,
            playsinline: 1,
            rel: 0,
            origin: window.location.origin,
          },
          events: {
            onReady: () => {
              playerReadyRef.current = true;
              setAudioStatus("");
              if (pendingTrackRef.current) {
                const queued = pendingTrackRef.current;
                pendingTrackRef.current = null;
                playSmoothClip(
                  queued.url,
                  queued.startSec,
                  queued.durationSec,
                  queued.onDone
                );
              }
            },
            onError: (e: any) => {
              if (e?.data === 101 || e?.data === 150) {
                setAudioStatus("Video blocked by uploader—use a lyric/audio link");
              } else {
                setAudioStatus(`Audio error (${e?.data})—try another link`);
              }
            },
          },
        });
        return true;
      }
      return false;
    };

    if (!tryInit()) {
      const poll = setInterval(() => {
        if (tryInit()) clearInterval(poll);
      }, 250);
      return () => clearInterval(poll);
    }
  }, [loading, slides.length, ytScriptLoaded]);

  useEffect(() => {
    return () => clearAllTimers();
  }, []);

  const triggerAudioForSlide = (slide: SlideRecord | undefined, itemIdx = 0) => {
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
          chosen.durationSeconds
        );
        return;
      }
    }
    playSmoothClip(
      slide.youtube_url,
      slide.start_seconds,
      slide.duration_seconds
    );
  };

  const handleOpenGift = () => {
    setStarted(true);
    setCurrentIndex(0);
    setSubIndex(0);
    triggerAudioForSlide(slides[0], 0);
  };

  const handleChangeSlide = (nextIdx: number) => {
    setActiveVoiceIndex(null);
    setSubIndex(0);
    setCurrentIndex(nextIdx);
    triggerAudioForSlide(slides[nextIdx], 0);
  };

  const handleChangeCarouselItem = (nextSubIdx: number) => {
    setSubIndex(nextSubIdx);
    triggerAudioForSlide(slides[currentIndex], nextSubIdx);
  };

  const playCharacterVoice = (
    url: string,
    startSec: number,
    durationSec: number,
    idx: number
  ) => {
    setActiveVoiceIndex(idx);
    playSmoothClip(url, startSec, durationSec, () => {
      setActiveVoiceIndex(null);
    });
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
      <Script
        src="https://youtube.com"
        strategy="afterInteractive"
        onLoad={() => setYtScriptLoaded(true)}
      />

      {/* Full-opacity 200x200 player tucked behind the main card so browsers never throttle it */}
      <div className="pointer-events-none fixed bottom-4 right-4 z-0 h-[200px] w-[200px] overflow-hidden">
        <div id="yt-smooth-player" />
      </div>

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
            {/* Top Progress & Controls */}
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

              <div className="flex items-center justify-between">
                <span className="text-xs font-bold tracking-widest text-white/70 uppercase">
                  For You
                </span>
                <div className="flex items-center gap-2">
                  {(currentSlide.youtube_url ||
                    activeCarouselItem?.youtubeUrl) && (
                    <button
                      onClick={() => triggerAudioForSlide(currentSlide, subIndex)}
                      className="flex items-center gap-1 rounded-full bg-white/20 px-3 py-1.5 text-xs font-bold backdrop-blur-md hover:bg-white/30"
                    >
                      <Music className="h-3.5 w-3.5" /> Replay Song
                    </button>
                  )}
                  <button
                    onClick={() => setIsMuted(!isMuted)}
                    className="rounded-full bg-black/30 p-2 backdrop-blur-md hover:bg-black/50"
                    aria-label="Toggle Mute"
                  >
                    {isMuted ? (
                      <VolumeX className="h-4 w-4" />
                    ) : (
                      <Volume2 className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {audioStatus && audioStatus !== "Playing" && (
                <p className="rounded-xl bg-black/40 border border-white/15 px-3 py-1.5 text-xs text-white/80">
                  {audioStatus}
                </p>
              )}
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
                    onClick={() => handleChangeSlide(0)}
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
                onClick={() => handleChangeSlide(Math.max(0, currentIndex - 1))}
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
                  handleChangeSlide(Math.min(slides.length - 1, currentIndex + 1))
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
