"use client";

import { useState } from "react";
import { Lock, Send, ThumbsUp, Trash2, OctagonX, MessageSquare } from "lucide-react";
import type { NoteKind } from "@/lib/types";
import { useRoom } from "@/lib/room-store";
import { personInfo } from "@/lib/people";

const KINDS: { value: NoteKind; label: string; Icon: typeof ThumbsUp; on: string; tag: string }[] = [
  { value: "note", label: "Note", Icon: MessageSquare, on: "bg-gray-900 text-white", tag: "" },
  { value: "highlight", label: "Highlight", Icon: ThumbsUp, on: "bg-ios-green text-white", tag: "bg-green-100 text-green-800" },
  { value: "dealbreaker", label: "Dealbreaker", Icon: OctagonX, on: "bg-ios-red text-white", tag: "bg-red-100 text-red-700" },
];

function ago(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export default function NotesSection({ homeId }: { homeId: string }) {
  const { person, notesFor, addNote, deleteNote } = useRoom();
  const notes = notesFor(homeId);
  const [body, setBody] = useState("");
  const [kind, setKind] = useState<NoteKind>("note");
  const [priv, setPriv] = useState(false);
  const [busy, setBusy] = useState(false);

  async function post() {
    if (!body.trim()) return;
    setBusy(true);
    await addNote(homeId, body, kind, priv);
    setBody("");
    setKind("note");
    setBusy(false);
  }

  return (
    <div className="space-y-3">
      {notes.length === 0 && <p className="text-[15px] text-ios-gray">No notes yet.</p>}
      {notes.map((n) => {
        const k = KINDS.find((x) => x.value === n.kind)!;
        return (
          <div key={n.id} className="flex gap-3">
            <span className={`mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[13px] font-bold text-white ${personInfo(n.author).color}`}>
              {n.author[0]}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-[13px] text-ios-gray">
                <span className="font-semibold text-gray-800">{n.author}</span>
                <span>{ago(n.created_at)}</span>
                {n.kind !== "note" && (
                  <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${k.tag}`}>
                    <k.Icon className="h-3 w-3" /> {k.label}
                  </span>
                )}
                {n.is_private && (
                  <span className="inline-flex items-center gap-1 text-[11px]">
                    <Lock className="h-3 w-3" /> Only you
                  </span>
                )}
              </div>
              <p className="whitespace-pre-wrap break-words text-[15px]">{n.body}</p>
            </div>
            {n.author === person && (
              <button onClick={() => deleteNote(n.id)} aria-label="Delete note" className="flex h-11 w-11 shrink-0 items-center justify-center text-gray-300 active:text-ios-red">
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        );
      })}

      <div className="rounded-2xl bg-gray-100 p-2">
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={2}
          placeholder="Add a note…"
          className="w-full resize-none bg-transparent px-2 py-1 outline-none"
        />
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
          {KINDS.map((k) => (
            <button
              key={k.value}
              onClick={() => setKind(k.value)}
              className={`flex h-9 shrink-0 items-center gap-1 rounded-full px-3 text-[13px] font-semibold ${kind === k.value ? k.on : "bg-white text-gray-600"}`}
            >
              <k.Icon className="h-3.5 w-3.5" /> {k.label}
            </button>
          ))}
          <button
            onClick={() => setPriv(!priv)}
            className={`flex h-9 shrink-0 items-center gap-1 rounded-full px-3 text-[13px] font-semibold ${priv ? "bg-gray-900 text-white" : "bg-white text-gray-600"}`}
          >
            <Lock className="h-3.5 w-3.5" /> {priv ? "Only me" : "Shared"}
          </button>
          <button
            onClick={post}
            disabled={!body.trim() || busy}
            aria-label="Post note"
            className="ml-auto flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ios-blue text-white disabled:opacity-30"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
