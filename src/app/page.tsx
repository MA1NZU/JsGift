"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Volume2, VolumeX, Play, RotateCcw, ChevronRight, ChevronLeft, Music } from "lucide-react";
import { supabase, SlideRecord } from "@/lib/supabase";

declare global {
  interface Window {
    YT: any;
    onYouTubeIframeAPIReady: () => void;
  }
}

function getCleanYouTubeId(url: string): string | null {
  if (!url) return null;
  const match = url.match(
    /(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/|v\/)|music\.youtube\.com\/watch\?v=)([a-zA-Z0-9_-]{11})/
  );
  return match ? match[1] : null;
}

export default function CousinGift() {
  const [slides, setSlides] = useState<SlideRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [started, setStarted] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [activeVoiceIndex, setActiveVoiceIndex] = useState<number | null>(null);
  const [playerReady, setPlayerReady] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);

  const playerRef = useRef<any>(null);
  const stopTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Fetch slides from Supabase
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

  // Initialize YouTube IFrame API
  useEffect(() => {
    const initPlayer = () => {
      if (playerRef.current) return;
      playerRef.current = new window.YT.Player("yt-audio-player", {
        height: "200",
        width: "200",
        playerVars: {
          autoplay: 0,
          controls: 0,
          playsinline: 1,
          rel: 0,
          origin: typeof window !== "undefined" ? window.location.origin : "",
        },
        events: {
          onReady: () => {
            setPlayerReady(true);
          },
          onStateChange: (event: any) => {
            // 1 = PLAYING, 2 = PAUSED, 0 = ENDED
            if (event.data === 1) {
              setIsPlayingAudio(true);
            } else if (event.data === 2 || event.data === 0) {
              setIsPlayingAudio(false);
            }
          },
        },
      });
    };

    if (window.YT && window.YT.Player) {
      initPlayer();
    } else {
      const tag = document.createElement("script");
      tag.src = "https://youtube.com";
      document.body.appendChild(tag);
      window.onYouTubeIframeAPIReady = initPlayer;
    }

    return () => {
      if (stopTimerRef.current) clearTimeout(stopTimerRef.current);
    };
  }, []);

  const playYouTubeClip = useCallback(
    (url: string, startSec: number, durationSec: number, onDone?: () => void) => {
      if (stopTimerRef.current) clearTimeout(stopTimerRef.current);
      const videoId = getCleanYouTubeId(url);

      if (!videoId || !playerRef.current?.loadVideoById) {
        if (playerRef.current?.stopVideo) {
          playerRef.current.stopVideo();
          setIsPlayingAudio(false);
        }
        return;
      }

      playerRef.current.loadVideoById({
        videoId,
        startSeconds: Number(startSec) || 0,
      });

      if (isMuted) {
        playerRef.current.mute();
      } else {
        playerRef.current.unMute();
        playerRef.current.setVolume(100);
      }

      playerRef.current.playVideo();

      stopTimerRef.current = setTimeout(() => {
        playerRef.current?.pauseVideo();
        setIsPlayingAudio(false);
        if (onDone) onDone();
      }, (Number(durationSec) || 30) * 1000);
    },
    [isMuted]
  );

  const currentSlide = slides[currentIndex];

  // Play slide's YouTube segment when advancing slides or once player finishes loading
  useEffect(() => {
    if (!started || !currentSlide || !playerReady) return;
    setActiveVoiceIndex(null);

    if (currentSlide.youtube_url) {
      playYouTubeClip(
        currentSlide.youtube_url,
        currentSlide.start_seconds || 0,
        currentSlide.duration_seconds || 30
      );
    } else {
      playerRef.current?.pauseVideo?.();
      setIsPlayingAudio(false);
    }
  }, [currentIndex, started, playerReady, currentSlide, playYouTubeClip]);

  useEffect(() => {
    if (!playerRef.current?.mute) return;
    if (isMuted) {
      playerRef.current.mute();
    } else {
      playerRef.current.unMute();
      playerRef.current.setVolume(100);
    }
  }, [isMuted]);

  const handleOpenGift = () => {
    setStarted(true);
    // Unlock audio directly inside the user's click event
    if (playerReady && slides[0]?.youtube_url) {
      playYouTubeClip(
        slides[0].youtube_url,
        slides[0].start_seconds || 0,
        slides[0].duration_seconds || 30
      );
    }
  };

  const playCharacterVoice = (url: string, startSec: number, durationSec: number, idx: number) => {
    setActiveVoiceIndex(idx);
    playYouTubeClip(url, startSec, durationSec, () => {
      setActiveVoiceIndex(null);
    });
  };

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-black text-white">
        <p className="text-sm tracking-widest uppercase text-white/60">Loading Your Gift...</p>
      </main>
    );
  }

  if (slides.length === 0) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-black p-6 text-center text-white">
        <p className="text-lg font-bold">No slides created yet!</p>
        <a href="/admin" className="rounded-full bg-emerald-400 px-6 py-2.5 text-sm font-bold text-black">
          Go to Admin Dashboard
        </a>
      </main>
    );
  }

  return (
    <main className="relative flex min-h-screen w-full items-center justify-center bg-black text-white overflow-hidden select-none">
      {/* In-Viewport Invisible YouTube Player (prevents browser background-tab throttling) */}
      <div className="pointer-events-none fixed bottom-0 right-0 h-1 w-1 overflow-hidden opacity-0">
        <div id="yt-audio-player" />
      </div>

      <div className="relative h-[100dvh] w-full max-w-md overflow-hidden sm:h-[820px] sm:rounded-3xl sm:border sm:border-white/15 shadow-2xl">
        {!started ? (
          <div className="flex h-full flex-col items-center justify-center bg-gradient-to-br from-emerald-500 via-zinc-900 to-black p-8 text-center">
            <span className="mb-4 rounded-full bg-white/15 px-4 py-1 text-xs font-bold tracking-widest uppercase">
              Turn Your Sound On
            </span>
            <h1 className="mb-3 text-4xl font-black tracking-tight">A Little Gift For You</h1>
            <p className="mb-8 text-sm text-white/75">
              I put together something special just for you—complete with songs, photos, and voicelines.
            </p>
            <button
              onClick={handleOpenGift}
              className="flex items-center gap-2 rounded-full bg-emerald-400 px-8 py-4 text-base font-bold text-black transition hover:scale-105"
            >
              <Play className="h-5 w-5 fill-black" />
              Tap to Open
            </button>
          </div>
        ) : (
          <div className={`relative flex h-full flex-col justify-between bg-gradient-to-b ${currentSlide.bg_gradient} p-6 transition-colors duration-700`}>
            {/* Top Progress & Mute */}
            <div className="z-20 space-y-3">
              <div className="flex gap-1.5">
                {slides.map((s, idx) => (
                  <div key={s.id} className="h-1 flex-1 overflow-hidden rounded-full bg-white/25">
                    <div className={`h-full bg-white transition-all duration-300 ${idx <= currentIndex ? "w-full" : "w-0"}`} />
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold tracking-widest text-white/70 uppercase">For You</span>
                <div className="flex items-center gap-2">
                  {currentSlide.youtube_url && !isPlayingAudio && (
                    <button
                      onClick={() =>
                        playYouTubeClip(
                          currentSlide.youtube_url,
                          currentSlide.start_seconds || 0,
                          currentSlide.duration_seconds || 30
                        )
                      }
                      className="flex items-center gap-1 rounded-full bg-white/20 px-3 py-1.5 text-xs font-bold backdrop-blur-md hover:bg-white/30"
                    >
                      <Music className="h-3.5 w-3.5" /> Play Song
                    </button>
                  )}
                  <button
                    onClick={() => setIsMuted(!isMuted)}
                    className="rounded-full bg-black/30 p-2 backdrop-blur-md hover:bg-black/50"
                    aria-label="Toggle Mute"
                  >
                    {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                  </button>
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
                className="z-10 my-auto flex flex-col gap-4 overflow-y-auto py-2"
              >
                {currentSlide.tag && (
                  <span className="w-fit rounded-full bg-white/15 px-3 py-1 text-xs font-extrabold tracking-widest uppercase">
                    {currentSlide.tag}
                  </span>
                )}

                {currentSlide.image_url && (
                  <img
                    src={currentSlide.image_url}
                    alt={currentSlide.title}
                    className="h-48 w-full rounded-2xl object-cover border border-white/15 shadow-lg"
                  />
                )}

                <h2 className="text-3xl font-black leading-tight tracking-tight">{currentSlide.title}</h2>
                <p className="text-sm text-white/85 leading-relaxed">{currentSlide.subtitle}</p>

                {/* Character Voiceline Cards */}
                {currentSlide.type === "characters" && currentSlide.characters?.length > 0 && (
                  <div className="mt-1 flex flex-col gap-2.5">
                    {currentSlide.characters.map((char, idx) => {
                      const isPlaying = activeVoiceIndex === idx;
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
                              alt={char.name}
                              className="h-12 w-12 shrink-0 rounded-xl object-cover"
                            />
                          )}
                          <div className="flex-1">
                            <div className="flex items-center justify-between">
                              <span className="text-base font-extrabold">{char.name}</span>
                              <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-bold">
                                {isPlaying ? "Playing..." : "Tap Voice"}
                              </span>
                            </div>
                            <span className="block text-xs font-medium text-amber-200">{char.from}</span>
                            <p className="mt-1 text-xs text-white/80">{char.note}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {currentSlide.type === "outro" && (
                  <button
                    onClick={() => setCurrentIndex(0)}
                    className="mt-2 flex w-fit items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-bold text-black transition hover:scale-105"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Replay Gift
                  </button>
                )}
              </motion.div>
            </AnimatePresence>

            {/* Navigation Controls */}
            <div className="z-20 flex items-center justify-between pt-3">
              <button
                onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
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
                onClick={() => setCurrentIndex((prev) => Math.min(slides.length - 1, prev + 1))}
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
