// Claude Created these Test Files.

/** @jest-environment jsdom */

const { loadScript, mockFetch, flush, setLocation } = require("./helpers");

const NAMES = [
  "formatNumber", "escapeHTML", "getJson", "marketCard", "initHome",
  "initMarketsPage", "initMarketDetail", "initPortfolio", "initAccountButtons",
  "initPages", "initPages",
];

const market = (o = {}) => ({
  id: "basketball", category: "Athletics", title: "Will Drake win its next game?",
  detail: "Predict the result.", closes: "Game day", prob: 68, volume: 2400,
  source: "demo", ...o,
});

const FIVE = [
  market(),
  market({ id: "soccer", title: "Will soccer score 2+?", prob: 51 }),
  market({ id: "coffee", category: "Campus", title: "Coffee line under 5 minutes?", prob: 35 }),
  market({ id: "bulldog", category: "Campus", title: "Top three finish?", prob: 57 }),
  market({ id: "dining", category: "Dining", title: "Breakfast for dinner?", prob: 42 }),
];

const showLoginMock = jest.fn();
let app;

beforeEach(() => {
  document.body.innerHTML = "";
  localStorage.clear();
  setLocation({ pathname: "/", search: "" });
  window.alert = jest.fn();
  window.confirm = jest.fn();
  showLoginMock.mockClear();
  global.bootstrap = { Modal: { getOrCreateInstance: jest.fn(() => ({ show: showLoginMock })) } };

  // jsdom doesn't implement <dialog> methods.
  HTMLDialogElement.prototype.showModal = jest.fn();
  HTMLDialogElement.prototype.close = jest.fn();

  // Stand-ins for the helpers that auth.js normally provides.
  global.onReady = jest.fn();
  global.postJson = async (url, data) => {
    try {
      const response = await fetch(url, { method: "POST", body: JSON.stringify(data) });
      return { response, result: await response.json() };
    } catch {
      return null;
    }
  };

  mockFetch({});
  app = loadScript("app.js", NAMES);
});

describe("formatNumber / escapeHTML", () => {
  test("formatNumber adds thousands separators", () => {
    expect(app.formatNumber(1234567)).toBe("1,234,567");
    expect(app.formatNumber("1000")).toBe("1,000");
  });

  test("escapeHTML neutralizes markup and quotes", () => {
    expect(app.escapeHTML('<script>alert("x")</script>'))
      .toBe("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;");
    expect(app.escapeHTML("it's")).toBe("it&#39;s");
    expect(app.escapeHTML(42)).toBe("42");
  });
});

describe("getJson", () => {
  test("returns parsed JSON on success", async () => {
    mockFetch({ "/ok": { body: { a: 1 } } });
    expect(await app.getJson("/ok")).toEqual({ a: 1 });
  });

  test("returns null on an error status", async () => {
    mockFetch({ "/nope": { status: 401, body: {} } });
    expect(await app.getJson("/nope")).toBeNull();
  });

  test("returns null when the network fails", async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error("down"));
    expect(await app.getJson("/x")).toBeNull();
  });
});

describe("marketCard", () => {
  test("shows the probability and formatted volume", () => {
    const html = app.marketCard(market());
    expect(html).toContain("68%");
    expect(html).toContain("2,400 credits traded");
    expect(html).toContain('href="/market?id=basketball"');
  });

  test("escapes titles and encodes the id in the link", () => {
    const html = app.marketCard(market({ id: "a b", title: "<img src=x onerror=alert(1)>" }));
    expect(html).toContain('href="/market?id=a%20b"');
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;img");
  });
});

describe("initHome", () => {
  beforeEach(() => {
    document.body.innerHTML = `<div id="home-markets"></div><span id="home-balance">1,000</span>`;
  });

  test("shows the first three markets and the real balance", async () => {
    mockFetch({
      "/api/markets": { body: FIVE },
      "/api/portfolio": { body: { balance: 750, positions: [] } },
    });
    await app.initHome();
    expect(document.querySelectorAll(".market-card")).toHaveLength(3);
    expect(document.querySelector("#home-balance").textContent).toBe("750");
  });

  test("keeps the default balance when logged out", async () => {
    mockFetch({
      "/api/markets": { body: FIVE },
      "/api/portfolio": { status: 401, body: {} },
    });
    await app.initHome();
    expect(document.querySelector("#home-balance").textContent).toBe("1,000");
  });

  test("shows an error message when markets fail to load", async () => {
    mockFetch({ "/api/markets": { status: 500, body: {} } });
    await app.initHome();
    expect(document.querySelector("#home-markets").textContent).toContain("Could not load markets");
  });
});

