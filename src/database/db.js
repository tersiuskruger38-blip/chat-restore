import * as SQLite from 'expo-sqlite';

const SCHEMA_VERSION = 2;

let db = null;
let dbPromise = null;

export async function getDatabase() {
  if (db) return db;
  if (!dbPromise) {
    dbPromise = (async () => {
      const d = await SQLite.openDatabaseAsync('chatrestore.db');

      // Performance PRAGMAs
      await d.execAsync(`
        PRAGMA journal_mode = WAL;
        PRAGMA foreign_keys = ON;
        PRAGMA synchronous = NORMAL;
        PRAGMA cache_size = -8000;
        PRAGMA temp_store = MEMORY;
      `);

      // Create tables if they don't exist
      await d.execAsync(`
        CREATE TABLE IF NOT EXISTS chats (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          filename TEXT NOT NULL,
          contact_name TEXT NOT NULL,
          my_name TEXT NOT NULL,
          message_count INTEGER DEFAULT 0,
          last_message_text TEXT,
          last_message_date TEXT,
          imported_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS messages (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          chat_id INTEGER NOT NULL,
          author TEXT,
          message TEXT NOT NULL,
          date TEXT NOT NULL,
          is_me INTEGER NOT NULL DEFAULT 0,
          is_system INTEGER NOT NULL DEFAULT 0,
          media_type TEXT,
          media_path TEXT,
          FOREIGN KEY (chat_id) REFERENCES chats(id) ON DELETE CASCADE
        );

        CREATE INDEX IF NOT EXISTS idx_messages_chat_id ON messages(chat_id);
        CREATE INDEX IF NOT EXISTS idx_messages_date ON messages(date);
        CREATE INDEX IF NOT EXISTS idx_messages_chat_system ON messages(chat_id, is_system);
      `);

      // Schema migration
      const versionRow = await d.getFirstAsync('PRAGMA user_version');
      const currentVersion = versionRow?.user_version ?? 0;

      if (currentVersion < SCHEMA_VERSION) {
        await d.execAsync(`
          CREATE UNIQUE INDEX IF NOT EXISTS idx_chats_filename ON chats(filename);
          CREATE INDEX IF NOT EXISTS idx_messages_chat_date ON messages(chat_id, date);
          PRAGMA user_version = ${SCHEMA_VERSION};
        `);
      }

      db = d;
      return d;
    })();
  }
  return dbPromise;
}

/**
 * Atomic chat import — dedup check, insert chat + messages + summary in one transaction.
 * Throws if a chat with the same filename already exists.
 */
export async function importChat(filename, contactName, myName, messages) {
  const database = await getDatabase();

  // Check for duplicate before starting heavy work
  const existing = await database.getFirstAsync(
    'SELECT id FROM chats WHERE filename = ?',
    [filename]
  );
  if (existing) {
    throw new Error('DUPLICATE_IMPORT');
  }

  let chatId;

  await database.withTransactionAsync(async () => {
    // Insert chat row
    const chatResult = await database.runAsync(
      'INSERT INTO chats (filename, contact_name, my_name) VALUES (?, ?, ?)',
      [filename, contactName, myName]
    );
    chatId = chatResult.lastInsertRowId;

    // Bulk insert messages using prepared statement for performance
    const stmt = await database.prepareAsync(
      'INSERT INTO messages (chat_id, author, message, date, is_me, is_system, media_type, media_path) VALUES ($chatId, $author, $message, $date, $isMe, $isSystem, $mediaType, $mediaPath)'
    );
    try {
      for (const m of messages) {
        await stmt.executeAsync({
          $chatId: chatId,
          $author: m.author,
          $message: m.message,
          $date: m.date,
          $isMe: m.isMe ? 1 : 0,
          $isSystem: m.isSystem ? 1 : 0,
          $mediaType: m.mediaType || null,
          $mediaPath: m.mediaPath || null,
        });
      }
    } finally {
      await stmt.finalizeAsync();
    }

    // Compute summary from the last message in the array (already sorted chronologically)
    const count = messages.length;
    const lastMsg = messages.length > 0 ? messages[messages.length - 1] : null;
    await database.runAsync(
      'UPDATE chats SET message_count = ?, last_message_text = ?, last_message_date = ? WHERE id = ?',
      [count, lastMsg?.message || null, lastMsg?.date || null, chatId]
    );
  });

  return chatId;
}

export async function getAllChats() {
  const database = await getDatabase();
  return database.getAllAsync("SELECT * FROM chats ORDER BY COALESCE(last_message_date, '0') DESC");
}

