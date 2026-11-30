import { useCallback, useRef, useState, type ReactNode } from "react";
import { useDictionary } from "../i18n";
import type { PreviewInlineDto } from "../lib/bindings";
import { getNativeDeliverablePreview, nativeErrorMessage } from "../lib/native";
import { formatBytes } from "../lib/filter";

type Preview = Awaited<ReturnType<typeof getNativeDeliverablePreview>>;
type DocumentId = Preview["documents"][number]["document"];
type Block = Preview["blocks"][number];
type Inline = PreviewInlineDto;

const DOCUMENT_IDS: DocumentId[] = ["E1", "E2", "E3", "E4", "E5"];

function PreviewInlines({ inlines }: { inlines: Inline[] }) {
  return inlines.map((inline, index) => {
    let content: ReactNode = inline.text;
    if (inline.code) content = <code>{content}</code>;
    if (inline.emphasis) content = <em>{content}</em>;
    if (inline.strong) content = <strong>{content}</strong>;
    return <span key={index}>{content}</span>;
  });
}

function PreviewBlocks({ blocks }: { blocks: Block[] }) {
  return blocks.map((block, index) => {
    switch (block.kind) {
      case "heading": {
        const content = <PreviewInlines inlines={block.inlines} />;
        if (block.level === 1) return <h1 key={index}>{content}</h1>;
        if (block.level === 2) return <h2 key={index}>{content}</h2>;
        return <h3 key={index}>{content}</h3>;
      }
      case "paragraph":
        return (
          <p key={index}>
            <PreviewInlines inlines={block.inlines} />
          </p>
        );
      case "quote":
        return (
          <blockquote key={index}>
            <PreviewBlocks blocks={block.blocks} />
          </blockquote>
        );
      case "list": {
        const items = block.items.map((item, itemIndex) => (
          <li key={itemIndex}>
            <PreviewBlocks blocks={item} />
          </li>
        ));
        return block.ordered ? (
          <ol key={index} start={block.start}>
            {items}
          </ol>
        ) : (
          <ul key={index}>{items}</ul>
        );
      }
      case "table":
        return (
          <div className="table-scroll" key={index} tabIndex={0}>
            <table className="event-table">
              <thead>
                <tr>
                  {block.headers.map((header, headerIndex) => (
                    <th scope="col" key={headerIndex}>
                      <PreviewInlines inlines={header} />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {block.rows.map((row, rowIndex) => (
                  <tr key={rowIndex}>
                    {row.map((cell, cellIndex) => (
                      <td key={cellIndex}>
                        <PreviewInlines inlines={cell} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
    }
  });
}

export function ReportsView() {
  const t = useDictionary();
  const [incidentId, setIncidentId] = useState("");
  const [submittedIncident, setSubmittedIncident] = useState("");
  const [document, setDocument] = useState<DocumentId>("E1");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [state, setState] = useState<"empty" | "loading" | "ready" | "error">("empty");
  const [error, setError] = useState("");
  const requestSequence = useRef(0);
  const lastRequest = useRef<{ incident: string; document: DocumentId } | null>(null);

  const load = useCallback(
    async (incident: string, selected: DocumentId) => {
      const normalized = incident.trim();
      const sequence = requestSequence.current + 1;
      requestSequence.current = sequence;
      if (!normalized) {
        setPreview(null);
        setError("");
        setState("empty");
        return;
      }
      setState("loading");
      setError("");
      lastRequest.current = { incident: normalized, document: selected };
      try {
        const result = await getNativeDeliverablePreview(normalized, selected);
        if (requestSequence.current !== sequence) return;
        setPreview(result);
        setSubmittedIncident(normalized);
        setState("ready");
      } catch (cause) {
        if (requestSequence.current !== sequence) return;
        setError(nativeErrorMessage(cause, t));
        setState("error");
      }
    },
    [t],
  );

  const selectedMetadata = preview?.documents.find((item) => item.document === document);

  return (
    <section className="view native-reports-view">
      <header className="view-header">
        <div>
          <h1>{t.reports.title}</h1>
          <p>{t.reports.realSubtitle}</p>
        </div>
      </header>
      <div className="notice">{t.reports.realScope}</div>
      <form
        className="panel inline-form"
        onSubmit={(event) => {
          event.preventDefault();
          void load(incidentId, document);
        }}
      >
        <label className="field">
          <span className="field-label">{t.reports.realIncidentId}</span>
          <input
            className="field-input"
            value={incidentId}
            maxLength={64}
            autoComplete="off"
            placeholder={t.reports.realIncidentPlaceholder}
            onChange={(event) => setIncidentId(event.target.value)}
          />
        </label>
        <label className="field">
          <span className="field-label">{t.reports.realDocument}</span>
          <select
            className="field-input"
            value={document}
            onChange={(event) => {
              const selected = event.target.value as DocumentId;
              setDocument(selected);
              if (submittedIncident) void load(submittedIncident, selected);
            }}
          >
            {DOCUMENT_IDS.map((id) => (
              <option key={id} value={id}>
                {preview?.documents.find((item) => item.document === id)?.title ?? id}
              </option>
            ))}
          </select>
        </label>
        <p>{t.reports.realIncidentHint}</p>
        <button className="button button-primary" type="submit" disabled={state === "loading" || !incidentId.trim()}>
          {t.reports.realLoad}
        </button>
      </form>

      {state === "loading" ? (
        <div className="state-block" role="status">
          {t.reports.realLoading}
        </div>
      ) : state === "error" ? (
        <div className="state-block">
          <p className="notice notice-error" role="alert">
            {t.reports.realError}
            {error}
          </p>
          <button
            className="button button-secondary"
            type="button"
            onClick={() => {
              const request = lastRequest.current;
              if (request) void load(request.incident, request.document);
            }}
          >
            {t.reports.realRetry}
          </button>
        </div>
      ) : state === "empty" ? (
        <div className="state-block">{t.reports.realEmpty}</div>
      ) : !preview || preview.blocks.length === 0 ? (
        <div className="state-block">{t.reports.realEmptyDocument}</div>
      ) : (
        <article className="panel deliverable-preview" aria-label={t.reports.realPreviewRegion}>
          <div className="notice notice-warning">{t.reports.realUnsigned}</div>
          {selectedMetadata && (
            <p className="view-subtitle">
              {selectedMetadata.file_name} · {formatBytes(selectedMetadata.source_bytes)}
            </p>
          )}
          <PreviewBlocks blocks={preview.blocks} />
        </article>
      )}
    </section>
  );
}
