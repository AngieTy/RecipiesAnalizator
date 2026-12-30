import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { buildApp } from "../src/app.js";
import { openLocalDb } from "../src/localDb.js";
import { ReadError } from "../src/readError.js";
import type { RecipeContent } from "../src/recipeSchema.js";

const IG = "https://www.instagram.com/p/ABC123/";
const TEXT = "Sernik: 500 g mascarpone, 100 g herbatników";

const ing = (name: string, section: string | null = null) => ({
  section,
  name,
  brand: null,
  amount: 100,
  unit: "g",
  grams: 100,
});

const content: RecipeContent = {
  title: "Sernik",
  servings: 8,
  pan: "tortownica 24 cm",
  ovenTempC: 160,
  ovenMode: null,
  bakeMinutes: 60,
  ingredients: [ing("herbatniki", "spód"), ing("mascarpone", "masa")],
  steps: ["Wymieszaj", "Piecz"],
  tags: ["sernik", "mascarpone"],
};

const fetchCaption = vi.fn<(url: string) => Promise<string>>();
const extract =
  vi.fn<(text: string, tags: string[]) => Promise<RecipeContent>>();

let db: Awaited<ReturnType<typeof openLocalDb>>;
let app: ReturnType<typeof buildApp>;

beforeAll(async () => {
  db = await openLocalDb();
  app = buildApp({ prisma: db.prisma, password: null, fetchCaption, extract });
}, 60_000);

afterAll(async () => {
  await app.close();
  await db.close();
});

beforeEach(async () => {
  await db.prisma.recipe.deleteMany();
  await db.prisma.tag.deleteMany();
  fetchCaption.mockReset().mockResolvedValue(TEXT);
  extract.mockReset().mockResolvedValue(content);
});

async function call(
  method: "GET" | "POST" | "PUT" | "DELETE",
  url: string,
  payload?: object,
) {
  const res = await app.inject({
    method,
    url: `/api${url}`,
    ...(payload && { payload }),
  });
  return { status: res.statusCode, body: res.body ? res.json() : null };
}

async function readRecipe() {
  const { body } = await call("POST", "/recipes", { url: IG });
  return (await call("POST", `/recipes/${body.id}/read`)).body;
}

test("link z Instagrama: zapis, odczyt, poprawka i zatwierdzenie", async () => {
  const created = await call("POST", "/recipes", { url: `${IG}?igsh=x` });
  expect(created.status).toBe(201);
  expect(created.body).toMatchObject({
    status: "reading",
    sourceUrl: IG,
    sourceType: "instagram",
  });
  const path = `/recipes/${created.body.id}`;

  const read = await call("POST", `${path}/read`);
  expect(read.body).toMatchObject({
    status: "review",
    title: "Sernik",
    rawText: TEXT,
    sourceUrl: IG,
    steps: ["Wymieszaj", "Piecz"],
  });

  const saved = await call("PUT", path, {
    ...content,
    title: "Sernik babci",
    notes: "Mniej cukru",
    ingredients: [ing("mascarpone"), ing("jajka")],
    tags: ["#Sernik", "na święta"],
  });
  expect(saved.status).toBe(200);

  const { body } = await call("GET", path);
  expect(body).toMatchObject({
    status: "ready",
    title: "Sernik babci",
    notes: "Mniej cukru",
    sourceUrl: IG,
    rawText: TEXT,
  });
  expect(body.ingredients.map((i: { name: string }) => i.name)).toEqual([
    "mascarpone",
    "jajka",
  ]);
  expect(body.tags.map((t: { name: string }) => t.name).sort()).toEqual([
    "na święta",
    "sernik",
  ]);
});

test("nieudany import zostawia link i pozwala wkleić opis", async () => {
  fetchCaption.mockRejectedValue(new ReadError("Post jest prywatny."));
  const failed = await readRecipe();
  expect(failed).toMatchObject({
    status: "failed",
    readError: "Post jest prywatny.",
    sourceUrl: IG,
  });

  const retried = await call("POST", `/recipes/${failed.id}/read`, {
    text: "Wklejony opis sernika",
  });
  expect(retried.body).toMatchObject({
    status: "review",
    readError: null,
    rawText: "Wklejony opis sernika",
    sourceUrl: IG,
  });
});

