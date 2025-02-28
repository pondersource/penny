import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { strToU8, unzip } from "fflate";

test("zip a container", async ({ page }) => {
  await page.goto("/zippy/");

  const downloadPromise = page.waitForEvent("download");
  await page.getByText("Download as Zip").click();
  const download = await downloadPromise;

  expect(download.suggestedFilename()).toBe("zippy.zip");

  // get content of downloaded file
  const zipPath = path.join(
    "e2e",
    "test-artifacts",
    download.suggestedFilename(),
  );
  await download.saveAs(zipPath);
  const file = await readFile(zipPath);

  // verify that the zip contains the files from the zippy/ container
  await new Promise((resolve, reject) => {
    try {
      // @ts-expect-error
      unzip(file, {}, (err, data) => {
        expect(err).toBeNull();
        const expectedPaths = [
          "root.txt",
          "root.txt.meta",
          "foo/",
          "foo/.meta",
          "foo/book.ttl",
          "foo/book.ttl.meta",
        ];
        const actualPaths = Object.keys(data);
        expect(actualPaths).toEqual(expect.arrayContaining(expectedPaths));
        expect(expectedPaths).toEqual(expect.arrayContaining(actualPaths));
        expect(data["root.txt"]).toEqual(strToU8("Hello from the root!"));
        expect(data["foo/book.ttl"]).toEqual(
          strToU8(
            "<http://example.org/books/Huckleberry_Finn> <http://example.org/relation/author> <http://example.org/person/Mark_Twain> .",
          ),
        );

        resolve(null);
      });
    } catch (e) {
      reject(e);
    }
  });
});
