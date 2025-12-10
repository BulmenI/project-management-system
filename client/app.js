class ProjectManagementApp {
    constructor() {
        this.baseUrl = 'http://localhost:3000/api';
        this.token = localStorage.getItem('token');
        this.user = JSON.parse(localStorage.getItem('user')) || null;
        this.currentProject = null;
        this.charts = {};
        
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.checkAuth();
    }

    setupEventListeners() {
        
        document.querySelectorAll('.main-nav a[data-page]').forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const page = e.target.closest('a').dataset.page;
                this.showPage(page);
            });
        });

        document.getElementById('loginBtn')?.addEventListener('click', () => this.login());
        document.getElementById('registerBtn')?.addEventListener('click', () => this.register());
        
        const showRegister = document.getElementById('showRegister');
        if (showRegister) {
            showRegister.addEventListener('click', (e) => {
                e.preventDefault();
                this.showPage('register');
            });
        }
        
        const showLogin = document.getElementById('showLogin');
        if (showLogin) {
            showLogin.addEventListener('click', (e) => {
                e.preventDefault();
                this.showPage('login');
            });
        }

        const userMenu = document.getElementById('userMenu');
        if (userMenu) {
            userMenu.addEventListener('click', (e) => {
                e.stopPropagation();
                const dropdown = document.getElementById('userDropdown');
                if (dropdown) {
                    dropdown.classList.toggle('active');
                }
            });
        }

        document.addEventListener('click', (e) => {
            const dropdown = document.getElementById('userDropdown');
            const userMenu = document.getElementById('userMenu');
            
            if (dropdown && userMenu && 
                !dropdown.contains(e.target) && 
                !userMenu.contains(e.target)) {
                dropdown.classList.remove('active');
            }
        });

        // Выход
        const logoutBtn = document.getElementById('logoutBtn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                this.logout();
            });
        }

        const profileBtn = document.getElementById('profileBtn');
        if (profileBtn) {
            profileBtn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                alert('Функционал профиля в разработке');
                const dropdown = document.getElementById('userDropdown');
                if (dropdown) dropdown.classList.remove('active');
            });
        }

        const settingsBtn = document.getElementById('settingsBtn');
        if (settingsBtn) {
            settingsBtn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                alert('Функционал настроек в разработке');
                const dropdown = document.getElementById('userDropdown');
                if (dropdown) dropdown.classList.remove('active');
            });
        }

        const createProjectBtn = document.getElementById('createProjectBtn');
        if (createProjectBtn) {
            createProjectBtn.addEventListener('click', () => this.openProjectModal());
        }
        
        const newProjectBtn = document.getElementById('newProjectBtn');
        if (newProjectBtn) {
            newProjectBtn.addEventListener('click', () => this.openProjectModal());
        }
        
        const saveProjectBtn = document.getElementById('saveProjectBtn');
        if (saveProjectBtn) {
            saveProjectBtn.addEventListener('click', () => this.createProject());
        }

        const newTaskBtn = document.getElementById('newTaskBtn');
        if (newTaskBtn) {
            newTaskBtn.addEventListener('click', () => this.openTaskModal());
        }
        
        const saveTaskBtn = document.getElementById('saveTaskBtn');
        if (saveTaskBtn) {
            saveTaskBtn.addEventListener('click', () => this.createTask());
        }
        
        const projectFilter = document.getElementById('projectFilter');
        if (projectFilter) {
            projectFilter.addEventListener('change', () => this.loadTasks());
        }
        
        const statusFilter = document.getElementById('statusFilter');
        if (statusFilter) {
            statusFilter.addEventListener('change', () => this.loadTasks());
        }

        const analyticsProjectSelect = document.getElementById('analyticsProjectSelect');
        if (analyticsProjectSelect) {
            analyticsProjectSelect.addEventListener('change', () => this.loadAnalytics());
        }

        const modalOverlay = document.getElementById('modalOverlay');
        if (modalOverlay) {
            modalOverlay.addEventListener('click', () => this.closeModal());
        }
    }

    checkAuth() {
        if (this.token && this.user) {
            this.showPage('dashboard');
            this.updateUserInfo();
            this.loadProjects();
            this.loadUsers();
            
            this.showUserMenu(true);
        } else {
            this.showPage('login');
            this.showUserMenu(false);
        }
    }

    showUserMenu(show) {
        const userMenu = document.getElementById('userMenu');
        if (userMenu) {
            if (show) {
                userMenu.style.display = 'flex';
            } else {
                userMenu.style.display = 'none';
                const dropdown = document.getElementById('userDropdown');
                if (dropdown) dropdown.classList.remove('active');
            }
        }
    }

    updateUserInfo() {
        const usernameElement = document.getElementById('username');
        if (usernameElement && this.user) {
            usernameElement.textContent = this.user.username;
        }
    }

    showPage(pageName) {
        document.querySelectorAll('.page').forEach(page => {
            page.classList.remove('active');
        });
        
        const pageElement = document.getElementById(`${pageName}Page`);
        if (pageElement) {
            pageElement.classList.add('active');
            
            switch(pageName) {
                case 'dashboard':
                    this.loadDashboardStats();
                    break;
                case 'projects':
                    this.loadProjects();
                    break;
                case 'tasks':
                    this.loadTasks();
                    break;
                case 'analytics':
                    this.loadAnalytics();
                    break;
            }
        }
    }

    async login() {
        const username = document.getElementById('loginUsername')?.value;
        const password = document.getElementById('loginPassword')?.value;

        if (!username || !password) {
            alert('Введите имя пользователя и пароль');
            return;
        }

        try {
            const response = await fetch(`${this.baseUrl}/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password })
            });

            const data = await response.json();
            
            if (response.ok) {
                this.token = data.token;
                this.user = data.user;
                localStorage.setItem('token', this.token);
                localStorage.setItem('user', JSON.stringify(this.user));
                
                this.updateUserInfo();
                this.showPage('dashboard');
                this.loadProjects();
                this.loadUsers();
                
                this.showUserMenu(true);
                
                if (document.getElementById('loginUsername')) {
                    document.getElementById('loginUsername').value = '';
                }
                if (document.getElementById('loginPassword')) {
                    document.getElementById('loginPassword').value = '';
                }
            } else {
                alert(data.error || 'Ошибка входа');
            }
        } catch (error) {
            console.error('Ошибка:', error);
            alert('Ошибка подключения к серверу');
        }
    }

    async register() {
        const username = document.getElementById('regUsername')?.value;
        const email = document.getElementById('regEmail')?.value;
        const password = document.getElementById('regPassword')?.value;
        const role = document.getElementById('regRole')?.value || 'developer';

        if (!username || !email || !password) {
            alert('Заполните все обязательные поля');
            return;
        }

        try {
            const response = await fetch(`${this.baseUrl}/register`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, email, password, role })
            });

            const data = await response.json();
            
            if (response.ok) {
                alert('Регистрация успешна! Теперь выполните вход.');
                this.showPage('login');
                // Очистка полей
                if (document.getElementById('regUsername')) {
                    document.getElementById('regUsername').value = '';
                }
                if (document.getElementById('regEmail')) {
                    document.getElementById('regEmail').value = '';
                }
                if (document.getElementById('regPassword')) {
                    document.getElementById('regPassword').value = '';
                }
            } else {
                alert(data.error || 'Ошибка регистрации');
            }
        } catch (error) {
            console.error('Ошибка:', error);
            alert('Ошибка подключения к серверу');
        }
    }

    logout() {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        this.token = null;
        this.user = null;
        
        this.updateUserInfo();
        
        this.showUserMenu(false);
        
        this.showPage('login');
        
        const loginUsername = document.getElementById('loginUsername');
        const loginPassword = document.getElementById('loginPassword');
        if (loginUsername) loginUsername.value = '';
        if (loginPassword) loginPassword.value = '';
        
        const dropdown = document.getElementById('userDropdown');
        if (dropdown) dropdown.classList.remove('active');
        
        console.log('Вы вышли из системы');
    }

    async loadProjects() {
        if (!this.token) return;

        try {
            const response = await fetch(`${this.baseUrl}/projects`, {
                headers: { 'Authorization': `Bearer ${this.token}` }
            });

            if (response.status === 401) {
                this.logout();
                return;
            }

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const projects = await response.json();
            this.renderProjects(projects);
            this.updateProjectFilters(projects);
        } catch (error) {
            console.error('Ошибка загрузки проектов:', error);
        }
    }

    renderProjects(projects) {
        const container = document.getElementById('projectsList');
        if (!container) return;
        
        container.innerHTML = '';

        if (!projects || projects.length === 0) {
            container.innerHTML = '<div class="no-tasks">Нет проектов для отображения</div>';
            return;
        }

        projects.forEach(project => {
            const progress = project.task_count > 0 
                ? Math.round((project.completed_tasks / project.task_count) * 100)
                : 0;

            const projectCard = `
                <div class="project-card" data-id="${project.id}">
                    <div class="project-header">
                        <h3 class="project-title">${project.name}</h3>
                        <span class="project-status status-${project.status}">
                            ${this.getStatusText(project.status)}
                        </span>
                    </div>
                    <p class="project-description">${project.description || 'Нет описания'}</p>
                    
                    <div class="project-progress">
                        <div class="progress-bar">
                            <div class="progress-fill" style="width: ${progress}%"></div>
                        </div>
                        <div class="progress-info">
                            <span>${progress}% выполнено</span>
                            <span>${project.completed_tasks || 0}/${project.task_count || 0} задач</span>
                        </div>
                    </div>
                    
                    <div class="project-meta">
                        <div><i class="fas fa-user"></i> ${project.creator_name || 'Неизвестно'}</div>
                        <div><i class="fas fa-calendar"></i> ${new Date(project.created_at).toLocaleDateString()}</div>
                    </div>
                    
                    <div class="project-actions">
                        <button class="btn-secondary" onclick="app.viewProject(${project.id})">
                            <i class="fas fa-eye"></i> Просмотр
                        </button>
                        <button class="btn-primary" onclick="app.selectProject(${project.id})">
                            <i class="fas fa-tasks"></i> Задачи
                        </button>
                    </div>
                </div>
            `;

            container.innerHTML += projectCard;
        });
    }

    async loadTasks() {
        if (!this.token) {
            this.showPage('login');
            return;
        }

        const projectId = document.getElementById('projectFilter')?.value;
        const status = document.getElementById('statusFilter')?.value;

        try {
            let url = `${this.baseUrl}/tasks`;
            const params = [];
            
            if (projectId || status) {
                url += '?';
                if (projectId) {
                    url += `project_id=${projectId}&`;
                }
                if (status) {
                    url += `status=${status}`;
                }
            }

            const response = await fetch(url, {
                headers: { 'Authorization': `Bearer ${this.token}` }
            });

            if (response.status === 401) {
                this.logout();
                return;
            }

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const tasks = await response.json();
            this.renderTasks(tasks);
            this.updateTaskCounts(tasks);
        } catch (error) {
            console.error('Ошибка загрузки задач:', error);
        }
    }

    renderTasks(tasks) {
        ['todo', 'in_progress', 'review', 'done'].forEach(status => {
            const column = document.getElementById(`${status}Tasks`);
            if (column) {
                column.innerHTML = '';
            }
        });

        if (!tasks || tasks.length === 0) {
            const message = `<div class="no-tasks">Нет задач для отображения</div>`;
            const todoColumn = document.getElementById('todoTasks');
            if (todoColumn) {
                todoColumn.innerHTML = message;
            }
            return;
        }

        tasks.forEach(task => {
            const columnId = `${task.status}Tasks`;
            const column = document.getElementById(columnId);
            
            if (column) {
                const taskCard = this.createTaskCard(task);
                column.innerHTML += taskCard;
            }
        });

        this.setupDragAndDrop();
    }

    createTaskCard(task) {
        const priorityClass = `priority-${task.priority}`;
        const priorityText = this.getPriorityText(task.priority);
        const dueDate = task.due_date ? new Date(task.due_date).toLocaleDateString() : 'Не установлен';
        
        return `
            <div class="task-card ${task.priority}" 
                 data-id="${task.id}"
                 draggable="true">
                <div class="task-header">
                    <div class="task-title">${task.title}</div>
                    <span class="task-priority ${priorityClass}">
                        ${priorityText}
                    </span>
                </div>
                <div class="task-description">
                    ${task.description || 'Нет описания'}
                </div>
                <div class="task-footer">
                    <div class="task-project">${task.project_name}</div>
                    <div class="task-assignee">
                        <i class="fas fa-user"></i>
                        ${task.assignee_name || 'Не назначен'}
                    </div>
                </div>
                <div class="task-meta">
                    <div><i class="fas fa-calendar"></i> ${dueDate}</div>
                    <div><i class="fas fa-clock"></i> ${task.estimated_hours || 0} ч</div>
                </div>
            </div>
        `;
    }

    async loadUsers() {
        if (!this.token) return;

        try {
            const response = await fetch(`${this.baseUrl}/users`, {
                headers: { 'Authorization': `Bearer ${this.token}` }
            });

            if (response.ok) {
                const users = await response.json();
                this.updateAssigneeSelect(users);
            }
        } catch (error) {
            console.error('Ошибка загрузки пользователей:', error);
        }
    }

    async loadDashboardStats() {
        if (!this.token) return;

        try {
            const response = await fetch(`${this.baseUrl}/dashboard/stats`, {
                headers: { 'Authorization': `Bearer ${this.token}` }
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const stats = await response.json();
            this.updateDashboardStats(stats);
        } catch (error) {
            console.error('Ошибка загрузки статистики дашборда:', error);
        }
    }

    updateDashboardStats(stats) {
        const totalProjects = document.getElementById('totalProjects');
        const totalTasks = document.getElementById('totalTasks');
        const completedTasks = document.getElementById('completedTasks');
        const overdueTasks = document.getElementById('overdueTasks');
        
        if (totalProjects) totalProjects.textContent = stats.projects || 0;
        if (totalTasks) totalTasks.textContent = stats.tasks || 0;
        if (completedTasks) completedTasks.textContent = stats.completedTasks || 0;
        if (overdueTasks) overdueTasks.textContent = stats.overdueTasks || 0;
        
        this.renderProjectProgress(stats.projectStats || []);
        
        this.createProjectStatusChart(stats.projectStats || []);
    }

    renderProjectProgress(projects) {
        const container = document.getElementById('projectProgressList');
        if (!container) return;
        
        container.innerHTML = '';
        
        if (!projects || projects.length === 0) {
            container.innerHTML = '<div class="no-tasks">Нет проектов для отображения</div>';
            return;
        }
        
        projects.forEach(project => {
            const progress = project.total_tasks > 0 
                ? Math.round((project.completed_tasks / project.total_tasks) * 100)
                : 0;
            
            const progressBar = `
                <div class="project-progress-item">
                    <div class="progress-header">
                        <span class="project-name">${project.name}</span>
                        <span class="progress-percent">${progress}%</span>
                    </div>
                    <div class="progress-bar">
                        <div class="progress-fill" style="width: ${progress}%"></div>
                    </div>
                    <div class="progress-info">
                        <span>${project.completed_tasks || 0}/${project.total_tasks || 0} задач</span>
                    </div>
                </div>
            `;
            
            container.innerHTML += progressBar;
        });
    }

    createProjectStatusChart(projects) {
        const ctx = document.getElementById('projectStatusChart');
        if (!ctx) return;
        
        if (this.projectChart) {
            this.projectChart.destroy();
        }
        
        this.projectChart = new Chart(ctx.getContext('2d'), {
            type: 'doughnut',
            data: {
                labels: projects.map(p => p.name),
                datasets: [{
                    data: projects.map(p => p.total_tasks || 0),
                    backgroundColor: [
                        '#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', 
                        '#9966FF', '#FF9F40', '#8AC926', '#1982C4'
                    ]
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: {
                        position: 'right'
                    }
                }
            }
        });
    }

    async createProject() {
        const name = document.getElementById('projectName')?.value;
        const description = document.getElementById('projectDescription')?.value;

        if (!name) {
            alert('Введите название проекта');
            return;
        }

        try {
            const response = await fetch(`${this.baseUrl}/projects`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${this.token}`
                },
                body: JSON.stringify({ 
                    name, 
                    description: description || '',
                    status: 'active'
                })
            });

            const data = await response.json();
            
            if (response.ok) {
                this.closeModal();
                this.loadProjects();
                
                if (document.getElementById('projectName')) {
                    document.getElementById('projectName').value = '';
                }
                if (document.getElementById('projectDescription')) {
                    document.getElementById('projectDescription').value = '';
                }
            } else {
                alert(data.error || 'Ошибка создания проекта');
            }
        } catch (error) {
            console.error('Ошибка:', error);
            alert('Ошибка подключения к серверу');
        }
    }

    async createTask() {
        const title = document.getElementById('taskTitle')?.value;
        const description = document.getElementById('taskDescription')?.value;
        const projectId = document.getElementById('taskProject')?.value;
        const priority = document.getElementById('taskPriority')?.value || 'medium';
        const assigneeId = document.getElementById('taskAssignee')?.value;
        const dueDate = document.getElementById('taskDueDate')?.value;
        const estimatedHours = document.getElementById('taskEstimate')?.value || 8;

        if (!title || !projectId) {
            alert('Заполните обязательные поля (название и проект)');
            return;
        }

        try {
            const response = await fetch(`${this.baseUrl}/tasks`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${this.token}`
                },
                body: JSON.stringify({
                    title,
                    description: description || '',
                    project_id: projectId,
                    priority,
                    assignee_id: assigneeId || null,
                    due_date: dueDate || null,
                    estimated_hours: estimatedHours
                })
            });

            const data = await response.json();
            
            if (response.ok) {
                this.closeModal();
                this.loadTasks();
                this.resetTaskForm();
            } else {
                alert(data.error || 'Ошибка создания задачи');
            }
        } catch (error) {
            console.error('Ошибка:', error);
            alert('Ошибка подключения к серверу');
        }
    }

    async updateTaskStatus(taskId, status) {
        try {
            const response = await fetch(`${this.baseUrl}/tasks/${taskId}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${this.token}`
                },
                body: JSON.stringify({ status })
            });

            if (response.ok) {
                this.loadTasks();
            } else {
                const data = await response.json();
                console.error('Ошибка обновления статуса:', data.error);
            }
        } catch (error) {
            console.error('Ошибка обновления статуса:', error);
        }
    }

    setupDragAndDrop() {
        const taskCards = document.querySelectorAll('.task-card');
        const columns = document.querySelectorAll('.kanban-column .tasks-container');

        taskCards.forEach(task => {
            task.addEventListener('dragstart', (e) => {
                e.dataTransfer.setData('text/plain', task.dataset.id);
            });
        });

        columns.forEach(column => {
            column.addEventListener('dragover', (e) => {
                e.preventDefault();
                column.style.backgroundColor = 'rgba(102, 126, 234, 0.1)';
            });

            column.addEventListener('dragleave', (e) => {
                column.style.backgroundColor = '';
            });

            column.addEventListener('drop', async (e) => {
                e.preventDefault();
                column.style.backgroundColor = '';
                const taskId = e.dataTransfer.getData('text/plain');
                const newStatus = column.parentElement.dataset.status;

                await this.updateTaskStatus(taskId, newStatus);
            });
        });
    }

    updateProjectFilters(projects) {
        const selects = [
            document.getElementById('projectFilter'),
            document.getElementById('taskProject'),
            document.getElementById('analyticsProjectSelect')
        ];

        selects.forEach(select => {
            if (select) {
                // Сохраняем текущее значение
                const currentValue = select.value;
                select.innerHTML = '<option value="">Все проекты</option>';
                
                if (projects && projects.length > 0) {
                    projects.forEach(project => {
                        const option = document.createElement('option');
                        option.value = project.id;
                        option.textContent = project.name;
                        select.appendChild(option);
                    });
                    
                    if (currentValue) {
                        select.value = currentValue;
                    }
                }
            }
        });
    }

    updateAssigneeSelect(users) {
        const select = document.getElementById('taskAssignee');
        if (!select) return;
        
        const currentValue = select.value;
        select.innerHTML = '<option value="">Не назначен</option>';
        
        if (users && users.length > 0) {
            users.forEach(user => {
                const option = document.createElement('option');
                option.value = user.id;
                option.textContent = user.username;
                select.appendChild(option);
            });
            
            if (currentValue) {
                select.value = currentValue;
            }
        }
    }

    updateTaskCounts(tasks) {
        const counts = {
            todo: 0,
            in_progress: 0,
            review: 0,
            done: 0
        };

        if (tasks && Array.isArray(tasks)) {
            tasks.forEach(task => {
                if (counts[task.status] !== undefined) {
                    counts[task.status]++;
                }
            });
        }

        Object.keys(counts).forEach(status => {
            const countElement = document.getElementById(`${status}Count`);
            if (countElement) {
                countElement.textContent = counts[status];
            }
        });
    }

    openProjectModal() {
        const modalOverlay = document.getElementById('modalOverlay');
        const projectModal = document.getElementById('projectModal');
        
        if (modalOverlay) modalOverlay.classList.add('active');
        if (projectModal) projectModal.classList.add('active');
    }

    openTaskModal() {
        const modalOverlay = document.getElementById('modalOverlay');
        const taskModal = document.getElementById('taskModal');
        
        if (modalOverlay) modalOverlay.classList.add('active');
        if (taskModal) taskModal.classList.add('active');
        
        this.loadProjects();
    }

    closeModal() {
        const modalOverlay = document.getElementById('modalOverlay');
        if (modalOverlay) modalOverlay.classList.remove('active');
        
        document.querySelectorAll('.modal').forEach(modal => {
            modal.classList.remove('active');
        });
    }

    resetTaskForm() {
        if (document.getElementById('taskTitle')) {
            document.getElementById('taskTitle').value = '';
        }
        if (document.getElementById('taskDescription')) {
            document.getElementById('taskDescription').value = '';
        }
        if (document.getElementById('taskDueDate')) {
            document.getElementById('taskDueDate').value = '';
        }
        if (document.getElementById('taskEstimate')) {
            document.getElementById('taskEstimate').value = '8';
        }
    }

    getStatusText(status) {
        const statusMap = {
            'active': 'Активный',
            'completed': 'Завершен',
            'on_hold': 'На паузе'
        };
        return statusMap[status] || status;
    }

    getPriorityText(priority) {
        const priorityMap = {
            'critical': 'Критический',
            'high': 'Высокий',
            'medium': 'Средний',
            'low': 'Низкий'
        };
        return priorityMap[priority] || priority;
    }

    selectProject(projectId) {
        const projectFilter = document.getElementById('projectFilter');
        if (projectFilter) {
            projectFilter.value = projectId;
            this.showPage('tasks');
        }
    }

    viewProject(projectId) {
        const analyticsProjectSelect = document.getElementById('analyticsProjectSelect');
        if (analyticsProjectSelect) {
            analyticsProjectSelect.value = projectId;
            this.showPage('analytics');
            this.loadAnalytics();
        }
    }

    async loadAnalytics() {
        const projectId = document.getElementById('analyticsProjectSelect')?.value;
        
        if (!projectId) {
            this.clearAnalyticsCharts();
            return;
        }

        try {
            const [projectStats, userPerformance] = await Promise.all([
                fetch(`${this.baseUrl}/analytics/project-stats?project_id=${projectId}`, {
                    headers: { 'Authorization': `Bearer ${this.token}` }
                }).then(res => res.json()),
                fetch(`${this.baseUrl}/analytics/user-performance`, {
                    headers: { 'Authorization': `Bearer ${this.token}` }
                }).then(res => res.json())
            ]);

            this.renderAnalyticsCharts(projectStats);
            this.renderPerformanceList(userPerformance);
            this.renderAnalyticsTable(projectStats);
        } catch (error) {
            console.error('Ошибка загрузки аналитики:', error);
        }
    }

    clearAnalyticsCharts() {
        const canvasIds = ['priorityChart', 'completionChart', 'progressChart'];
        canvasIds.forEach(id => {
            const canvas = document.getElementById(id);
            if (canvas) {
                const ctx = canvas.getContext('2d');
                ctx.clearRect(0, 0, canvas.width, canvas.height);
            }
        });
        
        const performanceList = document.getElementById('performanceList');
        if (performanceList) performanceList.innerHTML = '';
        
        const analyticsTableBody = document.getElementById('analyticsTableBody');
        if (analyticsTableBody) analyticsTableBody.innerHTML = '';
    }

    renderAnalyticsCharts(stats) {
        const priorityCtx = document.getElementById('priorityChart');
        if (priorityCtx && stats.byPriority) {
            new Chart(priorityCtx.getContext('2d'), {
                type: 'pie',
                data: {
                    labels: stats.byPriority.map(p => this.getPriorityText(p.priority)),
                    datasets: [{
                        data: stats.byPriority.map(p => p.count),
                        backgroundColor: ['#ff5252', '#ff9800', '#4caf50', '#2196f3']
                    }]
                }
            });
        }

        const completionCtx = document.getElementById('completionChart');
        if (completionCtx && stats.summary) {
            new Chart(completionCtx.getContext('2d'), {
                type: 'bar',
                data: {
                    labels: ['Всего', 'Выполнено', 'В работе', 'К выполнению'],
                    datasets: [{
                        label: 'Количество задач',
                        data: [
                            stats.summary.total_tasks || 0,
                            stats.summary.completed_tasks || 0,
                            stats.summary.in_progress_tasks || 0,
                            stats.summary.todo_tasks || 0
                        ],
                        backgroundColor: '#667eea'
                    }]
                }
            });
        }
    }

    renderPerformanceList(users) {
        const container = document.getElementById('performanceList');
        if (!container) return;
        
        container.innerHTML = '';
        
        if (!users || users.length === 0) {
            container.innerHTML = '<div class="no-tasks">Нет данных о производительности</div>';
            return;
        }

        users.forEach(user => {
            const item = `
                <div class="performance-item">
                    <div class="user-info">
                        <i class="fas fa-user"></i>
                        <span>${user.username}</span>
                    </div>
                    <div class="user-stats">
                        <span>${user.completion_rate || 0}% выполнения</span>
                        <span>${user.completed_tasks || 0} задач</span>
                    </div>
                </div>
            `;
            container.innerHTML += item;
        });
    }

    renderAnalyticsTable(stats) {
        const container = document.getElementById('analyticsTableBody');
        if (!container || !stats.summary) return;
        
        container.innerHTML = '';
        
        const rows = [
            ['Всего задач', stats.summary.total_tasks || 0, ''],
            ['Выполнено', stats.summary.completed_tasks || 0, this.calculatePercentage(stats.summary.completed_tasks, stats.summary.total_tasks)],
            ['В работе', stats.summary.in_progress_tasks || 0, this.calculatePercentage(stats.summary.in_progress_tasks, stats.summary.total_tasks)],
            ['К выполнению', stats.summary.todo_tasks || 0, this.calculatePercentage(stats.summary.todo_tasks, stats.summary.total_tasks)],
            ['Общая оценка (ч)', stats.summary.total_estimated_hours || 0, ''],
            ['Фактическое время (ч)', stats.summary.total_actual_hours || 0, '']
        ];
        
        rows.forEach(row => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${row[0]}</td>
                <td>${row[1]}</td>
                <td>${row[2]}</td>
            `;
            container.appendChild(tr);
        });
    }

    calculatePercentage(part, total) {
        if (!total || total === 0) return '0%';
        return `${Math.round((part / total) * 100)}%`;
    }
}

let app;
document.addEventListener('DOMContentLoaded', () => {
    try {
        app = new ProjectManagementApp();
        window.app = app; 
    } catch (error) {
        console.error('Ошибка инициализации приложения:', error);
    }
});

window.closeModal = function() {
    if (app && typeof app.closeModal === 'function') {
        app.closeModal();
    } else {
        const modalOverlay = document.getElementById('modalOverlay');
        if (modalOverlay) modalOverlay.classList.remove('active');
        
        document.querySelectorAll('.modal').forEach(modal => {
            modal.classList.remove('active');
        });
    }
};