import { FormEventHandler, useState } from "react";
import Modal from "react-modal";
import { MdClose } from "react-icons/md";
import { Button } from "../ui/forms";
import { useL10n } from "../../hooks/l10n";

interface Props {
  isOpen: boolean;
  done: boolean;
  onCancel: () => void;
  containerName: string;
  discoveredItems: number;
  downloadedItems: number;
  downloadedBytes: number;
  failedDownloads: { name: string; reason: string }[];
}

// Display zip download state and allow cancelling
export const ZipDownloadModal = (props: Props) => {
  const l10n = useL10n();

  return (
    <Modal
      isOpen={props.isOpen}
      onRequestClose={props.onCancel}
      contentLabel={l10n.getString("container-download-zip-modal-heading", {
        containerName: props.containerName,
      })}
      overlayClassName={{
        base: "transition-opacity duration-150 motion-safe:opacity-0 bg-opacity-90 bg-gray-900 p-5 md:py-20 md:px-40 lg:px-60 xl:px-96 fixed top-0 left-0 right-0 bottom-0 overscroll-contain",
        afterOpen: "motion-safe:opacity-100",
        beforeClose: "",
      }}
      className={{
        base: "mx-auto rounded bg-white p-5 shadow-lg transition-opacity duration-150 motion-safe:opacity-0 md:p-10",
        afterOpen: "motion-safe:opacity-100",
        beforeClose: "",
      }}
    >
      <div className="-mr-4 -mt-4 flex flex-row-reverse md:-mr-8 md:-mt-8">
        <button onClick={props.onCancel}>
          <MdClose
            aria-label={l10n.getString("container-download-zip-modal-close")}
          />
        </button>
      </div>
      <h2 className="pb-2 text-2xl">
        {l10n.getString("container-download-zip-modal-heading", {
          containerName: props.containerName,
        })}
      </h2>
      <p>
        {l10n.getString("container-download-zip-modal-discovered")}:{" "}
        {props.discoveredItems}
      </p>
      {props.downloadedItems > 0 && (
        <p>
          {l10n.getString("container-download-zip-modal-downloaded")}:{" "}
          {props.downloadedItems} ({formatBytes(props.downloadedBytes)})
        </p>
      )}

      {props.failedDownloads.length > 0 && (
        <>
          <h3 className="py-2 text-xl text-red-700">
            {l10n.getString("container-download-zip-modal-excluded")} (
            {props.failedDownloads.length})
          </h3>

          <ul className="max-h-48 list-disc overflow-y-scroll pl-4">
            {props.failedDownloads.map(({ name, reason }) => (
              <li key={name}>
                {name}: {reason}
              </li>
            ))}
          </ul>
        </>
      )}
      <div className="py-5">
        <Button
          value={l10n.getString(
            props.done
              ? "container-download-zip-modal-close"
              : "container-download-zip-modal-cancel",
          )}
          className="float-right p-2"
          onClick={props.onCancel}
        />
      </div>
    </Modal>
  );
};

const formatBytes = (bytes: number) => {
  const units = ["bytes", "KB", "MB", "GB"];
  let unitIndex = 0;
  while (bytes >= 1000 && unitIndex < units.length - 1) {
    bytes /= 1000;
    unitIndex += 1;
  }
  return `${bytes.toFixed(1)} ${units[unitIndex]}`;
};
