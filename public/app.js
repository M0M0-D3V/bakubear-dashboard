async function loadEvents() {
  const response = await fetch("/api/events");
  const events = await response.json();
  const ul = document.getElementById("timeline");
  ul.innerHTML = "";

  for (const event of events) {
    const li = document.createElement("li");
    li.textContent = `[${event.timestamp}] ${event.type} ${event.text ?? ""}`;
    ul.appendChild(li);
  }
  const squeezeCount = events.filter(
    (e) => e.type === "message" || e.type === "squeeze",
  ).length;
  const lastMessage =
    events.find((e) => e.type === "message")?.text ?? "No messages yet";
  document.getElementById("stats").textContent =
    `Squeeze Events: ${squeezeCount} -- Last Message: ${lastMessage}`;
}

async function loadStatus() {
  const res = await fetch("/api/status");
  const data = await res.json();
  const seen = data.lastSeen
    ? new Date(data.lastSeen).toLocaleString()
    : "Never";
  document.getElementById("bear-status").textContent =
    `Mode: ${data.mode.toUpperCase()} | Volume: ${data.volume}% | Last seen: ${seen}`;
  document.getElementById("volume-slider").value = data.volume;
  document.getElementById("volume-value").textContent = `${data.volume}%`;
}

async function setControl(update) {
  await fetch("/api/control", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(update),
  });
  await loadStatus();
}

document.getElementById("volume-slider").addEventListener("change", (e) => {
  setControl({ volume: Number(e.target.value) });
});

loadStatus();
loadEvents();
setInterval(loadEvents, 10000);
