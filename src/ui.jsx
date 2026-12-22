import React, { useEffect, useRef } from "react";
import {
  CircleCheck,
  ScanSearch,
  Eye,
  LocateFixed,
  UserRound,
  X,
  ChevronDown,
} from "lucide-react";

export const statusIcons = {
  Investigating: ScanSearch,
  Identified: LocateFixed,
  Monitoring: Eye,
  Resolved: CircleCheck,
};
export const stamp = (date) =>
  new Date(date).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
export function age(date) {
  const mins = Math.floor((Date.now() - Date.parse(date)) / 60000);
  return mins < 1
    ? "Just now"
    : mins < 60
      ? mins + "m ago"
      : mins < 1440
        ? Math.floor(mins / 60) + "h ago"
        : Math.floor(mins / 1440) + "d ago";
}
export const isOpen = (item) => item.status !== "Resolved";
export function Logo() {
  return (
    <div className="logo">
      <img alt="" src="/relay.svg" />
      Relay
    </div>
  );
}
export function Avatar({ name }) {
  const empty = name === "Unassigned";
  return (
    <span
      aria-hidden="true"
      className={"avatar " + (empty ? "empty" : name.split(" ")[0])}
    >
      {empty ? (
        <UserRound size={15} />
      ) : (
        name
          .split(" ")
          .map((w) => w[0])
          .join("")
      )}
    </span>
  );
}
export function Status({ value }) {
  const Icon = statusIcons[value];
  return (
    <span className={"status " + value}>
      <Icon size={16} />
      {value}
    </span>
  );
}
export function Severity({ value }) {
  const count = { Critical: 4, High: 3, Medium: 2, Low: 1 }[value];
  return (
    <span className={"severity " + value}>
      <span className="signal" aria-hidden="true">
        {[1, 2, 3, 4].map((n) => (
          <i className={count >= n ? "lit" : ""} key={n} />
        ))}
      </span>
      {value}
    </span>
  );
}
export function Select({ values, label, placeholder, ...props }) {
  return (
    <div className="select">
      <select aria-label={label} {...props}>
        {placeholder && <option value="">{placeholder}</option>}
        {values.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
      <ChevronDown size={15} />
    </div>
  );
}
export function ErrorMessage({ message }) {
  return message ? (
    <div className="error" role="alert">
      {message}
    </div>
  ) : null;
}
export function Dialog({ children, title, onClose, drawer = false, busy }) {
  const ref = useRef(null);
  useEffect(() => {
    const modal = ref.current;
    modal.showModal();
    return () => modal.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={drawer ? "drawer" : "modal"}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
      onClick={(e) => {
        if (!busy && e.target === ref.current) onClose();
      }}
    >
      <div className="inside">
        <div className="row spread">
          <h2>{title}</h2>
          <button
            type="button"
            className="icon"
            aria-label="Close"
            disabled={busy}
            onClick={onClose}
          >
            <X size={19} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
