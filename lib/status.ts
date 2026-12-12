export type ReportStatus = "searching" | "match_found" | "connection_requested" | "connection_accepted" | "verification" | "ready_for_handover" | "recovered" | "closed" | "cancelled" | "rejected";
export type ReportType = "lost" | "found";

// Must mirror public.is_valid_transition() in the SQL migration. The database is the source of truth.
export const TRANSITIONS: Record<ReportStatus, ReportStatus[]> = {
  searching: ["match_found", "cancelled", "rejected", "closed"],
  match_found: ["searching", "connection_requested", "cancelled", "rejected"],
  connection_requested: ["match_found", "connection_accepted", "cancelled", "rejected"],
  connection_accepted: ["verification", "searching", "cancelled", "rejected"],
  verification: ["ready_for_handover", "searching", "cancelled", "rejected"],
  ready_for_handover: ["recovered", "verification", "cancelled", "rejected"],
  recovered: ["closed"], cancelled: ["closed"], rejected: ["closed"], closed: [],
};
export const canTransition = (from: ReportStatus, to: ReportStatus) => from === to || TRANSITIONS[from].includes(to);
export const isActive = (s: ReportStatus) => !["recovered", "closed", "cancelled", "rejected"].includes(s);

const LABELS: Record<ReportStatus, string> = {
  searching: "Searching for matches", match_found: "Potential match found", connection_requested: "Connection requested",
  connection_accepted: "Connection accepted", verification: "Verification in progress", ready_for_handover: "Ready for handover",
  recovered: "Recovered / returned", closed: "Closed", cancelled: "Cancelled", rejected: "Rejected",
};
export function statusLabel(status: ReportStatus, type?: ReportType) {
  if (status === "searching" && type === "lost") return "Lost — Searching";
  if (status === "searching" && type === "found") return "Found — Awaiting Owner";
  return LABELS[status] ?? status;
}
export const statusTone = (s: ReportStatus) =>
  s === "recovered" || s === "closed" ? "success" : s === "cancelled" || s === "rejected" ? "danger" : s === "searching" ? "info" : "warn";
