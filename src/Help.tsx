import { useEffect, useState } from "react";
import { api } from "./api";

type HelpArticleId = "tracking" | "glossary" | "chain" | "models" | "money" | "platforms";

type HelpArticle = {
  id: HelpArticleId;
  label: string;
  eyebrow: string;
  title: string;
  lead: string;
  sections: { id: string; label: string }[];
};

const ARTICLES: HelpArticle[] = [
  {
    id: "tracking",
    label: "Millionsight tracking",
    eyebrow: "Product walkthrough",
    title: "One conversion, from brand to payout",
    lead: "FinSave wants signups. Rohan Media sends users. Millionsight sits in the middle, records the click, waits for FinSave’s postback, then shows who earned what.",
    sections: [
      { id: "help-deal", label: "The deal" },
      { id: "help-links", label: "The links" },
      { id: "help-click", label: "The click" },
      { id: "help-postback", label: "The postback" },
      { id: "help-setup", label: "Setup" },
    ],
  },
  {
    id: "glossary",
    label: "Core words",
    eyebrow: "Affiliate dictionary",
    title: "Words you must know",
    lead: "Offer, campaign, traffic, tracking link, conversion, and postback — the words every tracking ops seat uses every day.",
    sections: [
      { id: "help-g-offer", label: "Offer & campaign" },
      { id: "help-g-traffic", label: "Traffic & link" },
      { id: "help-g-conversion", label: "Conversion" },
      { id: "help-g-postback", label: "Postback" },
      { id: "help-g-lookup", label: "Quick lookup" },
    ],
  },
  {
    id: "chain",
    label: "4-tier chain",
    eyebrow: "Who does what",
    title: "Advertiser → network → ops → publisher",
    lead: "The brand pays for results. The network owns the panel and margin. Ops wires offers and links. Publishers send the clicks.",
    sections: [
      { id: "help-c-roles", label: "The four tiers" },
      { id: "help-c-broker", label: "Offer brokering" },
      { id: "help-c-actions", label: "Exact actions" },
    ],
  },
  {
    id: "models",
    label: "Payout models",
    eyebrow: "How people get paid",
    title: "CPC, CPI, CPL, CPA, and friends",
    lead: "A click starts the story. Money usually moves on a conversion. CPC is the exception — it pays on the click itself.",
    sections: [
      { id: "help-m-path", label: "Click vs conversion" },
      { id: "help-m-table", label: "Model table" },
      { id: "help-m-verticals", label: "Verticals" },
    ],
  },
  {
    id: "money",
    label: "Money flows",
    eyebrow: "Prepaid vs pay later",
    title: "When the brand pays the network",
    lead: "Prepaid and pay-later change when money arrives. Publishers still send the traffic in both cases.",
    sections: [
      { id: "help-y-prepaid", label: "With prepaid" },
      { id: "help-y-later", label: "Pay after results" },
      { id: "help-y-compare", label: "Compare" },
    ],
  },
  {
    id: "platforms",
    label: "Trackers & panels",
    eyebrow: "Software landscape",
    title: "Tools networks, brands, and buyers actually use",
    lead: "Same job family, different buyers. Network panels manage offers and publishers. Brand partner software runs a company’s own affiliate program. Media-buyer trackers route paid traffic. Millionsight is this product’s panel.",
    sections: [
      { id: "help-p-kinds", label: "Three kinds of tools" },
      { id: "help-p-network", label: "Network panels" },
      { id: "help-p-brand", label: "Brand & SaaS programs" },
      { id: "help-p-buyer", label: "Buyer trackers" },
      { id: "help-p-pick", label: "How to pick" },
    ],
  },
];

function scrollHelp(id: string) {
  const panel = document.querySelector<HTMLElement>(".help-docs__main");
  const target = document.getElementById(id);
  if (!panel || !target) return;
  const top =
    target.getBoundingClientRect().top - panel.getBoundingClientRect().top + panel.scrollTop - 12;
  panel.scrollTo({ top, behavior: "smooth" });
}

