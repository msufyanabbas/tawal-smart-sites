import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import toast from "react-hot-toast";
import {
  useCreateProjectProgram,
  useDeleteProjectProgram,
  useProjectPrograms,
} from "@/hooks/useProjectPrograms";
import { apiErrorMessage } from "@/utils/helpers";

const TrashIcon = () => (
  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.6} className="h-4 w-4" aria-hidden>
    <path d="M3.5 5.5h13M8 5.5V4a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v1.5M5.5 5.5l.7 10.1a1.5 1.5 0 0 0 1.5 1.4h4.6a1.5 1.5 0 0 0 1.5-1.4l.7-10.1" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const Chevron = ({ open }: { open: boolean }) => (
  <svg viewBox="0 0 20 20" fill="currentColor" className={clsx("h-4 w-4 text-slate-400 transition-transform", open && "rotate-180")} aria-hidden>
    <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.17l3.71-3.94a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06Z" clipRule="evenodd" />
  </svg>
);

interface Props {
  label?: string;
  value?: string | null;
  onChange: (key: string) => void;
  error?: string;
  /** Admins can add and delete programs from the list. */
  canManage?: boolean;
}

/**
 * Project program dropdown. Lists the programs from the server; admins can
 * add a new one at the bottom and delete unused ones with the bin icon.
 */
export const ProjectProgramSelect: React.FC<Props> = ({
  label = "Project program *",
  value,
  onChange,
  error,
  canManage = false,
}) => {
  const { data: programs = [], isLoading } = useProjectPrograms();
  const create = useCreateProjectProgram();
  const remove = useDeleteProjectProgram();

  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);

  // Close when clicking outside.
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) {
        setOpen(false);
        setAdding(false);
      }
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  const selected = programs.find((p) => p.key === value);

  const pick = (key: string) => {
    onChange(key);
    setOpen(false);
    setAdding(false);
  };

  const addProgram = async () => {
    const name = newName.trim();
    if (!name) return;
    try {
      const p = await create.mutateAsync(name);
      toast.success(`Added "${p.label}"`);
      setNewName("");
      pick(p.key);
    } catch (e) {
      toast.error(apiErrorMessage(e));
    }
  };

  const deleteProgram = async (id: string, key: string, name: string) => {
    if (!window.confirm(`Delete the program "${name}"?`)) return;
    try {
      await remove.mutateAsync(id);
      toast.success(`Deleted "${name}"`);
      if (value === key) onChange("");
    } catch (e) {
      toast.error(apiErrorMessage(e));
    }
  };

  return (
    <div className="relative w-full" ref={rootRef}>
      {label && <p className="label">{label}</p>}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={clsx(
          "input flex items-center justify-between text-left",
          error && "input-error",
        )}
      >
        <span className={selected ? "text-slate-900" : "text-slate-400"}>
          {selected ? selected.label : value ? value : "Select program"}
        </span>
        <Chevron open={open} />
      </button>
      {error && <p className="helper-text">{error}</p>}

      {open && (
        <div className="absolute left-0 right-0 z-30 mt-1 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg">
          <ul role="listbox" className="max-h-60 overflow-y-auto py-1">
            {isLoading && (
              <li className="px-3 py-2 text-sm text-slate-400">Loading…</li>
            )}
            {!isLoading && programs.length === 0 && (
              <li className="px-3 py-2 text-sm text-slate-400">
                No programs yet.
              </li>
            )}
            {programs.map((p) => {
              const inUse = p.siteCount > 0;
              return (
                <li
                  key={p._id}
                  role="option"
                  aria-selected={p.key === value}
                  className={clsx(
                    "group flex items-center gap-2 px-3 py-2 text-sm",
                    p.key === value
                      ? "bg-sky-50 font-medium text-sky-800"
                      : "text-slate-700 hover:bg-slate-50",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => pick(p.key)}
                    className="flex-1 text-left"
                  >
                    {p.label}
                    {inUse && (
                      <span className="ml-2 text-xs text-slate-400">
                        {p.siteCount} site{p.siteCount === 1 ? "" : "s"}
                      </span>
                    )}
                  </button>
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => deleteProgram(p._id, p.key, p.label)}
                      disabled={inUse || remove.isPending}
                      title={
                        inUse
                          ? `Used by ${p.siteCount} site${p.siteCount === 1 ? "" : "s"} — can't delete`
                          : `Delete ${p.label}`
                      }
                      aria-label={`Delete ${p.label}`}
                      className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-slate-400"
                    >
                      <TrashIcon />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>

          {canManage && (
            <div className="border-t border-slate-100 p-2">
              {adding ? (
                <div className="flex gap-2">
                  <input
                    autoFocus
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void addProgram();
                      }
                      if (e.key === "Escape") setAdding(false);
                    }}
                    placeholder="New program name"
                    maxLength={60}
                    className="input h-9 flex-1 py-1 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => void addProgram()}
                    disabled={!newName.trim() || create.isPending}
                    className="btn-primary h-9 px-3 py-1 text-sm disabled:opacity-50"
                  >
                    {create.isPending ? "Adding…" : "Add"}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setAdding(true)}
                  className="w-full rounded-md px-2 py-1.5 text-left text-sm font-medium text-sky-600 hover:bg-sky-50"
                >
                  + Add new program
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
