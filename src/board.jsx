import React, { useState } from "react";
import {
  Search,
  ChevronRight,
  ChevronLeft,
  Inbox,
  Radio,
  Eye,
  CircleCheck,
  Timer,
  Layers,
  ArrowUpRight,
  SlidersHorizontal,
} from "lucide-react";
import { Avatar, Severity, Status, Select, age, stamp, isOpen } from "./ui";

function Metrics({ items }) {
  const active = items.filter(isOpen);
  const closed = items.filter((item) => !isOpen(item));
  const total = closed.reduce(
    (min, item) =>
      min + (Date.parse(item.resolvedAt) - Date.parse(item.createdAt)) / 60000,
    0,
  );
  const data = [
    [
      Radio,
      "Active incidents",
      active.length,
      active.filter((i) => i.severity === "Critical").length + " critical",
      "red",
    ],
    [
      Eye,
      "Monitoring",
      active.filter((i) => i.status === "Monitoring").length,
      "Awaiting resolution",
      "violet",
    ],
    [CircleCheck, "Resolved", closed.length, "Closed incidents", "green"],
    [
      Timer,
      "Avg. resolution",
      closed.length ? Math.round(total / closed.length) + "m" : "—",
      "Across resolved incidents",
      "blue",
    ],
  ];
  return (
    <section className="metrics" aria-label="Workspace metrics">
      {data.map(([Icon, title, n, hint, color]) => (
        <div key={title} className={"metric " + color}>
          <div className="row spread">
            <span>{title}</span>
            <div className="symbol">
              <Icon size={18} />
            </div>
          </div>
          <strong>{n}</strong>
          <small>{hint}</small>
        </div>
      ))}
    </section>
  );
}

export function IncidentBoard({
  items,
  config,
  open,
  view,
  initialService,
  reset,
}) {
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("All");
  const [severity, setSeverity] = useState("");
  const [service, setService] = useState(initialService);
  const [page, setPage] = useState(0);
  function change(set, value) {
    setPage(0);
    set(value);
  }
  const matchesView = (it) =>
    view === "Assigned to me"
      ? it.owner === config.user
      : view === "Unassigned"
        ? it.owner === "Unassigned"
        : view === "Critical"
          ? it.severity === "Critical"
          : true;
  const base = items.filter(
    (item) =>
      matchesView(item) &&
      (!severity || item.severity === severity) &&
      (!service || item.service === service) &&
      [item.title, "INC-" + item.number, item.service, item.owner]
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  const lists = {
    All: base,
    Active: base.filter(isOpen),
    Resolved: base.filter((i) => !isOpen(i)),
  };
  const list = lists[tab];
  const size = 8;
  const current = Math.max(
    0,
    Math.min(page, Math.ceil(list.length / size) - 1),
  );
  const start = current * size;
  return (
    <>
      {view === "Incidents" && <Metrics items={items} />}
      <div className="panel">
        <div className="tabs">
          {Object.entries(lists).map(([name, rows]) => (
            <button
              key={name}
              aria-pressed={tab === name}
              onClick={() => change(setTab, name)}
            >
              {name}
              <span>{rows.length}</span>
            </button>
          ))}
        </div>
        <div className="tools">
          <div className="search">
            <Search size={16} />
            <input
              type="search"
              aria-label="Search incidents"
              placeholder="Search incidents…"
              value={search}
              onChange={(e) => change(setSearch, e.target.value)}
            />
          </div>
          <div className="filters">
            <SlidersHorizontal size={16} />
            <Select
              label="Filter severity"
              values={config.levels}
              placeholder="All severities"
              value={severity}
              onChange={(e) => change(setSeverity, e.target.value)}
            />
            <Select
              label="Filter service"
              values={config.services}
              placeholder="All services"
              value={service}
              onChange={(e) => change(setService, e.target.value)}
            />
          </div>
        </div>
        <div className="grid headings">
          <span>Incident</span>
          <span>Severity</span>
          <span>Status</span>
          <span>Assigned to</span>
          <span>Updated</span>
        </div>
        {list.slice(start, start + size).map((item) => (
          <button
            className="grid incident"
            key={item.number}
            onClick={() => open(item.number)}
          >
            <span className="name">
              <strong>{item.title}</strong>
              <small>
                INC-{item.number} <b>·</b> {item.service}
              </small>
            </span>
            <Severity value={item.severity} />
            <Status value={item.status} />
            <span className="person">
              <Avatar name={item.owner} />
              <span>{item.owner}</span>
            </span>
            <time title={stamp(item.updatedAt)}>{age(item.updatedAt)}</time>
            <ChevronRight size={16} />
          </button>
        ))}
        {!list.length && (
          <div className="emptyState">
            <Inbox size={26} />
            <strong>No matching incidents</strong>
            <button onClick={reset}>View all incidents</button>
          </div>
        )}
        {!!list.length && (
          <footer className="row spread">
            <span>
              Showing {start + 1}–{Math.min(start + size, list.length)} of{" "}
              {list.length}
            </span>
            <div className="row">
              <button
                className="icon"
                aria-label="Previous page"
                disabled={!current}
                onClick={() => setPage(current - 1)}
              >
                <ChevronLeft size={16} />
              </button>
              <button
                className="icon"
                aria-label="Next page"
                disabled={start + size >= list.length}
                onClick={() => setPage(current + 1)}
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </footer>
        )}
      </div>
    </>
  );
}

export function Services({ items, config, choose }) {
  return (
    <section className="services">
      {config.services.map((service) => {
        const all = items.filter((item) => item.service === service);
        const active = all.filter(isOpen);
        return (
          <button
            className="service"
            key={service}
            onClick={() => choose(service)}
          >
            <span className="row spread">
              <Layers size={21} />
              <ArrowUpRight size={18} />
            </span>
            <strong>{service}</strong>
            <span>
              {active.length} active · {all.length} total
            </span>
            <small>
              {active.some((item) => item.severity === "Critical")
                ? "Critical incident open"
                : active.length
                  ? "Response in progress"
                  : "No active incidents"}
            </small>
          </button>
        );
      })}
    </section>
  );
}

export function Activity({ items, open }) {
  const events = items
    .flatMap((item) => item.history.map((event) => ({ ...event, item })))
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  return (
    <section className="panel">
      {!events.length && <p className="emptyState">No activity yet</p>}
      {events.slice(0, 50).map(({ item, action, actor, note, at }, i) => (
        <button className="event" key={i} onClick={() => open(item.number)}>
          <Avatar name={actor} />
          <div>
            <strong>{actor}</strong> · {action}
            <small>
              INC-{item.number} · {item.title}
            </small>
            {note && <p>{note}</p>}
          </div>
          <time>{stamp(at)}</time>
        </button>
      ))}
    </section>
  );
}
