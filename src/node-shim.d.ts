declare module 'node:fs/promises' {
  export interface DirentLike {
    name: string;
    isDirectory(): boolean;
  }
  export function readFile(path: URL | string, encoding: string): Promise<string>;
  export function readdir(path: URL | string, options: { withFileTypes: true }): Promise<DirentLike[]>;
  export function readdir(path: URL | string): Promise<string[]>;
  const api: {
    readFile: typeof readFile;
    readdir: typeof readdir;
  };
  export default api;
}

declare module 'node:path' {
  export function resolve(...paths: string[]): string;
  export function join(...paths: string[]): string;
  const api: {
    resolve: typeof resolve;
    join: typeof join;
  };
  export default api;
}
