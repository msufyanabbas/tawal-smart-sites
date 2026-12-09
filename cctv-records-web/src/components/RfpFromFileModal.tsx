import { useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";

import { Button } from "@/components/Button";
import {
  downloadBulkSiteRfpReports,
  matchRfpSites,
  type RfpMatchResult,
} from "@/api/reports";
import { downloadRfpIdTemplate, parseRfpIdFile } from "@/utils/sitesExcel";
import { apiErrorMessage } from "@/utils/helpers";

interface Props {
  open: boolean;
  onClose: () => void;
}

/** Must match RFP_BULK_MAX_SITES on the backend. */
const BATCH_SIZE = 25;

const STATUS_LABEL: Record<RfpMatchResult["status"], { text: string; cls: string }> = {
  matched: { text: "✓ matched", cls: "text-green-700" },
  mismatch: { text: "⚠ mismatch", cls: "text-amber-700" },
  not_found: { text: "✗ not found", cls: "text-red-700" },
  empty: { text: "– empty", cls: "text-slate-500" },
};

/**
 * Upload an Excel file of STC ID + Tawal ID pairs, see which sites they match,
 * and generate RFP reports for all matched sites in one go — instead of
 * ticking each site in the list by hand.
 *
 * Large lists are sent to the server in batches of 25 (the bulk endpoint's
 * limit), so each batch downloads as its own .zip.
 */
export const RfpFromFileModal: React.FC<Props> = ({ open, onClose }) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");
  const [results, setResults] = useState<RfpMatchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [progress, setProgress] = useState("");
  const [currentStatus, setCurrentStatus] = useState("");
  const [nextAction, setNextAction] = useState("");

  // Unique matched site ids, in file order.
  const siteIds = useMemo(() => {
    const ids: string[] = [];
    for (const r of results) {
      if (r.status === "matched" && r.site && r.duplicateOfRow === undefined)
        ids.push(r.site._id);
    }
    return ids;
  }, [results]);

  const counts = useMemo(() => {
    const c = { matched: 0, mismatch: 0, not_found: 0, empty: 0 };
    for (const r of results) c[r.status]++;
    return c;
  }, [results]);

  if (!open) return null;

  const reset = () => {
    setResults([]);
    setFileName("");
    setProgress("");
    if (fileRef.current) fileRef.current.value = "";
  };

  const close = () => {
    if (generating) return;
    reset();
    onClose();
  };

  const onPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setLoading(true);
    setResults([]);
    try {
      const rows = await parseRfpIdFile(f);
      const matched = await matchRfpSites(rows);
      setResults(matched);
      setFileName(f.name);
    } catch (err) {
      toast.error(apiErrorMessage(err, "Failed to read the file"));
      if (fileRef.current) fileRef.current.value = "";
    } finally {
      setLoading(false);
    }
  };

  const onGenerate = async () => {
    if (siteIds.length === 0) return;
    const batches: string[][] = [];
    for (let i = 0; i < siteIds.length; i += BATCH_SIZE)
      batches.push(siteIds.slice(i, i + BATCH_SIZE));

    setGenerating(true);
    let generated = 0;
    let failed = 0;
    let batchErrors = 0;
    const narrative = { currentStatus, nextAction };

    for (let b = 0; b < batches.length; b++) {
      setProgress(
        batches.length > 1
          ? `Generating batch ${b + 1} of ${batches.length}…`
          : `Generating ${siteIds.length} report${siteIds.length === 1 ? "" : "s"}…`,
      );
      try {
        const r = await downloadBulkSiteRfpReports(batches[b], narrative);
        generated += r.generated;
        failed += r.failed;
      } catch (err) {
        batchErrors++;
        failed += batches[b].length;
        toast.error(
          `Batch ${b + 1}: ${apiErrorMessage(err, "Failed to generate reports")}`,
        );
      }
    }

    setGenerating(false);
    setProgress("");

    if (generated > 0) {
      toast.success(
        `Downloaded ${generated} RFP report${generated === 1 ? "" : "s"}` +
          (batches.length > 1 ? ` in ${batches.length - batchErrors} zip files` : "") +
          (failed > 0 ? `. ${failed} could not be generated.` : ""),
        { duration: failed > 0 ? 8000 : 4000 },
      );
      if (failed === 0) close();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4"
      onClick={close}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl rounded-xl bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="text-lg font-semibold text-slate-900">
            Generate RFP reports from Excel
          </h2>
          <button
            type="button"
            onClick={close}
            className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close"
          >
            <span aria-hidden>×</span>
          </button>
        </div>

        <div className="space-y-4 p-5">
          <p className="text-sm text-slate-600">
            Upload an Excel file with an <b>STC ID</b> column (e.g. ZJD344) and a{" "}
            <b>Tawal ID</b> column (e.g. 1002141). Each row is matched to a site
            and an RFP report is generated for every match.{" "}
            <button
              type="button"
              className="font-semibold text-sky-600 hover:underline"
              onClick={downloadRfpIdTemplate}
            >
              Download template
            </button>
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={onPick}
              disabled={loading || generating}
              className="block text-sm text-black file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-black/80 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-brand-100"
            />
            {fileName && (
              <span className="text-xs text-slate-500">Loaded: {fileName}</span>
            )}
            {results.length > 0 && !generating && (
              <Button type="button" variant="secondary" onClick={reset}>
                Clear
              </Button>
            )}
          </div>

          {loading && <p className="text-sm text-slate-500">Matching sites…</p>}

          {results.length > 0 && (
            <>
              <div className="text-sm text-slate-600">
                {results.length} row{results.length === 1 ? "" : "s"} ·{" "}
                <span className="font-semibold text-green-700">
                  {siteIds.length} site{siteIds.length === 1 ? "" : "s"} matched
                </span>
                {counts.not_found > 0 && (
                  <>
                    {" "}·{" "}
                    <span className="font-semibold text-red-700">
                      {counts.not_found} not found
                    </span>
                  </>
                )}
                {counts.mismatch > 0 && (
                  <>
                    {" "}·{" "}
                    <span className="font-semibold text-amber-700">
                      {counts.mismatch} mismatched
                    </span>
                  </>
                )}
                {siteIds.length > BATCH_SIZE && (
                  <span className="block text-xs text-slate-500">
                    Will download as {Math.ceil(siteIds.length / BATCH_SIZE)} zip
                    files ({BATCH_SIZE} reports each).
                  </span>
                )}
              </div>

              <div className="max-h-72 overflow-auto rounded-lg border border-slate-200">
                <table className="min-w-full divide-y divide-slate-200 text-xs">
                  <thead className="sticky top-0 bg-slate-50 text-left">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Row</th>
                      <th className="px-3 py-2 font-semibold">STC ID</th>
                      <th className="px-3 py-2 font-semibold">Tawal ID</th>
                      <th className="px-3 py-2 font-semibold">Status</th>
                      <th className="px-3 py-2 font-semibold">Site</th>
                      <th className="px-3 py-2 font-semibold">Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {results.map((r, i) => {
                      const s = STATUS_LABEL[r.status];
                      const bad = r.status !== "matched";
                      return (
                        <tr key={`${r.row}-${i}`} className={bad ? "bg-red-50/60" : ""}>
                          <td className="px-3 py-1.5 text-slate-500">{r.row}</td>
                          <td className="px-3 py-1.5">{r.stcId || "–"}</td>
                          <td className="px-3 py-1.5">{r.tawalId || "–"}</td>
                          <td className={`px-3 py-1.5 font-semibold ${s.cls}`}>
                            {s.text}
                          </td>
                          <td className="px-3 py-1.5">
                            {r.site
                              ? `${r.site.siteName} · ${r.site.tawalId}${r.site.region ? ` · ${r.site.region}` : ""}`
                              : "–"}
                          </td>
                          <td className="px-3 py-1.5 text-slate-600">
                            {r.message ?? ""}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="rfpf-status">
                    Current status <span className="text-slate-400">(optional)</span>
                  </label>
                  <textarea
                    id="rfpf-status"
                    className="input min-h-[70px] resize-y"
                    placeholder="e.g. Installation completed and verified on site."
                    value={currentStatus}
                    onChange={(e) => setCurrentStatus(e.target.value)}
                    maxLength={400}
                    disabled={generating}
                  />
                </div>
                <div>
                  <label className="label" htmlFor="rfpf-next">
                    Next action <span className="text-slate-400">(optional)</span>
                  </label>
                  <textarea
                    id="rfpf-next"
                    className="input min-h-[70px] resize-y"
                    placeholder="e.g. Awaiting TAWAL confirmation to proceed with PAT."
                    value={nextAction}
                    onChange={(e) => setNextAction(e.target.value)}
                    maxLength={400}
                    disabled={generating}
                  />
                </div>
              </div>
              <p className="text-xs text-slate-400">
                Applied to every report. Leave blank to use the wording derived
                from each site's status.
              </p>
            </>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-4">
          {progress && (
            <span className="mr-auto text-sm text-slate-500">{progress}</span>
          )}
          <Button type="button" variant="secondary" onClick={close} disabled={generating}>
            Cancel
          </Button>
          <Button
            type="button"
            onClick={onGenerate}
            loading={generating}
            disabled={siteIds.length === 0 || loading}
          >
            Generate {siteIds.length > 0 ? `${siteIds.length} ` : ""}RFP report
            {siteIds.length === 1 ? "" : "s"}
          </Button>
        </div>
      </div>
    </div>
  );
};
