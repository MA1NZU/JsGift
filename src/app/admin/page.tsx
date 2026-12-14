"use client";

import React, { useState, useEffect } from "react";
import { supabase, SlideRecord, CharacterItem } from "@/lib/supabase";
import { Plus, Trash2, Lock, Save } from "lucide-react";

const GRADIENTS = [
  { label: "Spotify Emerald", value: "from-emerald-600 via-teal-800 to-zinc-950" },
  { label: "Neon Purple", value: "from-purple-700 via-fuchsia-900 to-zinc-950" },
  { label: "Sunset Amber", value: "from-amber-500 via-orange-700 to-zinc-950" },
  { label: "Rose Pink", value: "from-rose-600 via-pink-800 to-zinc-950" },
  { label: "Electric Blue", value: "from-blue-600 via-indigo-900 to-zinc-950" },
];

export default function AdminPage() {
  const [authed, setAuthed] = useState(false);
  const [passwordInput, setPasswordInput] = useState("");
  const [slides, setSlides] = useState<SlideRecord[]>([]);
  const [saving, setSaving] = useState(false);

  // Form states
  const [type, setType] = useState<SlideRecord["type"]>("song");
  const [bgGradient, setBgGradient] = useState(GRADIENTS[1].value);
  const [tag, setTag] = useState("ON REPEAT");
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [startSeconds, setStartSeconds] = useState(0);
  const [durationSeconds, setDurationSeconds] = useState(30);
  const [characters, setCharacters] = useState<CharacterItem[]>([]);

  useEffect(() => {
    if (authed) fetchSlides();
  }, [authed]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordInput === process.env.NEXT_PUBLIC_ADMIN_PASSWORD) {
      setAuthed(true);
    } else {
      alert("Wrong password");
    }
  };

  const fetchSlides = async () => {
    const { data, error } = await supabase
      .from("slides")
      .select("*")
      .order("sort_order", { ascending: true });

    if (error) {
      alert("Load error: " + error.message);
      return;
    }
    if (data) setSlides(data);
  };

  const addCharacterField = () => {
    setCharacters([
      ...characters,
      {
        name: "",
        from: "",
        note: "",
        imageUrl: "",
        youtubeUrl: "",
        startSeconds: 0,
        durationSeconds: 10,
      },
    ]);
  };

  const updateCharacter = (idx: number, field: keyof CharacterItem, val: string | number) => {
    const updated = [...characters];
    updated[idx] = { ...updated[idx], [field]: val };
    setCharacters(updated);
  };

  const handleCreateSlide = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    const { error } = await supabase.from("slides").insert({
      sort_order: slides.length,
      type,
      bg_gradient: bgGradient,
      tag,
      title,
      subtitle,
      image_url: imageUrl,
      youtube_url: youtubeUrl,
      start_seconds: Number(startSeconds),
      duration_seconds: Number(durationSeconds),
      characters: type === "characters" ? characters : [],
    });

    setSaving(false);

    if (error) {
      alert("Failed to save slide: " + error.message);
      return;
    }

    setTitle("");
    setSubtitle("");
    setImageUrl("");
    setYoutubeUrl("");
    setStartSeconds(0);
    setCharacters([]);
    fetchSlides();
  };

  const deleteSlide = async (id: string) => {
    const { error } = await supabase.from("slides").delete().eq("id", id);
    if (error) {
      alert("Failed to delete slide: " + error.message);
      return;
    }
    fetchSlides();
  };

  if (!authed) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-zinc-950 p-6 text-white">
        <form onSubmit={handleLogin} className="w-full max-w-sm space-y-4 rounded-2xl border border-white/10 bg-zinc-900 p-6">
          <div className="flex items-center gap-2 text-emerald-400">
            <Lock className="h-5 w-5" />
            <h1 className="text-lg font-bold">Wrapped Admin</h1>
          </div>
          <input
            type="password"
            placeholder="Enter admin password"
            value={passwordInput}
            onChange={(e) => setPasswordInput(e.target.value)}
            className="w-full rounded-xl bg-black/50 px-4 py-3 text-sm outline-none ring-1 ring-white/15 focus:ring-emerald-400"
          />
          <button type="submit" className="w-full rounded-xl bg-emerald-400 py-3 text-sm font-bold text-black">
            Unlock Dashboard
          </button>
        </form>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-zinc-950 p-6 text-white">
      <div className="mx-auto max-w-2xl space-y-8">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-black">Cousin Wrapped Editor</h1>
          <a href="/" target="_blank" className="rounded-full bg-white/10 px-4 py-2 text-xs font-bold hover:bg-white/20">
            Preview Live Site →
          </a>
        </div>

        {/* Add New Slide Form */}
        <form onSubmit={handleCreateSlide} className="space-y-4 rounded-2xl border border-white/10 bg-zinc-900 p-6">
          <h2 className="text-lg font-bold">Add New Slide</h2>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-xs text-white/60">Slide Type</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as SlideRecord["type"])}
                className="w-full rounded-xl bg-black/50 p-3 text-sm ring-1 ring-white/15"
              >
                <option value="intro">Intro Card</option>
                <option value="song">Song / Photo Card</option>
                <option value="characters">Character Voicelines</option>
                <option value="outro">Outro Card</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-white/60">Background Theme</label>
              <select
                value={bgGradient}
                onChange={(e) => setBgGradient(e.target.value)}
                className="w-full rounded-xl bg-black/50 p-3 text-sm ring-1 ring-white/15"
              >
                {GRADIENTS.map((g) => (
                  <option key={g.value} value={g.value}>{g.label}</option>
                ))}
              </select>
            </div>
          </div>

          <input
            type="text"
            placeholder="Top Badge Tag (e.g., SONG THAT REMINDS ME OF YOU)"
            value={tag}
            onChange={(e) => setTag(e.target.value)}
            className="w-full rounded-xl bg-black/50 p-3 text-sm ring-1 ring-white/15"
          />
          <input
            type="text"
            required
            placeholder="Main Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-xl bg-black/50 p-3 text-sm ring-1 ring-white/15"
          />
          <textarea
            required
            placeholder="Subtitle / Personal Note"
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            className="w-full rounded-xl bg-black/50 p-3 text-sm ring-1 ring-white/15"
            rows={2}
          />

          <input
            type="url"
            placeholder="Picture URL (optional direct image link)"
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            className="w-full rounded-xl bg-black/50 p-3 text-sm ring-1 ring-white/15"
          />

          {type !== "characters" && (
            <div className="space-y-3 rounded-xl bg-black/30 p-4 ring-1 ring-white/10">
              <p className="text-xs font-bold text-emerald-400">YouTube Background Audio</p>
              <input
                type="url"
                placeholder="YouTube Video Link (https://youtube.com...)"
                value={youtubeUrl}
                onChange={(e) => setYoutubeUrl(e.target.value)}
                className="w-full rounded-xl bg-black/50 p-3 text-sm ring-1 ring-white/15"
              />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs text-white/60">Start at (seconds)</label>
                  <input
                    type="number"
                    min={0}
                    value={startSeconds}
                    onChange={(e) => setStartSeconds(Number(e.target.value))}
                    className="w-full rounded-xl bg-black/50 p-3 text-sm ring-1 ring-white/15"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-white/60">Play for (seconds)</label>
                  <input
                    type="number"
                    min={1}
                    value={durationSeconds}
                    onChange={(e) => setDurationSeconds(Number(e.target.value))}
                    className="w-full rounded-xl bg-black/50 p-3 text-sm ring-1 ring-white/15"
                  />
                </div>
              </div>
            </div>
          )}

          {type === "characters" && (
            <div className="space-y-4 rounded-xl bg-black/30 p-4 ring-1 ring-white/10">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-amber-400">Characters & Voicelines</p>
                <button
                  type="button"
                  onClick={addCharacterField}
                  className="flex items-center gap-1 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-bold text-black"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Character
                </button>
              </div>

              {characters.map((char, idx) => (
                <div key={idx} className="space-y-2 rounded-xl border border-white/10 bg-zinc-900 p-3">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      placeholder="Character Name"
                      value={char.name}
                      onChange={(e) => updateCharacter(idx, "name", e.target.value)}
                      className="rounded-lg bg-black/50 p-2 text-xs ring-1 ring-white/15"
                    />
                    <input
                      placeholder="Show / Game"
                      value={char.from}
                      onChange={(e) => updateCharacter(idx, "from", e.target.value)}
                      className="rounded-lg bg-black/50 p-2 text-xs ring-1 ring-white/15"
                    />
                  </div>
                  <input
                    placeholder="Why they remind you of your cousin"
                    value={char.note}
                    onChange={(e) => updateCharacter(idx, "note", e.target.value)}
                    className="w-full rounded-lg bg-black/50 p-2 text-xs ring-1 ring-white/15"
                  />
                  <input
                    placeholder="Character Picture URL"
                    value={char.imageUrl}
                    onChange={(e) => updateCharacter(idx, "imageUrl", e.target.value)}
                    className="w-full rounded-lg bg-black/50 p-2 text-xs ring-1 ring-white/15"
                  />
                  <input
                    placeholder="YouTube Voiceline Link"
                    value={char.youtubeUrl}
                    onChange={(e) => updateCharacter(idx, "youtubeUrl", e.target.value)}
                    className="w-full rounded-lg bg-black/50 p-2 text-xs ring-1 ring-white/15"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      placeholder="Start (sec)"
                      value={char.startSeconds}
                      onChange={(e) => updateCharacter(idx, "startSeconds", Number(e.target.value))}
                      className="rounded-lg bg-black/50 p-2 text-xs ring-1 ring-white/15"
                    />
                    <input
                      type="number"
                      placeholder="Duration (sec)"
                      value={char.durationSeconds}
                      onChange={(e) => updateCharacter(idx, "durationSeconds", Number(e.target.value))}
                      className="rounded-lg bg-black/50 p-2 text-xs ring-1 ring-white/15"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-400 py-3 text-sm font-bold text-black hover:bg-emerald-300"
          >
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : "Save Slide"}
          </button>
        </form>

        {/* Existing Slides List */}
        <div className="space-y-3">
          <h2 className="text-lg font-bold">Current Slides ({slides.length})</h2>
          {slides.map((s, index) => (
            <div key={s.id} className="flex items-center justify-between rounded-xl border border-white/10 bg-zinc-900 p-4">
              <div>
                <span className="text-xs font-bold uppercase text-emerald-400">
                  #{index + 1} • {s.type}
                </span>
                <h3 className="font-bold">{s.title}</h3>
                {s.youtube_url && (
                  <p className="text-xs text-white/50">
                    Starts at {s.start_seconds}s for {s.duration_seconds}s
                  </p>
                )}
              </div>
              <button
                onClick={() => deleteSlide(s.id)}
                className="rounded-lg bg-red-500/20 p-2 text-red-400 hover:bg-red-500/30"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
