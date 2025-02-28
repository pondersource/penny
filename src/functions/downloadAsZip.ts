import {
  getContainedResourceUrlAll,
  getLinkedResourceUrlAll,
  getResourceInfo,
  getSolidDataset,
  getSourceUrl,
  isContainer,
  SolidDataset,
  UrlString,
  WithResourceInfo,
} from "@inrupt/solid-client";
import { createZipper } from "../libraries/zip";
import { fetch } from "@inrupt/solid-client-authn-browser";
import { getResourceInfoWithAccessDatasets } from "@inrupt/solid-client/dist/acp/acp";
import { getContainedChildrenUrls } from "./getContainedChildrenUrls";

type DownloadAsZipOptions = {
  onItemDiscovered?: (url: UrlString) => void;
  onItemDiscoveryError?: (url: UrlString, error: unknown) => void;
  onItemDownloaded?: (url: UrlString, stats: { bytes: number }) => void;
  onItemDowlnoadError?: (url: UrlString, error: unknown) => void;
  // can be used to stop the zip download and immediately throw an error instead
  abortSignal?: AbortSignal;
};

export async function downloadAsZip(
  dataset: SolidDataset & WithResourceInfo,
  options: DownloadAsZipOptions,
) {
  const root = getSourceUrl(dataset);
  const zipper = createZipper();

  const allResources: string[] = [];
  await recursiveDiscover(dataset, {
    onDiscovery: (url) => {
      allResources.push(url);
      options.onItemDiscovered?.(url);
    },
    onError: (url, error) => options.onItemDiscoveryError?.(url, error),
    abortSignal: options.abortSignal,
    links: ["acl", "describedby"],
  });

  options.abortSignal?.throwIfAborted();

  await Promise.all(
    allResources.map(async (url) => {
      try {
        const relativePath = url.substring(root.length);
        const segments = relativePath.split("/").filter((s) => s !== "");
        if (relativePath.endsWith("/")) {
          zipper.addFolder(segments);
          options.onItemDownloaded?.(url, { bytes: 0 });
        } else {
          const fileResponse = await fetch(url, {
            signal: options.abortSignal,
          });
          if (fileResponse.status === 404) {
            // do nothing on missing link files; potentially catches other errors by accident
            return;
          } else if (!fileResponse.ok) {
            throw new Error(
              `Could not fetch ${url}: ${await fileResponse.text()}`,
            );
          }
          const content = new Uint8Array(await fileResponse.arrayBuffer());
          zipper.addFile(
            segments.slice(0, -1),
            segments[segments.length - 1],
            content,
          );
          options.onItemDownloaded?.(url, { bytes: content.byteLength });
        }
      } catch (e) {
        options.onItemDowlnoadError?.(url, e);
      }
    }),
  );

  options.abortSignal?.throwIfAborted();

  const promise = zipper.createZip();
  options.abortSignal?.addEventListener?.("abort", () => zipper.cancel());
  return promise;
}

type RecursiveDiscoverOptions = {
  onDiscovery: (url: UrlString) => void;
  onError?: (url: UrlString, error: unknown) => void;
  abortSignal?: AbortSignal;
  links: string[];
};

async function recursiveDiscover(
  dataset: SolidDataset & WithResourceInfo,
  options: RecursiveDiscoverOptions,
) {
  const containedResourceUrls = getContainedChildrenUrls(dataset);
  const fetchOptions = { fetch: createAbortableFetch(options.abortSignal) };

  for (const resourceUrl of containedResourceUrls) {
    try {
      const resourceInfo = await getResourceInfo(resourceUrl, fetchOptions);
      options.onDiscovery(resourceUrl);

      for (const [linkType, values] of Object.entries(
        getLinkedResourceUrlAll(resourceInfo),
      )) {
        if (options.links.includes(linkType)) {
          options.onDiscovery(values[0]);
        }
      }

      if (isContainer(resourceUrl)) {
        const containedDataset = await getSolidDataset(
          resourceUrl,
          fetchOptions,
        );
        await recursiveDiscover(containedDataset, options);
      }
    } catch (e) {
      options.onError?.(resourceUrl, e);
    }
  }
}

// add the abort signal to the solid-client fetch options
const createAbortableFetch: (signal?: AbortSignal) => typeof fetch =
  (signal) => (input, init) =>
    fetch(input, { ...init, signal });
