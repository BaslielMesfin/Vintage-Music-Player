/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

declare module 'jsmediatags/dist/jsmediatags.min.js' {
  type Picture = { format: string; data: number[] }
  type Tags = { title?: string; artist?: string; album?: string; year?: string; picture?: Picture }
  export function read(file: File, options: { onSuccess: (result: { tags: Tags }) => void; onError: () => void }): void
}
