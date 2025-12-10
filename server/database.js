const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const path = require('path');

class Database {
    constructor() {
        this.db = new sqlite3.Database(path.join(__dirname, 'database.db'), (err) => {
            if (err) {
                console.error('Ошибка подключения к базе данных:', err);
            } else {
                console.log('Подключение к SQLite успешно');
                this.initializeTables();
            }
        });
    }

    run(sql, params = []) {
        return new Promise((resolve, reject) => {
            this.db.run(sql, params, function(err) {
                if (err) {
                    reject(err);
                } else {
                    resolve({ id: this.lastID, changes: this.changes });
                }
            });
        });
    }

    get(sql, params = []) {
        return new Promise((resolve, reject) => {
            this.db.get(sql, params, (err, row) => {
                if (err) {
                    reject(err);
                } else {
                    resolve(row);
                }
            });
        });
    }

    all(sql, params = []) {
        return new Promise((resolve, reject) => {
            this.db.all(sql, params, (err, rows) => {
                if (err) {
                    reject(err);
                } else {
                    resolve(rows);
                }
            });
        });
    }

    async initializeTables() {
        try {
            await this.run(`
                CREATE TABLE IF NOT EXISTS users (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    username TEXT UNIQUE NOT NULL,
                    password TEXT NOT NULL,
                    email TEXT UNIQUE NOT NULL,
                    role TEXT CHECK(role IN ('admin', 'manager', 'developer')) DEFAULT 'developer',
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )
            `);

            await this.run(`
                CREATE TABLE IF NOT EXISTS projects (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    name TEXT NOT NULL,
                    description TEXT,
                    status TEXT CHECK(status IN ('active', 'completed', 'on_hold')) DEFAULT 'active',
                    created_by INTEGER,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (created_by) REFERENCES users(id)
                )
            `);

            await this.run(`
                CREATE TABLE IF NOT EXISTS tasks (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    title TEXT NOT NULL,
                    description TEXT,
                    status TEXT CHECK(status IN ('todo', 'in_progress', 'review', 'done')) DEFAULT 'todo',
                    priority TEXT CHECK(priority IN ('low', 'medium', 'high', 'critical')) DEFAULT 'medium',
                    project_id INTEGER NOT NULL,
                    assignee_id INTEGER,
                    created_by INTEGER,
                    due_date DATE,
                    estimated_hours INTEGER,
                    actual_hours INTEGER DEFAULT 0,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
                    FOREIGN KEY (assignee_id) REFERENCES users(id),
                    FOREIGN KEY (created_by) REFERENCES users(id)
                )
            `);

            await this.run(`
                CREATE TABLE IF NOT EXISTS comments (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    task_id INTEGER NOT NULL,
                    user_id INTEGER NOT NULL,
                    content TEXT NOT NULL,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
                    FOREIGN KEY (user_id) REFERENCES users(id)
                )
            `);

            await this.run(`
                CREATE TABLE IF NOT EXISTS project_members (
                    project_id INTEGER NOT NULL,
                    user_id INTEGER NOT NULL,
                    role TEXT CHECK(role IN ('owner', 'member', 'viewer')) DEFAULT 'member',
                    PRIMARY KEY (project_id, user_id),
                    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
                    FOREIGN KEY (user_id) REFERENCES users(id)
                )
            `);

            console.log('Таблицы созданы/проверены');

            // Создание администратора по умолчанию
            await this.createDefaultAdmin();
            
            await this.createSampleData();
            
        } catch (error) {
            console.error('Ошибка инициализации таблиц:', error);
        }
    }

    async createDefaultAdmin() {
        try {
            const adminExists = await this.get("SELECT * FROM users WHERE username = 'admin'");
            if (!adminExists) {
                const hashedPassword = await bcrypt.hash('admin123', 10);
                await this.run(
                    "INSERT INTO users (username, password, email, role) VALUES (?, ?, ?, ?)",
                    ['admin', hashedPassword, 'admin@example.com', 'admin']
                );
                console.log('Администратор создан: admin / admin123');
            }
        } catch (error) {
            console.error('Ошибка создания администратора:', error);
        }
    }

    async createSampleData() {
        try {
            const projectsCount = await this.get("SELECT COUNT(*) as count FROM projects");
            
            if (projectsCount.count === 0) {
                // Создаем тестовый проект
                const project = await this.run(
                    "INSERT INTO projects (name, description, created_by) VALUES (?, ?, ?)",
                    ['Разработка нового функционала', 'Основной проект по разработке', 1]
                );

                const tasks = [
                    ['Создать дизайн интерфейса', 'Разработать UI/UX дизайн для новой функциональности', 'todo', 'high', project.id, 1, 1, '2024-12-25', 8],
                    ['Реализовать API', 'Создать REST API для управления задачами', 'in_progress', 'critical', project.id, 1, 1, '2024-12-20', 16],
                    ['Написать тесты', 'Разработать unit и integration тесты', 'todo', 'medium', project.id, null, 1, '2024-12-30', 12]
                ];

                for (const task of tasks) {
                    await this.run(
                        `INSERT INTO tasks 
                        (title, description, status, priority, project_id, assignee_id, created_by, due_date, estimated_hours) 
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                        task
                    );
                }

                console.log('Тестовые данные созданы');
            }
        } catch (error) {
            console.error('Ошибка создания тестовых данных:', error);
        }
    }
}

module.exports = new Database();