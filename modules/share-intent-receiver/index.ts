import { requireNativeModule, EventEmitter, type EventSubscription } from 'expo-modules-core';

interface SharedFile {
  uri: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
}

const ShareIntentReceiver = requireNativeModule('ShareIntentReceiver');
const emitter = new EventEmitter(ShareIntentReceiver);

export async function getSharedFile(): Promise<SharedFile | null> {
  return ShareIntentReceiver.getSharedFile();
}

export function clearIntent(): void {
  ShareIntentReceiver.clearIntent();
}

export function addShareIntentListener(
  callback: (file: SharedFile) => void
): EventSubscription {
  return emitter.addListener('onShareIntent', callback);
}