test("nieudana ekstrakcja zachowuje pobrany opis i nie pobiera go drugi raz", async () => {
  extract.mockRejectedValueOnce(new Error("tajny szczegół"));
  const failed = await readRecipe();
  expect(failed).toMatchObject({ status: "failed", rawText: TEXT });
  expect(failed.readError).not.toContain("tajny");

  const retried = await call("POST", `/recipes/${failed.id}/read`);
  expect(retried.body.status).toBe("review");
  expect(fetchCaption).toHaveBeenCalledTimes(1);
});

test("link do bloga zapisuje się i prosi o wklejenie tekstu", async () => {
  const { body } = await call("POST", "/recipes", {
    url: "https://blog.pl/sernik?utm_source=ig&id=5#komentarze",
  });
  expect(body).toMatchObject({
    sourceUrl: "https://blog.pl/sernik?id=5",
    sourceType: "website",
  });
  const read = await call("POST", `/recipes/${body.id}/read`);
  expect(read.body.status).toBe("failed");
  expect(fetchCaption).not.toHaveBeenCalled();
});

test("ten sam post zapisany inaczej nie tworzy duplikatu", async () => {
  const first = await call("POST", "/recipes", { url: IG });
  const second = await call("POST", "/recipes", {
    url: "https://instagram.com/reel/ABC123?igsh=y",
  });
  expect(second.status).toBe(200);
  expect(second.body.id).toBe(first.body.id);
});

test("usunięcie przenosi do kosza, skąd można przywrócić", async () => {
  const { id } = await readRecipe();
  expect((await call("DELETE", `/recipes/${id}`)).status).toBe(204);
  expect((await call("GET", "/recipes")).body).toEqual([]);
  expect((await call("GET", "/tags")).body).toEqual([]);
  expect((await call("GET", "/recipes?trash=1")).body).toHaveLength(1);

  await call("POST", `/recipes/${id}/restore`);
  const { body } = await call("GET", "/recipes");
  expect(body).toHaveLength(1);
  expect(body[0].ingredients).toEqual([
    { name: "herbatniki" },
    { name: "mascarpone" },
  ]);
});

test("sprawdzonego przepisu nie da się nadpisać ponownym odczytem", async () => {
  const { id } = await readRecipe();
  await call("PUT", `/recipes/${id}`, { ...content, title: "Mój sernik" });
  expect((await call("POST", `/recipes/${id}/read`)).status).toBe(409);
  expect((await call("GET", `/recipes/${id}`)).body.title).toBe("Mój sernik");
});

test("spóźniony odczyt nie nadpisuje poprawionego przepisu", async () => {
  const { body } = await call("POST", "/recipes", { url: IG });
  let finish!: (c: RecipeContent) => void;
  extract.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
  const slow = call("POST", `/recipes/${body.id}/read`);
  await vi.waitFor(() => expect(extract).toHaveBeenCalled());

  await call("PUT", `/recipes/${body.id}`, { ...content, title: "Mój" });
  finish(content);
  expect((await slow).body).toMatchObject({ status: "ready", title: "Mój" });
});

test("Claude dostaje listę używanych tagów", async () => {
  await readRecipe();
  const { body } = await call("POST", "/recipes", { text: TEXT });
  await call("POST", `/recipes/${body.id}/read`);
  expect(extract).toHaveBeenLastCalledWith(TEXT, ["mascarpone", "sernik"]);
});

test.each([
  ["pusty zapis", "POST", "/recipes", {}, 400],
  ["zły link", "POST", "/recipes", { url: "javascript:alert(1)" }, 400],
  ["zły numer", "GET", "/recipes/abc", undefined, 400],
  ["brak przepisu", "GET", "/recipes/999999", undefined, 404],
] as const)("%s zwraca błąd", async (_name, method, url, payload, status) => {
  const res = await call(method, url, payload);
  expect(res.status).toBe(status);
  expect(res.body.message).toBeTruthy();
});

test("zapis bez tytułu podaje powód po polsku", async () => {
  const { id } = await readRecipe();
  const res = await call("PUT", `/recipes/${id}`, { ...content, title: " " });
  expect(res).toMatchObject({
    status: 400,
    body: { message: "Tytuł jest wymagany." },
  });
});
