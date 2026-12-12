"use client";
import { useState, useEffect } from "react";
import { autoSendClaimRequest } from "@/actions/reports";
import { useRouter } from "next/navigation";

export interface MessageOwnerButtonProps {
  reportId: string;
}

export function MessageOwnerButton({ reportId }: MessageOwnerButtonProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    if (error) {
      setTimeout(() => setError(null), 5000);
    }
  }, [error]);

  const handleClick = async () => {
    setLoading(true);
    setError(null);
    const result = await autoSendClaimRequest(reportId);
    setLoading(false);
    if (result.error) {
      setError(result.error);
    } else {
      router.push("/messages");
      router.refresh();
    }
  };

  if (loading) {
    return <button className="text-accent underline font-medium">Sending...</button>;
  }

  return (
    <button
      onClick={handleClick}
      className="text-accent underline font-medium"
      disabled={loading}
    >
      Message owner
    </button>
  );
}