import { unzip, Unzipped, zip } from "fflate";
import { ExtractedZip, ZipItem, Zipper } from "../typings/zip";

type EmptyObject = { [key: string]: never };

class FFlateZipper implements Zipper {
  // Using a flat instead of nested object structure to prevent prototype pollution
  private data: { [path: string]: Uint8Array | EmptyObject } = {};
  private _cancel: (() => void) | undefined;

  addFolder(path: string[]): void {
    this.data[path.join("/")] = {};
  }

  addFile(parent: string[], name: string, content: Uint8Array): void {
    let parentPath = parent.length ? parent.join("/") + "/" : "";
    this.data[parentPath + name] = content;
  }

  createZip(): Promise<Uint8Array> {
    return new Promise((resolve, reject) => {
      const terminate = zip(this.data, { consume: true }, (err, data) => {
        this._cancel = undefined;
        if (err) {
          reject(err);
        } else {
          resolve(data);
        }
      });
      this._cancel = () => {
        terminate();
        reject(new Error("Cancelled zip creation."));
      };
    });
  }

  cancel(): void {
    this._cancel?.();
  }
}

// factory function to hide which zip library we used for the library
export const createZipper: () => Zipper = () => new FFlateZipper();

class FFlateExtractedZip implements ExtractedZip {
  private _items: ZipItem[] = [];
  private data: Unzipped;

  constructor(data: Unzipped) {
    this.data = data;
    for (const key of Object.keys(data)) {
      const path = key.split("/").filter((s) => s !== "");
      if (key.endsWith("/")) {
        this._items.push({ type: "container", path });
      } else {
        this._items.push({
          type: "file",
          parent: path.slice(0, -1),
          name: path[path.length - 1],
        });
      }
    }
  }

  items(): readonly ZipItem[] {
    return this._items;
  }

  file(parent: string[], name: string): Uint8Array {
    let path = parent.join("/") + "/" + name;
    if (path.startsWith("/")) {
      path = path.slice(1);
    }

    if (!(path in this.data)) {
      throw new Error(`Could not find extracted file ${path}.`);
    }
    return this.data[path];
  }
}

export const extractZip: (zip: Uint8Array) => Promise<ExtractedZip> = async (
  zip,
) => {
  return new Promise((resolve, reject) => {
    unzip(zip, {}, (err, data) => {
      if (err) {
        reject(err);
      } else {
        resolve(new FFlateExtractedZip(data));
      }
    });
  });
};
