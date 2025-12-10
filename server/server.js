require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

app.use(cors());
app.use(express.json());

const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    if (!token) return res.status(401).json({ error: 'Требуется авторизация' });
    
    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) return res.status(403).json({ error: 'Неверный токен' });
        req.user = user;
        next();
    });
};

// Маршруты аутентификации
app.post('/api/register', async (req, res) => {
    try {
        const { username, password, email, role } = req.body;
        
        if (!username || !password || !email) {
            return res.status(400).json({ error: 'Все поля обязательны' });
        }
        
        const hashedPassword = await bcrypt.hash(password, 10);
        
        const result = await db.run(
            'INSERT INTO users (username, password, email, role) VALUES (?, ?, ?, ?)',
            [username, hashedPassword, email, role || 'developer']
        );
        
        res.json({ 
            id: result.id, 
            username, 
            email, 
            role: role || 'developer' 
        });
    } catch (error) {
        if (error.message.includes('UNIQUE constraint failed')) {
            return res.status(400).json({ error: 'Пользователь с таким именем или email уже существует' });
        }
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

app.post('/api/login', async (req, res) => {
    try {
        const { username, password } = req.body;
        
        if (!username || !password) {
            return res.status(400).json({ error: 'Введите имя пользователя и пароль' });
        }
        
        const user = await db.get('SELECT * FROM users WHERE username = ?', [username]);
        
        if (!user || !await bcrypt.compare(password, user.password)) {
            return res.status(401).json({ error: 'Неверные учетные данные' });
        }
        
        const token = jwt.sign(
            { 
                id: user.id, 
                username: user.username, 
                role: user.role 
            },
            JWT_SECRET,
            { expiresIn: '24h' }
        );
        
        res.json({
            token,
            user: {
                id: user.id,
                username: user.username,
                email: user.email,
                role: user.role
            }
        });
    } catch (error) {
        console.error('Ошибка входа:', error);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

app.get('/api/users', authenticateToken, async (req, res) => {
    try {
        const users = await db.all('SELECT id, username, email, role FROM users ORDER BY username');
        res.json(users);
    } catch (error) {
        console.error('Ошибка получения пользователей:', error);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});
//Получение проектов
app.get('/api/projects', authenticateToken, async (req, res) => {
    try {
        const projects = await db.all(`
            SELECT p.*, u.username as creator_name,
            (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id) as task_count,
            (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id AND t.status = 'done') as completed_tasks
            FROM projects p
            LEFT JOIN users u ON p.created_by = u.id
            WHERE p.created_by = ? OR EXISTS (
                SELECT 1 FROM project_members pm 
                WHERE pm.project_id = p.id AND pm.user_id = ?
            )
            ORDER BY p.created_at DESC
        `, [req.user.id, req.user.id]);
        
        res.json(projects);
    } catch (error) {
        console.error('Ошибка получения проектов:', error);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});
//создание проекта
app.post('/api/projects', authenticateToken, async (req, res) => {
    try {
        const { name, description, status } = req.body;
        
        if (!name) {
            return res.status(400).json({ error: 'Название проекта обязательно' });
        }
        
        const result = await db.run(
            'INSERT INTO projects (name, description, status, created_by) VALUES (?, ?, ?, ?)',
            [name, description || '', status || 'active', req.user.id]
        );
        
        await db.run(
            'INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, ?)',
            [result.id, req.user.id, 'owner']
        );
        
        res.json({ 
            id: result.id, 
            name, 
            description: description || '', 
            status: status || 'active',
            created_by: req.user.id
        });
    } catch (error) {
        console.error('Ошибка создания проекта:', error);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});
//задачи с фильтр
app.get('/api/tasks', authenticateToken, async (req, res) => {
    try {
        const { project_id, status, assignee_id } = req.query;
        let query = `
            SELECT t.*, u.username as assignee_name, p.name as project_name,
            (SELECT COUNT(*) FROM comments c WHERE c.task_id = t.id) as comment_count
            FROM tasks t
            LEFT JOIN users u ON t.assignee_id = u.id
            JOIN projects p ON t.project_id = p.id
            WHERE 1=1
        `;
        const params = [];
        
        if (project_id) {
            query += ' AND t.project_id = ?';
            params.push(project_id);
        }
        
        if (status) {
            query += ' AND t.status = ?';
            params.push(status);
        }
        
        if (assignee_id) {
            query += ' AND t.assignee_id = ?';
            params.push(assignee_id);
        }
        
        query += ' AND (p.created_by = ? OR EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = p.id AND pm.user_id = ?))';
        params.push(req.user.id, req.user.id);
        
        query += ' ORDER BY t.priority DESC, t.created_at DESC';
        
        const tasks = await db.all(query, ...params);
        res.json(tasks);
    } catch (error) {
        console.error('Ошибка получения задач:', error);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

app.post('/api/tasks', authenticateToken, async (req, res) => {
    try {
        const { title, description, project_id, priority, assignee_id, due_date, estimated_hours } = req.body;
        
        if (!title || !project_id) {
            return res.status(400).json({ error: 'Название задачи и проект обязательны' });
        }
        
        const project = await db.get(
            'SELECT * FROM projects WHERE id = ? AND (created_by = ? OR EXISTS (SELECT 1 FROM project_members WHERE project_id = ? AND user_id = ?))',
            [project_id, req.user.id, project_id, req.user.id]
        );
        
        if (!project) {
            return res.status(403).json({ error: 'Нет доступа к проекту' });
        }
        
        const result = await db.run(
            `INSERT INTO tasks 
            (title, description, project_id, priority, assignee_id, created_by, due_date, estimated_hours) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                title, 
                description || '', 
                project_id, 
                priority || 'medium', 
                assignee_id || null, 
                req.user.id, 
                due_date || null, 
                estimated_hours || 0
            ]
        );
        
        const task = await db.get(`
            SELECT t.*, u.username as assignee_name, p.name as project_name
            FROM tasks t
            LEFT JOIN users u ON t.assignee_id = u.id
            JOIN projects p ON t.project_id = p.id
            WHERE t.id = ?
        `, [result.id]);
        
        res.json(task);
    } catch (error) {
        console.error('Ошибка создания задачи:', error);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

// Обновление статуса задачи
app.put('/api/tasks/:id', authenticateToken, async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;
        
        if (!status) {
            return res.status(400).json({ error: 'Статус обязателен' });
        }
        
        const task = await db.get(`
            SELECT t.* FROM tasks t
            JOIN projects p ON t.project_id = p.id
            WHERE t.id = ? AND (p.created_by = ? OR EXISTS (
                SELECT 1 FROM project_members pm 
                WHERE pm.project_id = p.id AND pm.user_id = ?
            ))
        `, [id, req.user.id, req.user.id]);
        
        if (!task) {
            return res.status(404).json({ error: 'Задача не найдена или нет доступа' });
        }
        
        await db.run(
            'UPDATE tasks SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
            [status, id]
        );
        
        res.json({ message: 'Статус задачи обновлен' });
    } catch (error) {
        console.error('Ошибка обновления задачи:', error);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

// Маршруты аналитики
app.get('/api/analytics/project-stats', authenticateToken, async (req, res) => {
    try {
        const { project_id } = req.query;
        
        if (!project_id) {
            return res.status(400).json({ error: 'ID проекта обязателен' });
        }
        
        const stats = await db.get(`
            SELECT 
                COUNT(*) as total_tasks,
                SUM(CASE WHEN status = 'done' THEN 1 ELSE 0 END) as completed_tasks,
                SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) as in_progress_tasks,
                SUM(CASE WHEN status = 'todo' THEN 1 ELSE 0 END) as todo_tasks,
                SUM(estimated_hours) as total_estimated_hours,
                SUM(actual_hours) as total_actual_hours,
                AVG(estimated_hours) as avg_estimated_hours,
                AVG(actual_hours) as avg_actual_hours
            FROM tasks 
            WHERE project_id = ?
        `, [project_id]);
        
        const priorityStats = await db.all(`
            SELECT priority, COUNT(*) as count
            FROM tasks
            WHERE project_id = ?
            GROUP BY priority
            ORDER BY 
                CASE priority
                    WHEN 'critical' THEN 1
                    WHEN 'high' THEN 2
                    WHEN 'medium' THEN 3
                    WHEN 'low' THEN 4
                END
        `, [project_id]);
        
        const statusTrend = await db.all(`
            SELECT 
                DATE(created_at) as date,
                COUNT(*) as tasks_created,
                SUM(CASE WHEN status = 'done' THEN 1 ELSE 0 END) as tasks_completed
            FROM tasks
            WHERE project_id = ? AND created_at >= date('now', '-30 days')
            GROUP BY DATE(created_at)
            ORDER BY date
        `, [project_id]);
        
        res.json({
            summary: stats,
            byPriority: priorityStats,
            trend: statusTrend
        });
    } catch (error) {
        console.error('Ошибка получения статистики:', error);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});
//производ пользоват
app.get('/api/analytics/user-performance', authenticateToken, async (req, res) => {
    try {
        const userStats = await db.all(`
            SELECT 
                u.username,
                COUNT(t.id) as total_tasks,
                SUM(CASE WHEN t.status = 'done' THEN 1 ELSE 0 END) as completed_tasks,
                SUM(t.estimated_hours) as total_estimated,
                SUM(t.actual_hours) as total_actual,
                ROUND(CAST(SUM(CASE WHEN t.status = 'done' THEN 1 ELSE 0 END) AS FLOAT) / COUNT(t.id) * 100, 2) as completion_rate
            FROM users u
            LEFT JOIN tasks t ON u.id = t.assignee_id
            GROUP BY u.id
            ORDER BY completed_tasks DESC
        `);
        
        res.json(userStats);
    } catch (error) {
        console.error('Ошибка получения статистики пользователей:', error);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

app.get('/api/dashboard/stats', authenticateToken, async (req, res) => {
    try {
        const projects = await db.get(`
            SELECT COUNT(*) as count FROM projects 
            WHERE created_by = ? OR EXISTS (
                SELECT 1 FROM project_members pm 
                WHERE pm.project_id = projects.id AND pm.user_id = ?
            )
        `, [req.user.id, req.user.id]);
        
        const tasks = await db.get(`
            SELECT 
                COUNT(*) as total,
                SUM(CASE WHEN t.status = 'done' THEN 1 ELSE 0 END) as completed,
                SUM(CASE WHEN t.status != 'done' AND t.due_date < date('now') THEN 1 ELSE 0 END) as overdue
            FROM tasks t
            JOIN projects p ON t.project_id = p.id
            WHERE p.created_by = ? OR EXISTS (
                SELECT 1 FROM project_members pm 
                WHERE pm.project_id = p.id AND pm.user_id = ?
            )
        `, [req.user.id, req.user.id]);
        
        const projectStats = await db.all(`
            SELECT 
                p.id,
                p.name,
                COUNT(t.id) as total_tasks,
                SUM(CASE WHEN t.status = 'done' THEN 1 ELSE 0 END) as completed_tasks
            FROM projects p
            LEFT JOIN tasks t ON p.id = t.project_id
            WHERE p.created_by = ? OR EXISTS (
                SELECT 1 FROM project_members pm 
                WHERE pm.project_id = p.id AND pm.user_id = ?
            )
            GROUP BY p.id
            ORDER BY p.created_at DESC
            LIMIT 5
        `, [req.user.id, req.user.id]);
        
        res.json({
            projects: projects.count,
            tasks: tasks.total || 0,
            completedTasks: tasks.completed || 0,
            overdueTasks: tasks.overdue || 0,
            projectStats
        });
    } catch (error) {
        console.error('Ошибка получения статистики дашборда:', error);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

app.use(express.static('../client'));

// Маршрут для главной страницы
app.get('/', (req, res) => {
    res.sendFile('index.html', { root: '../client' });
});

app.use((req, res) => {
    res.status(404).json({ error: 'Маршрут не найден' });
});

app.use((err, req, res, next) => {
    console.error('Ошибка сервера:', err);
    res.status(500).json({ error: 'Внутренняя ошибка сервера' });
});

app.listen(PORT, () => {
    console.log(`Сервер запущен на порту ${PORT}`);
    console.log(`Доступен по адресу: http://localhost:${PORT}`);
    console.log(`Данные для входа: admin / admin123`);
});