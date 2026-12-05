/* 
    Claude was used to generate the helper methods and many of the details of the init functions. This was primarily because we were unfamiliar with javascript,
    so we were able to learn the language this way and be effient in completing our work. The organization was human made here.
*/

// Helper Methods

function formatNumber(number) {
    // Make a clean US-Formatted string
    return Number(number).toLocaleString("en-US");
}

function escapeHTML(value) {
    // sanitizes text to display special characters
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[character]);
}

async function getJson(url) {
    // Fetch Json from a url safely.
    try {
        const response = await fetch(url);
        return response.ok ? await response.json() : null;
    } catch {
        return null;
    }
}

// Primary Functions / Components

async function initHome() {
    const container = document.querySelector("#home-markets");
    if (!container) return;

    const markets = await getJson("/api/markets");
    container.innerHTML = markets
        ? markets.slice(0, 3).map(marketCard).join("")
        : `<div class="empty-state">Could not load markets.</div>`;

    const balanceEl = document.querySelector("#home-balance");
    if (balanceEl) {
        const portfolio = await getJson("/api/portfolio");
        if (portfolio) balanceEl.textContent = formatNumber(portfolio.balance);
    }
}

async function initMarketsPage() {
    const container = document.querySelector("#all-markets");
    if (!container) return;

    const markets = await getJson("/api/markets");
    if (!markets) {
        container.innerHTML = `<div class="empty-state">Could not load markets.</div>`;
        return;
    }

    let currentFilter = "All";
    const searchInput = document.querySelector("#market-search");
    const marketCount = document.querySelector("#market-count");

    function renderMarkets() {
        const search = searchInput.value.toLowerCase();
        const filtered = markets.filter(market =>
            (currentFilter === "All" || market.category === currentFilter) &&
            (market.title + " " + market.category).toLowerCase().includes(search)
        );

        container.innerHTML = filtered.length > 0
            ? filtered.map(marketCard).join("")
            : `<div class="empty-state">No markets match your search. Try another keyword or category.</div>`;
        marketCount.textContent = `${filtered.length} markets`;
    }

    searchInput.addEventListener("input", renderMarkets);
    document.querySelectorAll("[data-filter]").forEach(button => {
        button.addEventListener("click", () => {
            document.querySelectorAll("[data-filter]").forEach(item => item.classList.remove("selected"));
            button.classList.add("selected");
            currentFilter = button.dataset.filter;
            renderMarkets();
        });
    });

    renderMarkets();
}

async function initMarketDetail() {
    const container = document.querySelector("#market-detail");
    if (!container) return;

    const marketId = new URLSearchParams(window.location.search).get("id") || "basketball";
    const market = await getJson(`/api/markets/${encodeURIComponent(marketId)}`);
    if (!market) {
        container.innerHTML = `<div class="empty-state">Market not found.</div>`;
        return;
    }

    const me = await getJson("/me");
    const commenterName = me ? me.displayName : "Guest";

    container.innerHTML = `
        <article class="detail-card">
            <span class="category">${escapeHTML(market.category)}</span>
            <h1>${escapeHTML(market.title)}</h1>
            <p class="muted">${escapeHTML(market.detail)}</p>
            <div class="detail-prob">${market.prob}%</div>
            <div class="muted small">${market.source === "odds"
                ? "Live win probability · sportsbook odds via The Odds API"
                : "Community YES estimate · Sample data"}</div>            
                <div class="detail-actions">
                <button class="button button-yes" data-trade="YES">Buy YES</button>
                <button class="button button-no" data-trade="NO">Buy NO</button>
            </div>
            <p class="detail-info">
                Closes: ${escapeHTML(market.closes)}<br>
                ${formatNumber(market.volume)} demo credits traded
            </p>
        </article>
        <section class="comment-box">
            <h2>Campus conversation</h2>
            <form class="comment-form" id="comment-form">
                <label class="sr-only" for="comment-input">Add a comment</label>
                <input id="comment-input" maxlength="180" placeholder="Share your take..." required>
                <button class="button button-primary" type="submit">Post</button>
            </form>
            <div id="comments"></div>
        </section>
    `;

    const tradeDialog = document.querySelector("#trade-dialog");
    let selectedSide = "YES";

    document.querySelectorAll("[data-trade]").forEach(button => {
        button.addEventListener("click", () => {
            selectedSide = button.dataset.trade;
            document.querySelector("#trade-title").textContent = `Buy ${selectedSide} shares`;
            document.querySelector("#trade-description").textContent =
                `Simulated ${selectedSide} position: ${market.title}`;
            tradeDialog.showModal();
        });
    });

    document.querySelector("#trade-close").addEventListener("click", () => tradeDialog.close());

    document.querySelector("#trade-form").addEventListener("submit", async event => {
        event.preventDefault();
        const amount = Number(document.querySelector("#trade-amount").value);

        const reply = await postJson(`/api/markets/${encodeURIComponent(market.id)}/buy`,
                                     { side: selectedSide, amount });
        if (reply === null) {
            alert("Could not reach the server. Please try again.");
            return;
        }
        if (!reply.response.ok) {
            alert(reply.result.message);
            if (reply.response.status === 401) {
                tradeDialog.close();
                bootstrap.Modal.getOrCreateInstance(document.getElementById("loginModal")).show();
            }
            return;
        }
        tradeDialog.close();
        alert(`Trade placed: ${selectedSide} · ${amount} credits`);
    });

    const commentsContainer = document.querySelector("#comments");

    function renderComments() {
        const list = readComments()[market.id] || [];
        commentsContainer.innerHTML = list.length === 0
            ? `<p class="muted small">No comments yet. Start the conversation.</p>`
            : list.map(comment => `
                <div class="comment">
                    <b>${escapeHTML(comment.name)}</b>
                    <p>${escapeHTML(comment.text)}</p>
                </div>`).join("");
    }

    document.querySelector("#comment-form").addEventListener("submit", event => {
        event.preventDefault();
        const input = document.querySelector("#comment-input");
        const text = input.value.trim();
        if (!text) return;

        const all = readComments();
        (all[market.id] = all[market.id] || []).unshift({ name: commenterName, text });
        saveComments(all);
        input.value = "";
        renderComments();
    });

    renderComments();
}

