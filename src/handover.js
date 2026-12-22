// Use plain text so incident notes remain literal when shared.
export function handoverText(item) {
  const lines = [
    "RELAY   /   INC-" + item.number,
    item.title,
    "",
    "Service: " + item.service,
    "Severity: " + item.severity,
    "Status: " + item.status,
    "Responder: " + item.owner,
    "Last updated: " + new Date(item.updatedAt).toISOString(),
    "",
    "TIMELINE (UTC)",
  ];
  for (const event of item.history) {
    lines.push(
      "",
      new Date(event.at).toISOString() + "   " + event.actor,
      event.action,
    );
    if (event.note) lines.push(event.note);
  }
  return lines.join("\n") + "\n";
}

export function downloadHandover(item) {
  const file = new Blob([handoverText(item)], {
    type: "text/plain;charset=utf-8",
  });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = "INC-" + item.number + "-handover.txt";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 3000);
}
