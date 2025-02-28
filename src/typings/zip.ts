// An interface for a zipping library

export type ZipItem =
  | {
      readonly type: "file";
      readonly parent: string[];
      readonly name: string;
    }
  | {
      readonly type: "container";
      readonly path: string[];
    };

export type ExtractedZip = {
  items(): readonly ZipItem[];
  file(parent: string[], name: string): Uint8Array;
};

export type Zipper = {
  /**
   * Add a folder to the zip.
   * @param path e.g. ['some', 'test'] for /some/test/
   */
  addFolder(path: string[]): void;

  /**
   * Add a file to the zip.
   * @param parent already existing containing folder, e.g. ['some', 'test'] to add the file under /some/test/
   * @param name
   * @param content file content. This array should only be accessed by the zipper.
   */
  addFile(parent: string[], name: string, content: Uint8Array): void;

  /**
   * Create a zip of all added files and folders.
   * Only use once.
   */
  createZip(): Promise<Uint8Array>;

  /**
   * Cancel zip creation. Rejects the createZip promise if in process. Does nothing if currently not creating a zip.
   */
  cancel(): void;
};
