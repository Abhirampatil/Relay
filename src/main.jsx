import React, { useEffect, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Activity as Pulse,
  Box,
  LayoutList,
  LogOut,
  Plus,
  RefreshCw,
  UserRound,
  UserRoundMinus,
  TriangleAlert,
  Menu,
  X,
  ChevronsRight,
} from "lucide-react";
import "@fontsource-variable/inter/index.css";
import "./style.css";
import { request } from "./api";
import { SignIn, Details, NewIncident } from "./forms";
import { Logo, Avatar, ErrorMessage } from "./ui";
import { Activity, IncidentBoard, Services } from "./board";

const navigation = [
  [
    "Workspace",
    [
      ["Incidents", LayoutList],
      ["Services", Box],
      ["Activity", Pulse],
    ],
  ],
  [
    "Views",
    [
      ["Assigned to me", UserRound],
      ["Unassigned", UserRoundMinus],
      ["Critical", TriangleAlert],
    ],
  ],
];
function Sidebar({ view, config, select, logout, close, visible }) {
  return (
    <>
      {visible && (
        <button className="scrim" aria-label="Dismiss menu" onClick={close} />
      )}
      <aside className={visible ? "visible" : ""}>
        <div className="row spread">
          <Logo />
          <button
            className="icon mobile"
            aria-label="Close menu"
            onClick={close}
          >
            <X size={18} />
          </button>
        </div>
        {navigation.map(([group, links]) => (
          <nav key={group} aria-label={group}>
            <small>{group}</small>
            {links.map(([name, Icon]) => (
              <button
                key={name}
                aria-current={view === name ? "page" : undefined}
                onClick={() => select(name)}
              >
                <Icon size={18} />
                {name}
              </button>
            ))}
          </nav>
        ))}
        <div className="account">
          <Avatar name={config.user} />
          <div>
            <strong>{config.user}</strong>
            <small>{config.locked ? "Responder" : "Demo responder"}</small>
          </div>
          <button
            className="icon"
            onClick={logout}
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut size={17} />
          </button>
        </div>
      </aside>
    </>
  );
}
function Workspace({ config, onExit }) {
  const [items, setItems] = useState(null);
  const [view, setView] = useState("Incidents");
  const [service, setService] = useState("");
  const [generation, setGeneration] = useState(0);
  const [menu, setMenu] = useState(false);
  const [selected, setSelected] = useState(null);
  const [pending, setPending] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [modalError, setModalError] = useState("");
  const [notice, setNotice] = useState("");
  const refreshId = useRef(0);
  const item = items?.find((row) => row.number === selected);
  async function refresh() {
    const id = ++refreshId.current;
    setLoading(true);
    try {
      const result = await request("incidents");
      if (refreshId.current === id) {
        setItems(result.items);
        setError("");
      }
    } catch (e) {
      if (e.status === 401) onExit();
      else setError(e.message);
    } finally {
      if (id === refreshId.current) setLoading(false);
    }
  }
  useEffect(() => {
    refresh();
  }, []);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 2400);
    return () => clearTimeout(timer);
  }, [notice]);
  function navigate(page, filter = "") {
    setView(page);
    setService(filter);
    setGeneration((k) => k + 1);
    setMenu(false);
  }
  function open(value) {
    setSelected(value);
    setModalError("");
  }
  async function save(data) {
    const create = selected === "new";
    setPending(true);
    setModalError("");
    try {
      const row = await request(
        create ? "incidents" : "incidents/" + selected,
        create ? "POST" : "PATCH",
        data,
      );
      refreshId.current++;
      setLoading(false);
      setItems((old) =>
        [row, ...old.filter((i) => i.number !== row.number)].slice(0, 100),
      );
      if (create) navigate("Incidents");
      open(row.number);
      setNotice(create ? "Incident created" : "Update saved");
      return true;
    } catch (e) {
      if (e.status === 401) onExit();
      if (e.status === 409) await refresh();
      setModalError(e.message);
      return false;
    } finally {
      setPending(false);
    }
  }
  const dialog = {
    config,
    save,
    onClose: () => open(null),
    error: modalError,
    busy: pending,
  };
  return (
    <div className="workspace">
      <Sidebar
        visible={menu}
        view={view}
        select={navigate}
        config={config}
        close={() => setMenu(false)}
        logout={async () => {
          try {
            await request("session", "DELETE");
            onExit();
          } catch (e) {
            setError(e.message);
            setMenu(false);
          }
        }}
      />
      <main className="main">
        <header>
          <button
            className="mobile icon"
            aria-label="Open menu"
            onClick={() => setMenu(true)}
          >
            <Menu size={20} />
          </button>
          <span>Operations</span>
          <ChevronsRight size={14} />
          <strong>{view}</strong>
          <button
            className="refresh"
            disabled={loading || pending}
            onClick={refresh}
          >
            <RefreshCw size={15} className={loading ? "spin" : ""} />
            {loading ? "Refreshing" : "Refresh"}
          </button>
        </header>
        <div className="content">
          <div className="row spread title">
            <div>
              <h1>{view}</h1>
              <p>
                {view === "Services"
                  ? "Select a service to inspect its incidents."
                  : view === "Activity"
                    ? "The 50 most recent updates across services."
                    : "Track, assign and resolve service issues."}
              </p>
            </div>
            <button
              className="primary"
              onClick={() => open("new")}
              disabled={!items || loading}
            >
              <Plus size={18} />
              Declare incident
            </button>
          </div>
          <ErrorMessage message={error} />
          {!items && !error && <p role="status">Loading incidents…</p>}
          {items &&
            (view === "Services" ? (
              <Services
                items={items}
                config={config}
                choose={(s) => navigate("Incidents", s)}
              />
            ) : view === "Activity" ? (
              <Activity items={items} open={open} />
            ) : (
              <IncidentBoard
                key={generation}
                config={config}
                items={items}
                view={view}
                initialService={service}
                open={open}
                reset={() => navigate("Incidents")}
              />
            ))}
        </div>
      </main>
      {selected === "new" && <NewIncident {...dialog} />}
      {item && (
        <Details {...dialog} item={item} clearError={() => setModalError("")} />
      )}
      {notice && !selected && (
        <div role="status" className="toast">
          {notice}
        </div>
      )}
    </div>
  );
}
function App() {
  const [config, setConfig] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function load() {
    setError("");
    try {
      setConfig(await request("session"));
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    load();
  }, []);
  async function login(data) {
    setBusy(true);
    setError("");
    try {
      const { user } = await request("session", "POST", data);
      setConfig({ ...config, user });
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  if (!config)
    return (
      <div className="emptyState">
        {error ? (
          <>
            <ErrorMessage message={error} />
            <button onClick={load}>Retry</button>
          </>
        ) : (
          "Loading Relay…"
        )}
      </div>
    );
  return config.user ? (
    <Workspace
      config={config}
      onExit={() => setConfig({ ...config, user: null })}
    />
  ) : (
    <SignIn config={config} submit={login} error={error} busy={busy} />
  );
}
createRoot(document.getElementById("root")).render(<App />);
