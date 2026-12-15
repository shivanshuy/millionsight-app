import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { api } from "./api";
import type {
  Advertiser,
  Affiliate,
  Offer,
  StatsRow,
  Summary,
  TrackingLink,
} from "./api";
import "./themes.css";
import "./App.css";

type Tab = "overview" | "advertisers" | "affiliates" | "offers" | "stats" | "help";
type ThemeId = "white-dwarf" | "black-hole";

const THEME_KEY = "ms_theme";
const themes: { id: ThemeId; label: string }[] = [
  { id: "white-dwarf", label: "White Dwarf" },
  { id: "black-hole", label: "Black Hole" },
];

function readTheme(): ThemeId {
  const saved = localStorage.getItem(THEME_KEY);
  if (saved === "black-hole" || saved === "vettvangur") return "black-hole";
  return "white-dwarf";
}

function applyTheme(theme: ThemeId) {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem(THEME_KEY, theme);
}

const tabs = [
  ["overview", "Overview"],
  ["advertisers", "Advertisers"],
  ["affiliates", "Affiliates"],
  ["offers", "Offers"],
  ["stats", "Stats"],
  ["help", "Help"],
] as const;

const titles: Record<Tab, string> = {
  overview: "Dashboard",
  advertisers: "Advertisers",
  affiliates: "Affiliates / publishers",
  offers: "Offers",
  stats: "Performance",
  help: "Help",
};

