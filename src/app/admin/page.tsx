"use client";

import React, { useState, useEffect } from "react";
import { supabase, SlideRecord, SlideSubItem } from "@/lib/supabase";
import {
  Plus,
  Trash2,
  Lock,
  Save,
  Pencil,
  ArrowUp,
  ArrowDown,
  ChevronLeft,
  ChevronRight,
  X,
} from "lucide-react";

const GRADIENTS = [
  { label: "Emerald Teal", value: "from-emerald-600 via-teal-800 to-zinc-950" },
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

  // Editing state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [previewSubIndex, setPreviewSubIndex] = useState(0);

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
  const [subItems, setSubItems] = useState<SlideSubItem[]>([]);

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

  const resetForm = () => {
    setEditingId(null);
    setType("song");
    setBgGradient(GRADIENTS[1].value);
    setTag("ON REPEAT");
    setTitle("");
    setSubtitle("");
    setImageUrl("");
    setYoutubeUrl("");
    setStartSeconds(0);
    setDurationSeconds(30);
    setSubItems([]);
    setPreviewSubIndex(0);
  };

  const startEditing = (slide: SlideRecord) => {
    setEditingId(slide.id);
    setType(slide.type);
    setBgGradient(slide.bg_gradient);
    setTag(slide.tag || "");
    setTitle(slide.title);
    setSubtitle(slide.subtitle || "");
    setImageUrl(slide.image_url || "");
    setYoutubeUrl(slide.youtube_url || "");
    setStartSeconds(slide.start_seconds || 0);
    setDurationSeconds(slide.duration_seconds || 30);

    const normalizedItems: SlideSubItem[] = Array.isArray(slide.characters)
      ? slide.characters.map((c: any) => ({
          title: c.title || c.name || "",
          subtitle: c.subtitle || c.from || "",
          note: c.note || "",
          imageUrl: c.imageUrl || "",
          youtubeUrl: c.youtubeUrl || "",
          startSeconds: Number(c.startSeconds) || 0,
          durationSeconds: Number(c.durationSeconds) || 15,
        }))
      : [];
    setSubItems(normalizedItems);
    setPreviewSubIndex(0);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const addSubItem = () => {
    setSubItems([
      ...subItems,
      {
        title: "",
        subtitle: "",
        note: "",
        imageUrl: "",
        youtubeUrl: "",
        startSeconds: 0,
        durationSeconds: type === "characters" ? 10 : 30,
      },
    ]);
  };

  const updateSubItem = (
    idx: number,
    field: keyof SlideSubItem,
    val: string | number
  ) => {
    const updated = [...subItems];
    updated[idx] = { ...updated[idx], [field]: val };
    setSubItems(updated);
  };

  const removeSubItem = (idx: number) => {
    const updated = subItems.filter((_, i) => i !== idx);
    setSubItems(updated);
    setPreviewSubIndex(0);
  };

  const handleSaveSlide = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    const payload = {
      type,
      bg_gradient: bgGradient,
      tag,
      title,
      subtitle,
      image_url: imageUrl,
      youtube_url: youtubeUrl,
      start_seconds: Number(startSeconds),
      duration_seconds: Number(durationSeconds),
      characters:
        type === "characters" || type === "carousel" ? subItems : [],
    };

    const { error } = editingId
      ? await supabase.from("slides").update(payload).eq("id", editingId)
      : await supabase
          .from("slides")
          .insert({ ...payload, sort_order: slides.length });

    setSaving(false);

    if (error) {
      alert("Failed to save slide: " + error.message);
      return;
    }

    resetForm();
    fetchSlides();
  };

  const moveSlide = async (index: number, direction: "up" | "down") => {
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= slides.length) return;

    const updated = [...slides];
    const [moved] = updated.splice(index, 1);
    updated.splice(targetIndex, 0, moved);

    setSlides(updated);

    // Persist new order in Supabase
    await Promise.all(
      updated.map((s, idx) =>
        supabase.from("slides").update({ sort_order: idx }).eq("id", s.id)
      )
    );
    fetchSlides();
  };

  const deleteSlide = async (id: string) => {
    const { error } = await supabase.from("slides").delete().eq("id", id);
    if (error) {
      alert("Failed to delete slide: " + error.message);
      return;
    }
    if (editingId === id) resetForm();
    fetchSlides();
  };

  if (!authed) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-zinc-950 p-6 text-white">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-sm space-y-4 rounded-2xl border border-white/10 bg-zinc-900 p-6"
        >
          <div className="flex items-center gap-2 text-emerald-400">
            <Lock className="h-5 w-5" />
            <h1 className="text-lg font-bold">Gift Admin</h1>
          </div>
          <input
            type="password"
            placeholder="Enter admin password"
            value={passwordInput}
            onChange={(e) => setPasswordInput(e.target.value)}
            className="w-full rounded-xl bg-black/50 px-4 py-3 text-sm outline-none ring-1 ring-white/15 focus:ring-emerald-400"
          />
          <button
            type="submit"
            className="w-full rounded-xl bg-emerald-400 py-3 text-sm font-bold text-black"
          >
            Unlock Dashboard
          </button>
        </form>
      </main>
    );
  }

  const activePreviewSub =
    type === "carousel" && subItems.length > 0
      ? subItems[previewSubIndex] || subItems[0]
      : null;

  return (
    <main className="min-h-screen bg-zinc-950 p-6 text-white">
      <div className="mx-auto max-w-6xl space-y-8">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-black">Cousin Gift Editor</h1>
          <a
            href="/"
            target="_blank"
            className="rounded-full bg-white/10 px-4 py-2 text-xs font-bold hover:bg-white/20"
          >
            Open Live Gift →
          </a>
        </div>

        <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
          {/* Left Column: Editor Form */}
          <form
            onSubmit={handleSaveSlide}
            className="space-y-4 rounded-2xl border border-white/10 bg-zinc-900 p-6"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">
                {editingId ? "Editing Slide" : "Create New Slide"}
              </h2>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="flex items-center gap-1 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold hover:bg-white/20"
                >
                  <X className="h-3.5 w-3.5" /> Cancel Edit
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-xs text-white/60">
                  Slide Mode
                </label>
                <select
                  value={type}
                  onChange={(e) => {
                    setType(e.target.value as SlideRecord["type"]);
                    setPreviewSubIndex(0);
                  }}
                  className="w-full rounded-xl bg-black/50 p-3 text-sm ring-1 ring-white/15"
                >
                  <option value="intro">Intro Card</option>
                  <option value="song">Single Song / Photo Card</option>
                  <option value="carousel">
                    Multi-Photo / Song Carousel (Arrow Sliding)
                  </option>
                  <option value="characters">Character Voicelines</option>
                  <option value="outro">Outro Card</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-white/60">
                  Background Theme
                </label>
                <select
                  value={bgGradient}
                  onChange={(e) => setBgGradient(e.target.value)}
                  className="w-full rounded-xl bg-black/50 p-3 text-sm ring-1 ring-white/15"
                >
                  {GRADIENTS.map((g) => (
                    <option key={g.value} value={g.value}>
                      {g.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <input
              type="text"
              placeholder="Top Badge Tag (optional)"
              value={tag}
              onChange={(e) => setTag(e.target.value)}
              className="w-full rounded-xl bg-black/50 p-3 text-sm ring-1 ring-white/15"
            />
            <input
              type="text"
              required
              placeholder="Slide Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl bg-black/50 p-3 text-sm ring-1 ring-white/15"
            />
            <textarea
              placeholder="Subtitle / Personal Note"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              className="w-full rounded-xl bg-black/50 p-3 text-sm ring-1 ring-white/15"
              rows={2}
            />

            {type !== "carousel" && (
              <input
                type="url"
                placeholder="Picture URL (optional direct image link)"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                className="w-full rounded-xl bg-black/50 p-3 text-sm ring-1 ring-white/15"
              />
            )}

            {type !== "characters" && (
              <div className="space-y-3 rounded-xl bg-black/30 p-4 ring-1 ring-white/10">
                <p className="text-xs font-bold text-emerald-400">
                  {type === "carousel"
                    ? "Fallback Background Song (if items don't have their own)"
                    : "YouTube Background Song"}
                </p>
                <input
                  type="url"
                  placeholder="YouTube Video Link"
                  value={youtubeUrl}
                  onChange={(e) => setYoutubeUrl(e.target.value)}
                  className="w-full rounded-xl bg-black/50 p-3 text-sm ring-1 ring-white/15"
                />
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs text-white/60">
                      Start at (seconds)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={startSeconds}
                      onChange={(e) => setStartSeconds(Number(e.target.value))}
                      className="w-full rounded-xl bg-black/50 p-3 text-sm ring-1 ring-white/15"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-white/60">
                      Play for (seconds)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={durationSeconds}
                      onChange={(e) =>
                        setDurationSeconds(Number(e.target.value))
                      }
                      className="w-full rounded-xl bg-black/50 p-3 text-sm ring-1 ring-white/15"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Multi-Item Builder (for Carousel or Characters) */}
            {(type === "characters" || type === "carousel") && (
              <div className="space-y-4 rounded-xl bg-black/30 p-4 ring-1 ring-white/10">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-amber-400">
                    {type === "carousel"
                      ? "Carousel Cards (Slideable with Arrows)"
                      : "Characters & Voicelines"}
                  </p>
                  <button
                    type="button"
                    onClick={addSubItem}
                    className="flex items-center gap-1 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-bold text-black"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Item
                  </button>
                </div>

                {subItems.map((item, idx) => (
                  <div
                    key={idx}
                    className="space-y-2 rounded-xl border border-white/10 bg-zinc-900 p-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white/60">
                        Item #{idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeSubItem(idx)}
                        className="text-xs text-red-400 hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        placeholder={
                          type === "carousel" ? "Card Title" : "Character Name"
                        }
                        value={item.title}
                        onChange={(e) =>
                          updateSubItem(idx, "title", e.target.value)
                        }
                        className="rounded-lg bg-black/50 p-2 text-xs ring-1 ring-white/15"
                      />
                      <input
                        placeholder={
                          type === "carousel"
                            ? "Sub-label (optional)"
                            : "Show / Game"
                        }
                        value={item.subtitle}
                        onChange={(e) =>
                          updateSubItem(idx, "subtitle", e.target.value)
                        }
                        className="rounded-lg bg-black/50 p-2 text-xs ring-1 ring-white/15"
                      />
                    </div>
                    <input
                      placeholder="Note / Description"
                      value={item.note}
                      onChange={(e) =>
                        updateSubItem(idx, "note", e.target.value)
                      }
                      className="w-full rounded-lg bg-black/50 p-2 text-xs ring-1 ring-white/15"
                    />
                    <input
                      placeholder="Picture URL"
                      value={item.imageUrl}
                      onChange={(e) =>
                        updateSubItem(idx, "imageUrl", e.target.value)
                      }
                      className="w-full rounded-lg bg-black/50 p-2 text-xs ring-1 ring-white/15"
                    />
                    <input
                      placeholder="YouTube Song / Voiceline Link"
                      value={item.youtubeUrl}
                      onChange={(e) =>
                        updateSubItem(idx, "youtubeUrl", e.target.value)
                      }
                      className="w-full rounded-lg bg-black/50 p-2 text-xs ring-1 ring-white/15"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        placeholder="Start (sec)"
                        value={item.startSeconds}
                        onChange={(e) =>
                          updateSubItem(
                            idx,
                            "startSeconds",
                            Number(e.target.value)
                          )
                        }
                        className="rounded-lg bg-black/50 p-2 text-xs ring-1 ring-white/15"
                      />
                      <input
                        type="number"
                        placeholder="Duration (sec)"
                        value={item.durationSeconds}
                        onChange={(e) =>
                          updateSubItem(
                            idx,
                            "durationSeconds",
                            Number(e.target.value)
                          )
                        }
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
              {saving
                ? "Saving..."
                : editingId
                ? "Update Slide"
                : "Save New Slide"}
            </button>
          </form>

          {/* Right Column: Live Mobile Preview */}
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-white/50">
              Live Slide Preview
            </p>
            <div
              className={`flex h-[640px] w-full flex-col justify-between rounded-3xl border border-white/15 bg-gradient-to-b ${bgGradient} p-5 shadow-2xl`}
            >
              <span className="text-[10px] font-bold tracking-widest text-white/70 uppercase">
                For You
              </span>

              <div className="my-auto flex flex-col gap-3 overflow-y-auto py-2">
                {tag && (
                  <span className="w-fit rounded-full bg-white/15 px-3 py-1 text-[10px] font-extrabold tracking-widest uppercase">
                    {tag}
                  </span>
                )}

                {type !== "carousel" && (
                  <>
                    {imageUrl && (
                      <img
                        src={imageUrl}
                        alt="Preview"
                        className="h-40 w-full rounded-2xl object-cover border border-white/15"
                      />
                    )}
                    <h3 className="text-2xl font-black leading-tight">
                      {title || "Your Slide Title"}
                    </h3>
                    <p className="text-xs text-white/85 leading-relaxed">
                      {subtitle || "Your personal message will appear here."}
                    </p>
                  </>
                )}

                {type === "carousel" && (
                  <div className="space-y-2">
                    <h3 className="text-xl font-black">
                      {title || "Carousel Title"}
                    </h3>
                    {activePreviewSub ? (
                      <div className="rounded-2xl border border-white/15 bg-black/35 p-3 space-y-2">
                        {activePreviewSub.imageUrl && (
                          <img
                            src={activePreviewSub.imageUrl}
                            alt="Item"
                            className="h-36 w-full rounded-xl object-cover"
                          />
                        )}
                        <p className="text-base font-bold">
                          {activePreviewSub.title || "Item Title"}
                        </p>
                        <p className="text-xs text-white/80">
                          {activePreviewSub.note}
                        </p>
                        {subItems.length > 1 && (
                          <div className="flex items-center justify-between pt-2 border-t border-white/10">
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewSubIndex((p) =>
                                  p === 0 ? subItems.length - 1 : p - 1
                                )
                              }
                              className="rounded-full bg-white/15 p-1.5"
                            >
                              <ChevronLeft className="h-3.5 w-3.5" />
                            </button>
                            <span className="text-[11px] font-bold">
                              {previewSubIndex + 1} / {subItems.length}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewSubIndex((p) =>
                                  p === subItems.length - 1 ? 0 : p + 1
                                )
                              }
                              className="rounded-full bg-white/15 p-1.5"
                            >
                              <ChevronRight className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs text-white/60">
                        Click "+ Add Item" to preview carousel cards.
                      </p>
                    )}
                  </div>
                )}

                {type === "characters" && subItems.length > 0 && (
                  <div className="space-y-2">
                    {subItems.map((c, i) => (
                      <div
                        key={i}
                        className="flex items-center gap-2.5 rounded-xl border border-white/15 bg-black/30 p-2.5"
                      >
                        {c.imageUrl && (
                          <img
                            src={c.imageUrl}
                            alt={c.title}
                            className="h-10 w-10 rounded-lg object-cover"
                          />
                        )}
                        <div>
                          <p className="text-xs font-bold">
                            {c.title || "Character"}
                          </p>
                          <p className="text-[11px] text-white/70">{c.note}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-between text-[11px] text-white/50">
                <span>← Back</span>
                <span>Next →</span>
              </div>
            </div>
          </div>
        </div>

        {/* Saved Slides List with Reorder & Edit */}
        <div className="space-y-3">
          <h2 className="text-lg font-bold">
            Saved Slides ({slides.length})
          </h2>
          {slides.map((s, index) => (
            <div
              key={s.id}
              className="flex items-center justify-between rounded-xl border border-white/10 bg-zinc-900 p-4"
            >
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

              <div className="flex items-center gap-2">
                <button
                  onClick={() => moveSlide(index, "up")}
                  disabled={index === 0}
                  className="rounded-lg bg-white/10 p-2 hover:bg-white/20 disabled:opacity-25"
                  title="Move Up"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button
                  onClick={() => moveSlide(index, "down")}
                  disabled={index === slides.length - 1}
                  className="rounded-lg bg-white/10 p-2 hover:bg-white/20 disabled:opacity-25"
                  title="Move Down"
                >
                  <ArrowDown className="h-4 w-4" />
                </button>
                <button
                  onClick={() => startEditing(s)}
                  className="rounded-lg bg-amber-500/20 p-2 text-amber-300 hover:bg-amber-500/30"
                  title="Edit Slide"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  onClick={() => deleteSlide(s.id)}
                  className="rounded-lg bg-red-500/20 p-2 text-red-400 hover:bg-red-500/30"
                  title="Delete Slide"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
