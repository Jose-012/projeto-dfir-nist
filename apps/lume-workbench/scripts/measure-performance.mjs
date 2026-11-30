import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { chromium } from "@playwright/test";

const url = process.env.PERF_URL ?? "http://127.0.0.1:4174/#/timeline";
const output = process.env.PERF_OUT ?? resolve("validation/performance.json");
const browser = await chromium.launch({ headless: true });

try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 960 } });
  const page = await context.newPage();
  const consoleMessages = [];
  const pageErrors = [];
  page.on("console", (message) => {
    if (message.type() === "warning" || message.type() === "error")
      consoleMessages.push({ type: message.type(), text: message.text() });
  });
  page.on("pageerror", (error) => pageErrors.push(error.message));
  const client = await context.newCDPSession(page);
  await client.send("Performance.enable");
  await page.addInitScript(() => {
    window.__lumePerf = { longTasks: [], rafRequests: 0 };
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (callback) => {
      window.__lumePerf.rafRequests += 1;
      return raf(callback);
    };
    new PerformanceObserver((list) => {
      window.__lumePerf.longTasks.push(...list.getEntries().map((entry) => entry.duration));
    }).observe({ entryTypes: ["longtask"] });
  });

  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForTimeout(300);
  const initial = await page.evaluate(() => {
    const navigation = performance.getEntriesByType("navigation")[0];
    const resources = performance.getEntriesByType("resource");
    return {
      navigation: navigation.toJSON(),
      resources: resources.map((entry) => ({
        name: entry.name,
        transferSize: entry.transferSize,
        encodedBodySize: entry.encodedBodySize,
      })),
      metrics: window.__lumePerf,
    };
  });

  const filter = page.getByRole("textbox", { name: "Filtrar eventos" });
  const apply = page.getByRole("button", { name: "Aplicar filtro" });
  const iterations = 20;
  const filterStart = performance.now();
  for (let index = 0; index < iterations; index += 1) {
    await filter.fill(index % 2 === 0 ? "event_id:4624" : "event_id:4625");
    await apply.click();
  }
  const filterTotalMs = performance.now() - filterStart;

  await page.evaluate(() => {
    window.__lumePerf.rafRequests = 0;
  });
  await page.waitForTimeout(1000);
  const idleRafRequests = await page.evaluate(() => window.__lumePerf.rafRequests);
  const cdpMetrics = await client.send("Performance.getMetrics");
  const observedLongTasks = await page.evaluate(() => window.__lumePerf.longTasks);
  const metrics = Object.fromEntries(cdpMetrics.metrics.map(({ name, value }) => [name, value]));
  const remoteRequests = initial.resources.filter(
    (entry) =>
      !entry.name.startsWith("http://127.0.0.1:") && !entry.name.startsWith("data:") && !entry.name.startsWith("blob:"),
  );
  const report = {
    measuredAt: new Date().toISOString(),
    url,
    scope: "Production browser build, 19 synthetic events. Not a native or large-timeline benchmark.",
    navigation: initial.navigation,
    resources: {
      count: initial.resources.length,
      transferBytes: initial.resources.reduce((sum, entry) => sum + entry.transferSize, 0),
      encodedBytes: initial.resources.reduce((sum, entry) => sum + entry.encodedBodySize, 0),
      remoteRequests,
    },
    filter: { iterations, totalMs: filterTotalMs, averageMs: filterTotalMs / iterations },
    idle: { observationMs: 1000, rafRequests: idleRafRequests },
    longTasks: observedLongTasks,
    console: { messages: consoleMessages, pageErrors },
    runtime: {
      jsHeapUsedBytes: metrics.JSHeapUsedSize,
      jsHeapTotalBytes: metrics.JSHeapTotalSize,
      nodes: metrics.Nodes,
      documents: metrics.Documents,
      layoutCount: metrics.LayoutCount,
      recalcStyleCount: metrics.RecalcStyleCount,
    },
  };
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify(report, null, 2));
  if (
    remoteRequests.length > 0 ||
    idleRafRequests > 2 ||
    report.filter.averageMs > 100 ||
    consoleMessages.length > 0 ||
    pageErrors.length > 0
  )
    process.exitCode = 1;
} finally {
  await browser.close();
}