function ThemeSwitch({ theme, onChange }: { theme: ThemeId; onChange: (t: ThemeId) => void }) {
  return (
    <div className="theme-switch" role="group" aria-label="Theme">
      {themes.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          className={theme === id ? "theme-switch__btn theme-switch__btn--on" : "theme-switch__btn"}
          aria-pressed={theme === id}
          onClick={() => onChange(id)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export default function App() {
  const [authed, setAuthed] = useState(!!localStorage.getItem("ms_token"));
  const [theme, setTheme] = useState<ThemeId>(() => {
    const t = readTheme();
    applyTheme(t);
    return t;
  });
  const [tab, setTab] = useState<Tab>("overview");
  const [error, setError] = useState("");
  const [summary, setSummary] = useState<Summary | null>(null);
  const [advertisers, setAdvertisers] = useState<Advertiser[]>([]);
  const [affiliates, setAffiliates] = useState<Affiliate[]>([]);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [stats, setStats] = useState<StatsRow[]>([]);
  const [link, setLink] = useState<TrackingLink | null>(null);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  async function refresh() {
    setError("");
    try {
      const [s, adv, aff, off, st] = await Promise.all([
        api.summary(),
        api.advertisers(),
        api.affiliates(),
        api.offers(),
        api.stats(),
      ]);
      setSummary(s);
      setAdvertisers(adv);
      setAffiliates(aff);
      setOffers(off);
      setStats(st);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    }
  }

  useEffect(() => {
    if (authed) void refresh();
  }, [authed]);

  async function onLogin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const fd = new FormData(e.currentTarget);
    try {
      const res = await api.login(String(fd.get("username")), String(fd.get("password")));
      localStorage.setItem("ms_token", res.access_token);
      setAuthed(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    }
  }

  function logout() {
    localStorage.removeItem("ms_token");
    setAuthed(false);
  }

  if (!authed) {
    return (
      <div className="app">
        <header className="topbar">
          <a className="brand" href="#top">
            <span className="brand__mark" aria-hidden>
              M
            </span>
            <span className="brand__text">
              <strong>Millionsight</strong>
              <small>TRACKING OPS</small>
            </span>
          </a>
          <nav className="topbar__nav" aria-label="Primary">
            <span className="topbar__link topbar__link--on">Login</span>
          </nav>
          <div className="topbar__actions">
            <ThemeSwitch theme={theme} onChange={setTheme} />
          </div>
        </header>

        <div className="shell login-shell">
          <aside className="login-copy">
            <p className="eyebrow">Tracking ops</p>
            <h1>
              Creative
              <br />
              tracking partner.
            </h1>
            <p className="lead">
              See every click. Sync every conversion — offers, links, postbacks, and margin in one
              quiet panel.
            </p>
            <ul className="chips">
              <li>Offers & caps</li>
              <li>Tracking links</li>
              <li>Postback truth</li>
              <li>Margin stats</li>
            </ul>
          </aside>

          <form className="panel login-panel" id="login" onSubmit={onLogin}>
            <div className="login-panel__orb" aria-hidden />
            <p className="eyebrow">Operator access</p>
            <h2>It all starts with a login.</h2>
            <label>
              Username
              <input name="username" defaultValue="admin" autoComplete="username" />
            </label>
            <label>
              Password
              <input
                name="password"
                type="password"
                defaultValue="admin123"
                autoComplete="current-password"
              />
            </label>
            {error && <p className="err">{error}</p>}
            <button type="submit" className="btn btn--primary">
              Enter panel
            </button>
            <p className="foot">Demo · admin / admin123</p>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="topbar">
        <a className="brand" href="#top">
          <span className="brand__mark" aria-hidden>
            M
          </span>
          <span className="brand__text">
            <strong>Millionsight</strong>
            <small>TRACKING OPS</small>
          </span>
        </a>

        <nav className="topbar__nav" aria-label="Primary">
          {tabs.map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={tab === id ? "topbar__link topbar__link--on" : "topbar__link"}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </nav>

        <div className="topbar__actions">
          <ThemeSwitch theme={theme} onChange={setTheme} />
          <button type="button" className="btn" onClick={() => void refresh()}>
            Refresh
          </button>
          <button type="button" className="btn" onClick={logout}>
            Log out
          </button>
        </div>
      </header>

      <div className="shell">
        <aside className="nav">
          <p className="nav__label">Workspace</p>
          <div className="nav__tray">
            {tabs.map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={tab === id ? "nav__link nav__link--on" : "nav__link"}
                onClick={() => setTab(id)}
              >
                <span className="nav__glyph" aria-hidden>
                  {label.slice(0, 1)}
                </span>
                <span className="nav__copy">{label}</span>
                <span className="nav__pip" aria-hidden />
              </button>
            ))}
          </div>
        </aside>

        <main className="stage">
          <header className="stage__head">
            <p className="eyebrow">{tab}</p>
            <h1>{titles[tab]}</h1>
          </header>

          {error && <p className="err banner">{error}</p>}

          {tab === "overview" && summary && (
            <section className="metrics">
              {(
                [
                  ["Advertisers", summary.advertisers],
                  ["Affiliates", summary.affiliates],
                  ["Offers", summary.offers],
                  ["Clicks", summary.clicks],
                  ["Conversions", summary.conversions],
                  ["Revenue", `₹${summary.revenue}`],
                  ["Payout", `₹${summary.payout}`],
                  ["Margin", `₹${summary.margin}`],
                ] as const
              ).map(([k, v]) => (
                <article key={k} className="panel metric">
                  <span>{k}</span>
                  <strong>{v}</strong>
                </article>
              ))}
            </section>
          )}

          {tab === "help" && (
            <section className="panel howto">
              <p className="eyebrow">Quick path</p>
              <h2>Clear from setup to launch</h2>
              <div className="howto__steps">
                {(
                  [
                    ["01", "Setup", "Create Advertiser → Affiliate → Offer (₹100 / ₹80)."],
                    ["02", "Link", "On Offers, generate a tracking link for an affiliate."],
                    ["03", "Click", "Open the link — click is stored, then redirect."],
                    ["04", "Postback", `${api.base}/postback?clickid=…`],
                    ["05", "Stats", "Refresh Stats — conversion and margin appear."],
                  ] as const
                ).map(([n, title, body]) => (
                  <div key={n} className="howto__step">
                    <span className="howto__num">{n}</span>
                    <div>
                      <strong>{title}</strong>
                      {n === "04" ? <code>{body}</code> : <p>{body}</p>}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {tab === "advertisers" && (
            <Panel
              title="New advertiser"
              onSubmit={async (fd) => {
                await api.createAdvertiser({
                  name: String(fd.get("name")),
                  contact_email: String(fd.get("email") || "") || undefined,
                });
                await refresh();
              }}
              footer={
                <Table
                  headers={["ID", "Name", "Email", "Status"]}
                  rows={advertisers.map((a) => [a.id, a.name, a.contact_email || "—", a.status])}
                />
              }
            >
              <input name="name" placeholder="FinSave Demo" required />
              <input name="email" placeholder="ops@finsave.test" />
              <button type="submit" className="btn btn--primary">
                Create
              </button>
            </Panel>
          )}

          {tab === "affiliates" && (
            <Panel
              title="New affiliate (publisher)"
              onSubmit={async (fd) => {
                await api.createAffiliate({
                  name: String(fd.get("name")),
                  company: String(fd.get("company") || "") || undefined,
                  email: String(fd.get("email")),
                });
                await refresh();
              }}
              footer={
                <Table
                  headers={["ID", "Name", "Company", "Email", "Status"]}
                  rows={affiliates.map((a) => [a.id, a.name, a.company || "—", a.email, a.status])}
                />
              }
            >
              <input name="name" placeholder="Rohan Media" required />
              <input name="company" placeholder="Rohan Ads" />
              <input name="email" type="email" placeholder="rohan@ads.test" required />
              <button type="submit" className="btn btn--primary">
                Create
              </button>
            </Panel>
          )}

          {tab === "offers" && (
            <>
              <Panel
                title="New offer"
                onSubmit={async (fd) => {
                  await api.createOffer({
                    name: String(fd.get("name")),
                    advertiser_id: Number(fd.get("advertiser_id")),
                    destination_url: String(fd.get("destination_url")),
                    revenue: Number(fd.get("revenue") || 100),
                    payout: Number(fd.get("payout") || 80),
                    geo: String(fd.get("geo") || "IN"),
                    daily_cap: Number(fd.get("daily_cap") || 80),
                  });
                  await refresh();
                }}
                footer={
                  <Table
                    headers={["ID", "Name", "Advertiser", "Rev", "Pay", "Cap", "Status"]}
                    rows={offers.map((o) => [
                      o.id,
                      o.name,
                      o.advertiser_name || o.advertiser_id,
                      o.revenue,
                      o.payout,
                      o.daily_cap ?? "—",
                      o.status,
                    ])}
                  />
                }
              >
                <input name="name" placeholder="FinSave India Android CPI" required />
                <select name="advertiser_id" required defaultValue="">
                  <option value="" disabled>
                    Advertiser…
                  </option>
                  {advertisers.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
                <input name="destination_url" placeholder="https://example.com/landing" required />
                <input name="revenue" type="number" step="0.01" defaultValue={100} />
                <input name="payout" type="number" step="0.01" defaultValue={80} />
                <input name="geo" defaultValue="IN" />
                <input name="daily_cap" type="number" defaultValue={80} />
                <button type="submit" className="btn btn--primary">
                  Create offer
                </button>
              </Panel>

              <section className="panel panel--quiet">
                <h2>Generate tracking link</h2>
                <form
                  className="row"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const fd = new FormData(e.currentTarget);
                    const res = await api.trackingLink(
                      Number(fd.get("offer_id")),
                      Number(fd.get("affiliate_id")),
                    );
                    setLink(res);
                  }}
                >
                  <select name="offer_id" required defaultValue="">
                    <option value="" disabled>
                      Offer…
                    </option>
                    {offers.map((o) => (
                      <option key={o.id} value={o.id}>
                        #{o.id} {o.name}
                      </option>
                    ))}
                  </select>
                  <select name="affiliate_id" required defaultValue="">
                    <option value="" disabled>
                      Affiliate…
                    </option>
                    {affiliates.map((a) => (
                      <option key={a.id} value={a.id}>
                        #{a.id} {a.name}
                      </option>
                    ))}
                  </select>
                  <button type="submit" className="btn btn--primary">
                    Get link
                  </button>
                </form>
                {link && (
                  <div className="copy">
                    <p>
                      <strong>Tracking URL</strong>
                      <br />
                      <a href={link.tracking_url} target="_blank" rel="noreferrer">
                        {link.tracking_url}
                      </a>
                    </p>
                    <p>
                      <strong>Postback template</strong>
                      <br />
                      <code>{link.postback_url_template}</code>
                    </p>
                  </div>
                )}
              </section>
            </>
          )}

          {tab === "stats" && (
            <section className="panel">
              <Table
                headers={[
                  "Offer",
                  "Affiliate",
                  "Clicks",
                  "Conv",
                  "CR%",
                  "Revenue",
                  "Payout",
                  "Margin",
                ]}
                rows={stats.map((s) => [
                  s.offer_name,
                  s.affiliate_name,
                  s.clicks,
                  s.conversions,
                  s.cr_percent,
                  s.revenue,
                  s.payout,
                  s.margin,
                ])}
              />
              {!stats.length && (
                <p className="muted empty">No traffic yet — open a tracking link, then fire a postback.</p>
              )}
            </section>
          )}
        </main>
      </div>
    </div>
  );
}

function Panel({
  title,
  onSubmit,
  children,
  footer,
}: {
  title: string;
  onSubmit: (fd: FormData) => Promise<void>;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  return (
    <section className="panel">
      <h2>{title}</h2>
      <form
        className="form-grid"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setErr("");
          try {
            await onSubmit(new FormData(e.currentTarget));
            e.currentTarget.reset();
          } catch (ex) {
            setErr(ex instanceof Error ? ex.message : "Error");
          } finally {
            setBusy(false);
          }
        }}
      >
        {children}
      </form>
      {busy && <p className="muted">Saving…</p>}
      {err && <p className="err">{err}</p>}
      {footer ? <div className="panel__footer">{footer}</div> : null}
    </section>
  );
}

function Table({ headers, rows }: { headers: string[]; rows: (string | number)[][] }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {headers.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
