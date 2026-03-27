import { parseString } from 'whatsapp-chat-parser';

const MEDIA_REGEX = /^(.+\.(jpg|jpeg|png|gif|webp|opus|ogg|mp3|m4a|aac|mp4|3gp|avi|mov|pdf|docx?|xlsx?|pptx?|txt|zip))\s*\(file attached\)\s*$/i;

const MEDIA_TYPE_MAP = {
  jpg: 'image', jpeg: 'image', png: 'image', gif: 'image', webp: 'image',
  opus: 'voice', ogg: 'voice', mp3: 'audio', m4a: 'audio', aac: 'audio',
  mp4: 'video', '3gp': 'video', avi: 'video', mov: 'video',
  pdf: 'document', doc: 'document', docx: 'document',
  xls: 'document', xlsx: 'document', ppt: 'document', pptx: 'document',
  txt: 'document', zip: 'document',
};

export function detectMedia(messageText) {
  const match = messageText.match(MEDIA_REGEX);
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
  try {
    messages = await parseString(rawText);
  } catch (err) {
    throw new Error('Could not parse this file. Make sure it is a valid WhatsApp chat export.');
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
  return messages.map(msg => {
    const media = msg.message ? detectMedia(msg.message) : null;
    let mediaPath = null;
    let mediaType = null;

    if (media && mediaFiles) {
      const found = mediaFiles[media.filename];
      if (found) {
        mediaPath = found;
        mediaType = media.mediaType;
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
    };
  });
}
