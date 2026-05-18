// Ambient module declarations for packages installed as runtime dependencies
// but whose @types packages cannot be symlinked into the root-owned node_modules.
// These stubs satisfy `tsc --noEmit`; actual types ship with the packages at runtime.

declare module 'cookie-parser' {
  import type { RequestHandler } from 'express';
  function cookieParser(
    secret?: string | string[],
    options?: { decode?: (val: string) => string },
  ): RequestHandler;
  export = cookieParser;
}

declare module 'multer' {
  import type { RequestHandler } from 'express';
  interface StorageEngine {}
  interface Options {
    storage?: StorageEngine;
    dest?: string;
    limits?: {
      fieldNameSize?: number;
      fieldSize?: number;
      fields?: number;
      fileSize?: number;
      files?: number;
      parts?: number;
      headerPairs?: number;
    };
    preservePath?: boolean;
    fileFilter?(
      req: import('express').Request,
      file: { fieldname: string; originalname: string; encoding: string; mimetype: string },
      callback: (error: Error | null, acceptFile: boolean) => void,
    ): void;
  }
  interface Multer {
    (options?: Options): { single(fieldname: string): RequestHandler };
    single(fieldname: string): RequestHandler;
    memoryStorage(): StorageEngine;
    diskStorage(options: { destination?: string | ((req: any, file: any, cb: any) => void); filename?: (req: any, file: any, cb: any) => void }): StorageEngine;
  }
  const multer: Multer;
  export = multer;
}

declare module 'minio' {
  interface ClientOptions {
    endPoint: string;
    port?: number;
    useSSL?: boolean;
    accessKey: string;
    secretKey: string;
    region?: string;
    transport?: unknown;
    sessionToken?: string;
    partSize?: number;
  }
  class Client {
    constructor(options: ClientOptions);
    bucketExists(bucketName: string): Promise<boolean>;
    makeBucket(bucketName: string, region?: string): Promise<void>;
    setBucketPolicy(bucketName: string, policy: string): Promise<void>;
    putObject(bucketName: string, objectName: string, stream: Buffer | NodeJS.ReadableStream, size?: number, metaData?: Record<string, string>): Promise<unknown>;
    getObject(bucketName: string, objectName: string): Promise<NodeJS.ReadableStream>;
    removeObject(bucketName: string, objectName: string): Promise<void>;
    presignedGetObject(bucketName: string, objectName: string, expiry?: number): Promise<string>;
  }
  export { Client };
}

declare module 'web-push' {
  interface PushSubscription {
    endpoint: string;
    keys: { p256dh: string; auth: string };
  }
  interface SendResult {
    statusCode: number;
    body: string;
    headers: Record<string, string>;
  }
  function setVapidDetails(subject: string, publicKey: string, privateKey: string): void;
  function sendNotification(
    subscription: PushSubscription,
    payload?: string | Buffer,
    options?: Record<string, unknown>,
  ): Promise<SendResult>;
  function generateVAPIDKeys(): { publicKey: string; privateKey: string };
  export = web_push;
  const web_push: {
    setVapidDetails: typeof setVapidDetails;
    sendNotification: typeof sendNotification;
    generateVAPIDKeys: typeof generateVAPIDKeys;
  };
}

declare module 'pdfkit' {
  interface PDFDocumentOptions {
    size?: string | [number, number];
    margin?: number;
    margins?: { top: number; bottom: number; left: number; right: number };
    layout?: 'portrait' | 'landscape';
    info?: Record<string, string>;
    autoFirstPage?: boolean;
    compress?: boolean;
    bufferPages?: boolean;
  }
  class PDFDocument {
    constructor(options?: PDFDocumentOptions);
    readonly page: { width: number; height: number };
    y: number;
    pipe(dest: NodeJS.WritableStream): this;
    end(): void;
    addPage(options?: PDFDocumentOptions): this;
    font(name: string): this;
    fontSize(size: number): this;
    text(text: string, options?: Record<string, unknown>): this;
    text(text: string, x: number, y: number, options?: Record<string, unknown>): this;
    moveDown(lines?: number): this;
    moveTo(x: number, y: number): this;
    lineTo(x: number, y: number): this;
    stroke(): this;
    on(event: string, listener: (...args: any[]) => void): this;
  }
  export = PDFDocument;
}
