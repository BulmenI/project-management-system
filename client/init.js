document.addEventListener('DOMContentLoaded', function() {
    try {
        // Проверяем, доступен ли объект app
        if (typeof app !== 'undefined') {
            console.log('Приложение инициализировано');
        } else {
            console.error('Приложение не инициализировано');
            document.getElementById('loginPage').classList.add('active');
        }
    } catch (error) {
        console.error('Ошибка инициализации:', error);
        document.getElementById('loginPage').classList.add('active');
    }
});