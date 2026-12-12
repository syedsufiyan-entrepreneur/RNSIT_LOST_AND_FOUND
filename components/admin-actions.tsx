"use client";
import { ActionButton } from "@/components/action-button";
import { moderateReport, adminSetStatus, setAccountStatus, resolveModeration } from "@/actions/admin";

export function ReportActions({ id, moderation, status }: { id: string; moderation: string; status: string }) {
  const open = !["recovered", "closed", "cancelled", "rejected"].includes(status);
  return (
    <div className="flex flex-wrap gap-1">
      {moderation !== "approved" && <ActionButton size="sm" variant="outline" promptReason="Reason for approving?" action={(r) => moderateReport(id, "approved", r ?? "")}>Approve</ActionButton>}
      {moderation !== "flagged" && <ActionButton size="sm" variant="outline" promptReason="Reason for flagging?" action={(r) => moderateReport(id, "flagged", r ?? "")}>Flag</ActionButton>}
      {moderation !== "removed" && <ActionButton size="sm" variant="ghost" promptReason="Reason for removing from search?" action={(r) => moderateReport(id, "removed", r ?? "")}>Remove</ActionButton>}
      {open && <ActionButton size="sm" variant="destructive" promptReason="Reason for rejecting this report?" action={(r) => adminSetStatus(id, "rejected", r ?? "")}>Reject</ActionButton>}
    </div>
  );
}
export function UserActions({ id, status }: { id: string; status: string }) {
  return status === "active"
    ? <ActionButton size="sm" variant="destructive" promptReason="Reason for suspension (required)?" action={(r) => setAccountStatus(id, "suspended", r ?? "")}>Suspend</ActionButton>
    : <ActionButton size="sm" variant="outline" promptReason="Reason for reactivation?" action={(r) => setAccountStatus(id, "active", r ?? "")}>Reactivate</ActionButton>;
}
export function ModerationActions({ id }: { id: string }) {
  return <div className="flex gap-1"><ActionButton size="sm" variant="outline" promptReason="Resolution note?" action={(r) => resolveModeration(id, "resolved", r ?? "")}>Resolve</ActionButton>
    <ActionButton size="sm" variant="ghost" promptReason="Why dismiss?" action={(r) => resolveModeration(id, "dismissed", r ?? "")}>Dismiss</ActionButton></div>;
}
