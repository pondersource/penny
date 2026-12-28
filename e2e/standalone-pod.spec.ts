import { test, expect } from "@playwright/test";

// The published app on a Pod that the test answers for, so without a server.
const pod = "https://pod.test";
const documents: Record<string, string> = {
  "/public/": `
    @prefix ldp: <http://www.w3.org/ns/ldp#>.
    <> a ldp:Container, ldp:BasicContainer; ldp:contains <card>, <books/>.`,
  "/public/card": `
    @prefix foaf: <http://xmlns.com/foaf/0.1/>.
    <#me> a foaf:Person; foaf:name "Alice from the test".`,
};

test.beforeEach(async ({ page }) => {
  await page.route(
    (url) => url.hostname !== "localhost",
    async (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== pod) return route.abort();
      const body = documents[url.pathname];
      const headers = {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Expose-Headers": "*",
        "WAC-Allow": 'user="read",public="read"',
      };
      if (body === undefined) return route.fulfill({ status: 404, headers });
      const container = url.pathname.endsWith("/");
      return route.fulfill({
        contentType: "text/turtle",
        headers: container
          ? {
              ...headers,
              Link: '<http://www.w3.org/ns/ldp#BasicContainer>; rel="type"',
            }
          : headers,
        body,
      });
    },
  );
});

const explore = (path: string) =>
  `/explore/?url=${encodeURIComponent(pod + path)}`;

test("opening a container and a Resource in it", async ({ page }) => {
  await page.goto(explore("/public/"));
  await expect(page.getByRole("link", { name: "/books/" })).toBeVisible();

  await page.getByRole("link", { name: "/card" }).click();
  await expect(page.getByRole("heading", { name: "card#me" })).toBeVisible();
  await expect(
    page.getByRole("listitem").filter({ hasText: "Alice from the test" }),
  ).toBeVisible();
});

test("a Resource that does not exist", async ({ page }) => {
  await page.goto(explore("/public/missing"));
  await expect(page.getByText(/not found|does not exist|404/i).first()).toBeVisible();
});
