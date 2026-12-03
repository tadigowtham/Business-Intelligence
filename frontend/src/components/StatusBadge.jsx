import React from "react";

export default function StatusBadge({ status }) {
  const normalized = (status || "").toLowerCase();

  if (normalized === "consistent" || normalized === "matched" || normalized === "active") {
    return (
      <span className="badge badge-consistent">
        <span className="dot green" />
        {status}
      </span>
    );
  }

  if (normalized === "inconsistent" || normalized === "discrepancy" || normalized === "deprecated") {
    return (
      <span className="badge badge-inconsistent">
        <span className="dot red" />
        {status}
      </span>
    );
  }

  if (normalized === "draft" || normalized === "pending") {
    return (
      <span className="badge badge-warning">
        <span className="dot amber" />
        {status}
      </span>
    );
  }

  return <span className="badge badge-neutral">{status || "Unknown"}</span>;
}
