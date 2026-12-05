// Captures the README screenshots in docs/readme/, each inside a browser frame that shows the
// site icon and the page's real title in the tab, in the site's own palette and type.
// Run after `pnpm build` (it serves out/ like GitHub Pages):  node tools/readme-shots/capture.mjs
import { spawn, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const PORT = 4337;
const BASE = `http://localhost:${PORT}`;
const HOST = "rrushikeshp89.github.io";
const OUT = "docs/readme";

const ICON = readFileSync("src/app/icon.svg", "utf8");
const ICON_SRC = `data:image/svg+xml;base64,${Buffer.from(ICON).toString("base64")}`;
const font = (weight) =>
  readFileSync(
    `node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-${weight}-normal.woff2`,
  ).toString("base64");
const FONT_FACES = `
  @font-face { font-family: Plex; font-weight: 400; src: url(data:font/woff2;base64,${font(400)}) format("woff2"); }
  @font-face { font-family: Plex; font-weight: 500; src: url(data:font/woff2;base64,${font(500)}) format("woff2"); }`;

/** Frame colours from src/styles/tokens.css, so the chrome belongs to the site. */
const CHROME = {
  light: {
    frame: "#e8ebe3",
    tab: "#f5f6f0",
    ink: "#1b2621",
    muted: "#55615a",
    rule: "#d3d9cf",
    bar: "#fbfcf8",
  },
  dark: {
    frame: "#0d1310",
    tab: "#131a17",
    ink: "#e7eadf",
    muted: "#a7b1a8",
    rule: "#2f3b35",
    bar: "#1b2420",
  },
};

const LOCK = (color) =>
  `<svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1.5" stroke="${color}" stroke-width="1.5"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" stroke="${color}" stroke-width="1.5"/></svg>`;

function startServer() {
  const server = spawn(`node scripts/serve-static.mjs out ${PORT}`, {
    shell: true,
    stdio: "pipe",
    detached: process.platform !== "win32",
  });
  return new Promise((resolve, reject) => {
    server.stdout.on("data", (chunk) => String(chunk).includes("Ready") && resolve(server));
    server.on("exit", (code) => reject(new Error(`Static server exited with code ${code}`)));
  });
}

function stopServer(server) {
  if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(server.pid), "/t", "/f"]);
  else process.kill(-server.pid, "SIGTERM");
}

/** A desktop browser window: tab with icon and title, address bar, then the shot. */
function desktopFrame({ shot, width, title, path, scheme }) {
  const c = CHROME[scheme];
  return `<div id="frame" style="display:inline-block;padding:28px">
    <div style="width:${width}px;border-radius:12px;overflow:hidden;border:1px solid ${c.rule};background:${c.frame};
      box-shadow:0 1px 2px rgb(15 25 20 / .10),0 18px 40px -12px rgb(15 25 20 / .35);font-family:Plex">
      <div style="display:flex;align-items:flex-end;gap:14px;height:44px;padding:0 14px">
        <div style="display:flex;gap:7px;align-self:center">
          ${["#e06c5f", "#e5b84d", "#5fb36b"].map((dot) => `<span style="width:11px;height:11px;border-radius:50%;background:${dot};opacity:.85"></span>`).join("")}
        </div>
        <div style="display:flex;align-items:center;gap:9px;height:34px;padding:0 14px;max-width:340px;border-radius:10px 10px 0 0;background:${c.tab};color:${c.ink};font-size:13px;font-weight:500">
          <img src="${ICON_SRC}" width="16" height="16" style="flex:none;border-radius:3px" alt="">
          <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${title}</span>
          <span style="margin-left:6px;color:${c.muted};font-size:15px">&times;</span>
        </div>
      </div>
      <div style="display:flex;align-items:center;gap:10px;height:42px;padding:0 14px;background:${c.tab};border-bottom:1px solid ${c.rule}">
        <div style="display:flex;align-items:center;gap:8px;flex:1;height:28px;padding:0 12px;border-radius:14px;background:${c.bar};border:1px solid ${c.rule};font-size:13px;color:${c.muted}">
          ${LOCK(c.muted)}<span style="color:${c.ink}">${HOST}</span><span>${path === "/" ? "" : path}</span>
        </div>
      </div>
      <img src="${shot}" width="${width}" style="display:block">
    </div>
  </div>`;
}

/** A phone: status bar, then an address pill carrying the icon, then the shot. */
function phoneFrame({ shot, width, scheme }) {
  const c = CHROME[scheme];
  return `<div id="frame" style="display:inline-block;padding:24px">
    <div style="width:${width}px;padding:12px;border-radius:44px;background:#0b0f0d;box-shadow:0 18px 40px -12px rgb(15 25 20 / .45);font-family:Plex">
      <div style="border-radius:34px;overflow:hidden;background:${c.tab}">
        <div style="display:flex;justify-content:center;padding:10px 0 4px">
          <span style="width:96px;height:24px;border-radius:14px;background:#0b0f0d"></span>
        </div>
        <div style="padding:6px 14px 10px;border-bottom:1px solid ${c.rule}">
          <div style="display:flex;align-items:center;justify-content:center;gap:8px;height:34px;border-radius:12px;background:${c.bar};border:1px solid ${c.rule};font-size:13px;color:${c.ink}">
            <img src="${ICON_SRC}" width="16" height="16" style="border-radius:3px" alt="">${HOST}
          </div>
        </div>
        <img src="${shot}" width="${width}" style="display:block">
      </div>
    </div>
  </div>`;
}

