import { parseString } from 'whatsapp-chat-parser';
import { NativeModules, Platform } from 'react-native';

// Match media attachments across WhatsApp locales
// English: "file attached", Dutch: "bestand bijgevoegd", German: "Datei angehängt",
// Spanish: "archivo adjunto", Portuguese: "arquivo anexado", French: "fichier joint",
// Italian: "file allegato", Turkish: "dosya ekli", Indonesian: "file terlampir"
const MEDIA_REGEX = /^(.+\.(jpg|jpeg|png|gif|webp|opus|ogg|mp3|m4a|aac|mp4|3gp|avi|mov|pdf|docx?|xlsx?|pptx?|txt|zip))\s*\((?:file attached|bestand bijgevoegd|Datei angehängt|archivo adjunto|arquivo anexado|fichier joint|file allegato|dosya ekli|file terlampir)\)\s*$/i;

// Match localized "media omitted" messages so they don't clutter the chat
const MEDIA_OMITTED_REGEX = /^<(?:Media omitted|Media weggelaten|Medien ausgelassen|Multimedia omitido|Mídia oculta|Médias omis|Media omessi)>$/i;

function getDeviceLocale() {
  try {
    if (Platform.OS === 'android') {
      return NativeModules.I18nManager?.localeIdentifier || 'en';
    }
    return NativeModules.SettingsManager?.settings?.AppleLocale ||
           NativeModules.SettingsManager?.settings?.AppleLanguages?.[0] || 'en';
  } catch {
    return 'en';
  }
}

// Locales where day comes before month (most of the world except US)
const MONTH_FIRST_LOCALES = new Set(['en_US', 'en-US']);

function detectDaysFirst() {
  const locale = getDeviceLocale();
  // US uses MM/DD, nearly everyone else uses DD/MM
  return !MONTH_FIRST_LOCALES.has(locale);
}

const MEDIA_TYPE_MAP = {
  jpg: 'image', jpeg: 'image', png: 'image', gif: 'image', webp: 'image',
  opus: 'voice', ogg: 'voice', mp3: 'audio', m4a: 'audio', aac: 'audio',
  mp4: 'video', '3gp': 'video', avi: 'video', mov: 'video',
  pdf: 'document', doc: 'document', docx: 'document',
  xls: 'document', xlsx: 'document', ppt: 'document', pptx: 'document',
  txt: 'document', zip: 'document',
};

// Strip Unicode directional marks (LTR, RTL, etc.) that WhatsApp inserts
function cleanUnicode(str) {
  return str.replace(/[\u200e\u200f\u200b\u200c\u200d\u2066\u2067\u2068\u2069\ufeff]/g, '');
}

export function detectMedia(messageText) {
  const cleaned = cleanUnicode(messageText.trim());

  // Check for localized "media omitted" — no file to attach
  if (MEDIA_OMITTED_REGEX.test(cleaned)) return null;

  const match = cleaned.match(MEDIA_REGEX);
  if (!match) return null;
  const filename = match[1].trim();
  const ext = match[2].toLowerCase();
  return {
    filename,
    mediaType: MEDIA_TYPE_MAP[ext] || 'document',
  };
}

export async function parseChat(rawText) {
  let messages;
  const daysFirst = detectDaysFirst();
  try {
    messages = await parseString(rawText, { daysFirst });
  } catch (err) {
    // Retry with opposite date order assumption
    try {
      messages = await parseString(rawText, { daysFirst: !daysFirst });
    } catch {
      throw new Error('Could not parse this file. Make sure it is a valid WhatsApp chat export.');
    }
  }

  if (!messages || messages.length === 0) {
    return { messages: [], authors: [] };
  }

  // Extract unique authors
  const authorCounts = {};
  for (const msg of messages) {
    if (msg.author) {
      authorCounts[msg.author] = (authorCounts[msg.author] || 0) + 1;
    }
  }
  const authors = Object.entries(authorCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([name]) => name);

  return { messages, authors };
}

export function processMessages(messages, myName, mediaFiles) {
  const referencedMedia = new Set();
  const processed = messages.map(msg => {
    const media = msg.message ? detectMedia(msg.message) : null;
    let mediaPath = null;
    let mediaType = media ? media.mediaType : null;

    if (media) {
      referencedMedia.add(media.filename);
      if (mediaFiles) {
        const found = mediaFiles[media.filename];
        if (found) {
          mediaPath = found;
        }
      }
    }

    return {
      author: msg.author,
      message: msg.message,
      date: msg.date.toISOString(),
      isMe: msg.author === myName,
      isSystem: msg.author === null,
      mediaType,
      mediaPath,
      mediaFilename: media?.filename || null,
    };
  });
  return { processed, referencedMedia };
}
