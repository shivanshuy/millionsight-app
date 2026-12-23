import { isValidElement, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { api, clearSessionToken, hasSessionToken, setSessionToken } from "./api";
import { CopilotDock } from "./CopilotDock";
import { HelpGuide } from "./Help";
import { Intelligence, type IntelView } from "./Intelligence";
import type {
  Advertiser,
  AdvertiserDashboard,
  Affiliate,
  AffiliateDashboard,
  Balances,
  ClickRow,
  ConversionRow,
  InvoiceRow,
  LogQuery,
  Offer,
  PayoutRow,
  PostbackLogRow,
  StatsRow,
  Summary,
  TrackingLink,
  UserAccount,
} from "./api";
import { CopyRow, EmptyState, IdText, LinkCopy, money, StatusPill } from "./ui";
import "./themes.css";
import "./App.css";
import "./upgrade.css";

type Tab =
  | "overview"
  | "advertisers"
  | "affiliates"
  | "offers"
  | "stats"
  | "conversions"
  | "settlements"
  | "logs"
  | "clicks"
  | "payouts"
  | "help"
  | "users"
  | "intelligence";
type AuthView = "login" | "register" | "forgot" | "reset";
type EntityTab = "advertisers" | "affiliates" | "offers";
type ThemeId = "white-dwarf" | "black-hole";
type Screen =
  | { kind: "list" }
  | { kind: "create"; advertiserId?: number }
  | { kind: "detail"; id: number }
  | { kind: "edit"; id: number };

type Route = { tab: Tab; screen: Screen; intel: IntelView };

function readIntelView(value?: string): IntelView {
  if (value === "copilot" || value === "reconciliation" || value === "fraud") return value;
  return "insights";
}

const THEME_KEY = "ms_theme";
const FORM_ID = "entity-form";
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
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", theme === "black-hole" ? "#111111" : "#efebe6");
}

function isEntityTab(tab: Tab): tab is EntityTab {
  return tab === "advertisers" || tab === "affiliates" || tab === "offers";
}

