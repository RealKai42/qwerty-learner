/** The parts of the File System Access API that the site uses. TypeScript 4 does not know them. */
type FolderPermission = 'granted' | 'denied' | 'prompt'

interface FileSystemHandle {
  queryPermission(options: { mode: 'read' | 'readwrite' }): Promise<FolderPermission>
  requestPermission(options: { mode: 'read' | 'readwrite' }): Promise<FolderPermission>
}

interface FileSystemWritableFileStream extends WritableStream {
  write(data: Blob | string): Promise<void>
  close(): Promise<void>
}

interface FileSystemFileHandle {
  createWritable(): Promise<FileSystemWritableFileStream>
}

interface FileSystemDirectoryHandle {
  values(): AsyncIterableIterator<FileSystemFileHandle | FileSystemDirectoryHandle>
}

interface Window {
  showDirectoryPicker?(options?: { id?: string; mode?: 'read' | 'readwrite'; startIn?: string }): Promise<FileSystemDirectoryHandle>
}

declare class CompressionStream {
  constructor(format: 'gzip')
  readonly readable: ReadableStream<Uint8Array>
  readonly writable: WritableStream<Uint8Array>
}
