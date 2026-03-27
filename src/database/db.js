import * as SQLite from 'expo-sqlite';

let db = null;

export async function getDatabase() {
  if (db) return db;
  db = await SQLite.openDatabaseAsync('chatrestore.db');
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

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
  `);
  return db;
}

export async function createChat(filename, contactName, myName) {
  const database = await getDatabase();
  const result = await database.runAsync(
    'INSERT INTO chats (filename, contact_name, my_name) VALUES (?, ?, ?)',
    [filename, contactName, myName]
  );
  return result.lastInsertRowId;
}

export async function bulkInsertMessages(chatId, messages) {
  const database = await getDatabase();
  await database.withTransactionAsync(async () => {
    for (const m of messages) {
      await database.runAsync(
        'INSERT INTO messages (chat_id, author, message, date, is_me, is_system, media_type, media_path) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [chatId, m.author, m.message, m.date, m.isMe ? 1 : 0, m.isSystem ? 1 : 0, m.mediaType || null, m.mediaPath || null]
      );
    }
  });
}

export async function updateChatSummary(chatId) {
  const database = await getDatabase();
  await database.runAsync(`
    UPDATE chats SET
      message_count = (SELECT COUNT(*) FROM messages WHERE chat_id = ?),
      last_message_text = (SELECT message FROM messages WHERE chat_id = ? ORDER BY date DESC LIMIT 1),
      last_message_date = (SELECT date FROM messages WHERE chat_id = ? ORDER BY date DESC LIMIT 1)
    WHERE id = ?
  `, [chatId, chatId, chatId, chatId]);
}

export async function getAllChats() {
  const database = await getDatabase();
  return database.getAllAsync('SELECT * FROM chats ORDER BY last_message_date DESC');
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
  return database.getAllAsync(
    'SELECT * FROM messages WHERE chat_id = ? AND message LIKE ? ORDER BY date ASC',
    [chatId, `%${query}%`]
  );
}

export async function deleteChat(chatId) {
  const database = await getDatabase();
  await database.runAsync('DELETE FROM messages WHERE chat_id = ?', [chatId]);
  await database.runAsync('DELETE FROM chats WHERE id = ?', [chatId]);
}
