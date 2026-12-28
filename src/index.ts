import express from "express";
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import type { BakubearCommand, BakubearEvent, BearMode, ControlState, FeedItem } from "./types.js";

const eventsFile = "data/events.jsonl";
const raw = existsSync(eventsFile) ? readFileSync(eventsFile, "utf-8") : "";
const events: BakubearEvent[] = [];
for (const line of raw.split("\n")) {
  if (line.trim() === "") continue;
  try {
    events.push(JSON.parse(line) as BakubearEvent);
  } catch {
    console.warn("Skipping bad line:", line);
  }
}

function summarize(events: BakubearEvent[]): { squeezes: number; messages: number } {
  const squeezes = events.filter((e) => e.type === "squeeze").length;
  const messages = events.filter((e) => e.type === "message").length;
  return { squeezes, messages };
}

function toEvent(item: FeedItem, id: number): BakubearEvent {
  return { id, type: "message", timestamp: item.created_at, text: item.value };
}

function makeCommand(state: ControlState): BakubearCommand {
  return { ...state, sentAt: new Date().toISOString() };
}

async function fetchMessages(): Promise<FeedItem[]> {
  const url = `https://io.adafruit.com/api/v2/${process.env.ADAFRUIT_IO_USERNAME}/feeds/bakubear-messages/data?limit=50`;
  const response = await fetch(url, { headers: { "X-AIO-Key": process.env.ADAFRUIT_IO_KEY ?? "" } });
  if (!response.ok) throw new Error(`Adafruit error: ${response.status}`);
  const items: FeedItem[] = await response.json();
  return items;
}

async function getTimeline(): Promise<BakubearEvent[]> {
  const items = await fetchMessages();
  const seen = new Set(events.map((e) => e.timestamp));
  const fresh = items.filter((item) => !seen.has(item.created_at));
  fresh.forEach((item) => {
    const ev = toEvent(item, events.length + 1);
    appendFileSync(eventsFile, JSON.stringify(ev) + "\n");
    events.push(ev);
  });
  return [...events].sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

const app = express();
app.use(express.static("public"));
app.use(express.json());

const VALID_MODES: BearMode[] = ["muted", "whisper", "normal"];
const controlState: ControlState = { mode: "whisper", volume: 25 };
const PORT = 3000;
app.get("/api/events", async (req, res) => {
  try {
    res.json(await getTimeline());
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not load events" });
  }
  });
app.get("/api/status", (_req, res) => {
  const newest = [...events].sort((a, b) =>
    b.timestamp.localeCompare(a.timestamp),
  )[0];
  res.json({
    ...controlState,
    lastSeen: newest?.timestamp ?? null,
  });
});

app.post("/api/control", (req, res) => {
  const { mode, volume } = req.body ?? {};
  if (mode !== undefined && !VALID_MODES.includes(mode)) {
    return res.status(400).json({ error: "Invalid mode" });
  }
  if (volume !== undefined && (typeof volume !== "number" || volume < 0 || volume > 100)) {
    return res.status(400).json({ error: "Volume must be 0–100" });
  }
  if (mode !== undefined) controlState.mode = mode;
  if (volume !== undefined) controlState.volume = volume;
  if (controlState.mode === "muted") controlState.volume = 0;
  res.json(controlState);
});

if (process.env.NODE_ENV !== "test") {
  app.listen(PORT, () => {
    console.log(`Bakubear dashboard on http://localhost:${PORT}`);
  });
}

export { app };
