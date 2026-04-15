const Database = require("better-sqlite3")

const db = new Database("./silksong.db")

db.pragma('foreign_keys = ON')

db.exec(`
    CREATE TABLE IF NOT EXISTS user(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        role TEXT DEFAULT "user",
        createdAt TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS locations(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        act INTEGER NOT NULL,
        createdAt TEXT DEFAULT (datetime('now')),
        createdBy INTEGER DEFAULT 0,
        FOREIGN KEY (createdBy) REFERENCES user(id)
    );
    CREATE TABLE IF NOT EXISTS enemies(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT UNIQUE NOT NULL,
        locationId INTEGER NOT NULL,
        userId INTEGER NOT NULL,
        hp INTEGER NOT NULL,
        damage INTEGER NOT NULL,
        type TEXT NOT NULL,
        act INTEGER NOT NULL,
        required TEXT NOT NULL,
        difficulty TEXT NOT NULL,
        moneydrop INTEGER NOT NULL,
        createdAt TEXT DEFAULT (datetime('now')),
        FOREIGN KEY (locationId) REFERENCES locations(id),
        FOREIGN KEY (userId) REFERENCES user(id)
    );
`)

module.exports = db