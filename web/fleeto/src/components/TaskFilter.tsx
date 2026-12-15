// A "Service task" quick filter for a catalogue too long for a <select> (400+ tasks): a search
// box that asks the server as you type and shows its first 20 matches. Nothing is loaded until
// the box opens, and nothing is filtered in the browser.
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { observer, useRecord, useWindow } from "@vantage-ui/client/react";
import { ChevronDown, X } from "lucide-react";
import { useDb } from "@/data";
import { cn } from "@/lib/utils";

const SHOWN = 20;

/** The chosen task's name, over the empty box while it is closed. */
const ChosenTask = observer(({ id, label }: { id: string; label: string }) => {
  const db = useDb();
  const rec = useRecord(useMemo(() => db.service_tasks.ref(id), [db, id]));
  return (
    <span className="pointer-events-none absolute inset-y-0 left-2 right-7 flex items-center truncate">
      {label}: {rec.value?.name ?? "…"}
    </span>
  );
});

export const TaskFilter = observer(({ value, onChange, label = "Service task" }: { value: string; onChange: (v: string) => void; label?: string }) => {
  const db = useDb();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [term, setTerm] = useState("");
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  // One query per pause in the typing, not per key.
  useEffect(() => {
    const t = setTimeout(() => setTerm(text.trim().toLowerCase()), 200);
    return () => clearTimeout(t);
  }, [text]);
  const where: Record<string, unknown> = { is_archived: false };
  if (term) where.search_text = { like: term };
  const page = useWindow(db.service_tasks.where(where).sort("name", "asc"), 0, open ? SHOWN : 0);
  const hits = open ? page.items.flatMap((t) => (t ? [t] : [])) : [];

  const pick = (v: string) => {
    onChange(v);
    setOpen(false);
    setText("");
    input.current?.blur();
  };

  return (
    <div className="relative">
      <div
        className={cn(
          "relative flex h-8 w-52 items-center rounded-md border border-border bg-card text-[13px]",
          value ? "border-brand text-brand" : "text-muted-foreground",
        )}
      >
        <input
          ref={input}
          role="combobox"
          aria-label={label}
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={open && hits[active] ? `${id}-${active}` : undefined}
          value={open ? text : ""}
          placeholder={value ? "" : `${label}: all`}
          onFocus={() => (setOpen(true), setActive(0))}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          onChange={(e) => (setText(e.target.value), setActive(0))}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") setActive((a) => Math.min(a + 1, Math.max(0, hits.length - 1)));
            else if (e.key === "ArrowUp") setActive((a) => Math.max(a - 1, 0));
            else if (e.key === "Enter" && hits[active]) pick(hits[active]!.id);
            else if (e.key === "Escape") (setOpen(false), input.current?.blur());
            else return;
            e.preventDefault();
            e.stopPropagation();
          }}
          className="h-full min-w-0 flex-1 truncate bg-transparent px-2 outline-none placeholder:text-muted-foreground"
        />
        {value && !open && <ChosenTask id={value} label={label} />}
        {value ? (
          <button type="button" aria-label={`Clear ${label}`} onClick={() => pick("")} className="px-1.5 text-muted-foreground hover:text-foreground">
            <X className="size-3.5" />
          </button>
        ) : (
          <ChevronDown className="mr-1.5 size-3.5 shrink-0" />
        )}
      </div>
      {open && (
        <ul id={`${id}-list`} role="listbox" aria-label={`${label} matches`} className="absolute top-9 left-0 z-30 max-h-72 w-72 overflow-y-auto rounded-md border border-border bg-card py-1 text-[13px] text-foreground shadow-lg">
          {page.error ? (
            <li className="px-3 py-1.5 text-red-700">{page.error}</li>
          ) : !page.settled && hits.length === 0 ? (
            <li className="px-3 py-1.5 text-muted-foreground">Searching…</li>
          ) : hits.length === 0 ? (
            <li className="px-3 py-1.5 text-muted-foreground">No task matches “{text}”.</li>
          ) : (
            hits.map((t, i) => (
              <li
                key={t.id}
                id={`${id}-${i}`}
                role="option"
                aria-selected={t.id === value}
                onMouseDown={(e) => (e.preventDefault(), pick(t.id))}
                onMouseEnter={() => setActive(i)}
                className={cn("cursor-pointer truncate px-3 py-1.5", i === active && "bg-muted", t.id === value && "font-medium text-brand")}
              >
                {t.name}
              </li>
            ))
          )}
          {page.settled && !page.lengthExact && hits.length === SHOWN && <li className="px-3 py-1 text-[11px] text-muted-foreground">Type to narrow: first {SHOWN} shown.</li>}
        </ul>
      )}
    </div>
  );
});
