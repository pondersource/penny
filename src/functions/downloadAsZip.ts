import {
  FetchError,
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
import { getContainedChildrenUrls } from "./getContainedChildrenUrls";

type DownloadAsZipOptions = {
  onItemDiscovered?: (url: UrlString) => void;
  onItemDiscoveryError?: (url: UrlString, error: unknown) => void;
  onItemDownloaded?: (url: UrlString, stats: { bytes: number }) => void;
  onItemDownloadError?: (url: UrlString, error: unknown) => void;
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
    root: root,
  });

  options.abortSignal?.throwIfAborted();

  const tasks = allResources.map((url) => {
    return async () => {
      try {
        const relativePath = url.substring(root.length);
        const segments = relativePath.split("/").filter((s) => s !== "");
        if (relativePath.endsWith("/")) {
          zipper.addFolder(segments);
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
          const bytes = content.byteLength;
          zipper.addFile(
            segments.slice(0, -1),
            segments[segments.length - 1],
            content,
          );
          options.onItemDownloaded?.(url, { bytes });
        }
      } catch (e) {
        options.onItemDownloadError?.(url, e);
      }
    };
  });
  // Download at most 5 files at the same time
  // to (1) not overload the pod with hundreds simultaneous requests
  // and (2) reduce memory usage
  await executeTasksConcurrently(tasks, 5);

  options.abortSignal?.throwIfAborted();

  const promise = zipper.createZip();
  options.abortSignal?.addEventListener?.("abort", () => zipper.cancel());
  return promise;
}

type RecursiveDiscoverOptions = {
  onDiscovery: (url: UrlString) => void;
  onError?: (url: UrlString, error: FetchError | unknown) => void;
  abortSignal?: AbortSignal;
  root: UrlString;
};

async function recursiveDiscover(
  dataset: SolidDataset & WithResourceInfo,
  options: RecursiveDiscoverOptions,
) {
  const containedResourceUrls = getContainedChildrenUrls(dataset);
  const abortableFetch = createAbortableFetch(options.abortSignal);
  const fetchOptions = { fetch: abortableFetch };

  for (const resourceUrl of containedResourceUrls) {
    try {
      const resourceInfo = await getResourceInfo(resourceUrl, fetchOptions);
      options.onDiscovery(resourceUrl);

      for (const [linkType, targets] of Object.entries(
        getLinkedResourceUrlAll(resourceInfo),
      )) {
        const containedLinkedResourceUrls = targets.filter((target) =>
          target.startsWith(options.root),
        );
        for (const linkedResourceUrl of containedLinkedResourceUrls) {
          if (linkType === "acl") {
            // Under WAC, a Resource can point to ACL files that do not exist
            const aclResponse = await abortableFetch(linkedResourceUrl, {
              method: "HEAD",
            });
            if (aclResponse.status === 404) {
              continue;
            }
          }
          options.onDiscovery(linkedResourceUrl);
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

type Task<T> = () => Promise<T>;

/**
 * Execute a limited amount of tasks concurrently
 * @param tasks The tasks to execute
 * @param size The number of tasks to execute concurrently
 */
const executeTasksConcurrently = async <T>(
  tasks: Task<T>[],
  maxConcurrentTasks: number,
) => {
  const queue = [...tasks];
  const getNextTask = () => queue.shift();

  const executors = Array.from({ length: maxConcurrentTasks }, () =>
    executor(getNextTask),
  );
  await Promise.all(executors);
};

// Execute tasks until getTask returns undefined
const executor = async <T>(getTask: () => Task<T> | undefined) => {
  let task = getTask();
  while (task) {
    await task();
    task = getTask();
  }
};
