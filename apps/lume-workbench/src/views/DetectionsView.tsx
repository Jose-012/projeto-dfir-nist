import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, X } from "lucide-react";
import { statusLabel, useDictionary } from "../i18n";
import { nativeQueryKeys } from "../lib/queryClient";
import {
  confirmNativeCandidate,
  listNativeCandidates,
  nativeErrorMessage,
  rejectNativeCandidate,
  type NativeEvidence,
} from "../lib/native";

interface DetectionsViewProps {
  evidence: NativeEvidence[];
  evidenceLoading: boolean;
  evidenceError: string;
  initialEvidenceId?: string | undefined;
  onNotify: (message: string) => void;
}

interface DecisionInput {
  candidateId: string;
  evidenceId: string;
  incidentId: string;
  reason: string;
  status: "CONFIRMED" | "REJECTED";
}

function validReason(value: string) {
  const bytes = new TextEncoder().encode(value.trim()).length;
  return bytes >= 3 && bytes <= 4000;
}

export function DetectionsView({
  evidence,
  evidenceLoading,
  evidenceError,
  initialEvidenceId,
  onNotify,
}: DetectionsViewProps) {
  const t = useDictionary();
  const queryClient = useQueryClient();
  const [chosenEvidenceId, setChosenEvidenceId] = useState("");
  const [incidentEdits, setIncidentEdits] = useState<Record<string, string>>({});
  const [confirmationReasons, setConfirmationReasons] = useState<Record<string, string>>({});
  const [rejectionReasons, setRejectionReasons] = useState<Record<string, string>>({});
  const selectedEvidence =
    evidence.find((item) => item.id === chosenEvidenceId) ??
    evidence.find((item) => item.id === initialEvidenceId) ??
    evidence[0];
  const evidenceId = selectedEvidence?.id ?? "";
  const incidentId = selectedEvidence ? (incidentEdits[evidenceId] ?? selectedEvidence.incident_id ?? "") : "";
  const queryKey = ["native", "detection-candidates", evidenceId] as const;
  const candidatesQuery = useQuery({
    queryKey,
    queryFn: () => listNativeCandidates(evidenceId),
    enabled: Boolean(evidenceId),
  });
  const decision = useMutation<unknown, Error, DecisionInput>({
    mutationFn: ({ candidateId, incidentId: incident, reason, status }: DecisionInput) =>
      status === "CONFIRMED"
        ? confirmNativeCandidate(candidateId, incident, reason.trim())
        : rejectNativeCandidate(candidateId, reason.trim()),
    onSettled: async (result, _error, input) => {
      await queryClient.invalidateQueries({
        queryKey: ["native", "detection-candidates", input.evidenceId],
      });
      if (!result) return;
      if (input.status === "CONFIRMED") {
        await queryClient.invalidateQueries({ queryKey: nativeQueryKeys.evidence });
      }
      onNotify(input.status === "CONFIRMED" ? t.detections.realConfirmed : t.detections.realRejected);
    },
  });
  const busy = decision.isPending;

  return (
    <section className="view native-detections-view">
      <header className="view-header">
        <div>
          <h1>{t.detections.title}</h1>
          <p>{t.detections.realSubtitle}</p>
        </div>
      </header>
      <div className="notice">{t.detections.realScope}</div>
      {evidenceLoading ? (
        <div className="state-block" role="status">
          {t.detections.realLoading}
        </div>
      ) : evidenceError ? (
        <p className="notice notice-error" role="alert">
          {t.detections.realEvidenceError}
          {evidenceError}
        </p>
      ) : !selectedEvidence ? (
        <div className="state-block">{t.detections.realNoEvidence}</div>
      ) : (
        <>
          <div className="panel inline-form">
            <label className="field">
              <span className="field-label">{t.detections.realEvidence}</span>
              <select
                className="field-input"
                value={evidenceId}
                disabled={busy}
                onChange={(event) => setChosenEvidenceId(event.target.value)}
              >
                {evidence.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.original_filename} · {item.id}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field-label">{t.detections.realIncidentId}</span>
              <input
                className="field-input"
                value={incidentId}
                disabled={busy}
                maxLength={128}
                autoComplete="off"
                placeholder={t.detections.realIncidentPlaceholder}
                onChange={(event) => setIncidentEdits((current) => ({ ...current, [evidenceId]: event.target.value }))}
              />
            </label>
            <p>{t.detections.realIncidentHint}</p>
          </div>
          {decision.error && (
            <p className="notice notice-error" role="alert">
              {t.detections.realDecisionError}
              {nativeErrorMessage(decision.error, t)}
            </p>
          )}
          {candidatesQuery.isPending ? (
            <div className="state-block" role="status">
              {t.detections.realLoading}
            </div>
          ) : candidatesQuery.isError ? (
            <div className="state-block">
              <p className="notice notice-error" role="alert">
                {t.detections.realListError}
                {nativeErrorMessage(candidatesQuery.error, t)}
              </p>
              <button className="button button-secondary" type="button" onClick={() => void candidatesQuery.refetch()}>
                {t.detections.realRetry}
              </button>
            </div>
          ) : (candidatesQuery.data?.length ?? 0) === 0 ? (
            <div className="state-block">{t.detections.realEmpty}</div>
          ) : (
            candidatesQuery.data?.map((candidate) => {
              const confirmationReason = confirmationReasons[candidate.id] ?? "";
              const rejectionReason = rejectionReasons[candidate.id] ?? "";
              return (
                <article className="panel candidate" data-candidate-id={candidate.id} key={candidate.id}>
                  <div className="candidate-head">
                    <div>
                      <span className={`status-badge severity-${candidate.severity}`}>
                        {statusLabel(t, candidate.severity)}
                      </span>
                      <h2>{candidate.title}</h2>
                      <p className="mono">
                        {candidate.rule_id} v{candidate.rule_version} · {candidate.technique_id} · {candidate.tactic}
                      </p>
                    </div>
                    <span className="tag">{statusLabel(t, candidate.status)}</span>
                  </div>
                  <p>{candidate.description}</p>
                  <p className="notice notice-warning">
                    <strong>{t.detections.limitation}:</strong> {candidate.limitations}
                  </p>
                  <div className="row-meta">
                    {t.detections.sourceEvents(candidate.event_count)} · {candidate.first_seen.slice(0, 10)} ·{" "}
                    {t.detections.rulesVersion(candidate.rule_set_version)} · {statusLabel(t, candidate.confidence)}
                  </div>
                  <div className="related-event-links" aria-label={t.detections.relatedRecords}>
                    {candidate.event_refs.map((reference) => (
                      <span className="mono" key={reference}>
                        {reference}
                      </span>
                    ))}
                  </div>
                  {candidate.status === "PENDING" ? (
                    <div className="inline-form">
                      <div className="decision-grid">
                        <div className="decision-option">
                          <label className="field">
                            <span className="field-label">{t.detections.confirmationReason}</span>
                            <textarea
                              className="field-textarea"
                              rows={2}
                              required
                              minLength={3}
                              maxLength={4000}
                              disabled={busy}
                              value={confirmationReason}
                              onChange={(event) =>
                                setConfirmationReasons((current) => ({
                                  ...current,
                                  [candidate.id]: event.target.value,
                                }))
                              }
                              placeholder={t.detections.confirmationReasonPlaceholder}
                            />
                          </label>
                          <button
                            className="button button-primary"
                            type="button"
                            disabled={busy || !validReason(confirmationReason) || !incidentId.trim()}
                            onClick={() =>
                              decision.mutate({
                                candidateId: candidate.id,
                                evidenceId,
                                incidentId: incidentId.trim(),
                                reason: confirmationReason,
                                status: "CONFIRMED",
                              })
                            }
                          >
                            <Check size={15} aria-hidden="true" />
                            {t.detections.confirmCandidate}
                          </button>
                        </div>
                        <div className="decision-option">
                          <label className="field">
                            <span className="field-label">{t.detections.rejectionReason}</span>
                            <textarea
                              className="field-textarea"
                              rows={2}
                              required
                              minLength={3}
                              maxLength={4000}
                              disabled={busy}
                              value={rejectionReason}
                              onChange={(event) =>
                                setRejectionReasons((current) => ({
                                  ...current,
                                  [candidate.id]: event.target.value,
                                }))
                              }
                              placeholder={t.detections.rejectionReasonPlaceholder}
                            />
                          </label>
                          <button
                            className="button button-secondary"
                            type="button"
                            disabled={busy || !validReason(rejectionReason)}
                            onClick={() =>
                              decision.mutate({
                                candidateId: candidate.id,
                                evidenceId,
                                incidentId: "",
                                reason: rejectionReason,
                                status: "REJECTED",
                              })
                            }
                          >
                            <X size={15} aria-hidden="true" />
                            {t.detections.rejectCandidate}
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <p className="notice">
                      {t.detections.realDecidedRecorded(statusLabel(t, candidate.status))}{" "}
                      {candidate.decision_note
                        ? t.detections.decisionReasonStored(candidate.decision_note)
                        : t.detections.realDecisionMissing}
                    </p>
                  )}
                </article>
              );
            })
          )}
        </>
      )}
    </section>
  );
}