export async function getMessages(chatId) {
  const database = await getDatabase();
  return database.getAllAsync(
    'SELECT * FROM messages WHERE chat_id = ? ORDER BY date ASC',
    [chatId]
  );
}

export async function getMessagesPaginated(chatId, limit = 200, offset = 0) {
  const database = await getDatabase();
  return database.getAllAsync(
    'SELECT * FROM messages WHERE chat_id = ? ORDER BY id DESC LIMIT ? OFFSET ?',
    [chatId, limit, offset]
  );
}

export async function getMessageCount(chatId) {
  const database = await getDatabase();
  const row = await database.getFirstAsync(
    'SELECT COUNT(*) as count FROM messages WHERE chat_id = ?',
    [chatId]
  );
  return row.count;
}

export async function getChatIsGroup(chatId) {
  const database = await getDatabase();
  const row = await database.getFirstAsync(
    'SELECT COUNT(DISTINCT author) as authors FROM messages WHERE chat_id = ? AND author IS NOT NULL AND is_system = 0',
    [chatId]
  );
  return row.authors > 2;
}

export async function searchMessages(chatId, query) {
  const database = await getDatabase();
  const escaped = query.replace(/[%_\\]/g, '\\$&');
  return database.getAllAsync(
    "SELECT * FROM messages WHERE chat_id = ? AND message LIKE ? ESCAPE '\\' ORDER BY date ASC LIMIT 500",
    [chatId, `%${escaped}%`]
  );
}

export async function getDateRange(chatId) {
  const database = await getDatabase();
  const row = await database.getFirstAsync(
    'SELECT MIN(date) as minDate, MAX(date) as maxDate FROM messages WHERE chat_id = ?',
    [chatId]
  );
  return row;
}

export async function getMessageOffsetForDate(chatId, targetDate) {
  const database = await getDatabase();
  const row = await database.getFirstAsync(
    'SELECT COUNT(*) as count FROM messages WHERE chat_id = ? AND date >= ?',
    [chatId, targetDate]
  );
  return row.count;
}

export async function getMessagesAroundDate(chatId, targetDate, limit = 200) {
  const database = await getDatabase();
  return database.getAllAsync(
    'SELECT * FROM (SELECT * FROM messages WHERE chat_id = ? AND date >= ? ORDER BY id ASC LIMIT ?) ORDER BY id DESC',
    [chatId, targetDate, limit]
  );
}

export async function getMediaMessages(chatId) {
  const database = await getDatabase();
  return database.getAllAsync(
    "SELECT * FROM messages WHERE chat_id = ? AND media_path IS NOT NULL AND media_type IN ('image', 'video') ORDER BY date ASC",
    [chatId]
  );
}

export async function getChatStats(chatId) {
  const database = await getDatabase();
  const [total, perAuthor, perDayOfWeek, perHour, mediaStats, dateRange] = await Promise.all([
    database.getFirstAsync(
      'SELECT COUNT(*) as count FROM messages WHERE chat_id = ? AND is_system = 0',
      [chatId]
    ),
    database.getAllAsync(
      'SELECT author, COUNT(*) as count FROM messages WHERE chat_id = ? AND is_system = 0 AND author IS NOT NULL GROUP BY author ORDER BY count DESC',
      [chatId]
    ),
    database.getAllAsync(
      "SELECT CAST(strftime('%w', date) AS INTEGER) as dow, COUNT(*) as count FROM messages WHERE chat_id = ? AND is_system = 0 GROUP BY dow ORDER BY dow",
      [chatId]
    ),
    database.getAllAsync(
      "SELECT CAST(strftime('%H', date) AS INTEGER) as hour, COUNT(*) as count FROM messages WHERE chat_id = ? AND is_system = 0 GROUP BY hour ORDER BY hour",
      [chatId]
    ),
    database.getAllAsync(
      "SELECT media_type, COUNT(*) as count FROM messages WHERE chat_id = ? AND media_type IS NOT NULL GROUP BY media_type ORDER BY count DESC",
      [chatId]
    ),
    database.getFirstAsync(
      'SELECT MIN(date) as minDate, MAX(date) as maxDate FROM messages WHERE chat_id = ?',
      [chatId]
    ),
  ]);
  return { total: total.count, perAuthor, perDayOfWeek, perHour, mediaStats, dateRange };
}

export async function deleteChat(chatId) {
  const database = await getDatabase();
  // CASCADE will auto-delete messages
  await database.runAsync('DELETE FROM chats WHERE id = ?', [chatId]);
}

export async function vacuumDatabase() {
  const database = await getDatabase();
  await database.execAsync('VACUUM');
}
