import { afterAll, afterEach, beforeAll, expect, test, vi } from "vitest";
import { buildApp } from "../src/app.js";
import { openLocalDb } from "../src/localDb.js";

const PASSWORD = "sernik-z-mascarpone";
type App = ReturnType<typeof buildApp>;

let db: Awaited<ReturnType<typeof openLocalDb>>;
const apps: App[] = [];

function start(password: string | null): App {
  const app = buildApp({
    prisma: db.prisma,
    password,
    fetchCaption: vi.fn(),
    extract: vi.fn(),
  });
  apps.push(app);
  return app;
}

const login = (app: App, password: string) =>
  app.inject({ method: "POST", url: "/api/login", payload: { password } });

async function recipesStatus(app: App, cookie?: string) {
  const res = await app.inject({
    url: "/api/recipes",
    ...(cookie && { headers: { cookie } }),
  });
  return res.statusCode;
}

async function sessionCookie(app: App) {
  const res = await login(app, PASSWORD);
  expect(res.statusCode).toBe(204);
  return String(res.headers["set-cookie"]).split(";")[0]!;
}

beforeAll(async () => {
  db = await openLocalDb();
}, 60_000);

afterEach(() => {
  vi.useRealTimers();
});

afterAll(async () => {
  await Promise.all(apps.map((app) => app.close()));
  await db.close();
});

test.each([
  ["GET", "/recipes"],
  ["POST", "/recipes"],
  ["GET", "/recipes/1"],
  ["PUT", "/recipes/1"],
  ["DELETE", "/recipes/1"],
  ["POST", "/recipes/1/read"],
  ["POST", "/recipes/1/restore"],
  ["GET", "/tags"],
] as const)("bez logowania %s %s jest zamknięte", async (method, url) => {
  const res = await start(PASSWORD).inject({ method, url: `/api${url}` });
  expect(res.statusCode).toBe(401);
});

test("poprawne hasło otwiera dostęp", async () => {
  const app = start(PASSWORD);
  const cookie = await sessionCookie(app);
  expect(await recipesStatus(app, `inne=1; ${cookie}`)).toBe(200);
});

test("złe hasło nie daje ciasteczka", async () => {
  const res = await login(start(PASSWORD), "sernik-z-rodzynkami");
  expect(res.statusCode).toBe(401);
  expect(res.headers["set-cookie"]).toBeUndefined();
});

test("przedłużona ręcznie sesja jest odrzucana", async () => {
  const app = start(PASSWORD);
  const cookie = await sessionCookie(app);
  const forged = cookie.replace(/=\d+/, `=${Date.now() * 2}`);
  expect(await recipesStatus(app, forged)).toBe(401);
});

test("sesja wygasa po roku", async () => {
  const app = start(PASSWORD);
  const cookie = await sessionCookie(app);
  vi.useFakeTimers({
    toFake: ["Date"],
    now: Date.now() + 366 * 24 * 60 * 60 * 1000,
  });
  expect(await recipesStatus(app, cookie)).toBe(401);
});

test("zmiana hasła wylogowuje", async () => {
  const cookie = await sessionCookie(start(PASSWORD));
  expect(await recipesStatus(start("zupełnie-inne-hasło"), cookie)).toBe(401);
});

test("za krótkie hasło zatrzymuje start", () => {
  expect(() => start("sernik")).toThrow("APP_PASSWORD");
});

test("bez ustawionego hasła lokalna aplikacja jest otwarta", async () => {
  expect(await recipesStatus(start(null))).toBe(200);
});