export function HelpGuide() {
  const [articleId, setArticleId] = useState<HelpArticleId>("tracking");
  const article = ARTICLES.find((item) => item.id === articleId) ?? ARTICLES[0];

  useEffect(() => {
    const panel = document.querySelector<HTMLElement>(".help-docs__main");
    panel?.scrollTo({ top: 0 });
  }, [articleId]);

  return (
    <section className="panel help-docs panel--fill">
      <label className="help-docs__pick">
        Article
        <select value={articleId} onChange={(event) => setArticleId(event.target.value as HelpArticleId)}>
          {ARTICLES.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </select>
      </label>
      <aside className="help-docs__nav" aria-label="Help articles">
        <p className="help-docs__nav-label">Help</p>
        <nav className="help-docs__articles">
          {ARTICLES.map((item) => (
            <button
              key={item.id}
              type="button"
              className={
                articleId === item.id ? "help-docs__article help-docs__article--on" : "help-docs__article"
              }
              onClick={() => setArticleId(item.id)}
            >
              <strong>{item.label}</strong>
              <span>{item.eyebrow}</span>
            </button>
          ))}
        </nav>
        <div className="help-docs__toc">
          <p className="help-docs__nav-label">In this article</p>
          {article.sections.map((section) => (
            <button key={section.id} type="button" onClick={() => scrollHelp(section.id)}>
              {section.label}
            </button>
          ))}
        </div>
      </aside>

      <div className="help-docs__main howto">
        <p className="eyebrow">{article.eyebrow}</p>
        <h2>{article.title}</h2>
        <p className="help-lead">{article.lead}</p>

        {articleId === "tracking" && <TrackingArticle />}
        {articleId === "glossary" && <GlossaryArticle />}
        {articleId === "chain" && <ChainArticle />}
        {articleId === "models" && <ModelsArticle />}
        {articleId === "money" && <MoneyArticle />}
        {articleId === "platforms" && <PlatformsArticle />}
      </div>
    </section>
  );
}

function TrackingArticle() {
  const urls = [
    {
      owner: "Millionsight",
      label: "Tracking link",
      href: "https://track.millionsight.com/c?o=41&a=12",
      note: "Rohan shares this. The user clicks it.",
    },
    {
      owner: "FinSave app",
      label: "Landing page",
      href: "https://app.finsave.in/signup?clickid=a1b2c3d4e5f6",
      note: "The user signs up here, on the advertiser app.",
    },
    {
      owner: "Millionsight",
      label: "Postback",
      href: "https://track.millionsight.com/postback?clickid=a1b2c3d4e5f6",
      note: "FinSave’s server calls this after signup. The user never opens it.",
    },
    {
      owner: "Millionsight",
      label: "Operator dashboard",
      href: "https://admin.millionsight.com",
      note: "You watch clicks, conversions, and margin here.",
    },
  ] as const;

  const journey = [
    { who: "Rohan", title: "Shares the link", detail: "Site or Telegram", side: "pub" },
    { who: "User", title: "Clicks", detail: "track.millionsight.com", side: "ms" },
    {
      who: "Millionsight",
      title: "Clickid + redirect",
      detail: "Saves click, sends user to FinSave",
      side: "key",
    },
    { who: "FinSave", title: "Signup", detail: "app.finsave.in", side: "adv" },
    { who: "FinSave server", title: "Postback", detail: "Same clickid", side: "adv" },
    { who: "Millionsight", title: "Pays the deal", detail: "₹100 / ₹80 / ₹20", side: "ms" },
  ] as const;

  const steps = [
    {
      n: "01",
      title: "Create the advertiser",
      body: "Open Advertisers → New and save the brand.",
      example: "Name: FinSave · Email: ads@finsave.in · Status: active",
    },
    {
      n: "02",
      title: "Create the affiliate",
      body: "Open Affiliates → New, save the publisher, and set a login password. Rohan signs in on the same login page and sees his own dashboard.",
      example: "Name: Rohan Media · Email: rohan@rohanmedia.in · Password: at least 10 characters",
    },
    {
      n: "03",
      title: "Create the offer",
      body: "From the advertiser details page, click Create offer. Destination is FinSave’s signup page. Set pricing model, revenue, payout, geo, devices, OS, sources, caps, and status active.",
      example: "CPA or CPC · Geo IN · Devices mobile · OS android · Cap set",
    },
    {
      n: "04",
      title: "Get link and hand out the two strings",
      body: "Open the offer, choose Rohan Media, and click Get link. Send Rohan the tracking link. Send FinSave the postback template once, before traffic starts.",
      example:
        "Tracking: https://track.millionsight.com/c?o=41&a=12 · Postback: https://track.millionsight.com/postback?clickid={clickid}",
    },
    {
      n: "05",
      title: "Test one click and one postback",
      body: "Open the tracking link. Confirm the browser lands on the destination with a clickid. On this laptop, Fire postback on the demo page for CPA offers.",
      example: "https://track.millionsight.com/c?o=41&a=12 → https://app.finsave.in/signup?clickid=a1b2c3d4e5f6",
    },
    {
      n: "06",
      title: "Watch the numbers",
      body: "On CPA/CPI/CPL, a postback is held as pending until you approve it. On CPC, each valid click is auto-approved and billable without a postback. Approved money appears in Overview, Stats, and Settlements.",
      example: "CPA: Pending → Approve → invoice ₹100 / payout ₹80 · CPC: click → auto-approved ₹2 / ₹1.50",
    },
  ] as const;

  const clickSteps = [
    {
      n: "01",
      title: "The user clicks",
      body: "The browser opens Rohan’s tracking link on Millionsight.",
      url: "https://track.millionsight.com/c?o=41&a=12",
    },
    {
      n: "02",
      title: "Millionsight checks the click",
      body: "The offer, advertiser, and affiliate must be active. Caps, geo, device, OS, and traffic source must allow the click. Blocked clicks can go to a trafficback URL.",
    },
    {
      n: "03",
      title: "A clickid is saved",
      body: "Millionsight stores the click with offer 41 and affiliate 12, then creates clickid a1b2c3d4e5f6.",
    },
    {
      n: "04",
      title: "The user is redirected",
      body: "Millionsight adds that clickid to FinSave’s destination. The user then lands on FinSave’s app.",
      url: "https://app.finsave.in/signup?clickid=a1b2c3d4e5f6",
    },
  ] as const;

  return (
    <>
      <section id="help-deal" className="help-chapter">
        <header className="help-chapter__head">
          <span>01</span>
          <div>
            <p className="eyebrow">The deal</p>
            <h3>Who is involved, and who gets paid</h3>
          </div>
        </header>
        <div className="help-roles">
          <article>
            <span>Advertiser</span>
            <strong>FinSave</strong>
            <p>The brand. Pays ₹100 when a user converts.</p>
          </article>
          <article>
            <span>Affiliate</span>
            <strong>Rohan Media</strong>
            <p>The publisher. Earns ₹80 for that conversion.</p>
          </article>
          <article>
            <span>Network</span>
            <strong>Millionsight</strong>
            <p>Tracks the click and keeps ₹20 margin.</p>
          </article>
        </div>
        <div className="help-money">
          <article>
            <span>Revenue</span>
            <strong>₹100</strong>
            <p>Brand → network</p>
          </article>
          <article>
            <span>Payout</span>
            <strong>₹80</strong>
            <p>Network → publisher</p>
          </article>
          <article>
            <span>Margin</span>
            <strong>₹20</strong>
            <p>What the network keeps</p>
          </article>
        </div>
        <div className="help-sub">
          <h4>From Rohan’s post to the payout</h4>
          <ol className="help-flow">
            {journey.map((item, i) => (
              <li key={item.title} className={`help-flow__card help-flow__card--${item.side}`}>
                <span className="help-flow__n">{String(i + 1).padStart(2, "0")}</span>
                <div className="help-flow__copy">
                  <span className="help-flow__who">{item.who}</span>
                  <strong>{item.title}</strong>
                  <small>{item.detail}</small>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="help-links" className="help-chapter">
        <header className="help-chapter__head">
          <span>02</span>
          <div>
            <p className="eyebrow">The links</p>
            <h3>Which URL belongs where</h3>
          </div>
        </header>
        <p className="help-lead">Four URLs appear in this deal. Only one of them goes in Rohan’s post.</p>
        <div className="help-urls">
          {urls.map((item) => (
            <article key={item.label}>
              <span>{item.owner}</span>
              <strong>{item.label}</strong>
              <code>{item.href}</code>
              <p>{item.note}</p>
            </article>
          ))}
        </div>
        <div className="help-sub">
          <h4>When each string appears</h4>
          <dl className="help-facts">
            <div>
              <dt>Offer saved</dt>
              <dd>
                Destination only: <code>https://app.finsave.in/signup</code>. This is FinSave’s landing page. It has
                no clickid yet.
              </dd>
            </div>
            <div>
              <dt>Get link</dt>
              <dd>
                Tracking link for Rohan, and postback template for FinSave. In the tracking link, o=41 is the offer and
                a=12 is Rohan.
              </dd>
            </div>
            <div>
              <dt>User clicks</dt>
              <dd>Millionsight creates clickid a1b2c3d4e5f6 and adds it to the landing page URL.</dd>
            </div>
            <div>
              <dt>After signup</dt>
              <dd>FinSave calls the postback URL with that same clickid.</dd>
            </div>
          </dl>
        </div>
        <div className="help-sub">
          <h4>What Rohan publishes</h4>
          <p className="help-lead">
            Rohan pastes the tracking link into a post or webpage. The link stays the same for every user.
          </p>
          <div className="help-examples">
            <article>
              <span>Telegram or WhatsApp post</span>
              <pre>{`Open a FinSave account and get the signup bonus:
https://track.millionsight.com/c?o=41&a=12`}</pre>
            </article>
            <article>
              <span>Website button</span>
              <pre>{`<a href="https://track.millionsight.com/c?o=41&a=12">
  Open FinSave
</a>`}</pre>
            </article>
          </div>
          <div className="help-dont">
            <p>
              <strong>Publish the tracking link.</strong> The raw FinSave page skips tracking. The postback URL stays
              with FinSave’s server.
            </p>
          </div>
        </div>
      </section>

      <section id="help-click" className="help-chapter">
        <header className="help-chapter__head">
          <span>03</span>
          <div>
            <p className="eyebrow">The click</p>
            <h3>Millionsight adds the clickid, then redirects</h3>
          </div>
        </header>
        <p className="help-lead">
          A clickid is one id for one click. Millionsight creates it here, then puts it on FinSave’s landing URL. A
          click is traffic. On CPA offers a click alone pays nobody. On CPC, a valid click is billable.
        </p>
        <ol className="help-path">
          {clickSteps.map((step) => (
            <li key={step.n}>
              <span>{step.n}</span>
              <div>
                <strong>{step.title}</strong>
                <p>{step.body}</p>
                {"url" in step && step.url ? <code>{step.url}</code> : null}
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section id="help-postback" className="help-chapter">
        <header className="help-chapter__head">
          <span>04</span>
          <div>
            <p className="eyebrow">The postback</p>
            <h3>FinSave confirms the signup to Millionsight</h3>
          </div>
        </header>
        <div className="help-sub help-sub--first">
          <h4>Where the postback URL lives</h4>
          <p className="help-lead">
            FinSave stores this template on their backend, or in AppsFlyer / Adjust, before traffic starts. Millionsight
            shows it at Get link. The address stays the same for every user. Only the clickid changes.
          </p>
          <code className="help-url">https://track.millionsight.com/postback?clickid={"{clickid}"}</code>
        </div>
        <div className="help-sub">
          <h4>What FinSave sets up once</h4>
          <ol className="help-path">
            <li>
              <span>01</span>
              <div>
                <strong>Keep the clickid</strong>
                <p>FinSave reads clickid from the landing URL and keeps it with that visit.</p>
                <code>https://app.finsave.in/signup?clickid=a1b2c3d4e5f6</code>
              </div>
            </li>
            <li>
              <span>02</span>
              <div>
                <strong>Call Millionsight after signup</strong>
                <p>That server call is the conversion proof. The user never opens this URL.</p>
                <code>GET https://track.millionsight.com/postback?clickid=a1b2c3d4e5f6</code>
              </div>
            </li>
          </ol>
        </div>
        <div className="help-sub">
          <h4>When the conversion is recorded</h4>
          <dl className="help-facts">
            <div>
              <dt>When</dt>
              <dd>After signup. The click only created the clickid.</dd>
            </div>
            <div>
              <dt>Who</dt>
              <dd>FinSave’s server, using the same clickid that arrived on the landing page.</dd>
            </div>
            <div>
              <dt>Result</dt>
              <dd>Millionsight finds the saved click, credits Rohan ₹80, and stores revenue ₹100.</dd>
            </div>
          </dl>
        </div>
        <div className="help-sub">
          <h4>How FinSave can send the postback</h4>
          <div className="help-places">
            <article>
              <span>Most reliable</span>
              <strong>Server-to-server</strong>
              <p>FinSave’s backend calls Millionsight after a successful signup.</p>
            </article>
            <article>
              <span>Smaller setup</span>
              <strong>Thank-you page pixel</strong>
              <p>A small script on the success page lets the browser fire the postback. A closed tab can drop this ping.</p>
            </article>
            <article>
              <span>Already using an MMP</span>
              <strong>AppsFlyer or Adjust</strong>
              <p>FinSave pastes the postback URL into the partner settings. The MMP then fires it.</p>
            </article>
          </div>
        </div>
      </section>

      <section id="help-setup" className="help-chapter">
        <header className="help-chapter__head">
          <span>05</span>
          <div>
            <p className="eyebrow">Setup</p>
            <h3>Do this in Millionsight</h3>
          </div>
        </header>
        <p className="help-lead">
          These are the operator actions. The click and postback chapters above explain what happens after the links are
          live.
        </p>
        <div className="howto__steps">
          {steps.map((step) => (
            <article key={step.n} className="howto__step">
              <span className="howto__num">{step.n}</span>
              <div>
                <strong>{step.title}</strong>
                <p>{step.body}</p>
                <code>{step.example}</code>
              </div>
            </article>
          ))}
        </div>
      </section>

      <p className="help-local">
        On this laptop, Get link still shows local addresses such as {api.base}/c?o=1&a=1, and the demo landing{" "}
        {api.demoLanding} stands in for FinSave’s page. After a test click, Fire postback on that demo page does the
        same job as a real FinSave server calling the postback URL with the saved clickid.
      </p>
    </>
  );
}

function GlossaryArticle() {
  return (
    <>
      <section id="help-g-offer" className="help-chapter">
        <header className="help-chapter__head">
          <span>01</span>
          <div>
            <p className="eyebrow">Core words</p>
            <h3>Offer and campaign</h3>
          </div>
        </header>
        <p className="help-lead">
          An offer is one sellable deal in the panel: destination URL, paid event, revenue, payout, geo, caps, and
          postback rules. Think of it as the product on the shelf — “FinSave India Android CPI”.
        </p>
        <dl className="help-facts">
          <div>
            <dt>Create the offer</dt>
            <dd>The panel record you configure in Millionsight.</dd>
          </div>
          <div>
            <dt>The campaign is live</dt>
            <dd>That offer is Active and publishers are sending clicks.</dd>
          </div>
          <div>
            <dt>Pause the campaign</dt>
            <dd>Pause or stop that offer, or one publisher on it.</dd>
          </div>
        </dl>
        <p className="help-lead">
          Simple rule: in the panel you create an <strong>Offer</strong>. When it runs with real traffic, people call it
          a live <strong>campaign</strong>.
        </p>
      </section>

      <section id="help-g-traffic" className="help-chapter">
        <header className="help-chapter__head">
          <span>02</span>
          <div>
            <p className="eyebrow">Core words</p>
            <h3>Traffic and tracking link</h3>
          </div>
        </header>
        <p className="help-lead">
          Traffic = clicks hitting the tracking link. More people clicking → more traffic. An offer with 0 clicks has no
          traffic yet. Traffic is not money and not the offer itself — it is the flow of users.
        </p>
        <p className="help-lead">
          A tracking link is the special URL given to each publisher for an offer. When a user clicks it, the network
          remembers which publisher and offer, creates a click ID, and redirects to the advertiser page.
        </p>
        <code className="help-url">https://track.millionsight.com/c?o=41&a=12</code>
        <div className="help-dont">
          <p>
            <strong>Offer vs traffic:</strong> the network can give offers for others to run. Publishers bring the
            traffic. The network does not need to buy Meta/Google ads itself.
          </p>
        </div>
      </section>

      <section id="help-g-conversion" className="help-chapter">
        <header className="help-chapter__head">
          <span>03</span>
          <div>
            <p className="eyebrow">Core words</p>
            <h3>Conversion</h3>
          </div>
        </header>
        <p className="help-lead">
          A conversion is the paid result after a click — install, lead, signup, sale — depending on the offer model
          (CPI, CPL, CPA…). On those models, clicks alone do not pay. Conversions do, when approved.
        </p>
        <div className="help-money">
          <article>
            <span>Revenue</span>
            <strong>₹100</strong>
            <p>Advertiser → network</p>
          </article>
          <article>
            <span>Payout</span>
            <strong>₹80</strong>
            <p>Network → publisher</p>
          </article>
          <article>
            <span>Margin</span>
            <strong>₹20</strong>
            <p>What the network keeps</p>
          </article>
        </div>
      </section>

      <section id="help-g-postback" className="help-chapter">
        <header className="help-chapter__head">
          <span>04</span>
          <div>
            <p className="eyebrow">Core words</p>
            <h3>Postback (S2S)</h3>
          </div>
        </header>
        <p className="help-lead">
          A postback is a quiet server-to-server message from the advertiser (or AppsFlyer / Adjust) to the network:
          “The user from click ID abc123 completed the action. Count it.” The user never sees it.
        </p>
        <ol className="help-path">
          <li>
            <span>01</span>
            <div>
              <strong>User clicks tracking link</strong>
              <p>Network stores the click ID and redirects to the brand page.</p>
            </div>
          </li>
          <li>
            <span>02</span>
            <div>
              <strong>User installs or fills the form</strong>
              <p>That action happens on the advertiser side.</p>
            </div>
          </li>
          <li>
            <span>03</span>
            <div>
              <strong>Postback returns with the same click ID</strong>
              <p>Network marks the conversion and applies revenue / payout.</p>
            </div>
          </li>
        </ol>
        <dl className="help-facts">
          <div>
            <dt>Working</dt>
            <dd>You see clicks and conversions.</dd>
          </div>
          <div>
            <dt>Broken / missing</dt>
            <dd>Clicks but 0 conversions — classic ops fire drill.</dd>
          </div>
          <div>
            <dt>Wrong click ID</dt>
            <dd>Conversion missing or credited to the wrong place.</dd>
          </div>
        </dl>
      </section>

      <section id="help-g-lookup" className="help-chapter">
        <header className="help-chapter__head">
          <span>05</span>
          <div>
            <p className="eyebrow">Quick lookup</p>
            <h3>Tracker words at a glance</h3>
          </div>
        </header>
        <dl className="help-facts">
          <div>
            <dt>Offer</dt>
            <dd>Panel record for one deal (URL, ₹100/₹80, cap, postback rules).</dd>
          </div>
          <div>
            <dt>Campaign</dt>
            <dd>Street word for a live / running offer.</dd>
          </div>
          <div>
            <dt>Tracking link</dt>
            <dd>Unique URL so the network knows which publisher sent the click.</dd>
          </div>
          <div>
            <dt>Traffic</dt>
            <dd>Click volume through that link.</dd>
          </div>
          <div>
            <dt>Click ID</dt>
            <dd>ID of one click; must come back inside the postback.</dd>
          </div>
          <div>
            <dt>Conversion</dt>
            <dd>Paid result after the click (install / lead / sale…).</dd>
          </div>
          <div>
            <dt>Postback</dt>
            <dd>Server message: “click X converted” (user never sees it).</dd>
          </div>
          <div>
            <dt>Revenue / Payout</dt>
            <dd>Brand owes network / network owes publisher.</dd>
          </div>
          <div>
            <dt>Cap</dt>
            <dd>Max conversions, clicks, or spend per day.</dd>
          </div>
          <div>
            <dt>CR</dt>
            <dd>Conversions ÷ clicks — quality of traffic.</dd>
          </div>
        </dl>
      </section>
    </>
  );
}

function ChainArticle() {
  return (
    <>
      <section id="help-c-roles" className="help-chapter">
        <header className="help-chapter__head">
          <span>01</span>
          <div>
            <p className="eyebrow">4-tier chain</p>
            <h3>Who sits where</h3>
          </div>
        </header>
        <div className="help-roles">
          <article>
            <span>Tier 1</span>
            <strong>Advertiser</strong>
            <p>Brand with the product and the money. Pays ₹100 per approved result.</p>
          </article>
          <article>
            <span>Tier 2</span>
            <strong>Network / agency</strong>
            <p>Owns Millionsight, contracts, and margin. Keeps ~₹20.</p>
          </article>
          <article>
            <span>Tier 3</span>
            <strong>Tracking ops</strong>
            <p>You — panel, links, quality, daily reports.</p>
          </article>
        </div>
        <div className="help-roles">
          <article>
            <span>Tier 4</span>
            <strong>Publisher / affiliate</strong>
            <p>Traffic supplier — Telegram, blog, Meta buyer. Earns ₹80.</p>
          </article>
          <article>
            <span>Subtype</span>
            <strong>Media buyer</strong>
            <p>Publisher who buys Meta/Google ads to send clicks.</p>
          </article>
          <article>
            <span>Asset</span>
            <strong>Offer</strong>
            <p>Priced deal on the shelf. Live, people call it a campaign.</p>
          </article>
        </div>
      </section>

      <section id="help-c-broker" className="help-chapter">
        <header className="help-chapter__head">
          <span>02</span>
          <div>
            <p className="eyebrow">Offer brokering</p>
            <h3>Resell the offer, not the traffic</h3>
          </div>
        </header>
        <ol className="help-path">
          <li>
            <span>01</span>
            <div>
              <strong>Sign the brand</strong>
              <p>Friend + advertiser agree ₹100 per approved result.</p>
            </div>
          </li>
          <li>
            <span>02</span>
            <div>
              <strong>Setup in Millionsight</strong>
              <p>Offer, revenue ₹100 / payout ₹80, postback, caps.</p>
            </div>
          </li>
          <li>
            <span>03</span>
            <div>
              <strong>Distribute links</strong>
              <p>Ops hands each publisher a unique tracking link.</p>
            </div>
          </li>
          <li>
            <span>04</span>
            <div>
              <strong>Settle</strong>
              <p>Collect ₹100 from brand → pay ₹80 to publishers → keep ₹20.</p>
            </div>
          </li>
        </ol>
      </section>

      <section id="help-c-actions" className="help-chapter">
        <header className="help-chapter__head">
          <span>03</span>
          <div>
            <p className="eyebrow">Exact actions</p>
            <h3>What each tier actually does</h3>
          </div>
        </header>
        <div className="help-places">
          <article>
            <span>Advertiser</span>
            <strong>Pays + destination + postback</strong>
            <p>Signs the IO, gives the landing URL, fires S2S postbacks into Millionsight.</p>
          </article>
          <article>
            <span>Network</span>
            <strong>Owns panel and money</strong>
            <p>Creates the offer, sets rules, collects from brand, pays publishers.</p>
          </article>
          <article>
            <span>Ops</span>
            <strong>Links, quality, reports</strong>
            <p>Onboards publishers, hands out links, pauses bad traffic, sends daily numbers.</p>
          </article>
          <article>
            <span>Publisher</span>
            <strong>Sends the clicks</strong>
            <p>Pastes the tracking link into posts or ads and drives real users.</p>
          </article>
        </div>
        <div className="help-dont">
          <p>
            <strong>Why this works:</strong> publishers register under the network’s panel, every click hits the
            network’s tracker, and every rupee flows through the network’s books. Ops runs the daily chat so the owner
            can stay on brand deals.
          </p>
        </div>
      </section>
    </>
  );
}

function ModelsArticle() {
  return (
    <>
      <section id="help-m-path" className="help-chapter">
        <header className="help-chapter__head">
          <span>01</span>
          <div>
            <p className="eyebrow">Payout models</p>
            <h3>Click starts; conversion usually pays</h3>
          </div>
        </header>
        <p className="help-lead">
          The click is step 1 — traffic. On most Millionsight offers, money moves only after the paid action and
          postback. CPC is the exception: a valid click is billable immediately.
        </p>
        <ol className="help-path">
          <li>
            <span>01</span>
            <div>
              <strong>User clicks tracking link</strong>
              <p>Counted as traffic. Paid only on CPC.</p>
            </div>
          </li>
          <li>
            <span>02</span>
            <div>
              <strong>User lands on brand page</strong>
              <p>Still not money on CPA / CPI / CPL.</p>
            </div>
          </li>
          <li>
            <span>03</span>
            <div>
              <strong>User does the paid action</strong>
              <p>Install, lead, signup, sale — this is the conversion.</p>
            </div>
          </li>
          <li>
            <span>04</span>
            <div>
              <strong>Postback hits Millionsight</strong>
              <p>Money row appears (₹100 / ₹80) once approved.</p>
            </div>
          </li>
        </ol>
      </section>

      <section id="help-m-table" className="help-chapter">
        <header className="help-chapter__head">
          <span>02</span>
          <div>
            <p className="eyebrow">Model table</p>
            <h3>What each acronym pays on</h3>
          </div>
        </header>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Term</th>
                <th>Paid when…</th>
                <th>Street example</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>CPA</td>
                <td>A defined action after the click</td>
                <td>Subscribe, KYC, first order</td>
              </tr>
              <tr>
                <td>CPI</td>
                <td>App install after the click</td>
                <td>FinSave install</td>
              </tr>
              <tr>
                <td>CPL</td>
                <td>Lead submitted after the click</td>
                <td>Loan form filled</td>
              </tr>
              <tr>
                <td>CPR</td>
                <td>Registration after the click</td>
                <td>Account created</td>
              </tr>
              <tr>
                <td>CPS</td>
                <td>Sale after the click</td>
                <td>Someone buys shoes</td>
              </tr>
              <tr>
                <td>CPD</td>
                <td>First deposit after the click</td>
                <td>₹500 added to wallet</td>
              </tr>
              <tr>
                <td>RevShare</td>
                <td>% of ongoing revenue from that user</td>
                <td>30% of user spend forever</td>
              </tr>
              <tr>
                <td>CPC</td>
                <td>Paid per valid click</td>
                <td>Supported in Millionsight offers</td>
              </tr>
              <tr>
                <td>CPM</td>
                <td>Per 1,000 ad impressions</td>
                <td>Ad-buying cost, rare as offer payout</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="help-lead">
          CPA is the umbrella for “pay per action” where the action is not the click. CPI and CPL are CPA with a
          specific action. CR (conversions ÷ clicks) tells you if traffic is any good.
        </p>
      </section>

      <section id="help-m-verticals" className="help-chapter">
        <header className="help-chapter__head">
          <span>03</span>
          <div>
            <p className="eyebrow">Verticals</p>
            <h3>Words you’ll hear on desks</h3>
          </div>
        </header>
        <div className="help-places">
          <article>
            <span>VAS / mVAS</span>
            <strong>Mobile subscriptions</strong>
            <p>Often billed on phone balance via OTP. Consent rules matter a lot.</p>
          </article>
          <article>
            <span>Fintech</span>
            <strong>Loans, UPI, credit</strong>
            <p>High reject rates if leads are junk.</p>
          </article>
          <article>
            <span>E-commerce</span>
            <strong>Product sales</strong>
            <p>Often CPS %.</p>
          </article>
          <article>
            <span>Gaming</span>
            <strong>Installs / deposits</strong>
            <p>Watch geo and legal limits.</p>
          </article>
        </div>
      </section>
    </>
  );
}

function MoneyArticle() {
  return (
    <>
      <section id="help-y-prepaid" className="help-chapter">
        <header className="help-chapter__head">
          <span>01</span>
          <div>
            <p className="eyebrow">With prepaid</p>
            <h3>Brand deposits first</h3>
          </div>
        </header>
        <p className="help-lead">
          Brand deposits budget → you set offer + caps → publishers get links → count results → stop at budget or cap.
          Publishers still send the traffic.
        </p>
        <ol className="help-path">
          <li>
            <span>01</span>
            <div>
              <strong>Advertiser</strong>
              <p>Sends offer terms + prepaid budget to the network.</p>
            </div>
          </li>
          <li>
            <span>02</span>
            <div>
              <strong>Ops</strong>
              <p>Creates the offer and enforces the daily / budget cap in Millionsight.</p>
            </div>
          </li>
          <li>
            <span>03</span>
            <div>
              <strong>Publisher</strong>
              <p>Gets a unique tracking link and sends Meta / Telegram / site traffic.</p>
            </div>
          </li>
          <li>
            <span>04</span>
            <div>
              <strong>Millionsight</strong>
              <p>Counts clicks, postbacks, and budget left. Ops pauses when prepaid or cap hits.</p>
            </div>
          </li>
        </ol>
      </section>

      <section id="help-y-later" className="help-chapter">
        <header className="help-chapter__head">
          <span>02</span>
          <div>
            <p className="eyebrow">Pay after results</p>
            <h3>Proof first, money later</h3>
          </div>
        </header>
        <p className="help-lead">
          Offer goes live first → publishers send traffic → Millionsight proves conversions → brand pays network →
          network pays publishers.
        </p>
        <ol className="help-path">
          <li>
            <span>01</span>
            <div>
              <strong>Advertiser</strong>
              <p>Agrees to pay later per approved result.</p>
            </div>
          </li>
          <li>
            <span>02</span>
            <div>
              <strong>Ops</strong>
              <p>Creates the offer and hands out links.</p>
            </div>
          </li>
          <li>
            <span>03</span>
            <div>
              <strong>Publisher</strong>
              <p>Sends traffic; conversions come back on postback.</p>
            </div>
          </li>
          <li>
            <span>04</span>
            <div>
              <strong>Settle</strong>
              <p>Report is proof → brand pays ₹100 → network pays publisher ₹80.</p>
            </div>
          </li>
        </ol>
      </section>

      <section id="help-y-compare" className="help-chapter">
        <header className="help-chapter__head">
          <span>03</span>
          <div>
            <p className="eyebrow">Compare</p>
            <h3>Same traffic source, different cash timing</h3>
          </div>
        </header>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th></th>
                <th>With prepaid</th>
                <th>Without prepaid</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Money first?</td>
                <td>Brand deposits before volume</td>
                <td>Brand pays after approved results</td>
              </tr>
              <tr>
                <td>Who sends clicks?</td>
                <td>Publishers (always)</td>
                <td>Publishers (always)</td>
              </tr>
              <tr>
                <td>Network risk</td>
                <td>Must enforce caps so deposit isn’t over-burned</td>
                <td>Pays publishers after getting paid (or floats payout)</td>
              </tr>
              <tr>
                <td>Millionsight helps by</td>
                <td>Links + counts + budget/cap left</td>
                <td>Links + counts + proof to collect and pay</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="help-lead">Demo numbers used everywhere: revenue ₹100 · payout ₹80 · margin ₹20.</p>
      </section>
    </>
  );
}

function PlatformsArticle() {
  return (
    <>
      <section id="help-p-kinds" className="help-chapter">
        <header className="help-chapter__head">
          <span>01</span>
          <div>
            <p className="eyebrow">Software landscape</p>
            <h3>Three kinds of tools (don’t mix them up)</h3>
          </div>
        </header>
        <p className="help-lead">
          People say “tracker” for everything. A CPA network, a SaaS brand’s affiliate program, and a Meta media buyer
          buy different products. The FinSave-style story (offer → link → postback → report) appears in all of them —
          who sits on which side of the money changes.
        </p>
        <div className="help-roles">
          <article>
            <span>Network panel</span>
            <strong>Offers + publishers</strong>
            <p>Agency or CPA network middle. Offer18, Affise, Everflow, CAKE, Scaleo, Cellxpert, Millionsight.</p>
          </article>
          <article>
            <span>Brand / SaaS program</span>
            <strong>One company’s partners</strong>
            <p>Brand runs its own affiliates, referrals, or resellers. Trackdesk, Partnero, FirstPromoter, PartnerStack, impact.com, Tapfiliate.</p>
          </article>
          <article>
            <span>Buyer tracker</span>
            <strong>Ads + routing</strong>
            <p>Paid traffic cost, landers, splits. Voluum, Keitaro, Binom, RedTrack, BeMob, FunnelFlux.</p>
          </article>
        </div>
      </section>

      <section id="help-p-network" className="help-chapter">
        <header className="help-chapter__head">
          <span>02</span>
          <div>
            <p className="eyebrow">Network panels</p>
            <h3>Where agencies and CPA networks live</h3>
          </div>
        </header>
        <div className="help-places">
          <article>
            <span>Popular in India · budget-friendly</span>
            <strong>Offer18</strong>
            <p>
              All-in-one affiliate panel for small and mid networks. Advertisers, publishers, offers, caps, reports, and
              fraud checks. Easy trial to practice; many Indian agencies run client work on the owner’s Offer18 license.
            </p>
          </article>
          <article>
            <span>Popular in India · full suite</span>
            <strong>Affise</strong>
            <p>
              Same job as Offer18 with a polished admin: offers, affiliates, statistics, S2S postbacks, targeting, and
              fraud tools. Common at growing agencies. Best practice: work inside the client’s Affise, don’t buy a
              second license yourself.
            </p>
          </article>
          <article>
            <span>Enterprise network</span>
            <strong>Everflow</strong>
            <p>
              Deep partner and offer management for larger programs: links, engagement metrics, direct linking,
              mobile/app tracking, and partner workflows. Quote-based. Strong when many publishers need clean
              attribution.
            </p>
          </article>
          <article>
            <span>Enterprise network</span>
            <strong>CAKE</strong>
            <p>
              Long-standing network platform for multi-offer shops. Strong on pixels/postbacks, partner access,
              targeting, and billing reconciliation. Custom pricing and white-label partner portals.
            </p>
          </article>
          <article>
            <span>Direct programs · ex-HasOffers</span>
            <strong>TUNE</strong>
            <p>
              Configurable partner / offer / payout workflows for brands or network desks. HasOffers was the older
              product name. Good when permissions and exports matter as much as click counting.
            </p>
          </article>
          <article>
            <span>Performance network</span>
            <strong>Scaleo</strong>
            <p>
              Cloud affiliate platform aimed at networks and advertisers: offers, affiliates, smartlinks, postbacks,
              and reporting. Competes in the same lane as Affise / Offer18 for mid-market desks.
            </p>
          </article>
          <article>
            <span>Finance / iGaming desk</span>
            <strong>Cellxpert</strong>
            <p>
              Partner management heavy in forex, brokers, and iGaming: multi-tier commissions, player tracking, and
              brand–IB style programs. Less “generic CPA network,” more regulated vertical desks.
            </p>
          </article>
          <article>
            <span>This product</span>
            <strong>Millionsight</strong>
            <p>
              The panel you are in now — advertisers, affiliates, CPA/CPC offers, tracking links, postbacks,
              approvals, and settlements. Same ops muscle as Offer18 / Affise.
            </p>
          </article>
        </div>
        <div className="help-sub">
          <h4>Offer18 vs Affise (button map)</h4>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Task</th>
                  <th>Offer18</th>
                  <th>Affise</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Brand</td>
                  <td>Advertiser</td>
                  <td>Advertiser</td>
                </tr>
                <tr>
                  <td>Traffic person</td>
                  <td>Affiliate / Publisher</td>
                  <td>Affiliate</td>
                </tr>
                <tr>
                  <td>Campaign</td>
                  <td>Offer</td>
                  <td>Offer</td>
                </tr>
                <tr>
                  <td>Buyer’s URL</td>
                  <td>Tracking link</td>
                  <td>Get tracking link</td>
                </tr>
                <tr>
                  <td>Install ping</td>
                  <td>Postback</td>
                  <td>Postback / S2S (clickid)</td>
                </tr>
                <tr>
                  <td>Numbers</td>
                  <td>Reports</td>
                  <td>Statistics</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section id="help-p-brand" className="help-chapter">
        <header className="help-chapter__head">
          <span>03</span>
          <div>
            <p className="eyebrow">Brand &amp; SaaS programs</p>
            <h3>When one company runs its own partners</h3>
          </div>
        </header>
        <p className="help-lead">
          These are not “open CPA networks.” A brand (Shopify store, SaaS product, fintech app) invites affiliates,
          creators, or resellers into <strong>its</strong> program. Tracking and payouts still matter — the commercial
          shape is partner program, not offer brokering.
        </p>
        <div className="help-places">
          <article>
            <span>Affiliate program · cloud</span>
            <strong>Trackdesk</strong>
            <p>
              Modern affiliate tracking for brands: unlimited affiliates on published plans, click/conversion tracking,
              coupons, and payouts without per-sale platform fees on many tiers. Popular when a company wants a clean
              self-serve affiliate portal without building a full CPA network.
            </p>
          </article>
          <article>
            <span>SaaS · referral + affiliate</span>
            <strong>Partnero</strong>
            <p>
              Affiliate and referral software for SaaS and online businesses: partner portal, tracking, commissions,
              white-label, transparent pricing. Sits closer to “grow my product with partners” than “run a third-party
              offer network.”
            </p>
          </article>
          <article>
            <span>SaaS affiliate</span>
            <strong>FirstPromoter</strong>
            <p>
              SaaS-focused affiliate / referral tracking with Stripe-friendly payouts and flat pricing. Common at
              startups launching a simple partner program without enterprise sales calls.
            </p>
          </article>
          <article>
            <span>B2B SaaS partners</span>
            <strong>PartnerStack</strong>
            <p>
              Built for B2B SaaS partner-led growth: affiliates, referrals, and resellers in one program. Quote-based.
              Strong when channel / partner managers need more than a basic coupon affiliate tool.
            </p>
          </article>
          <article>
            <span>Enterprise partnerships</span>
            <strong>impact.com</strong>
            <p>
              Wide partnership platform: affiliates, influencers, and B2B partners under one roof, with marketplace and
              fraud tooling at higher tiers. Used by large brands that treat partnerships as a dedicated team.
            </p>
          </article>
          <article>
            <span>Ecommerce affiliate</span>
            <strong>Tapfiliate</strong>
            <p>
              Lightweight affiliate software for online stores and SaaS: create a program, issue links, track
              conversions, pay commissions. Fast to launch for a single-brand program.
            </p>
          </article>
          <article>
            <span>SaaS referral</span>
            <strong>Rewardful</strong>
            <p>
              Stripe-native affiliate / referral for SaaS: partners get links, commissions follow subscriptions. Simple
              when your whole money path already runs through Stripe.
            </p>
          </article>
          <article>
            <span>Customer referral</span>
            <strong>ReferralCandy</strong>
            <p>
              Ecommerce referral for existing customers (“share and get a reward”), not a classic publisher CPA
              network. Useful for DTC brands; different job from Offer18-style ops.
            </p>
          </article>
          <article>
            <span>Self-hosted classic</span>
            <strong>Post Affiliate Pro</strong>
            <p>
              Long-running affiliate software you can host yourself or take as cloud. Brands use it for multi-tier
              commissions, banners, and lifetime cookies when they want control of the install.
            </p>
          </article>
          <article>
            <span>Affiliate + influencers</span>
            <strong>Refersion</strong>
            <p>
              Ecommerce affiliate and influencer tracking with Shopify-friendly flows, promo codes, and partner
              payouts. Common for DTC brands recruiting creators.
            </p>
          </article>
          <article>
            <span>Marketplace-led</span>
            <strong>ShareASale / Awin / CJ</strong>
            <p>
              Affiliate <em>networks</em> (marketplaces), not just software: brands join, publishers find offers, the
              network handles tracking and often payments. Ops work still exists — dashboards and dispute queues look
              different from a private Offer18.
            </p>
          </article>
        </div>
      </section>

      <section id="help-p-buyer" className="help-chapter">
        <header className="help-chapter__head">
          <span>04</span>
          <div>
            <p className="eyebrow">Buyer trackers</p>
            <h3>When someone is buying Meta / Google traffic</h3>
          </div>
        </header>
        <p className="help-lead">
          A publisher who spends on ads often tracks <strong>cost + clicks + conversions</strong> in a buyer tracker,
          then still takes the offer link / postback from the network panel. These tools do not replace Offer18,
          Affise, Trackdesk, or Partnero for paying partners.
        </p>
        <div className="help-places">
          <article>
            <span>Cloud · popular</span>
            <strong>Voluum</strong>
            <p>
              Media-buyer tracker for campaign routing, cost import, lander tests, and 30+ KPIs. Strong when one buyer
              runs many traffic sources into CPA offers.
            </p>
          </article>
          <article>
            <span>Self-hosted</span>
            <strong>Keitaro</strong>
            <p>
              Self-hosted campaign tracker with rules, landers, cost integrations, and postbacks. You own the server,
              updates, and domains.
            </p>
          </article>
          <article>
            <span>Self-hosted · fast</span>
            <strong>Binom</strong>
            <p>
              Lightweight self-hosted tracker for speed and campaign trees. More “route my paid traffic” than “run a
              publisher network.”
            </p>
          </article>
          <article>
            <span>Cloud · automation</span>
            <strong>RedTrack</strong>
            <p>
              Cloud tracker with multi-channel tracking, automation rules, and network templates for paid funnels.
            </p>
          </article>
          <article>
            <span>Cloud · buyers</span>
            <strong>BeMob</strong>
            <p>
              Cloud tracker with traffic distribution, bots filtering, and offer/lander paths. Competes with Voluum for
              mid-size buyer desks.
            </p>
          </article>
          <article>
            <span>Funnel-centric</span>
            <strong>FunnelFlux</strong>
            <p>
              Visual funnel / routing tracker for complex lander paths and conditional flows. Favoured when the journey
              is more than “one link → one offer.”
            </p>
          </article>
          <article>
            <span>Self-hosted · legacy popular</span>
            <strong>AdsBridge / peer tools</strong>
            <p>
              Older cloud and self-host campaign trackers still appear on desks. Same idea: cost in, click ID out,
              postback back — not a partner payout system.
            </p>
          </article>
        </div>
      </section>

      <section id="help-p-pick" className="help-chapter">
        <header className="help-chapter__head">
          <span>05</span>
          <div>
            <p className="eyebrow">How to pick</p>
            <h3>What to choose for which seat</h3>
          </div>
        </header>
        <dl className="help-facts">
          <div>
            <dt>Tracking ops freelancing</dt>
            <dd>Learn Offer18 or Affise end-to-end, then work inside the client’s panel. Millionsight trains the same muscle.</dd>
          </div>
          <div>
            <dt>Small agency / new network</dt>
            <dd>Offer18, Affise, or Scaleo — advertiser → affiliate → offer flow.</dd>
          </div>
          <div>
            <dt>Large CPA network</dt>
            <dd>Everflow, CAKE, or TUNE when partner portals, billing, and heavy volume matter.</dd>
          </div>
          <div>
            <dt>Brand / SaaS affiliate program</dt>
            <dd>Trackdesk, Partnero, FirstPromoter, Tapfiliate, or Rewardful. PartnerStack or impact.com when the program is bigger / B2B.</dd>
          </div>
          <div>
            <dt>Media buyer desk</dt>
            <dd>Voluum, Keitaro, Binom, RedTrack, BeMob, or FunnelFlux — still pull offer links from the network or brand panel.</dd>
          </div>
          <div>
            <dt>Smart freelancer move</dt>
            <dd>Practice on a trial. For paid client work, use their license. Invoice for ops time, not for the software.</dd>
          </div>
        </dl>
        <div className="help-dont">
          <p>
            <strong>Rule of thumb:</strong> a buyer tracker will not settle affiliate payouts. A brand tool like
            Partnero will not broker FinSave-style third-party offers. A network panel will not optimize your Meta bid.
            Serious desks often combine two of these three.
          </p>
        </div>
      </section>
    </>
  );
}
