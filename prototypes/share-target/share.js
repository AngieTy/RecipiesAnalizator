// Instagram może przysłać link w polu `text` zamiast `url`, więc szukamy we wszystkich.
export function readShare(search) {
  const p = new URLSearchParams(search);
  const fields = Object.fromEntries(
    ["title", "text", "url"].map((k) => [k, p.get(k) ?? ""]),
  );
  const all = [fields.url, fields.text, fields.title].join(" ");
  const link = all.match(/https?:\/\/[^\s<>"]+/)?.[0] ?? null;
  return { fields, link, received: ["title", "text", "url"].some((k) => p.has(k)) };
}