function marketCard(market) {
    return `
        <a class="market-card" href="/market?id=${encodeURIComponent(market.id)}">
            <div class="market-top">
                <span class="category">${escapeHTML(market.category)}</span>
                <span class="market-meta">${formatNumber(market.volume)} credits traded</span>
            </div>
            <h3>${escapeHTML(market.title)}</h3>
            <div class="market-bottom">
                <span class="market-meta">Closes: ${escapeHTML(market.closes)}</span>
                <span class="probability">${market.prob}% <span class="small">YES</span></span>
            </div>
        </a>
    `;
}

// Market Card Comments
function readComments() {
    try {
        return JSON.parse(localStorage.getItem("drakeMarketComments")) || {};
    } catch {
        return {};
    }
}

function saveComments(comments) {
    localStorage.setItem("drakeMarketComments", JSON.stringify(comments));
}

async function initPortfolio() {
    const container = document.querySelector("#positions");
    if (!container) return;

    const portfolio = await getJson("/api/portfolio");
    if (portfolio === null) {
        container.innerHTML = `<div class="empty-state">Log in to see your portfolio.</div>`;
        return;
    }

    document.querySelector("#portfolio-balance").textContent = formatNumber(portfolio.balance);
    document.querySelector("#position-count").textContent = portfolio.positions.length;

    container.innerHTML = portfolio.positions.length === 0
        ? `<div class="empty-state">You do not have any positions yet.<br><br>
               <a class="text-link" href="/markets">Explore markets →</a></div>`
        : portfolio.positions.map(position => `
            <article class="market-card">
                <div class="market-top">
                    <span class="category">${escapeHTML(position.side)} position</span>
                    <span class="market-meta">${formatNumber(position.amount)} credits</span>
                </div>
                <h3>${escapeHTML(position.title)}</h3>
                <div class="market-bottom">
                    <span class="market-meta">${position.shares} shares</span>
                    <b>${escapeHTML(position.side)}</b>
                </div>
            </article>`).join("");
}

function initAccountButtons() {
    const deleteAccountButton = document.getElementById("deleteAccountButton");
    if (!deleteAccountButton) return;
    deleteAccountButton.addEventListener("click", () => {
        if (confirm("Are you sure you want to delete your account? This cannot be undone.")) {
            localStorage.clear();
            alert("Your demo account data has been deleted.");
            window.location.href = "/";
        }
    });
}

// The following lines will initialize the JS on startup.

async function initPages() {
    initAccountButtons();
    await Promise.all([initHome(), initMarketsPage(), initMarketDetail(), initPortfolio()]);
}

onReady(initPages);