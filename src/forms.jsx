import React, { useState } from "react";
import { downloadHandover } from "./handover";
import {
  Download,
  ArrowRight,
  CornerDownRight,
  ShieldCheck,
} from "lucide-react";
import {
  Status,
  Severity,
  Avatar,
  Select,
  Dialog,
  ErrorMessage,
  Logo,
  stamp,
} from "./ui";

export function SignIn({ config, submit, error, busy }) {
  return (
    <main className="signin">
      <section className="intro">
        <Logo />
        <div className="pitch">
          <small>INCIDENT MANAGEMENT</small>
          <h1>
            One place for
            <br />
            the on-call team.
          </h1>
          <p>
            Track the impact, coordinate your response and keep a timeline of
            what changed.
          </p>
        </div>
        <svg
          aria-hidden="true"
          className="waves"
          viewBox="0 0 760 345"
          preserveAspectRatio="none"
        >
          {Array.from({ length: 24 }, (_, i) => (
            <path
              key={i}
              d={`M-5 ${186 + i * 6} C 165 ${300 - i * 4}, 240 ${78 + i * 13}, 352 ${133 + i * 8} S 480 ${-150 + i * 19}, 780 ${145 + i * 5}`}
            />
          ))}
        </svg>
      </section>
      <section className="signinRight">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit(Object.fromEntries(new FormData(e.currentTarget)));
          }}
        >
          <div className="emblem">
            <ShieldCheck size={25} />
          </div>
          <h2>{config.locked ? "Sign in to Relay" : "Explore Relay"}</h2>
          <p>
            {config.locked
              ? "Enter your team’s shared workspace."
              : "Choose a responder to try the local demo. Changes are shared across demo profiles."}
          </p>
          <label>
            Responder
            <Select label="Responder" name="name" values={config.operators} />
          </label>
          {config.locked && (
            <label>
              Workspace password
              <input
                type="password"
                name="password"
                autoComplete="current-password"
                required
                maxLength={128}
              />
            </label>
          )}
          <ErrorMessage message={error} />
          <button className="primary" disabled={busy}>
            Open workspace <ArrowRight size={17} />
          </button>
        </form>
      </section>
    </main>
  );
}
export function NewIncident({ config, save, ...dialog }) {
  return (
    <Dialog title="Declare incident" {...dialog}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save(Object.fromEntries(new FormData(e.currentTarget)));
        }}
      >
        <label>
          Incident title
          <input
            name="title"
            placeholder="What’s happening?"
            minLength={5}
            maxLength={100}
            required
          />
        </label>
        <label>
          Impact
          <textarea
            name="description"
            placeholder="Describe who is affected and what you’ve observed."
            rows={4}
            minLength={10}
            maxLength={1200}
            required
          />
        </label>
        <div className="two">
          <label>
            Service
            <Select label="Service" name="service" values={config.services} />
          </label>
          <label>
            Severity
            <Select
              label="Severity"
              name="severity"
              values={config.levels}
              defaultValue="Medium"
            />
          </label>
        </div>
        <label>
          Assigned to
          <Select
            label="Assigned to"
            name="owner"
            values={["Unassigned", ...config.operators]}
          />
        </label>
        <ErrorMessage message={dialog.error} />
        <div className="row end">
          <button type="button" disabled={dialog.busy} onClick={dialog.onClose}>
            Cancel
          </button>
          <button disabled={dialog.busy} className="primary">
            Create incident
          </button>
        </div>
      </form>
    </Dialog>
  );
}
export function Details({ item, config, save, clearError, ...dialog }) {
  const [type, setType] = useState("note");
  function submit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    save({
      type,
      version: item.version,
      ...Object.fromEntries(new FormData(form)),
    }).then((ok) => {
      if (ok) {
        form.reset();
        setType("note");
      }
    });
  }
  return (
    <Dialog drawer title={"INC-" + item.number} {...dialog}>
      <div className="row tags">
        <Severity value={item.severity} />
        <Status value={item.status} />
      </div>
      <h3>{item.title}</h3>
      <p className="description">{item.description}</p>
      <div className="summary">
        <div>
          <small>Service</small>
          {item.service}
        </div>
        <div>
          <small>Responder</small>
          <span className="row">
            <Avatar name={item.owner} />
            {item.owner}
          </span>
        </div>
      </div>
      <form onSubmit={submit} className="change">
        <div className="segmented">
          {Object.entries({
            note: "Add note",
            status: "Change status",
            assign: "Reassign",
          }).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={key === type}
              disabled={dialog.busy}
              onClick={() => {
                setType(key);
                clearError();
              }}
            >
              {label}
            </button>
          ))}
        </div>
        {type === "assign" ? (
          <Select
            name="owner"
            label="New responder"
            values={["Unassigned", ...config.operators].filter(
              (name) => name !== item.owner,
            )}
          />
        ) : (
          <>
            {type === "status" && (
              <Select
                key={item.status}
                name="status"
                label="New status"
                values={config.transitions[item.status]}
              />
            )}
            <textarea
              key={type}
              aria-label="Update"
              required
              name="note"
              rows={3}
              minLength={type === "note" ? 1 : 5}
              maxLength={600}
              placeholder={
                type === "note"
                  ? "Share an update with the team…"
                  : "Explain what changed…"
              }
            />
          </>
        )}
        <ErrorMessage message={dialog.error} />
        <button className="primary" disabled={dialog.busy}>
          <CornerDownRight size={16} />
          {
            {
              note: "Post note",
              status: "Update status",
              assign: "Save assignment",
            }[type]
          }
        </button>
      </form>
      <div className="row spread historyTitle">
        <h4>
          Timeline <span>{item.history.length}</span>
        </h4>
        <button className="export" onClick={() => downloadHandover(item)}>
          <Download size={14} />
          Download handover
        </button>
      </div>
      <ol className="timeline">
        {[...item.history].reverse().map((event, i) => (
          <li key={i}>
            <Avatar name={event.actor} />
            <div>
              <strong>{event.actor}</strong> <time>{stamp(event.at)}</time>
              <div>{event.action}</div>
              {event.note && <p>{event.note}</p>}
            </div>
          </li>
        ))}
      </ol>
    </Dialog>
  );
}
