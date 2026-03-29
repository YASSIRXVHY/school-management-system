declare module "pdfkit" {
  import type { Readable } from "node:stream";

  interface PDFDocumentOptions {
    margin?: number;
    size?: string | [number, number];
  }

  class PDFDocument extends Readable {
    constructor(opts?: PDFDocumentOptions);
    fontSize(size: number): this;
    text(text: string, options?: { align?: string }): this;
    moveDown(lines?: number): this;
    end(): void;
    pipe(dest: NodeJS.WritableStream): NodeJS.WritableStream;
  }

  export default PDFDocument;
}
