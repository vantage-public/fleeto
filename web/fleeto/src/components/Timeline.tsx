// A record's timeline: comments as cards and events ("resolved this issue: …") as grey lines,
// newest first, with an "Add a comment" box. Shared by every commentable record page.
import { useState, type FormEvent } from "react";
import { ago } from "@/lib/format";
import { Empty, ErrorNote, Loading, PersonMark } from "./fleet";
import { Button } from "./ui/button";

export interface TimelineItem {
  id: string;
  kind: "comment" | "event";
  body: string;
  author: string | null;
  at: string | null;
  edited: boolean;
}

export function Timeline({
  items,
  loading,
  error,
  onAdd,
  now,
}: {
  items: TimelineItem[];
  loading?: boolean;
  error?: string | null;
  /** resolves to an error message, or null when added; absent: read-only */
  onAdd?: (body: string) => Promise<string | null>;
  now?: Date;
}) {
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!onAdd || !body.trim()) return;
    setBusy(true);
    setProblem(null);
    const p = await onAdd(body.trim());
    setBusy(false);
    if (p) setProblem(p);
    else setBody("");
  }

  return (
    <div className="grid gap-3 p-4">
      {onAdd && (
        <form onSubmit={(e) => void submit(e)} className="grid gap-2">
          <label htmlFor="tl-body" className="sr-only">
            Add a comment
          </label>
          <textarea
            id="tl-body"
            rows={2}
            value={body}
            placeholder="Add a comment"
            onChange={(e) => setBody(e.target.value)}
            className="rounded-md border border-border bg-card p-2 text-[13px]"
          />
          {problem && (
            <p role="alert" className="text-xs text-red-700">
              {problem}
            </p>
          )}
          <Button type="submit" size="sm" className="justify-self-end" disabled={busy || !body.trim()}>
            {busy ? "Adding…" : "Comment"}
          </Button>
        </form>
      )}
      {error ? (
        <ErrorNote message={error} />
      ) : loading && items.length === 0 ? (
        <Loading label="Loading the timeline…" />
      ) : items.length === 0 ? (
        <Empty>No comments yet.</Empty>
      ) : (
        <ol className="grid gap-3">
          {items.map((c) =>
            c.kind === "event" ? (
              <li key={c.id} className="flex gap-2 pl-1 text-xs text-muted-foreground">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-slate-400" aria-hidden />
                <span>
                  <span className="font-medium text-foreground/80">{c.author ?? "Someone"}</span> {c.body} · {ago(c.at, now)}
                </span>
              </li>
            ) : (
              <li key={c.id} className="flex gap-2">
                <PersonMark name={c.author ?? "?"} />
                <div className="min-w-0 flex-1 rounded-md border border-border bg-card p-2">
                  <div className="text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">{c.author ?? "Someone"}</span> · {ago(c.at, now)}
                    {c.edited && " · edited"}
                  </div>
                  <p className="text-[13px] break-words whitespace-pre-wrap">{c.body}</p>
                </div>
              </li>
            ),
          )}
        </ol>
      )}
    </div>
  );
}
