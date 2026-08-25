const endpoint = "http://127.0.0.1:9222/json/list";
const pages = await fetch(endpoint).then(response => response.json());
const page = pages.find(target => target.type === "page" && target.url.includes("3000-ir0xk0fvwaelek6mily60-6f769025.us3.manus.computer"));

if (!page?.webSocketDebuggerUrl) {
  throw new Error("The UIT Resource Hub browser target was not available.");
}

const socket = new WebSocket(page.webSocketDebuggerUrl);
let requestId = 0;
const pending = new Map();

socket.addEventListener("message", event => {
  const message = JSON.parse(event.data);
  const resolver = pending.get(message.id);
  if (resolver) {
    pending.delete(message.id);
    resolver(message);
  }
});

await new Promise((resolve, reject) => {
  socket.addEventListener("open", resolve, { once: true });
  socket.addEventListener("error", reject, { once: true });
});

function command(method, params = {}) {
  const id = ++requestId;
  socket.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => {
    pending.set(id, message => {
      if (message.error) reject(new Error(message.error.message));
      else resolve(message.result);
    });
  });
}

try {
  await command("Emulation.setDeviceMetricsOverride", {
    width: 375,
    height: 812,
    deviceScaleFactor: 1,
    mobile: true,
  });
  await new Promise(resolve => setTimeout(resolve, 1500));
  const evaluation = await command("Runtime.evaluate", {
    awaitPromise: true,
    returnByValue: true,
    expression: `(() => {
      const branchesSection = document.querySelector('#branches');
      const recentSection = document.querySelector('#recent');
      const branchGrid = branchesSection?.querySelector('div.mt-8.grid');
      const recentRow = recentSection?.querySelector('div.mt-8');
      const branchCards = Array.from(branchesSection?.querySelectorAll('a.branch-card') ?? []);
      const recentCards = Array.from(recentSection?.querySelectorAll('a[href^="/resource/"]') ?? []);
      return {
        viewport: { width: window.innerWidth, height: window.innerHeight, isBelowSm: !matchMedia('(min-width: 640px)').matches },
        branchCards: branchCards.map(card => ({ label: card.textContent?.trim(), href: card.getAttribute('href') })),
        branchGrid: branchGrid ? { className: branchGrid.className, columns: getComputedStyle(branchGrid).gridTemplateColumns } : null,
        recent: recentSection ? { heading: recentSection.querySelector('h2')?.textContent, count: recentCards.length, rowClassName: recentRow?.className, display: recentRow ? getComputedStyle(recentRow).display : null, overflowX: recentRow ? getComputedStyle(recentRow).overflowX : null } : null,
        removedSectionsPresent: { popular: document.body.textContent?.includes('Popular resources') ?? false, important: document.body.textContent?.includes('Important questions') ?? false },
      };
    })()`,
  });
  console.log(JSON.stringify(evaluation.result.value, null, 2));
} finally {
  await command("Emulation.clearDeviceMetricsOverride");
  socket.close();
}
