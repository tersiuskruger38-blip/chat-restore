import { requireNativeModule } from 'expo-modules-core';
import { EventEmitter, type EventSubscription } from 'expo-modules-core';

interface ZipEntry {
  name: string;
  size: number;
  compressedSize: number;
  isDirectory: boolean;
}

interface ZipProgressEvent {
  completed: number;
  total: number;
  currentFile: string;
}

const ZipExtractor = requireNativeModule('ZipExtractor');
const emitter = new EventEmitter(ZipExtractor);

export function listEntries(zipPath: string): Promise<ZipEntry[]> {
  return ZipExtractor.listEntries(zipPath);
}

export function extractEntry(zipPath: string, entryName: string, destPath: string): Promise<string> {
  return ZipExtractor.extractEntry(zipPath, entryName, destPath);
}

export function extractEntries(zipPath: string, entries: string[], destDir: string): Promise<Record<string, string>> {
  return ZipExtractor.extractEntries(zipPath, entries, destDir);
}

export function addProgressListener(listener: (event: ZipProgressEvent) => void): EventSubscription {
  return emitter.addListener('onZipProgress', listener);
}