describe("initMarketsPage", () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <input id="market-search" type="search">
      <span id="market-count"></span>
      <button class="chip selected" data-filter="All">All</button>
      <button class="chip" data-filter="Athletics">Athletics</button>
      <button class="chip" data-filter="Campus">Campus</button>
      <div id="all-markets"></div>`;
    mockFetch({ "/api/markets": { body: FIVE } });
  });

  const count = () => document.querySelector("#market-count").textContent;

  test("lists every market at first", async () => {
    await app.initMarketsPage();
    expect(count()).toBe("5 markets");
  });

  test("category chips filter the list and move the selected style", async () => {
    await app.initMarketsPage();
    const chip = document.querySelector('[data-filter="Athletics"]');
    chip.click();
    expect(count()).toBe("2 markets");
    expect(chip.classList.contains("selected")).toBe(true);
    expect(document.querySelector('[data-filter="All"]').classList.contains("selected")).toBe(false);
  });

  test("search narrows results and is case-insensitive", async () => {
    await app.initMarketsPage();
    const input = document.querySelector("#market-search");
    input.value = "COFFEE";
    input.dispatchEvent(new Event("input"));
    expect(count()).toBe("1 markets");
  });

  test("shows an empty state when nothing matches", async () => {
    await app.initMarketsPage();
    const input = document.querySelector("#market-search");
    input.value = "zzzz";
    input.dispatchEvent(new Event("input"));
    expect(document.querySelector("#all-markets .empty-state")).not.toBeNull();
  });

  test("shows an error when markets fail to load", async () => {
    mockFetch({ "/api/markets": { status: 500, body: {} } });
    await app.initMarketsPage();
    expect(document.querySelector("#all-markets").textContent).toContain("Could not load markets");
  });
});

describe("initMarketDetail", () => {
  const dialog = () => document.querySelector("#trade-dialog");

  beforeEach(() => {
    document.body.innerHTML = `
      <div id="market-detail"></div>
      <dialog id="trade-dialog">
        <form id="trade-form">
          <h2 id="trade-title"></h2><p id="trade-description"></p>
          <input id="trade-amount" type="number" value="25">
          <button type="button" id="trade-close">x</button>
          <button type="submit">Confirm</button>
        </form>
      </dialog>
      <div id="loginModal"></div>`;
    setLocation({ pathname: "/market", search: "?id=basketball" });
    mockFetch({
      "/api/markets/basketball": { body: market() },
      "/me": { body: { displayName: "Colton" } },
      "/api/markets/basketball/buy": { body: { message: "Trade placed" } },
    });
  });

  const submitTrade = async () => {
    document.querySelector("#trade-form").dispatchEvent(new Event("submit", { cancelable: true }));
    await flush();
  };

  const buyBody = () =>
    JSON.parse(fetch.mock.calls.find(c => c[0].endsWith("/buy"))[1].body);

  test("renders the market from the API", async () => {
    await app.initMarketDetail();
    const text = document.querySelector("#market-detail").textContent;
    expect(text).toContain("Will Drake win its next game?");
    expect(text).toContain("68%");
  });

  test("falls back to the basketball market when no id is given", async () => {
    setLocation({ pathname: "/market", search: "" });
    await app.initMarketDetail();
    expect(fetch).toHaveBeenCalledWith("/api/markets/basketball");
  });

  test("Buy YES opens the dialog and posts the trade", async () => {
    await app.initMarketDetail();
    document.querySelector('[data-trade="YES"]').click();
    expect(document.querySelector("#trade-title").textContent).toBe("Buy YES shares");
    expect(dialog().showModal).toHaveBeenCalled();

    await submitTrade();

    expect(buyBody()).toEqual({ side: "YES", amount: 25 });
    expect(window.alert).toHaveBeenCalledWith("Trade placed: YES · 25 credits");
    expect(dialog().close).toHaveBeenCalled();
  });

  test("Buy NO posts side NO", async () => {
    await app.initMarketDetail();
    document.querySelector('[data-trade="NO"]').click();
    await submitTrade();
    expect(buyBody().side).toBe("NO");
  });

  test("a 401 opens the login modal instead of failing silently", async () => {
    mockFetch({
      "/api/markets/basketball": { body: market() },
      "/me": { status: 401, body: {} },
      "/api/markets/basketball/buy": { status: 401, body: { message: "Log in to trade" } },
    });
    await app.initMarketDetail();
    document.querySelector('[data-trade="YES"]').click();
    await submitTrade();

    expect(window.alert).toHaveBeenCalledWith("Log in to trade");
    expect(bootstrap.Modal.getOrCreateInstance).toHaveBeenCalledWith(document.getElementById("loginModal"));
    expect(showLoginMock).toHaveBeenCalled();
  });

  test("a server rejection shows its message and keeps the dialog open", async () => {
    mockFetch({
      "/api/markets/basketball": { body: market() },
      "/me": { body: { displayName: "Colton" } },
      "/api/markets/basketball/buy": { status: 400, body: { message: "Not enough credits" } },
    });
    await app.initMarketDetail();
    document.querySelector('[data-trade="YES"]').click();
    await submitTrade();

    expect(window.alert).toHaveBeenCalledWith("Not enough credits");
    expect(dialog().close).not.toHaveBeenCalled();
  });

  test("the × button closes the dialog without trading", async () => {
    await app.initMarketDetail();
    document.querySelector("#trade-close").click();
    expect(dialog().close).toHaveBeenCalled();
    expect(fetch.mock.calls.some(c => c[0].endsWith("/buy"))).toBe(false);
  });

  test("posted comments use the display name and are saved locally", async () => {
    await app.initMarketDetail();
    document.querySelector("#comment-input").value = "Go Dogs";
    document.querySelector("#comment-form").dispatchEvent(new Event("submit", { cancelable: true }));

    const comments = document.querySelector("#comments").textContent;
    expect(comments).toContain("Colton");
    expect(comments).toContain("Go Dogs");
    expect(JSON.parse(localStorage.getItem("drakeMarketComments")).basketball).toHaveLength(1);
  });

  test("comments are posted as Guest when logged out", async () => {
    mockFetch({ "/api/markets/basketball": { body: market() }, "/me": { status: 401, body: {} } });
    await app.initMarketDetail();
    document.querySelector("#comment-input").value = "hi";
    document.querySelector("#comment-form").dispatchEvent(new Event("submit", { cancelable: true }));
    expect(document.querySelector("#comments").textContent).toContain("Guest");
  });

  test("comment text is escaped", async () => {
    await app.initMarketDetail();
    document.querySelector("#comment-input").value = "<b>hi</b>";
    document.querySelector("#comment-form").dispatchEvent(new Event("submit", { cancelable: true }));
    expect(document.querySelector("#comments").innerHTML).toContain("&lt;b&gt;hi&lt;/b&gt;");
  });
});

describe("initPortfolio", () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div id="positions"></div>
      <span id="portfolio-balance"></span><span id="position-count"></span>`;
  });

  test("asks logged-out users to log in", async () => {
    mockFetch({ "/api/portfolio": { status: 401, body: {} } });
    await app.initPortfolio();
    expect(document.querySelector("#positions").textContent).toContain("Log in to see your portfolio");
  });

  test("renders balance, count and escaped positions", async () => {
    mockFetch({
      "/api/portfolio": {
        body: {
          balance: 900,
          positions: [{ id: "basketball", title: "<i>Drake</i>", side: "YES", amount: 100, shares: 147.06 }],
        },
      },
    });
    await app.initPortfolio();

    expect(document.querySelector("#portfolio-balance").textContent).toBe("900");
    expect(document.querySelector("#position-count").textContent).toBe("1");
    const html = document.querySelector("#positions").innerHTML;
    expect(html).toContain("147.06 shares");
    expect(html).toContain("&lt;i&gt;Drake&lt;/i&gt;");
  });

  test("shows an empty state with no positions", async () => {
    mockFetch({ "/api/portfolio": { body: { balance: 1000, positions: [] } } });
    await app.initPortfolio();
    expect(document.querySelector("#positions").textContent).toContain("do not have any positions");
  });
});

describe("page startup", () => {
  test("registers initPages to run when the DOM is ready", () => {
    expect(global.onReady).toHaveBeenCalledWith(app.initPages);
  });

  test("initPages is safe on a page with none of the widgets", async () => {
    await app.initPages();
    expect(fetch).not.toHaveBeenCalled();
  });
});