async function compose(browser, markup, file) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1200 } });
  await page.setContent(
    `<html><head><style>${FONT_FACES} body{margin:0;background:transparent}</style></head><body>${markup}</body></html>`,
  );
  await page.evaluate(() =>
    Promise.all([document.fonts.ready, ...[...document.images].map((img) => img.decode())]),
  );
  await page.locator("#frame").screenshot({ path: `${OUT}/${file}`, omitBackground: true });
  await page.close();
}

const toDataUri = (png) => `data:image/png;base64,${png.toString("base64")}`;

async function shoot(
  browser,
  {
    path = "/",
    scheme = "light",
    viewport = { width: 1280, height: 800 },
    mobile = false,
    motion = "reduce",
    prepare,
    clip,
    element,
  },
) {
  const context = await browser.newContext({
    viewport,
    colorScheme: scheme,
    reducedMotion: motion,
    ...(mobile ? { isMobile: true, hasTouch: true } : {}),
  });
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const page = await context.newPage();
  await page.goto(BASE + path);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  if (prepare) await prepare(page);
  const title = await page.title();
  const area = typeof clip === "function" ? await clip(page) : clip;
  const png = element
    ? await page.locator(element).screenshot()
    : await page.screenshot(area ? { clip: area } : {});
  await context.close();
  return { shot: toDataUri(png), title };
}

const server = await startServer();
const browser = await chromium.launch();
try {
  for (const scheme of ["light", "dark"]) {
    const { shot, title } = await shoot(browser, { scheme, motion: "no-preference" });
    await compose(
      browser,
      desktopFrame({ shot, width: 1280, title, path: "/", scheme }),
      `hero-${scheme}.png`,
    );
  }

  for (const scheme of ["light", "dark"]) {
    const { shot } = await shoot(browser, {
      scheme,
      viewport: { width: 390, height: 844 },
      mobile: true,
    });
    await compose(browser, phoneFrame({ shot, width: 390, scheme }), `mobile-${scheme}.png`);
  }

  {
    const { shot, title } = await shoot(browser, {
      motion: "no-preference",
      prepare: async (page) => {
        await page.getByRole("button", { name: "45 tables, show source" }).first().click();
        await page.waitForTimeout(400);
      },
      clip: { x: 380, y: 360, width: 820, height: 420 },
    });
    await compose(
      browser,
      desktopFrame({ shot, width: 820, title, path: "/", scheme: "light" }),
      "receipt.png",
    );
  }

  {
    const { shot, title } = await shoot(browser, {
      prepare: async (page) => {
        const demo = page
          .locator("article[aria-labelledby=grove-hrms-title] fieldset")
          .locator("..");
        await demo.scrollIntoViewIfNeeded();
        await page.getByText("Manager", { exact: true }).click();
        await page.waitForTimeout(200);
      },
      element: "article[aria-labelledby=grove-hrms-title] fieldset >> xpath=..",
    });
    await compose(
      browser,
      desktopFrame({ shot, width: 640, title, path: "/#work", scheme: "light" }),
      "role-switch.png",
    );
  }

  {
    const { shot, title } = await shoot(browser, {
      path: "/work/stockroom-erp/",
      scheme: "dark",
      prepare: (page) =>
        page.addStyleTag({ content: "body > header { position: static !important; }" }),
      element: "#stockroom-erp-architecture",
    });
    await compose(
      browser,
      desktopFrame({ shot, width: 1152, title, path: "/work/stockroom-erp/", scheme: "dark" }),
      "case-study.png",
    );
  }

  {
    const { shot, title } = await shoot(browser, {
      prepare: async (page) => {
        await page
          .locator("section[aria-labelledby=hero-title]")
          .getByRole("link", { name: "Email me" })
          .click();
        await page.waitForTimeout(300);
        await page.getByRole("button", { name: "Copy email address" }).click();
        await page.waitForTimeout(200);
      },
      // Frame the open panel and the button that opened it, wherever the panel lands.
      clip: async (page) => {
        const panel = await page.getByRole("dialog").boundingBox();
        const button = await page
          .locator("section[aria-labelledby=hero-title]")
          .getByRole("link", { name: "Email me" })
          .boundingBox();
        if (!panel || !button) throw new Error("email panel or button not found");
        const top = Math.min(panel.y, button.y) - 32;
        const bottom = Math.max(panel.y + panel.height, button.y + button.height) + 32;
        return { x: 60, y: Math.max(0, top), width: 640, height: bottom - Math.max(0, top) };
      },
    });
    await compose(
      browser,
      desktopFrame({ shot, width: 640, title, path: "/", scheme: "light" }),
      "email.png",
    );
  }
} finally {
  await browser.close();
  stopServer(server);
}

console.log(`README screenshots written to ${OUT}/`);
