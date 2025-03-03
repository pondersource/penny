import { FC, useEffect, useState } from "react";
import { MdDownload } from "react-icons/md";
import { getSourceUrl, UrlString } from "@inrupt/solid-client";
import { LoadedCachedDataset } from "../../hooks/dataset";
import { useL10n } from "../../hooks/l10n";
import { ClientLocalized } from "../ClientLocalized";
import { downloadAsZip } from "../../functions/downloadAsZip";
import { ZipDownloadModal } from "./ZipDownloadModal";
import { toast } from "react-toastify";

interface Props {
  container: LoadedCachedDataset;
}

/** Button to download the container as a zip file.
 * This component calls the downloadAsZip function and
 * displays the current state via the ZipDownloadModal.
 */
export const ZipRetriever: FC<Props> = (props) => {
  const l10n = useL10n();
  const [inProgress, setInProgress] = useState(false);
  const [discoveredItems, setDiscoveredItems] = useState<number>(0);
  const [downloadedItems, setDownloadedItems] = useState<number>(0);
  const [downloadedBytes, setDownloadedBytes] = useState<number>(0);
  const [failedDownloads, setFailedDownloads] = useState<
    { name: string; reason: string }[]
  >([]);
  const [cancelDownload, setCancelDownload] = useState<null | (() => void)>(
    null,
  );

  const container = getSourceUrl(props.container.data);
  const containerName = container.split("/").slice(-2)[0];

  const modalIsOpen = inProgress || failedDownloads.length > 0;

  const download = async () => {
    setInProgress(true);

    // allow user cancellation
    const abortController = new AbortController();
    const abortSignal = abortController.signal;
    setCancelDownload(
      (_prev) => () => abortController.abort("Zipping has been cancelled."),
    );

    try {
      const zip = await downloadAsZip(props.container.data, {
        onItemDiscovered: () => setDiscoveredItems((prev) => prev + 1),
        onItemDownloaded: (_, { bytes }) => {
          setDownloadedItems((prev) => prev + 1);
          setDownloadedBytes((prev) => prev + bytes);
        },
        onItemDiscoveryError: (url, error) =>
          setFailedDownloads((prev) => [
            ...prev,
            {
              name: url,
              reason: error instanceof Error ? error.message : String(error),
            },
          ]),
        onItemDowlnoadError: (url, error) =>
          setFailedDownloads((prev) => [
            ...prev,
            {
              name: url,
              reason: error instanceof Error ? error.message : String(error),
            },
          ]),
        abortSignal,
      });

      downloadBlob(zip, containerName + ".zip", "application/zip");

      toast(
        l10n.getString("container-download-zip-toast-success", {
          containerName,
        }),
        { type: "info" },
      );
      setInProgress(false);
    } catch (err) {
      console.error("Zipping stopped", err);
      if (abortSignal.aborted) {
        reset();
      } else {
        toast(
          l10n.getString("container-download-zip-toast-error", {
            containerName,
          }),
          { type: "error" },
        );
      }
    }
  };

  useEffect(() => {
    if (!inProgress && !failedDownloads.length) {
      reset();
    }
  }, [inProgress]);

  const reset = () => {
    setInProgress(false);
    setDiscoveredItems(0);
    setDownloadedItems(0);
    setDownloadedBytes(0);
    setFailedDownloads([]);
    setCancelDownload(null);
  };
  const cancel = () => {
    cancelDownload?.();
    reset();
  };

  return (
    <>
      <div className="grid gap-5 sm:grid-cols-2">
        <button
          className="flex items-center space-x-2 rounded border-4 border-dashed border-gray-200 p-5 text-gray-500 hover:border-gray-900 hover:bg-gray-100 hover:text-gray-900 focus:border-gray-900 focus:text-gray-900 focus:outline-none"
          onClick={(e) => {
            e.preventDefault();
            download();
          }}
        >
          <MdDownload aria-hidden="true" className="text-3xl" />
          <ClientLocalized id="container-download-zip">
            <span>Download as Zip</span>
          </ClientLocalized>
        </button>
      </div>
      <ZipDownloadModal
        isOpen={modalIsOpen}
        done={!inProgress}
        onCancel={cancel}
        containerName={containerName}
        discoveredItems={discoveredItems}
        downloadedItems={downloadedItems}
        downloadedBytes={downloadedBytes}
        failedDownloads={failedDownloads}
      />
    </>
  );
};

const downloadBlob = (data: Uint8Array, fileName: string, type: string) => {
  const url = window.URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement("a");
  a.style.display = "none";
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
};