function readAuthRoute(hash = window.location.hash): { view: AuthView; token: string } {
  const raw = hash.replace(/^#\/?/, "");
  if (raw.startsWith("register")) return { view: "register", token: "" };
  if (raw.startsWith("forgot")) return { view: "forgot", token: "" };
  if (raw.startsWith("reset/")) return { view: "reset", token: decodeURIComponent(raw.slice(6)) };
  if (raw.startsWith("reset")) return { view: "reset", token: "" };
  return { view: "login", token: "" };
}

function isTab(value: string): value is Tab {
  return [
    "overview",
    "advertisers",
    "affiliates",
    "offers",
    "stats",
    "conversions",
    "settlements",
    "logs",
    "clicks",
    "payouts",
    "help",
    "users",
    "intelligence",
  ].includes(value);
}

function parseHash(hash = window.location.hash, publisher = false): Route {
  const parts = hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  const allowed = publisher
    ? ["overview", "clicks", "conversions", "payouts", "help"]
    : [
        "overview",
        "advertisers",
        "affiliates",
        "offers",
        "stats",
        "conversions",
        "settlements",
        "logs",
        "help",
        "users",
        "intelligence",
      ];
  const tab = parts[0] && isTab(parts[0]) && allowed.includes(parts[0]) ? parts[0] : "overview";
  const intel = tab === "intelligence" ? readIntelView(parts[1]) : "insights";
  if (!isEntityTab(tab)) return { tab, screen: { kind: "list" }, intel };
  if (parts[1] === "new") {
    const advertiserId = Number(parts[2]);
    if (tab === "offers" && Number.isInteger(advertiserId) && advertiserId > 0) {
      return { tab, screen: { kind: "create", advertiserId }, intel };
    }
    return { tab, screen: { kind: "create" }, intel };
  }
  const id = Number(parts[1]);
  if (Number.isInteger(id) && id > 0) {
    if (parts[2] === "edit") return { tab, screen: { kind: "edit", id }, intel };
    return { tab, screen: { kind: "detail", id }, intel };
  }
  return { tab, screen: { kind: "list" }, intel };
}

function routeHash(tab: Tab, screen: Screen = { kind: "list" }, intel: IntelView = "insights") {
  if (tab === "intelligence") return `#/intelligence/${intel}`;
  if (!isEntityTab(tab) || screen.kind === "list") return `#/${tab}`;
  if (screen.kind === "create") {
    return screen.advertiserId ? `#/${tab}/new/${screen.advertiserId}` : `#/${tab}/new`;
  }
  if (screen.kind === "edit") return `#/${tab}/${screen.id}/edit`;
  return `#/${tab}/${screen.id}`;
}

function navigate(tab: Tab, screen: Screen = { kind: "list" }, intel: IntelView = "insights") {
  const next = routeHash(tab, screen, intel);
  if (window.location.hash !== next) window.location.hash = next;
}

function parentRoute(route: Route): Route {
  const intel = route.intel;
  if (!isEntityTab(route.tab)) return { tab: "overview", screen: { kind: "list" }, intel };
  if (route.screen.kind === "edit") return { tab: route.tab, screen: { kind: "detail", id: route.screen.id }, intel };
  if (route.screen.kind === "create" && route.tab === "offers" && route.screen.advertiserId) {
    return { tab: "advertisers", screen: { kind: "detail", id: route.screen.advertiserId }, intel };
  }
  if (route.screen.kind === "detail" || route.screen.kind === "create") {
    return { tab: route.tab, screen: { kind: "list" }, intel };
  }
  return { tab: "overview", screen: { kind: "list" }, intel };
}

const tabs = [
  ["overview", "Overview"],
  ["advertisers", "Advertisers"],
  ["affiliates", "Affiliates"],
  ["offers", "Offers"],
  ["stats", "Stats"],
  ["conversions", "Conversions"],
  ["logs", "Logs"],
  ["settlements", "Settlements"],
  ["intelligence", "Intelligence"],
  ["help", "Help"],
  ["users", "Users"],
] as const;

const publisherTabs = [
  ["overview", "Dashboard"],
  ["clicks", "Clicks"],
  ["conversions", "Conversions"],
  ["payouts", "Payouts"],
  ["help", "Help"],
] as const;

const adminNavGroups: { label: string; ids: Tab[] }[] = [
  { label: "Work", ids: ["overview", "logs", "conversions", "stats"] },
  { label: "Network", ids: ["advertisers", "affiliates", "offers"] },
  { label: "Money", ids: ["settlements"] },
  { label: "System", ids: ["intelligence", "help", "users"] },
];

const titles: Record<Tab, string> = {
  overview: "Overview",
  advertisers: "Advertisers",
  affiliates: "Affiliates / publishers",
  offers: "Offers",
  stats: "Performance",
  conversions: "Conversions",
  logs: "Click, conversion, and postback logs",
  settlements: "Payment and settlement",
  clicks: "Clicks",
  payouts: "Payouts",
  help: "Affiliate knowledge base",
  users: "Users",
  intelligence: "Network Intelligence",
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

function pageTitle(tab: Tab, screen: Screen, recordName?: string, publisher = false) {
  if (tab === "overview" && screen.kind === "list") return publisher ? "Dashboard" : "Overview";
  if (!isEntityTab(tab) || screen.kind === "list") return titles[tab];
  if (screen.kind === "create") {
    if (tab === "advertisers") return "New advertiser";
    if (tab === "affiliates") return "New affiliate";
    return "New offer";
  }
  if (screen.kind === "edit") return recordName ? `Edit ${recordName}` : "Edit";
  return recordName || "Details";
}

function CmdIcon({ children }: { children: ReactNode }) {
  return (
    <svg className="cmdbar__icon" viewBox="0 0 16 16" aria-hidden>
      {children}
    </svg>
  );
}

const cmdIcons = {
  back: (
    <CmdIcon>
      <path d="M9.6 3.4 5 8l4.6 4.6" />
    </CmdIcon>
  ),
  save: (
    <CmdIcon>
      <path d="M3.2 8.2 6.4 11.4 12.8 4.6" />
    </CmdIcon>
  ),
  cancel: (
    <CmdIcon>
      <path d="M4.2 4.2 11.8 11.8" />
      <path d="M11.8 4.2 4.2 11.8" />
    </CmdIcon>
  ),
  edit: (
    <CmdIcon>
      <path d="M9.4 3.6 12.4 6.6 6.2 12.8H3.2V9.8L9.4 3.6Z" />
      <path d="M8.2 4.8 11.2 7.8" />
    </CmdIcon>
  ),
  add: (
    <CmdIcon>
      <path d="M8 3.2v9.6" />
      <path d="M3.2 8h9.6" />
    </CmdIcon>
  ),
  refresh: (
    <CmdIcon>
      <path d="M12.8 8A4.8 4.8 0 1 1 11 4.1" />
      <path d="M12.9 3.2v3.2H9.7" />
    </CmdIcon>
  ),
};

function WorkspaceNav({
  groups,
  tab,
  pending,
}: {
  groups: { label: string; items: readonly (readonly [Tab, string])[] }[];
  tab: Tab;
  pending: number;
}) {
  return (
    <div className="nav__tray">
      {groups.map((group) => (
        <div key={group.label} className="nav__group">
          <p className="nav__label">{group.label}</p>
          {group.items.map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={tab === id ? "nav__link nav__link--on" : "nav__link"}
              onClick={() => navigate(id)}
            >
              <span className="nav__glyph" aria-hidden>
                {label.slice(0, 1)}
              </span>
              <span className="nav__copy">{label}</span>
              {id === "conversions" && pending > 0 ? (
                <span className="nav__count">Pending {pending}</span>
              ) : (
                <span className="nav__pip" aria-hidden />
              )}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}

function CommandBar({ back, children }: { back?: ReactNode; children?: ReactNode }) {
  return (
    <div className="cmdbar" role="toolbar" aria-label="Form actions">
      <div className="cmdbar__left">{back}</div>
      <div className="cmdbar__right">{children}</div>
    </div>
  );
}

export default function App() {
  const [authed, setAuthed] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [me, setMe] = useState<UserAccount | null>(null);
  const [authView, setAuthView] = useState<AuthView>(() => readAuthRoute().view);
  const [resetToken, setResetToken] = useState(() => readAuthRoute().token);
  const [authNotice, setAuthNotice] = useState("");
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [theme, setTheme] = useState<ThemeId>(() => {
    const t = readTheme();
    applyTheme(t);
    return t;
  });
  const [route, setRoute] = useState<Route>(() => parseHash());
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [conversions, setConversions] = useState<ConversionRow[]>([]);
  const [clicks, setClicks] = useState<ClickRow[]>([]);
  const [balances, setBalances] = useState<Balances | null>(null);
  const [payouts, setPayouts] = useState<PayoutRow[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [publisherDash, setPublisherDash] = useState<AffiliateDashboard | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const headActionsRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState("");
  const [summary, setSummary] = useState<Summary | null>(null);
  const [advertisers, setAdvertisers] = useState<Advertiser[]>([]);
  const [affiliates, setAffiliates] = useState<Affiliate[]>([]);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [stats, setStats] = useState<StatsRow[]>([]);
  const [advertiser, setAdvertiser] = useState<Advertiser | null>(null);
  const [affiliate, setAffiliate] = useState<Affiliate | null>(null);
  const [offer, setOffer] = useState<Offer | null>(null);
  const [advertiserDash, setAdvertiserDash] = useState<AdvertiserDashboard | null>(null);
  const [affiliateDash, setAffiliateDash] = useState<AffiliateDashboard | null>(null);
  const [link, setLink] = useState<TrackingLink | null>(null);
  const [canHistoryBack, setCanHistoryBack] = useState(false);
  const hashReady = useRef(false);

  const tab = route.tab;
  const screen = route.screen;
  const isPublisher = me?.role === "publisher";
  const navTabs = (isPublisher ? publisherTabs : tabs)
    .filter(([id]) => id !== "users" || me?.role === "admin" || me?.role === "operator")
    .map(([id, label]) => (id === "users" && me?.role !== "admin" ? ([id, "Access"] as const) : ([id, label] as const)));
  const navGroups = isPublisher
    ? [{ label: "Workspace", items: navTabs }]
    : adminNavGroups
        .map((group) => ({
          label: group.label,
          items: group.ids
            .map((id) => navTabs.find(([tabId]) => tabId === id))
            .filter((item): item is (typeof navTabs)[number] => Boolean(item)),
        }))
        .filter((group) => group.items.length > 0);
  const pendingCount = summary?.pending_conversions ?? 0;

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    setMenuOpen(false);
    setActionsOpen(false);
    document.querySelector(".stage__body")?.scrollTo({ top: 0 });
  }, [route]);

  useEffect(() => {
    if (!menuOpen && !actionsOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        setActionsOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen, actionsOpen]);

  useEffect(() => {
    if (!actionsOpen) return;
    const onPointer = (e: PointerEvent) => {
      if (headActionsRef.current?.contains(e.target as Node)) return;
      setActionsOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  }, [actionsOpen]);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 961px)");
    const onChange = () => {
      if (!mq.matches) return;
      setMenuOpen(false);
      setActionsOpen(false);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    const onHash = () => {
      const raw = window.location.hash.replace(/^#\/?/, "");
      if (
        !authed &&
        (raw.startsWith("register") ||
          raw.startsWith("login") ||
          raw.startsWith("forgot") ||
          raw.startsWith("reset") ||
          raw === "")
      ) {
        const next = readAuthRoute();
        setAuthView(next.view);
        setResetToken(next.token);
      }
      const next = parseHash(window.location.hash, me?.role === "publisher");
      if (me?.role === "publisher") {
        const head = window.location.hash.replace(/^#\/?/, "").split("/")[0];
        if (head && head !== next.tab) window.location.replace(routeHash(next.tab, next.screen));
      }
      setRoute(next);
      setError("");
      setLink(null);
      if (hashReady.current) setCanHistoryBack(true);
      hashReady.current = true;
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [authed, me?.role]);

  useEffect(() => {
    let cancelled = false;
    if (!hasSessionToken()) {
      setAuthReady(true);
      return;
    }
    void api
      .me()
      .then((user) => {
        if (cancelled) return;
        setMe(user);
        setAuthed(true);
      })
      .catch(() => {
        if (cancelled) return;
        clearSessionToken();
        setMe(null);
        setAuthed(false);
      })
      .finally(() => {
        if (!cancelled) setAuthReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!authed) return;
    const hash = window.location.hash;
    if (
      !hash ||
      hash === "#" ||
      hash === "#top" ||
      hash === "#/login" ||
      hash === "#/register" ||
      hash === "#/forgot" ||
      hash.startsWith("#/reset")
    ) {
      window.location.replace("#/overview");
      setRoute({ tab: "overview", screen: { kind: "list" }, intel: "insights" });
      return;
    }
    if (me?.role === "publisher") {
      const next = parseHash(hash, true);
      const raw = hash.replace(/^#\/?/, "").split("/")[0];
      if (raw && raw !== next.tab) window.location.replace(routeHash(next.tab, next.screen));
      setRoute(next);
    }
  }, [authed, me?.role, route.tab]);

  async function refresh(quiet = false) {
    if (!quiet) setError("");
    try {
      const range = { date_from: dateFrom || undefined, date_to: dateTo || undefined };
      if (me?.role === "publisher") {
        const [dash, clickRows, convRows, payRows] = await Promise.all([
          api.publisherDashboard(),
          api.publisherClicks(range),
          api.publisherConversions(range),
          api.publisherPayouts(),
        ]);
        setPublisherDash(dash);
        setClicks(clickRows);
        setConversions(convRows);
        setPayouts(payRows);
        return;
      }
      const [s, adv, aff, off, st, convRows, clickRows, bal, payRows, invRows] = await Promise.all([
        api.summary(range),
        api.advertisers(),
        api.affiliates(),
        api.offers(),
        api.stats(range),
        api.conversions(range),
        api.clicks(range),
        api.balances(),
        api.payouts(),
        api.invoices(),
      ]);
      setSummary(s);
      setAdvertisers(adv);
      setAffiliates(aff);
      setOffers(off);
      setStats(st);
      setConversions(convRows);
      setClicks(clickRows);
      setBalances(bal);
      setPayouts(payRows);
      setInvoices(invRows);
      if (tab === "advertisers" && screen.kind === "detail") {
        setAdvertiserDash(await api.advertiserDashboard(screen.id));
      }
      if (tab === "affiliates" && screen.kind === "detail") {
        setAffiliateDash(await api.affiliateDashboard(screen.id));
      }
      if (tab === "users") await loadUsers();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    }
  }

  useEffect(() => {
    if (authed) void refresh();
  }, [authed, dateFrom, dateTo, me?.role]);

  useEffect(() => {
    if (!authed) return;
    const timer = window.setInterval(() => {
      void refresh(true);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [authed, dateFrom, dateTo, me?.role, tab, screen]);

  useEffect(() => {
    if (authed && tab === "users") void loadUsers();
  }, [authed, tab, me?.role]);

  useEffect(() => {
    if (!authed || !isEntityTab(tab)) return;
    if (screen.kind !== "detail" && screen.kind !== "edit") {
      setAdvertiser(null);
      setAffiliate(null);
      setOffer(null);
      setAdvertiserDash(null);
      setAffiliateDash(null);
      return;
    }
    let cancelled = false;
    setError("");
    void (async () => {
      try {
        if (tab === "advertisers") {
          const row = await api.advertiser(screen.id);
          if (!cancelled) setAdvertiser(row);
          if (screen.kind === "detail") {
            const dash = await api.advertiserDashboard(screen.id);
            if (!cancelled) setAdvertiserDash(dash);
          }
        } else if (tab === "affiliates") {
          const row = await api.affiliate(screen.id);
          if (!cancelled) setAffiliate(row);
          if (screen.kind === "detail") {
            const dash = await api.affiliateDashboard(screen.id);
            if (!cancelled) setAffiliateDash(dash);
          }
        } else {
          const row = await api.offer(screen.id);
          if (!cancelled) setOffer(row);
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load record");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authed, tab, screen]);

  function goBack() {
    if (canHistoryBack) {
      window.history.back();
      return;
    }
    const parent = parentRoute(route);
    navigate(parent.tab, parent.screen);
  }

  async function onLogin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setAuthNotice("");
    const fd = new FormData(e.currentTarget);
    try {
      const res = await api.login(String(fd.get("identifier")), String(fd.get("password")));
      setSessionToken(res.access_token);
      setMe(res.user);
      setAuthed(true);
      window.location.hash = "#/overview";
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    }
  }

  async function onForgot(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setAuthNotice("");
    const fd = new FormData(e.currentTarget);
    try {
      const res = await api.forgotPassword(String(fd.get("email")));
      setAuthNotice(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start password reset");
    }
  }

  async function onReset(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setAuthNotice("");
    const form = e.currentTarget;
    const fd = new FormData(form);
    const password = String(fd.get("password"));
    if (password !== String(fd.get("confirm"))) {
      setError("Passwords do not match");
      return;
    }
    if (!resetToken) {
      setError("Reset link is invalid or expired");
      return;
    }
    try {
      const res = await api.resetPassword(resetToken, password);
      form.reset();
      setAuthNotice(res.message);
      setAuthView("login");
      window.location.hash = "#/login";
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reset password");
    }
  }

  async function onRegister(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setAuthNotice("");
    const form = e.currentTarget;
    const fd = new FormData(form);
    const password = String(fd.get("password"));
    const confirm = String(fd.get("confirm"));
    if (password !== confirm) {
      setError("Passwords do not match");
      return;
    }
    try {
      const res = await api.register({
        name: String(fd.get("name")),
        email: String(fd.get("email")),
        password,
      });
      form.reset();
      setAuthNotice(res.message);
      setAuthView("login");
      window.location.hash = "#/login";
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
    }
  }

  async function logout() {
    try {
      await api.logout();
    } catch {
      /* session may already be gone */
    }
    clearSessionToken();
    setMe(null);
    setAuthed(false);
    setUsers([]);
    setCopilotOpen(false);
    window.location.hash = "#/login";
    setAuthView("login");
  }

  async function loadUsers() {
    if (me?.role !== "admin") return;
    try {
      setUsers(await api.users());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load users");
    }
  }

  const recordName =
    tab === "advertisers"
      ? advertiser?.name
      : tab === "affiliates"
        ? affiliate?.name
        : tab === "offers"
          ? offer?.name
          : undefined;

  const showBack = !(tab === "overview" && screen.kind === "list");

  if (!authReady) {
    return (
      <div className="app">
        <p className="muted auth-loading">Checking session…</p>
      </div>
    );
  }

  if (!authed) {
    const registering = authView === "register";
    const forgot = authView === "forgot";
    const resetting = authView === "reset";
    return (
      <div className="app">
        <header className="topbar">
          <a className="brand" href="#/login">
            <span className="brand__mark" aria-hidden>
              M
            </span>
            <span className="brand__text">
              <strong>Millionsight</strong>
              <small>Tracking ops</small>
            </span>
          </a>
          <div className="topbar__actions">
            <ThemeSwitch theme={theme} onChange={setTheme} />
          </div>
        </header>

        <div className="shell login-shell">
          <aside className="login-copy">
            <div className="login-copy__body">
              <p className="eyebrow">Tracking ops</p>
              <h1>
                See every <em>click</em>. Sync every conversion.
              </h1>
              <p className="lead">
                <strong>Offers</strong>, <strong>tracking links</strong>, <strong>postbacks</strong>, and <strong>margin</strong> in one operator panel.
              </p>
              <div className="login-art" aria-hidden="true">
                <svg viewBox="0 0 640 220" role="presentation">
                  <rect className="login-art__plate" x="8" y="18" width="196" height="168" rx="22" />
                  <rect className="login-art__window" x="28" y="40" width="156" height="124" rx="14" />
                  <circle className="login-art__dot" cx="48" cy="58" r="4" />
                  <circle className="login-art__dot" cx="62" cy="58" r="4" />
                  <circle className="login-art__dot" cx="76" cy="58" r="4" />
                  <rect className="login-art__line" x="44" y="78" width="78" height="8" rx="4" />
                  <rect className="login-art__line" x="44" y="94" width="52" height="8" rx="4" />
                  <rect className="login-art__cta" x="44" y="118" width="64" height="22" rx="11" />
                  <path className="login-art__cursor" d="M118 112 L118 154 L130 144 L140 166 L150 161 L140 140 L156 140 Z" />

                  <path className="login-art__path" d="M214 110 H262" />
                  <rect className="login-art__link" x="272" y="90" width="58" height="40" rx="20" />
                  <rect className="login-art__link" x="308" y="90" width="58" height="40" rx="20" />
                  <path className="login-art__path" d="M376 110 H414" />

                  <g transform="translate(430 78) scale(2.15)">
                    <path className="login-art__loop" d="M21 12a9 9 0 1 1-3.2-6.9" />
                    <path className="login-art__arrow" d="M21 3.5v6.2h-6.2" />
                  </g>
                  <path className="login-art__path" d="M506 110 H528" />

                  <rect className="login-art__bar" x="542" y="128" width="18" height="36" rx="4" />
                  <rect className="login-art__bar" x="568" y="104" width="18" height="60" rx="4" />
                  <rect className="login-art__bar login-art__bar--hot" x="594" y="76" width="18" height="88" rx="4" />
                </svg>
              </div>
            </div>
          </aside>

          {forgot ? (
            <form className="panel login-panel" id="forgot" onSubmit={onForgot}>
              <p className="eyebrow">Account recovery</p>
              <h2>Forgot password.</h2>
              <label>
                Email
                <input name="email" type="email" autoComplete="email" required />
              </label>
              <p className="hint">
                If mail is configured, a reset link is sent. Otherwise ask an admin to issue one from Users.
              </p>
              {authNotice && <p className="ok">{authNotice}</p>}
              {error && <p className="err">{error}</p>}
              <button type="submit" className="btn btn--primary">
                Send reset link
              </button>
              <p className="foot">
                Remembered it? <a href="#/login">Sign in</a>
              </p>
            </form>
          ) : resetting ? (
            <form className="panel login-panel" id="reset" onSubmit={onReset}>
              <p className="eyebrow">Account recovery</p>
              <h2>Choose a new password.</h2>
              <label>
                New password
                <input
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={10}
                  maxLength={128}
                />
              </label>
              <label>
                Confirm password
                <input
                  name="confirm"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={10}
                  maxLength={128}
                />
              </label>
              {error && <p className="err">{error}</p>}
              <button type="submit" className="btn btn--primary">
                Update password
              </button>
              <p className="foot">
                Back to <a href="#/login">Sign in</a>
              </p>
            </form>
          ) : registering ? (
            <form className="panel login-panel" id="register" onSubmit={onRegister}>
              <p className="eyebrow">New operator</p>
              <h2>Create an account.</h2>
              <label>
                Name
                <input name="name" autoComplete="name" required minLength={2} />
              </label>
              <label>
                Email
                <input name="email" type="email" autoComplete="email" required />
              </label>
              <label>
                Password
                <input
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={10}
                  maxLength={128}
                />
              </label>
              <label>
                Confirm password
                <input
                  name="confirm"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={10}
                  maxLength={128}
                />
              </label>
              <p className="hint">Use at least 10 characters. An admin approves the account before login.</p>
              {error && <p className="err">{error}</p>}
              <button type="submit" className="btn btn--primary">
                Create account
              </button>
              <p className="foot">
                Already registered? <a href="#/login">Sign in</a>
              </p>
            </form>
          ) : (
            <form className="panel login-panel" id="login" onSubmit={onLogin}>
              <p className="eyebrow">Operator access</p>
              <h2>Sign in to the panel</h2>
              <label>
                Username or email
                <input name="identifier" autoComplete="username" required />
              </label>
              <label>
                Password
                <input name="password" type="password" autoComplete="current-password" required />
              </label>
              {authNotice && <p className="ok">{authNotice}</p>}
              {error && <p className="err">{error}</p>}
              <button type="submit" className="btn btn--primary">
                Enter panel
              </button>
              <p className="foot">
                Need an account? <a href="#/register">Register</a>
                <br />
                <a href="#/forgot">Forgot password?</a>
              </p>
            </form>
          )}
        </div>
      </div>
    );
  }

  const pageBack = showBack ? (
    <button type="button" className="cmdbar__btn cmdbar__back" onClick={goBack}>
      {cmdIcons.back}
      Back
    </button>
  ) : null;

  const pageActions = (
    <>
      {(screen.kind === "create" || screen.kind === "edit") && isEntityTab(tab) && (
        <>
          <button type="submit" form={FORM_ID} className="cmdbar__btn cmdbar__btn--primary">
            {cmdIcons.save}
            Save
          </button>
          <button
            type="button"
            className="cmdbar__btn"
            onClick={() => {
              if (screen.kind === "edit") navigate(tab, { kind: "detail", id: screen.id });
              else if (screen.kind === "create" && tab === "offers" && screen.advertiserId) {
                navigate("advertisers", { kind: "detail", id: screen.advertiserId });
              } else navigate(tab);
            }}
          >
            {cmdIcons.cancel}
            Cancel
          </button>
        </>
      )}
      {screen.kind === "detail" && isEntityTab(tab) && (
        <>
          <button
            type="button"
            className="cmdbar__btn cmdbar__btn--primary"
            onClick={() => navigate(tab, { kind: "edit", id: screen.id })}
          >
            {cmdIcons.edit}
            Edit
          </button>
          <button type="button" className="cmdbar__btn" onClick={() => navigate(tab, { kind: "create" })}>
            {cmdIcons.add}
            New
          </button>
          {tab === "advertisers" && (
            <button
              type="button"
              className="cmdbar__btn"
              onClick={() => navigate("offers", { kind: "create", advertiserId: screen.id })}
            >
              {cmdIcons.add}
              Create offer
            </button>
          )}
        </>
      )}
      {screen.kind === "list" && isEntityTab(tab) && (
        <button
          type="button"
          className="cmdbar__btn cmdbar__btn--primary"
          onClick={() => navigate(tab, { kind: "create" })}
        >
          {cmdIcons.add}
          New
        </button>
      )}
      {!isPublisher && tab === "overview" && pendingCount > 0 && (
        <button type="button" className="cmdbar__btn cmdbar__btn--primary" onClick={() => navigate("conversions")}>
          Review pending
        </button>
      )}
      <button type="button" className="cmdbar__btn" onClick={() => void refresh()}>
        {cmdIcons.refresh}
        Refresh
      </button>
    </>
  );

  return (
    <div className={menuOpen ? "app app--authed app--menu-open" : "app app--authed"}>
      <header className="topbar">
        <button
          type="button"
          className={menuOpen ? "menu-btn menu-btn--open" : "menu-btn"}
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          aria-controls="mobile-menu"
          onClick={() => {
            setActionsOpen(false);
            setMenuOpen((open) => !open);
          }}
        >
          {menuOpen ? (
            <svg viewBox="0 0 18 18" aria-hidden>
              <path d="M4.2 4.2 13.8 13.8" />
              <path d="M13.8 4.2 4.2 13.8" />
            </svg>
          ) : (
            <svg viewBox="0 0 18 18" aria-hidden>
              <path d="M3.2 5h11.6" />
              <path d="M3.2 9h11.6" />
              <path d="M3.2 13h11.6" />
            </svg>
          )}
        </button>

        <a className="brand" href="#/overview">
          <span className="brand__mark" aria-hidden>
            M
          </span>
          <span className="brand__text">
            <strong>Millionsight</strong>
            <small>Tracking ops</small>
          </span>
        </a>

        <div className="topbar__actions">
          {!isPublisher && (
            <button
              type="button"
              className={copilotOpen ? "copilot-launch copilot-launch--on" : "copilot-launch"}
              aria-expanded={copilotOpen}
              aria-controls="network-copilot"
              aria-label="Open Network Copilot"
              title="Network Copilot"
              onClick={() => setCopilotOpen((open) => !open)}
            >
              <svg className="copilot-launch__icon" viewBox="0 0 24 24" aria-hidden>
                <circle className="copilot-launch__body" cx="12" cy="2.85" r="1.2" />
                <rect className="copilot-launch__body" x="11.25" y="3.9" width="1.5" height="2.35" rx="0.75" />
                <path
                  className="copilot-launch__body"
                  d="M6.4 7.4h11.2a3.7 3.7 0 0 1 3.7 3.7v4.6a3.7 3.7 0 0 1-3.7 3.7H6.4a3.7 3.7 0 0 1-3.7-3.7v-4.6A3.7 3.7 0 0 1 6.4 7.4Z"
                />
                <circle className="copilot-launch__eye" cx="9.2" cy="12.15" r="1.55" />
                <circle className="copilot-launch__eye" cx="14.8" cy="12.15" r="1.55" />
                <circle className="copilot-launch__glint" cx="9.55" cy="11.7" r="0.45" />
                <circle className="copilot-launch__glint" cx="15.15" cy="11.7" r="0.45" />
                <path className="copilot-launch__eye" d="M10.1 15.55h3.8a.85.85 0 0 1 0 1.7h-3.8a.85.85 0 0 1 0-1.7Z" />
                <path className="copilot-launch__body" d="M8.2 20.1h7.6a1.15 1.15 0 0 1 1.15 1.15H7.05A1.15 1.15 0 0 1 8.2 20.1Z" />
              </svg>
            </button>
          )}
          <ThemeSwitch theme={theme} onChange={setTheme} />
          <button type="button" className="cmdbar__btn" onClick={logout}>
            <svg className="cmdbar__icon" viewBox="0 0 16 16" aria-hidden>
              <path d="M6.4 3.2H4.3A1.3 1.3 0 0 0 3 4.5v7A1.3 1.3 0 0 0 4.3 12.8h2.1" />
              <path d="M7 8h6" />
              <path d="M10.8 5.8 13 8l-2.2 2.2" />
            </svg>
            Log out
          </button>
        </div>
      </header>

      {menuOpen && (
        <button
          type="button"
          className="nav-backdrop"
          aria-label="Close menu"
          onClick={() => setMenuOpen(false)}
        />
      )}

      <aside
        id="mobile-menu"
        className={menuOpen ? "nav-drawer nav-drawer--open" : "nav-drawer"}
        aria-hidden={!menuOpen}
      >
        <WorkspaceNav groups={navGroups} tab={tab} pending={isPublisher ? 0 : pendingCount} />
        <div className="nav-drawer__foot">
          <ThemeSwitch theme={theme} onChange={setTheme} />
        </div>
      </aside>

      <div className="shell">
        <aside className="nav">
          <WorkspaceNav groups={navGroups} tab={tab} pending={isPublisher ? 0 : pendingCount} />
        </aside>

        <main
          className={
            screen.kind === "detail" && (tab === "offers" || tab === "advertisers" || tab === "affiliates")
              ? "stage stage--fit"
              : "stage"
          }
        >
          <CommandBar back={pageBack}>{pageActions}</CommandBar>

          <header className="stage__head">
            <div className="stage__head-row">
              {pageBack}
              <div className="stage__head-copy">
                <p className="eyebrow">
                  {isEntityTab(tab) && screen.kind !== "list" ? `${tab} · ${screen.kind}` : tab}
                </p>
                <h1>
                  {tab === "users" && me?.role !== "admin"
                    ? "Your access"
                    : pageTitle(tab, screen, recordName, isPublisher)}
                </h1>
                {!isPublisher && tab === "overview" && summary && screen.kind === "list" && (
                  <p className="finding">
                    {pendingCount > 0 ? (
                      <>
                        <strong>
                          {pendingCount} conversion{pendingCount === 1 ? "" : "s"} waiting for review
                        </strong>
                        {` · Margin ${money(summary.margin)} in this range`}
                      </>
                    ) : (
                      <>No conversions waiting for review · Margin {money(summary.margin)} in this range</>
                    )}
                  </p>
                )}
                {isPublisher && tab === "overview" && publisherDash && (
                  <p className="finding">
                    Payout <strong>{money(publisherDash.payout)}</strong>
                    {` · ${publisherDash.offers.length} offer${publisherDash.offers.length === 1 ? "" : "s"} ready to run`}
                  </p>
                )}
              </div>
              <div className="head-actions" ref={headActionsRef}>
                <button
                  type="button"
                  className="head-actions__btn"
                  aria-expanded={actionsOpen}
                  aria-haspopup="menu"
                  onClick={() => {
                    setMenuOpen(false);
                    setActionsOpen((open) => !open);
                  }}
                >
                  Actions
                  <svg viewBox="0 0 12 12" aria-hidden>
                    <path d="M2.5 4.25 6 7.75 9.5 4.25" />
                  </svg>
                </button>
                {actionsOpen && (
                  <div
                    className="head-actions__menu"
                    role="menu"
                    onClick={() => setActionsOpen(false)}
                  >
                    {pageActions}
                  </div>
                )}
              </div>
            </div>
          </header>

          {error && <p className="err banner">{error}</p>}

          <div className="stage__body">
          {isPublisher && tab === "overview" && publisherDash && (
            <>
              <ContextMetrics
                items={[
                  ["Clicks", publisherDash.clicks],
                  ["Approved conversions", publisherDash.conversions],
                  ["CR", `${publisherDash.cr_percent}%`],
                  ["Payout", money(publisherDash.payout)],
                ]}
              />
              <section className="panel panel--fill">
                <div className="toolbar">
                  <h2>Your offers and links</h2>
                </div>
                {publisherDash.offers.length ? (
                  <>
                    <div className="table-wrap hide-phone-table">
                      <table>
                        <thead>
                          <tr>
                            <th>Offer</th>
                            <th className="num">Clicks</th>
                            <th className="num">Conv</th>
                            <th className="num">CR</th>
                            <th className="num">Payout</th>
                            <th>Tracking link</th>
                            <th>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {publisherDash.offers.map((o) => (
                            <tr key={o.offer_id}>
                              <td>{o.offer_name}</td>
                              <td className="num">{o.clicks}</td>
                              <td className="num">{o.conversions}</td>
                              <td className="num">{o.cr_percent}%</td>
                              <td className="num">{money(o.payout)}</td>
                              <td>
                                <LinkCopy url={o.tracking_url} />
                              </td>
                              <td>
                                <StatusPill value={o.status} />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="table-cards show-phone-cards">
                      {publisherDash.offers.map((o) => (
                        <article key={o.offer_id} className="table-card">
                          <div className="table-card__top">
                            <strong>{o.offer_name}</strong>
                            <span>{money(o.payout)}</span>
                          </div>
                          <p className="table-card__meta">
                            {o.clicks} clicks · {o.conversions} conv · {o.cr_percent}% CR
                          </p>
                          <LinkCopy url={o.tracking_url} />
                          <StatusPill value={o.status} />
                        </article>
                      ))}
                    </div>
                  </>
                ) : (
                  <EmptyState>No active offers yet. Ask the network operator to assign an offer.</EmptyState>
                )}
              </section>
            </>
          )}

          {!isPublisher && tab === "overview" && summary && (
            <>
              <div className="overview-toolbar">
                <DateRangeBar from={dateFrom} to={dateTo} onFrom={setDateFrom} onTo={setDateTo} />
              </div>
              <section className="metrics">
                {(
                  [
                    ["Advertisers", summary.advertisers, ""],
                    ["Live affiliates", summary.live_affiliates, ""],
                    ["Live offers", summary.live_offers, ""],
                    ["Clicks", summary.clicks, ""],
                    ["Approved conversions", summary.conversions, ""],
                    [
                      "Pending review",
                      summary.pending_conversions ?? 0,
                      (summary.pending_conversions ?? 0) > 0 ? "metric--lead metric--pending" : "",
                    ],
                    ["Revenue", money(summary.revenue), ""],
                    ["Cost", money(summary.cost), ""],
                    ["Margin", money(summary.margin), "metric--lead metric--margin"],
                  ] as const
                ).map(([k, v, extra]) => (
                  <article key={k} className={`panel metric ${extra}`.trim()}>
                    <span>{k}</span>
                    <strong>{v}</strong>
                  </article>
                ))}
              </section>
              <div className="overview-split">
                <section className="panel">
                  <div className="panel__head">
                    <h2>Pending review</h2>
                    <a className="text-link" href="#/conversions">
                      View all
                    </a>
                  </div>
                  {conversions.filter((c) => c.status === "pending").length ? (
                    <>
                    <div className="table-wrap hide-phone-table">
                      <table>
                        <thead>
                          <tr>
                            <th>Offer</th>
                            <th>Affiliate</th>
                            <th className="num">Payout</th>
                            <th>Review</th>
                          </tr>
                        </thead>
                        <tbody>
                          {conversions
                            .filter((c) => c.status === "pending")
                            .slice(0, 6)
                            .map((c) => (
                              <tr key={c.id}>
                                <td>{offers.find((o) => o.id === c.offer_id)?.name || c.offer_id}</td>
                                <td>{affiliates.find((a) => a.id === c.affiliate_id)?.name || c.affiliate_id}</td>
                                <td className="num">{money(c.payout)}</td>
                                <td>
                                  <div className="users-actions">
                                    <button
                                      type="button"
                                      className="btn btn--small"
                                      onClick={() =>
                                        void api
                                          .approveConversion(c.id)
                                          .then(() => refresh())
                                          .catch((e) => setError(e instanceof Error ? e.message : "Approve failed"))
                                      }
                                    >
                                      Approve
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btn--small"
                                      onClick={() =>
                                        void api
                                          .rejectConversion(c.id)
                                          .then(() => refresh())
                                          .catch((e) => setError(e instanceof Error ? e.message : "Reject failed"))
                                      }
                                    >
                                      Reject
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="table-cards show-phone-cards">
                      {conversions
                        .filter((c) => c.status === "pending")
                        .slice(0, 6)
                        .map((c) => (
                          <article key={c.id} className="table-card">
                            <div className="table-card__top">
                              <strong>{offers.find((o) => o.id === c.offer_id)?.name || c.offer_id}</strong>
                              <span>{money(c.payout)}</span>
                            </div>
                            <p className="table-card__meta">
                              {affiliates.find((a) => a.id === c.affiliate_id)?.name || c.affiliate_id}
                            </p>
                            <div className="users-actions">
                              <button
                                type="button"
                                className="btn btn--small"
                                onClick={() =>
                                  void api
                                    .approveConversion(c.id)
                                    .then(() => refresh())
                                    .catch((e) => setError(e instanceof Error ? e.message : "Approve failed"))
                                }
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                className="btn btn--small"
                                onClick={() =>
                                  void api
                                    .rejectConversion(c.id)
                                    .then(() => refresh())
                                    .catch((e) => setError(e instanceof Error ? e.message : "Reject failed"))
                                }
                              >
                                Reject
                              </button>
                            </div>
                          </article>
                        ))}
                    </div>
                    </>
                  ) : (
                    <EmptyState>No conversions waiting for review in this range.</EmptyState>
                  )}
                </section>
                <section className="panel">
                  <div className="panel__head">
                    <h2>Clicks by offer</h2>
                    <a className="text-link" href="#/stats">
                      View all
                    </a>
                  </div>
                  {stats.length ? (
                    <>
                    <div className="table-wrap hide-phone-table">
                      <table>
                        <thead>
                          <tr>
                            <th>Offer</th>
                            <th className="num">Clicks</th>
                            <th className="num">Margin</th>
                          </tr>
                        </thead>
                        <tbody>
                          {Object.values(
                            stats.reduce<Record<number, { name: string; clicks: number; margin: number }>>((acc, row) => {
                              const cur = acc[row.offer_id] ?? { name: row.offer_name, clicks: 0, margin: 0 };
                              cur.clicks += row.clicks;
                              cur.margin += row.margin;
                              acc[row.offer_id] = cur;
                              return acc;
                            }, {}),
                          )
                            .sort((a, b) => b.clicks - a.clicks)
                            .slice(0, 6)
                            .map((row) => (
                              <tr key={row.name}>
                                <td>{row.name}</td>
                                <td className="num">{row.clicks}</td>
                                <td className="num">{money(row.margin)}</td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="table-cards show-phone-cards">
                      {Object.values(
                        stats.reduce<Record<number, { name: string; clicks: number; margin: number }>>((acc, row) => {
                          const cur = acc[row.offer_id] ?? { name: row.offer_name, clicks: 0, margin: 0 };
                          cur.clicks += row.clicks;
                          cur.margin += row.margin;
                          acc[row.offer_id] = cur;
                          return acc;
                        }, {}),
                      )
                        .sort((a, b) => b.clicks - a.clicks)
                        .slice(0, 6)
                        .map((row) => (
                          <article key={row.name} className="table-card">
                            <div className="table-card__top">
                              <strong>{row.name}</strong>
                              <span>{money(row.margin)}</span>
                            </div>
                            <p className="table-card__meta">{row.clicks} clicks</p>
                          </article>
                        ))}
                    </div>
                    </>
                  ) : (
                    <EmptyState
                      action={
                        <a className="text-link" href="#/offers">
                          Open offers
                        </a>
                      }
                    >
                      No traffic in this range. Open a tracking link to record the first click.
                    </EmptyState>
                  )}
                </section>
              </div>
            </>
          )}

          {!isPublisher && tab === "intelligence" && (
            <Intelligence
              view={route.intel}
              advertisers={advertisers}
              onView={(intel) => navigate("intelligence", { kind: "list" }, intel)}
              onError={setError}
            />
          )}

          {tab === "help" && <HelpGuide />}

          {tab === "users" && me && (
            <UsersAccess
              me={me}
              users={users}
              onChanged={async () => {
                await loadUsers();
              }}
              onPasswordChanged={(token, user) => {
                setSessionToken(token);
                setMe(user);
              }}
              onError={setError}
            />
          )}

          {tab === "advertisers" && screen.kind === "list" && (
            <ListPage
              empty="No advertisers yet."
              headers={["ID", "Name", "Email", "Status"]}
              rows={advertisers.map((a) => ({
                id: a.id,
                cells: [a.id, a.name, a.contact_email || "—", a.status],
              }))}
              onOpen={(id) => navigate("advertisers", { kind: "detail", id })}
            />
          )}

          {tab === "advertisers" && screen.kind === "create" && (
            <AdvertiserForm
              onSave={async (body) => {
                const row = await api.createAdvertiser(body);
                await refresh();
                navigate("advertisers", { kind: "detail", id: row.id });
              }}
            />
          )}

          {tab === "advertisers" && screen.kind === "edit" && advertiser && (
            <AdvertiserForm
              initial={advertiser}
              onSave={async (body) => {
                const row = await api.updateAdvertiser(advertiser.id, body);
                await refresh();
                setAdvertiser(row);
                navigate("advertisers", { kind: "detail", id: row.id });
              }}
            />
          )}

          {tab === "advertisers" && screen.kind === "detail" && advertiser && (
            <>
              {advertiserDash && advertiserDash.advertiser_id === advertiser.id && (
                <ContextMetrics
                  items={[
                    ["Clicks", advertiserDash.clicks],
                    ["Conversions", advertiserDash.conversions],
                    ["CR", `${advertiserDash.cr_percent}%`],
                    ["Revenue", `₹${advertiserDash.revenue}`],
                  ]}
                />
              )}
              <DetailsPage
                fields={[
                  ["ID", advertiser.id],
                  ["Name", advertiser.name],
                  ["Email", advertiser.contact_email || "—"],
                  ["Status", advertiser.status],
                  ["Postback IP allow", advertiser.postback_ip_allow || "Any IP"],
                ]}
              />
              {advertiser.postback_secret ? (
                <section className="panel">
                  <CopyRow
                    title="Postback secret"
                    value={advertiser.postback_secret}
                    copyLabel="Copy postback secret"
                  />
                  <p className="hint">Advertisers send this token on every postback. Existing advertisers with no secret stay open.</p>
                </section>
              ) : (
                <p className="muted empty">Postback secret is open. Edit the advertiser to generate one.</p>
              )}
              <section className="panel panel--fill">
                <div className="toolbar">
                  <h2>Offers and cap usage</h2>
                  <a className="text-link" href={`#/offers/new/${advertiser.id}`}>
                    Create offer
                  </a>
                </div>
                {advertiserDash?.offers.length ? (
                  <>
                  <div className="table-wrap hide-phone-table">
                    <table>
                      <thead>
                        <tr>
                          <th>Offer</th>
                          <th className="num">Clicks</th>
                          <th className="num">Conv</th>
                          <th className="num">CR</th>
                          <th className="num">Revenue</th>
                          <th className="num">Cap</th>
                          <th className="num">Today</th>
                          <th className="num">Usage</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {advertiserDash.offers.map((o) => (
                          <tr
                            key={o.offer_id}
                            className="clickable"
                            onClick={() => navigate("offers", { kind: "detail", id: o.offer_id })}
                          >
                            <td>{o.offer_name}</td>
                            <td className="num">{o.clicks}</td>
                            <td className="num">{o.conversions}</td>
                            <td className="num">{o.cr_percent}%</td>
                            <td className="num">{money(o.revenue)}</td>
                            <td className="num">{o.daily_cap ?? "—"}</td>
                            <td className="num">{o.conversions_today}</td>
                            <td className="num">{o.cap_used_percent == null ? "—" : `${o.cap_used_percent}%`}</td>
                            <td>
                              <StatusPill value={o.status} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="table-cards show-phone-cards">
                    {advertiserDash.offers.map((o) => (
                      <button
                        key={o.offer_id}
                        type="button"
                        className="table-card table-card--button"
                        onClick={() => navigate("offers", { kind: "detail", id: o.offer_id })}
                      >
                        <span className="table-card__top">
                          <strong>{o.offer_name}</strong>
                          <span>{money(o.revenue)}</span>
                        </span>
                        <span className="table-card__meta">
                          {o.clicks} clicks · {o.conversions} conv · {o.cr_percent}% CR · cap {o.daily_cap ?? "—"} · today {o.conversions_today}
                          {o.cap_used_percent == null ? "" : ` · ${o.cap_used_percent}% used`}
                        </span>
                        <StatusPill value={o.status} />
                      </button>
                    ))}
                  </div>
                  </>
                ) : (
                  <p className="muted empty">No offers for this advertiser yet.</p>
                )}
              </section>
            </>
          )}

          {tab === "affiliates" && screen.kind === "list" && (
            <ListPage
              empty="No affiliates yet."
              headers={["ID", "Name", "Company", "Email", "Login", "Status"]}
              rows={affiliates.map((a) => ({
                id: a.id,
                cells: [a.id, a.name, a.company || "—", a.email, a.user_id ? "Yes" : "Set password", a.status],
              }))}
              onOpen={(id) => navigate("affiliates", { kind: "detail", id })}
            />
          )}

          {tab === "affiliates" && screen.kind === "create" && (
            <AffiliateForm
              onSave={async (body) => {
                const row = await api.createAffiliate(body);
                await refresh();
                navigate("affiliates", { kind: "detail", id: row.id });
              }}
            />
          )}

          {tab === "affiliates" && screen.kind === "edit" && affiliate && (
            <AffiliateForm
              initial={affiliate}
              onSave={async (body) => {
                const row = await api.updateAffiliate(affiliate.id, body);
                await refresh();
                setAffiliate(row);
                navigate("affiliates", { kind: "detail", id: row.id });
              }}
            />
          )}

          {tab === "affiliates" && screen.kind === "detail" && affiliate && (
            <>
              {affiliateDash && affiliateDash.affiliate_id === affiliate.id && (
                <ContextMetrics
                  items={[
                    ["Clicks", affiliateDash.clicks],
                    ["Conversions", affiliateDash.conversions],
                    ["CR", `${affiliateDash.cr_percent}%`],
                    ["Payout owed", `₹${affiliateDash.payout}`],
                  ]}
                />
              )}
              <DetailsPage
                fields={[
                  ["ID", affiliate.id],
                  ["Name", affiliate.name],
                  ["Company", affiliate.company || "—"],
                  ["Email", affiliate.email],
                  ["Login", affiliate.user_id ? `Account #${affiliate.user_id}` : "Password not set"],
                  ["Status", affiliate.status],
                ]}
              />
              <section className="panel panel--fill">
                <div className="toolbar">
                  <h2>Offers running</h2>
                </div>
                <form
                  className="row link-form"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setError("");
                    const fd = new FormData(e.currentTarget);
                    try {
                      const res = await api.trackingLink(Number(fd.get("offer_id")), affiliate.id);
                      setLink(res);
                    } catch (ex) {
                      setError(ex instanceof Error ? ex.message : "Could not generate link");
                    }
                  }}
                >
                  <select name="offer_id" required defaultValue="">
                    <option value="" disabled>
                      Offer…
                    </option>
                    {offers
                      .filter((o) => o.status === "active")
                      .map((o) => (
                        <option key={o.id} value={o.id}>
                          #{o.id} {o.name}
                        </option>
                      ))}
                  </select>
                  <button type="submit" className="btn btn--primary">
                    Get link
                  </button>
                </form>
                {link && link.affiliate_id === affiliate.id && (
                  <div className="copy copy--inline">
                    <CopyRow title="Tracking URL" value={link.tracking_url} copyLabel="Copy tracking link" />
                  </div>
                )}
                {affiliateDash?.offers.length ? (
                  <>
                  <div className="table-wrap hide-phone-table">
                    <table>
                      <thead>
                        <tr>
                          <th>Offer</th>
                          <th className="num">Clicks</th>
                          <th className="num">Conv</th>
                          <th className="num">CR</th>
                          <th className="num">Payout</th>
                          <th>Tracking link</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {affiliateDash.offers.map((o) => (
                          <tr key={o.offer_id}>
                            <td
                              className="clickable"
                              onClick={() => navigate("offers", { kind: "detail", id: o.offer_id })}
                            >
                              {o.offer_name}
                            </td>
                            <td className="num">{o.clicks}</td>
                            <td className="num">{o.conversions}</td>
                            <td className="num">{o.cr_percent}%</td>
                            <td className="num">{money(o.payout)}</td>
                            <td>
                              <LinkCopy url={o.tracking_url} />
                            </td>
                            <td>
                              <StatusPill value={o.status} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="table-cards show-phone-cards">
                    {affiliateDash.offers.map((o) => (
                      <article key={o.offer_id} className="table-card">
                        <div className="table-card__top">
                          <strong>{o.offer_name}</strong>
                          <span>{money(o.payout)}</span>
                        </div>
                        <p className="table-card__meta">
                          {o.clicks} clicks · {o.conversions} conv · {o.cr_percent}% CR
                        </p>
                        <LinkCopy url={o.tracking_url} />
                        <StatusPill value={o.status} />
                      </article>
                    ))}
                  </div>
                  </>
                ) : (
                  <p className="muted empty">No offers running for this affiliate yet.</p>
                )}
              </section>
            </>
          )}

          {tab === "offers" && screen.kind === "list" && (
            <ListPage
              empty="No offers yet."
              headers={["ID", "Name", "Advertiser", "Model", "Rev", "Pay", "Cap", "Status"]}
              rows={offers.map((o) => ({
                id: o.id,
                cells: [
                  o.id,
                  o.name,
                  o.advertiser_name || o.advertiser_id,
                  (o.pricing_model || "cpa").toUpperCase(),
                  o.revenue,
                  o.payout,
                  o.pricing_model === "cpc"
                    ? (o.daily_click_cap ?? o.daily_cap ?? "—")
                    : (o.daily_cap ?? "—"),
                  o.status,
                ],
              }))}
              onOpen={(id) => navigate("offers", { kind: "detail", id })}
            />
          )}

          {tab === "offers" && screen.kind === "create" && (
            <OfferForm
              key={`${screen.advertiserId ?? "new"}-${advertisers.length}`}
              advertisers={advertisers}
              defaultAdvertiserId={screen.advertiserId}
              onSave={async (body) => {
                const row = await api.createOffer(body);
                await refresh();
                navigate("offers", { kind: "detail", id: row.id });
              }}
            />
          )}

          {tab === "offers" && screen.kind === "edit" && offer && (
            <OfferForm
              advertisers={advertisers}
              initial={offer}
              onSave={async (body) => {
                const row = await api.updateOffer(offer.id, body);
                await refresh();
                setOffer(row);
                navigate("offers", { kind: "detail", id: row.id });
              }}
            />
          )}

          {tab === "offers" && screen.kind === "detail" && offer && (
            <>
              <DetailsPage
                fields={[
                  ["ID", offer.id],
                  ["Name", offer.name],
                  ["Advertiser", offer.advertiser_name || offer.advertiser_id],
                  ["Destination URL", offer.destination_url],
                  ["Pricing model", (offer.pricing_model || "cpa").toUpperCase()],
                  [
                    offer.pricing_model === "cpc" ? "Revenue / click" : "Revenue / conversion",
                    offer.revenue,
                  ],
                  [
                    offer.pricing_model === "cpc" ? "Payout / click" : "Payout / conversion",
                    offer.payout,
                  ],
                  ["Currency", offer.currency],
                  ["Geo", offer.geo || "ALL"],
                  ["Devices", offer.devices || "ALL"],
                  ["OS", offer.os_allow || "ALL"],
                  ["Sources", offer.sources || "ALL"],
                  ["Trafficback", offer.trafficback_url || "—"],
                  ["Daily conversion cap", offer.daily_cap ?? "—"],
                  ["Daily click cap", offer.daily_click_cap ?? "—"],
                  ["Status", offer.status],
                ]}
              />
              <section className="panel panel--quiet">
                <h2>Generate tracking link</h2>
                <form
                  className="row"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setError("");
                    const fd = new FormData(e.currentTarget);
                    try {
                      const res = await api.trackingLink(offer.id, Number(fd.get("affiliate_id")));
                      setLink(res);
                    } catch (ex) {
                      setError(ex instanceof Error ? ex.message : "Could not generate link");
                    }
                  }}
                >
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
                {link && link.offer_id === offer.id && (
                  <div className="copy">
                    <CopyRow title="Tracking URL" value={link.tracking_url} copyLabel="Copy tracking link" />
                    {link.tracking_url_template && (
                      <CopyRow
                        title="Tracking URL with sub ids"
                        value={link.tracking_url_template}
                        copyLabel="Copy tracking template"
                      />
                    )}
                    <CopyRow
                      title="Postback template"
                      value={link.postback_url_template}
                      copyLabel="Copy postback template"
                    />
                    {link.pixel_url_template && (
                      <CopyRow
                        title="Pixel"
                        value={`<img src="${link.pixel_url_template}" width="1" height="1" alt="" />`}
                        copyLabel="Copy pixel"
                      />
                    )}
                    {link.iframe_url_template && (
                      <CopyRow
                        title="Iframe"
                        value={`<iframe src="${link.iframe_url_template}" width="1" height="1"></iframe>`}
                        copyLabel="Copy iframe"
                      />
                    )}
                    {link.postback_secret && (
                      <CopyRow title="Postback token" value={link.postback_secret} copyLabel="Copy postback token" />
                    )}
                  </div>
                )}
              </section>
            </>
          )}

          {tab === "stats" && (
            <section className="panel panel--fill">
              <div className="toolbar">
                <h2>Offer and affiliate performance</h2>
                <DateRangeBar from={dateFrom} to={dateTo} onFrom={setDateFrom} onTo={setDateTo} />
              </div>
              <Table
                headers={["Offer", "Affiliate", "Clicks", "Conv", "CR%", "Cost", "Revenue", "Margin"]}
                numeric={[2, 3, 4, 5, 6, 7]}
                rows={stats.map((s) => [
                  s.offer_name,
                  s.affiliate_name,
                  s.clicks,
                  s.conversions,
                  `${s.cr_percent}%`,
                  money(s.cost ?? s.payout),
                  money(s.revenue),
                  money(s.margin),
                ])}
              />
              {!stats.length && (
                <p className="muted empty">
                  No traffic yet — open a tracking link. CPA needs a postback; CPC bills on the click.
                </p>
              )}
              <div className="toolbar">
                <h2>Recent clicks</h2>
              </div>
              <Table
                headers={["Click", "Offer", "Affiliate", "Aff click", "Sub1", "Country", "Device", "OS", "Source", "Time"]}
                rows={clicks.map((c) => [
                  <IdText key={c.click_id} value={c.click_id} />,
                  offers.find((o) => o.id === c.offer_id)?.name || c.offer_id,
                  affiliates.find((a) => a.id === c.affiliate_id)?.name || c.affiliate_id,
                  c.aff_click_id || "—",
                  c.aff_sub1 || "—",
                  c.country || "—",
                  c.device || "—",
                  c.os || "—",
                  c.source || "—",
                  stamp(c.created_at),
                ])}
              />
              {!clicks.length && <p className="muted empty">No clicks in this range.</p>}
            </section>
          )}

          {tab === "logs" && !isPublisher && (
            <LogsPanel
              offers={offers}
              affiliates={affiliates}
              dateFrom={dateFrom}
              dateTo={dateTo}
              onFrom={setDateFrom}
              onTo={setDateTo}
              onError={setError}
            />
          )}

          {tab === "conversions" && (
            <section className="panel panel--fill">
              {!isPublisher && (
                <div className="toolbar">
                  <div className="toolbar__copy">
                    <h2>Hold, approve, or reject</h2>
                    <p className="hint">CPA conversions start pending. CPC click conversions arrive already approved.</p>
                  </div>
                  <div className="log-actions">
                    <DateRangeBar from={dateFrom} to={dateTo} onFrom={setDateFrom} onTo={setDateTo} />
                    <button
                      type="button"
                      className="btn"
                      onClick={() =>
                        void api
                          .downloadConversionsCsv({
                            date_from: dateFrom || undefined,
                            date_to: dateTo || undefined,
                          })
                          .catch((e) => setError(e instanceof Error ? e.message : "Export failed"))
                      }
                    >
                      Export CSV
                    </button>
                  </div>
                </div>
              )}
              {isPublisher && (
                <div className="toolbar">
                  <h2>Your conversions</h2>
                  <div className="log-actions">
                    <DateRangeBar from={dateFrom} to={dateTo} onFrom={setDateFrom} onTo={setDateTo} />
                    <button
                      type="button"
                      className="btn"
                      onClick={() =>
                        void api
                          .downloadPublisherConversionsCsv({
                            date_from: dateFrom || undefined,
                            date_to: dateTo || undefined,
                          })
                          .catch((e) => setError(e instanceof Error ? e.message : "Export failed"))
                      }
                    >
                      Export CSV
                    </button>
                  </div>
                </div>
              )}
              <div className="table-wrap hide-phone-table">
                <table>
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Offer</th>
                      <th>Affiliate</th>
                      <th className="num">Revenue</th>
                      <th className="num">Payout</th>
                      <th>Status</th>
                      <th>Event</th>
                      <th className="num">Sale</th>
                      <th>Payout</th>
                      <th>Invoice</th>
                      <th>Time</th>
                      {!isPublisher && <th>Review</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {conversions.map((c) => (
                      <tr key={c.id}>
                        <td>{c.id}</td>
                        <td>
                          {isPublisher
                            ? publisherDash?.offers.find((o) => o.offer_id === c.offer_id)?.offer_name || c.offer_id
                            : offers.find((o) => o.id === c.offer_id)?.name || c.offer_id}
                        </td>
                        <td>
                          {isPublisher
                            ? me?.name || c.affiliate_id
                            : affiliates.find((a) => a.id === c.affiliate_id)?.name || c.affiliate_id}
                        </td>
                        <td className="num">{money(c.revenue)}</td>
                        <td className="num">{money(c.payout)}</td>
                        <td>
                          <StatusPill value={c.status} />
                        </td>
                        <td>{c.event || "—"}</td>
                        <td className="num">{c.sale != null ? money(c.sale) : "—"}</td>
                        <td>
                          <StatusPill value={c.payout_status || "unpaid"} />
                        </td>
                        <td>
                          <StatusPill value={c.invoice_status || "unbilled"} />
                        </td>
                        <td>{stamp(c.created_at)}</td>
                        {!isPublisher && (
                          <td>
                            {c.status === "pending" ? (
                              <div className="users-actions">
                                <button
                                  type="button"
                                  className="btn btn--small"
                                  onClick={() =>
                                    void api
                                      .approveConversion(c.id)
                                      .then(() => refresh())
                                      .catch((e) => setError(e instanceof Error ? e.message : "Approve failed"))
                                  }
                                >
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  className="btn btn--small"
                                  onClick={() =>
                                    void api
                                      .rejectConversion(c.id)
                                      .then(() => refresh())
                                      .catch((e) => setError(e instanceof Error ? e.message : "Reject failed"))
                                  }
                                >
                                  Reject
                                </button>
                              </div>
                            ) : (
                              <span className="muted">Reviewed</span>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="table-cards show-phone-cards">
                {conversions.map((c) => (
                  <article key={c.id} className="table-card">
                    <div className="table-card__top">
                      <strong>
                        {isPublisher
                          ? publisherDash?.offers.find((o) => o.offer_id === c.offer_id)?.offer_name || c.offer_id
                          : offers.find((o) => o.id === c.offer_id)?.name || c.offer_id}
                      </strong>
                      <span>{money(c.payout)}</span>
                    </div>
                    <p className="table-card__meta">
                      #{c.id} ·{" "}
                      {isPublisher
                        ? me?.name || c.affiliate_id
                        : affiliates.find((a) => a.id === c.affiliate_id)?.name || c.affiliate_id}{" "}
                      · {stamp(c.created_at)}
                    </p>
                    <StatusPill value={c.status} />
                    {!isPublisher && c.status === "pending" && (
                      <div className="users-actions">
                        <button
                          type="button"
                          className="btn btn--small"
                          onClick={() =>
                            void api
                              .approveConversion(c.id)
                              .then(() => refresh())
                              .catch((e) => setError(e instanceof Error ? e.message : "Approve failed"))
                          }
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          className="btn btn--small"
                          onClick={() =>
                            void api
                              .rejectConversion(c.id)
                              .then(() => refresh())
                              .catch((e) => setError(e instanceof Error ? e.message : "Reject failed"))
                          }
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
              {!conversions.length && (
                <EmptyState>No conversions yet. CPA waits for a postback; CPC records on the click.</EmptyState>
              )}
            </section>
          )}

          {tab === "settlements" && balances && (
            <>
              <ContextMetrics
                items={[
                  ["Publisher unpaid", `₹${balances.affiliate_unpaid}`],
                  ["Advertiser unbilled", `₹${balances.advertiser_unbilled}`],
                  ["Publisher paid", `₹${balances.publisher_paid}`],
                  ["Advertiser billed", `₹${balances.advertiser_billed}`],
                ]}
              />
              <section className="panel">
                <div className="toolbar">
                  <h2>Pay a publisher</h2>
                </div>
                <form
                  className="row link-form"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setError("");
                    const form = e.currentTarget;
                    const fd = new FormData(form);
                    try {
                      await api.createPayout(Number(fd.get("affiliate_id")), String(fd.get("note") || "") || undefined);
                      form.reset();
                      await refresh();
                    } catch (ex) {
                      setError(ex instanceof Error ? ex.message : "Payout failed");
                    }
                  }}
                >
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
                  <input name="note" placeholder="Note" />
                  <button type="submit" className="btn btn--primary">
                    Create payout
                  </button>
                </form>
                <Table
                  headers={["ID", "Affiliate", "Amount", "Status", "Note", "Time"]}
                  numeric={[0, 2]}
                  rows={payouts.map((p) => [
                    p.id,
                    affiliates.find((a) => a.id === p.affiliate_id)?.name || p.affiliate_id,
                    `₹${p.amount}`,
                    p.status,
                    p.note || "—",
                    stamp(p.created_at),
                  ])}
                />
              </section>
              <section className="panel">
                <div className="toolbar">
                  <h2>Invoice an advertiser</h2>
                </div>
                <form
                  className="row link-form"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setError("");
                    const form = e.currentTarget;
                    const fd = new FormData(form);
                    try {
                      await api.createInvoice(Number(fd.get("advertiser_id")), String(fd.get("note") || "") || undefined);
                      form.reset();
                      await refresh();
                    } catch (ex) {
                      setError(ex instanceof Error ? ex.message : "Invoice failed");
                    }
                  }}
                >
                  <select name="advertiser_id" required defaultValue="">
                    <option value="" disabled>
                      Advertiser…
                    </option>
                    {advertisers.map((a) => (
                      <option key={a.id} value={a.id}>
                        #{a.id} {a.name}
                      </option>
                    ))}
                  </select>
                  <input name="note" placeholder="Note" />
                  <button type="submit" className="btn btn--primary">
                    Create invoice
                  </button>
                </form>
                <div className="table-wrap hide-phone-table">
                  <table>
                    <thead>
                      <tr>
                        <th className="num">ID</th>
                        <th>Advertiser</th>
                        <th className="num">Amount</th>
                        <th>Status</th>
                        <th>Note</th>
                        <th>Time</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {invoices.map((inv) => (
                        <tr key={inv.id}>
                          <td className="num">{inv.id}</td>
                          <td>{advertisers.find((a) => a.id === inv.advertiser_id)?.name || inv.advertiser_id}</td>
                          <td className="num">₹{inv.amount}</td>
                          <td>{inv.status}</td>
                          <td>{inv.note || "—"}</td>
                          <td>{stamp(inv.created_at)}</td>
                          <td>
                            {inv.status !== "paid" ? (
                              <button
                                type="button"
                                className="btn btn--small"
                                onClick={() =>
                                  void api
                                    .markInvoicePaid(inv.id)
                                    .then(() => refresh())
                                    .catch((e) => setError(e instanceof Error ? e.message : "Could not mark paid"))
                                }
                              >
                                Mark paid
                              </button>
                            ) : (
                              <span className="muted">Paid</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="table-cards show-phone-cards">
                  {invoices.map((inv) => (
                    <article key={inv.id} className="table-card">
                      <div className="table-card__top">
                        <strong>{advertisers.find((a) => a.id === inv.advertiser_id)?.name || inv.advertiser_id}</strong>
                        <span>₹{inv.amount}</span>
                      </div>
                      <p className="table-card__meta">
                        #{inv.id} · {inv.status} · {stamp(inv.created_at)}
                      </p>
                      {inv.note && <p className="table-card__meta">{inv.note}</p>}
                      {inv.status !== "paid" ? (
                        <button
                          type="button"
                          className="btn btn--small"
                          onClick={() =>
                            void api
                              .markInvoicePaid(inv.id)
                              .then(() => refresh())
                              .catch((e) => setError(e instanceof Error ? e.message : "Could not mark paid"))
                          }
                        >
                          Mark paid
                        </button>
                      ) : (
                        <span className="muted">Paid</span>
                      )}
                    </article>
                  ))}
                </div>
              </section>
            </>
          )}

          {isPublisher && tab === "clicks" && (
            <section className="panel panel--fill">
              <div className="toolbar">
                <h2>Your clicks</h2>
                <div className="log-actions">
                  <DateRangeBar from={dateFrom} to={dateTo} onFrom={setDateFrom} onTo={setDateTo} />
                  <button
                    type="button"
                    className="btn"
                    onClick={() =>
                      void api
                        .downloadPublisherClicksCsv({
                          date_from: dateFrom || undefined,
                          date_to: dateTo || undefined,
                        })
                        .catch((e) => setError(e instanceof Error ? e.message : "Export failed"))
                    }
                  >
                    Export CSV
                  </button>
                </div>
              </div>
              <Table
                headers={["Click", "Offer", "Aff click", "Sub1", "Country", "Device", "OS", "Source", "Time"]}
                rows={clicks.map((c) => [
                  <IdText key={c.click_id} value={c.click_id} />,
                  publisherDash?.offers.find((o) => o.offer_id === c.offer_id)?.offer_name || c.offer_id,
                  c.aff_click_id || "—",
                  c.aff_sub1 || "—",
                  c.country || "—",
                  c.device || "—",
                  c.os || "—",
                  c.source || "—",
                  stamp(c.created_at),
                ])}
              />
              {!clicks.length && <p className="muted empty">No clicks yet.</p>}
            </section>
          )}

          {isPublisher && tab === "payouts" && (
            <section className="panel panel--fill">
              <Table
                headers={["ID", "Amount", "Status", "Note", "Time"]}
                numeric={[0, 1]}
                rows={payouts.map((p) => [p.id, `₹${p.amount}`, p.status, p.note || "—", stamp(p.created_at)])}
              />
              {!payouts.length && <p className="muted empty">No payouts yet.</p>}
            </section>
          )}
          </div>
        </main>
      </div>
      {!isPublisher && (
        <CopilotDock open={copilotOpen} onClose={() => setCopilotOpen(false)} onError={setError} />
      )}
    </div>
  );
}

function LogsPanel({
  offers,
  affiliates,
  dateFrom,
  dateTo,
  onFrom,
  onTo,
  onError,
}: {
  offers: Offer[];
  affiliates: Affiliate[];
  dateFrom: string;
  dateTo: string;
  onFrom: (value: string) => void;
  onTo: (value: string) => void;
  onError: (value: string) => void;
}) {
  const [kind, setKind] = useState<"clicks" | "conversions" | "postbacks">("clicks");
  const [offerId, setOfferId] = useState("");
  const [affiliateId, setAffiliateId] = useState("");
  const [country, setCountry] = useState("");
  const [device, setDevice] = useState("");
  const [status, setStatus] = useState("");
  const [ok, setOk] = useState("");
  const [q, setQ] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [offset, setOffset] = useState(0);
  const [total, setTotal] = useState(0);
  const [clicks, setClicks] = useState<ClickRow[]>([]);
  const [conversions, setConversions] = useState<ConversionRow[]>([]);
  const [postbacks, setPostbacks] = useState<PostbackLogRow[]>([]);
  const limit = 50;

  function query(nextOffset = offset): LogQuery {
    return {
      date_from: dateFrom || undefined,
      date_to: dateTo || undefined,
      offer_id: offerId ? Number(offerId) : "",
      affiliate_id: affiliateId ? Number(affiliateId) : "",
      country: country || undefined,
      device: device || undefined,
      status: status || undefined,
      ok: ok === "" ? "" : Number(ok),
      q: q || undefined,
      limit,
      offset: nextOffset,
    };
  }

  async function load(nextOffset = 0) {
    onError("");
    try {
      if (kind === "clicks") {
        const page = await api.clickPage(query(nextOffset));
        setClicks(page.items);
        setTotal(page.total);
      } else if (kind === "conversions") {
        const page = await api.conversionPage(query(nextOffset));
        setConversions(page.items);
        setTotal(page.total);
      } else {
        const page = await api.postbackPage(query(nextOffset));
        setPostbacks(page.items);
        setTotal(page.total);
      }
      setOffset(nextOffset);
    } catch (e) {
      onError(e instanceof Error ? e.message : "Could not load logs");
    }
  }

  useEffect(() => {
    void load(0);
  }, [kind, dateFrom, dateTo]);

  const pageEnd = Math.min(offset + limit, total);

  return (
    <section className="panel panel--fill">
      <div className="toolbar">
        <div className="log-tabs">
          {(["clicks", "conversions", "postbacks"] as const).map((id) => (
            <button
              key={id}
              type="button"
              className={kind === id ? "btn btn--primary" : "btn"}
              onClick={() => {
                setKind(id);
                setQ("");
                setOffset(0);
              }}
            >
              {id === "clicks" ? "Clicks" : id === "conversions" ? "Conversions" : "Postbacks"}
            </button>
          ))}
        </div>
        <DateRangeBar from={dateFrom} to={dateTo} onFrom={onFrom} onTo={onTo} />
      </div>
      <form
        className={filtersOpen ? "log-filters log-filters--open" : "log-filters"}
        onSubmit={(e) => {
          e.preventDefault();
          void load(0);
        }}
      >
        <input
          className="log-search"
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search click id, sub id, IP"
          aria-label="Search logs"
        />
        <button type="button" className="btn log-filters__toggle" onClick={() => setFiltersOpen((open) => !open)}>
          {filtersOpen ? "Hide filters" : "Filters"}
        </button>
        <div className="log-filters__more">
          <select value={offerId} onChange={(e) => setOfferId(e.target.value)} aria-label="Offer">
            <option value="">All offers</option>
            {offers.map((o) => (
              <option key={o.id} value={o.id}>
                #{o.id} {o.name}
              </option>
            ))}
          </select>
          {kind !== "postbacks" && (
            <select value={affiliateId} onChange={(e) => setAffiliateId(e.target.value)} aria-label="Affiliate">
              <option value="">All affiliates</option>
              {affiliates.map((a) => (
                <option key={a.id} value={a.id}>
                  #{a.id} {a.name}
                </option>
              ))}
            </select>
          )}
          {kind === "clicks" && (
            <>
              <input value={country} onChange={(e) => setCountry(e.target.value)} placeholder="Country" aria-label="Country" />
              <select value={device} onChange={(e) => setDevice(e.target.value)} aria-label="Device">
                <option value="">All devices</option>
                <option value="mobile">mobile</option>
                <option value="desktop">desktop</option>
                <option value="tablet">tablet</option>
              </select>
            </>
          )}
          {kind === "conversions" && (
            <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
              <option value="">All statuses</option>
              <option value="pending">pending</option>
              <option value="approved">approved</option>
              <option value="rejected">rejected</option>
            </select>
          )}
          {kind === "postbacks" && (
            <select value={ok} onChange={(e) => setOk(e.target.value)} aria-label="Result">
              <option value="">All results</option>
              <option value="1">ok</option>
              <option value="0">rejected</option>
            </select>
          )}
          <button type="submit" className="btn btn--primary">
            Apply
          </button>
          <button
            type="button"
            className="btn"
            onClick={() =>
              void (kind === "clicks"
                ? api.downloadClicksCsv(query(0))
                : kind === "conversions"
                  ? api.downloadConversionsCsv(query(0))
                  : api.downloadPostbacksCsv(query(0))
              ).catch((e) => onError(e instanceof Error ? e.message : "Export failed"))
            }
          >
            Export CSV
          </button>
        </div>
      </form>
      {kind === "clicks" && (
        <Table
          headers={["Click", "Offer", "Affiliate", "Aff click", "Sub1", "Country", "Device", "IP", "Time"]}
          rows={clicks.map((c) => [
            <IdText key={c.click_id} value={c.click_id} />,
            offers.find((o) => o.id === c.offer_id)?.name || c.offer_id,
            affiliates.find((a) => a.id === c.affiliate_id)?.name || c.affiliate_id,
            c.aff_click_id || "—",
            c.aff_sub1 || "—",
            c.country || "—",
            c.device || "—",
            c.ip || "—",
            stamp(c.created_at),
          ])}
        />
      )}
      {kind === "conversions" && (
        <Table
          headers={["ID", "Click", "Offer", "Affiliate", "Event", "Sale", "Status", "Payout", "Time"]}
          numeric={[5, 7]}
          rows={conversions.map((c) => [
            c.id,
            <IdText key={c.click_id} value={c.click_id} />,
            offers.find((o) => o.id === c.offer_id)?.name || c.offer_id,
            affiliates.find((a) => a.id === c.affiliate_id)?.name || c.affiliate_id,
            c.event || "—",
            c.sale != null ? money(c.sale) : "—",
            <StatusPill key={`${c.id}-status`} value={c.status} />,
            money(c.payout),
            stamp(c.created_at),
          ])}
        />
      )}
      {kind === "postbacks" && (
        <Table
          headers={["ID", "Click", "Offer", "Channel", "Method", "IP", "Result", "Message", "Time"]}
          rows={postbacks.map((p) => [
            p.id,
            p.click_id ? <IdText key={p.click_id} value={p.click_id} /> : "—",
            p.offer_id || "—",
            p.channel,
            p.method,
            p.ip || "—",
            <StatusPill key={`${p.id}-ok`} value={p.ok ? "ok" : "rejected"} />,
            p.message,
            stamp(p.created_at),
          ])}
        />
      )}
      {!total && <p className="muted empty">No rows match these filters.</p>}
      <div className="log-pager">
        <span className="muted">
          {total ? `${offset + 1}–${pageEnd} of ${total}` : "0 rows"}
        </span>
        <button type="button" className="btn" disabled={offset <= 0} onClick={() => void load(Math.max(0, offset - limit))}>
          Previous
        </button>
        <button type="button" className="btn" disabled={pageEnd >= total} onClick={() => void load(offset + limit)}>
          Next
        </button>
      </div>
    </section>
  );
}

function ListPage({
  headers,
  rows,
  onOpen,
  empty,
}: {
  headers: string[];
  rows: { id: number; cells: (string | number)[] }[];
  onOpen: (id: number) => void;
  empty: string;
}) {
  const statusIndex = headers.findIndex((header) => header.toLowerCase() === "status");
  const numeric = headers
    .map((header, index) => (/^(id|rev|pay|clicks|conv|cr|revenue|payout|cost|margin|sale|cap)$/i.test(header) ? index : -1))
    .filter((index) => index >= 0);
  return (
    <section className="panel panel--fill">
      <p className="muted list-hint">Select a row to open details.</p>
      {rows.length ? (
        <>
        <div className="table-wrap hide-phone-table">
          <table>
            <thead>
              <tr>
                {headers.map((h, index) => (
                  <th key={h} className={numeric.includes(index) ? "num" : undefined}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="clickable" onClick={() => onOpen(r.id)}>
                  {r.cells.map((c, j) => (
                    <td key={j} className={numeric.includes(j) ? "num" : undefined}>
                      {j === statusIndex ? <StatusPill value={c} /> : /^(rev|pay)$/i.test(headers[j] || "") ? money(c) : c}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="table-cards show-phone-cards">
          {rows.map((r) => {
            const nameIndex = headers.findIndex((header) => header.toLowerCase() === "name");
            const titleIndex = nameIndex >= 0 ? nameIndex : 0;
            const meta = headers
              .map((header, index) => ({ header, index }))
              .filter(({ index }) => index !== titleIndex && index !== statusIndex)
              .map(({ header, index }) => {
                const value = /^(rev|pay)$/i.test(header) ? money(r.cells[index]) : r.cells[index];
                return `${header} ${value}`;
              })
              .join(" · ");
            return (
              <button key={r.id} type="button" className="table-card table-card--button" onClick={() => onOpen(r.id)}>
                <span className="table-card__top">
                  <strong>{r.cells[titleIndex]}</strong>
                  {statusIndex >= 0 ? <StatusPill value={r.cells[statusIndex]} /> : null}
                </span>
                <span className="table-card__meta">{meta}</span>
              </button>
            );
          })}
        </div>
        </>
      ) : (
        <EmptyState>{empty}</EmptyState>
      )}
    </section>
  );
}

function ContextMetrics({ items }: { items: [string, string | number][] }) {
  return (
    <section className="metrics metrics--context">
      {items.map(([label, value]) => (
        <article key={label} className="panel metric">
          <span>{label}</span>
          <strong>{value}</strong>
        </article>
      ))}
    </section>
  );
}

function DetailsPage({ fields }: { fields: [string, string | number][] }) {
  return (
    <section className="panel">
      <dl className="detail-grid">
        {fields.map(([label, value]) => (
          <div key={label} className="detail-grid__row">
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function UsersAccess({
  me,
  users,
  onChanged,
  onPasswordChanged,
  onError,
}: {
  me: UserAccount;
  users: UserAccount[];
  onChanged: () => Promise<void>;
  onPasswordChanged: (token: string, user: UserAccount) => void;
  onError: (message: string) => void;
}) {
  const [notice, setNotice] = useState("");
  const [resetUrl, setResetUrl] = useState("");

  async function onPassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    onError("");
    setNotice("");
    const form = e.currentTarget;
    const fd = new FormData(form);
    const next = String(fd.get("new_password"));
    if (next !== String(fd.get("confirm"))) {
      onError("Passwords do not match");
      return;
    }
    try {
      const res = await api.changePassword(String(fd.get("current_password")), next);
      form.reset();
      onPasswordChanged(res.access_token, res.user);
      setNotice("Password updated. Other sessions were signed out.");
    } catch (err) {
      onError(err instanceof Error ? err.message : "Could not change password");
    }
  }

  async function setStatus(id: number, action: "approve" | "disable") {
    onError("");
    setResetUrl("");
    try {
      if (action === "approve") await api.approveUser(id);
      else await api.disableUser(id);
      await onChanged();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Could not update user");
    }
  }

  async function setRole(id: number, role: string) {
    onError("");
    setResetUrl("");
    try {
      await api.changeRole(id, role);
      await onChanged();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Could not change role");
    }
  }

  async function issueReset(id: number) {
    onError("");
    setResetUrl("");
    try {
      const res = await api.issueResetLink(id);
      setResetUrl(res.reset_url);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Could not issue reset link");
    }
  }

  return (
    <div className="users-stack">
      {me.role === "admin" && (
        <section className="panel panel--fill">
          <p className="muted list-hint">
            Admin manages users. Operator can run tracking ops after approval. Approve a pending operator before they
            can open the panel.
          </p>
          {resetUrl && (
            <p className="ok reset-link">
              One-time reset link, expires in 30 minutes: <a href={resetUrl}>{resetUrl}</a>
            </p>
          )}
          {users.length ? (
            <>
            <div className="table-wrap hide-phone-table">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((row) => (
                    <tr key={row.id}>
                      <td>{row.name}</td>
                      <td>{row.email}</td>
                      <td>{row.role}</td>
                      <td>{row.status}</td>
                      <td>
                        {row.id === me.id ? (
                          <span className="muted">You</span>
                        ) : (
                          <div className="users-actions">
                            {row.status !== "active" && (
                              <button type="button" className="btn btn--small" onClick={() => void setStatus(row.id, "approve")}>
                                Approve
                              </button>
                            )}
                            {row.status === "active" && (
                              <>
                                <button type="button" className="btn btn--small" onClick={() => void setStatus(row.id, "disable")}>
                                  Disable
                                </button>
                                <button type="button" className="btn btn--small" onClick={() => void issueReset(row.id)}>
                                  Reset link
                                </button>
                                <button
                                  type="button"
                                  className="btn btn--small"
                                  onClick={() => void setRole(row.id, row.role === "admin" ? "operator" : "admin")}
                                >
                                  {row.role === "admin" ? "Make operator" : "Make admin"}
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="table-cards show-phone-cards">
              {users.map((row) => (
                <article key={row.id} className="table-card">
                  <div className="table-card__top">
                    <strong>{row.name}</strong>
                    <span>{row.status}</span>
                  </div>
                  <p className="table-card__meta">
                    {row.email} · {row.role}
                  </p>
                  {row.id === me.id ? (
                    <span className="muted">You</span>
                  ) : (
                    <div className="users-actions">
                      {row.status !== "active" && (
                        <button type="button" className="btn btn--small" onClick={() => void setStatus(row.id, "approve")}>
                          Approve
                        </button>
                      )}
                      {row.status === "active" && (
                        <>
                          <button type="button" className="btn btn--small" onClick={() => void setStatus(row.id, "disable")}>
                            Disable
                          </button>
                          <button type="button" className="btn btn--small" onClick={() => void issueReset(row.id)}>
                            Reset link
                          </button>
                          <button
                            type="button"
                            className="btn btn--small"
                            onClick={() => void setRole(row.id, row.role === "admin" ? "operator" : "admin")}
                          >
                            {row.role === "admin" ? "Make operator" : "Make admin"}
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </article>
              ))}
            </div>
            </>
          ) : (
            <p className="muted empty">No users yet.</p>
          )}
        </section>
      )}

      <form className="panel users-password" onSubmit={onPassword}>
        <p className="eyebrow">Credential</p>
        <h2>Change password</h2>
        <p className="muted">Signed in as {me.email}. New password needs at least 10 characters.</p>
        <label>
          Current password
          <input name="current_password" type="password" autoComplete="current-password" required />
        </label>
        <label>
          New password
          <input name="new_password" type="password" autoComplete="new-password" required minLength={10} maxLength={128} />
        </label>
        <label>
          Confirm new password
          <input name="confirm" type="password" autoComplete="new-password" required minLength={10} maxLength={128} />
        </label>
        {notice && <p className="ok">{notice}</p>}
        <button type="submit" className="btn btn--primary">
          Update password
        </button>
      </form>
    </div>
  );
}

function FormShell({
  onSubmit,
  children,
}: {
  onSubmit: (fd: FormData) => Promise<void>;
  children: ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  return (
    <section className="panel panel--scroll">
      <form
        id={FORM_ID}
        className="form-grid"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          setBusy(true);
          setErr("");
          try {
            await onSubmit(new FormData(form));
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
    </section>
  );
}

function StatusField({ value }: { value?: string }) {
  return (
    <label>
      Status
      <select name="status" defaultValue={value || "active"}>
        <option value="active">active</option>
        <option value="paused">paused</option>
      </select>
    </label>
  );
}

function AdvertiserForm({
  initial,
  onSave,
}: {
  initial?: Advertiser;
  onSave: (body: Partial<Advertiser>) => Promise<void>;
}) {
  return (
    <FormShell
      onSubmit={async (fd) => {
        await onSave({
          name: String(fd.get("name")),
          contact_email: String(fd.get("email") || "") || undefined,
          status: String(fd.get("status") || "active"),
          postback_secret: String(fd.get("postback_secret") || ""),
          postback_ip_allow: String(fd.get("postback_ip_allow") || ""),
        });
      }}
    >
      <label>
        Name
        <input name="name" placeholder="FinSave Demo" defaultValue={initial?.name} required />
      </label>
      <label>
        Email
        <input name="email" placeholder="ops@finsave.test" defaultValue={initial?.contact_email || ""} />
      </label>
      <label>
        Postback secret
        <input
          className="mono"
          name="postback_secret"
          placeholder="Leave blank to auto-generate"
          defaultValue={initial?.postback_secret || ""}
        />
      </label>
      <label>
        Postback IP allow-list
        <input
          className="mono"
          name="postback_ip_allow"
          placeholder="203.0.113.10, 198.51.100.0/24"
          defaultValue={initial?.postback_ip_allow || ""}
        />
        <span className="hint">Comma-separated IPs or CIDR ranges. Leave blank to accept any IP.</span>
      </label>
      <StatusField value={initial?.status} />
    </FormShell>
  );
}

function AffiliateForm({
  initial,
  onSave,
}: {
  initial?: Affiliate;
  onSave: (body: Partial<Affiliate>) => Promise<void>;
}) {
  return (
    <FormShell
      onSubmit={async (fd) => {
        await onSave({
          name: String(fd.get("name")),
          company: String(fd.get("company") || "") || undefined,
          email: String(fd.get("email")),
          status: String(fd.get("status") || "active"),
          password: String(fd.get("password") || "") || undefined,
        });
      }}
    >
      <label>
        Name
        <input name="name" placeholder="Rohan Media" defaultValue={initial?.name} required />
      </label>
      <label>
        Company
        <input name="company" placeholder="Rohan Ads" defaultValue={initial?.company || ""} />
      </label>
      <label>
        Email
        <input
          name="email"
          type="email"
          placeholder="rohan@ads.test"
          defaultValue={initial?.email}
          required
        />
      </label>
      <label>
        Login password
        <input
          name="password"
          type="password"
          placeholder={initial ? "Leave blank to keep current password" : "At least 10 characters"}
          required={!initial}
          minLength={initial ? undefined : 10}
          autoComplete="new-password"
        />
      </label>
      <StatusField value={initial?.status} />
    </FormShell>
  );
}

function OfferForm({
  advertisers,
  initial,
  defaultAdvertiserId,
  onSave,
}: {
  advertisers: Advertiser[];
  initial?: Offer;
  defaultAdvertiserId?: number;
  onSave: (body: Partial<Offer>) => Promise<void>;
}) {
  const [pricingModel, setPricingModel] = useState((initial?.pricing_model || "cpa").toLowerCase());
  const isCpc = pricingModel === "cpc";

  return (
    <FormShell
      onSubmit={async (fd) => {
        const model = String(fd.get("pricing_model") || "cpa").toLowerCase();
        const clickCapRaw = String(fd.get("daily_click_cap") || "");
        const convCapRaw = String(fd.get("daily_cap") || "");
        await onSave({
          name: String(fd.get("name")),
          advertiser_id: Number(fd.get("advertiser_id")),
          destination_url: String(fd.get("destination_url")),
          pricing_model: model,
          revenue: Number(fd.get("revenue") || (model === "cpc" ? 2 : 100)),
          payout: Number(fd.get("payout") || (model === "cpc" ? 1.5 : 80)),
          geo: String(fd.get("geo") || "IN"),
          devices: String(fd.get("devices") || "") || undefined,
          os_allow: String(fd.get("os_allow") || "") || undefined,
          sources: String(fd.get("sources") || "") || undefined,
          trafficback_url: String(fd.get("trafficback_url") || "") || undefined,
          daily_cap: convCapRaw ? Number(convCapRaw) : null,
          daily_click_cap: clickCapRaw ? Number(clickCapRaw) : null,
          status: String(fd.get("status") || "active"),
          currency: initial?.currency || "INR",
        });
      }}
    >
      <label>
        Name
        <input
          name="name"
          placeholder={isCpc ? "Brand Awareness India CPC" : "FinSave India Android CPI"}
          defaultValue={initial?.name}
          required
        />
      </label>
      <label>
        Advertiser
        <select
          name="advertiser_id"
          required
          defaultValue={String(initial?.advertiser_id ?? defaultAdvertiserId ?? "")}
        >
          <option value="" disabled>
            Advertiser…
          </option>
          {advertisers.map((a) => (
            <option key={a.id} value={String(a.id)}>
              {a.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Pricing model
        <select
          name="pricing_model"
          value={pricingModel}
          onChange={(e) => setPricingModel(e.target.value)}
        >
          <option value="cpa">CPA / CPI / CPL — pay on conversion</option>
          <option value="cpc">CPC — pay on click</option>
        </select>
      </label>
      <label>
        Destination URL
        <input
          name="destination_url"
          placeholder={api.demoLanding}
          defaultValue={initial?.destination_url || api.demoLanding}
          required
        />
      </label>
      <label>
        {isCpc ? "Revenue / click" : "Revenue / conversion"}
        <input
          name="revenue"
          type="number"
          step="0.01"
          defaultValue={initial?.revenue ?? (isCpc ? 2 : 100)}
          key={`rev-${pricingModel}`}
        />
      </label>
      <label>
        {isCpc ? "Payout / click" : "Payout / conversion"}
        <input
          name="payout"
          type="number"
          step="0.01"
          defaultValue={initial?.payout ?? (isCpc ? 1.5 : 80)}
          key={`pay-${pricingModel}`}
        />
      </label>
      <p className="hint">
        {isCpc
          ? "CPC bills on each valid tracking click. No postback is required for payout. Settlements use the auto-approved click conversions."
          : "CPA/CPI/CPL waits for an advertiser postback, then you approve the conversion before money counts."}
      </p>
      <label>
        Geo
        <input name="geo" placeholder="IN or ALL" defaultValue={initial?.geo || "IN"} />
      </label>
      <label>
        Devices
        <input name="devices" placeholder="mobile,desktop or ALL" defaultValue={initial?.devices || ""} />
      </label>
      <label>
        OS
        <input name="os_allow" placeholder="android,ios or ALL" defaultValue={initial?.os_allow || ""} />
      </label>
      <label>
        Traffic sources
        <input name="sources" placeholder="instagram,youtube or ALL" defaultValue={initial?.sources || ""} />
      </label>
      <label>
        Trafficback URL
        <input name="trafficback_url" placeholder="https://example.com/other-offer" defaultValue={initial?.trafficback_url || ""} />
      </label>
      <label>
        Daily conversion cap
        <input
          name="daily_cap"
          type="number"
          defaultValue={initial?.daily_cap ?? (isCpc ? "" : 80)}
          key={`cap-${pricingModel}`}
        />
      </label>
      <label>
        Daily click cap
        <input
          name="daily_click_cap"
          type="number"
          defaultValue={initial?.daily_click_cap ?? (isCpc ? 500 : "")}
          key={`clickcap-${pricingModel}`}
        />
      </label>
      <StatusField value={initial?.status} />
    </FormShell>
  );
}

function stamp(value?: string | null) {
  if (!value) return "—";
  return value.replace("T", " ").slice(0, 19);
}

function DateRangeBar({
  from,
  to,
  onFrom,
  onTo,
}: {
  from: string;
  to: string;
  onFrom: (value: string) => void;
  onTo: (value: string) => void;
}) {
  return (
    <div className="date-range">
      <label className="date-range__field">
        <span>From</span>
        <input type="date" value={from} onChange={(e) => onFrom(e.target.value)} />
      </label>
      <label className="date-range__field">
        <span>To</span>
        <input type="date" value={to} onChange={(e) => onTo(e.target.value)} />
      </label>
    </div>
  );
}

function Table({
  headers,
  rows,
  numeric = [],
}: {
  headers: string[];
  rows: ReactNode[][];
  numeric?: number[];
}) {
  return (
    <>
      <div className="table-wrap hide-phone-table">
        <table>
          <thead>
            <tr>
              {headers.map((h, index) => (
                <th key={h} className={numeric.includes(index) ? "num" : undefined}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                {r.map((c, j) => (
                  <td key={j} className={numeric.includes(j) ? "num" : undefined}>
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="table-cards show-phone-cards">
        {rows.map((r, i) => {
          const titleIndex = Math.max(
            0,
            headers.findIndex((header) => /^(offer|affiliate|name)$/i.test(header)),
          );
          const statusIndex = headers.findIndex((header, index) => {
            if (/^(status|result)$/i.test(header)) return true;
            const cell = r[index];
            return isValidElement(cell) && cell.type === StatusPill;
          });
          return (
            <article key={i} className="table-card">
              <div className="table-card__top">
                <strong>{r[titleIndex]}</strong>
                {statusIndex >= 0 ? r[statusIndex] : null}
              </div>
              <p className="table-card__meta">
                {headers.map((header, index) => {
                  if (index === titleIndex || index === statusIndex) return null;
                  return (
                    <span key={header} className="table-card__fact">
                      <span>{header}</span> {r[index]}
                    </span>
                  );
                })}
              </p>
            </article>
          );
        })}
      </div>
    </>
  );
}
