// IndexedDB Variables
let db;
let currentUserId = null;
let currentTaskId = null;

const dbName = 'TaskManagerDB';
const dbVersion = 1;

// Initialize Database
function initDB() {
    const request = indexedDB.open(dbName, dbVersion);

    request.onerror = function(event) {
        console.error('Database error:', event.target.error);
    };

    request.onsuccess = function(event) {
        db = event.target.result;
        console.log('Database initialized successfully');
        loadUsers();
        loadTasks();
    };

    request.onupgradeneeded = function(event) {
        db = event.target.result;

        // Create Users Object Store
        if (!db.objectStoreNames.contains('users')) {
            const usersStore = db.createObjectStore('users', { keyPath: 'id', autoIncrement: true });
            usersStore.createIndex('name', 'name', { unique: false });
        }

        // Create Tasks Object Store
        if (!db.objectStoreNames.contains('tasks')) {
            const tasksStore = db.createObjectStore('tasks', { keyPath: 'id', autoIncrement: true });
            tasksStore.createIndex('userId', 'userId', { unique: false });
            tasksStore.createIndex('title', 'title', { unique: false });
        }
    };
}

// ==================== USER FUNCTIONS ====================

function saveUser() {
    const name = document.getElementById('userName').value.trim();
    const description = document.getElementById('userDesc').value.trim();

    if (!name || !description) {
        alert('Por favor complete todos los campos');
        return;
    }

    const transaction = db.transaction(['users'], 'readwrite');
    const store = transaction.objectStore('users');

    const user = {
        name: name,
        description: description,
        createdAt: new Date().toISOString()
    };

    if (currentUserId) {
        user.id = currentUserId;
        const request = store.put(user);
        request.onsuccess = function() {
            alert('Usuario actualizado correctamente');
            resetUserForm();
            loadUsers();
        };
    } else {
        const request = store.add(user);
        request.onsuccess = function() {
            alert('Usuario guardado correctamente');
            resetUserForm();
            loadUsers();
        };
    }

    transaction.onerror = function(event) {
        console.error('Transaction error:', event.target.error);
        alert('Error al guardar el usuario');
    };
}

function loadUsers() {
    const transaction = db.transaction(['users'], 'readonly');
    const store = transaction.objectStore('users');
    const request = store.getAll();

    request.onsuccess = function(event) {
        const users = event.target.result;
        displayUsers(users);
        updateUserSelect(users);
    };
}

function displayUsers(users) {
    const tbody = document.querySelector('#usersTable tbody');
    tbody.innerHTML = '';

    users.forEach(user => {
        const row = tbody.insertRow();
        row.innerHTML = `
            <td>${user.name}</td>
            <td>${user.description}</td>
            <td>
                <button class="btn btn-secondary btn-small" onclick="editUser(${user.id})">Editar</button>
                <button class="btn btn-delete btn-small" onclick="deleteUser(${user.id})">Eliminar</button>
            </td>
        `;
    });
}

function editUser(id) {
    const transaction = db.transaction(['users'], 'readonly');
    const store = transaction.objectStore('users');
    const request = store.get(id);

    request.onsuccess = function(event) {
        const user = event.target.result;
        document.getElementById('userName').value = user.name;
        document.getElementById('userDesc').value = user.description;
        currentUserId = id;
    };
}

function deleteUser(id) {
    if (!confirm('¿Está seguro de eliminar este usuario? También se eliminarán sus tareas.')) {
        return;
    }

    // Delete user's tasks first
    const taskTransaction = db.transaction(['tasks'], 'readwrite');
    const taskStore = taskTransaction.objectStore('tasks');
    const taskIndex = taskStore.index('userId');
    const taskRequest = taskIndex.openCursor(IDBKeyRange.only(id));

    taskRequest.onsuccess = function(event) {
        const cursor = event.target.result;
        if (cursor) {
            cursor.delete();
            cursor.continue();
        }
    };

    // Delete user
    const userTransaction = db.transaction(['users'], 'readwrite');
    const userStore = userTransaction.objectStore('users');
    const request = userStore.delete(id);

    request.onsuccess = function() {
        alert('Usuario eliminado correctamente');
        loadUsers();
        loadTasks();
    };
}

function resetUserForm() {
    document.getElementById('userName').value = '';
    document.getElementById('userDesc').value = '';
    currentUserId = null;
}

function updateUserSelect(users) {
    const select = document.getElementById('taskUser');
    select.innerHTML = '<option value="">Seleccionar usuario</option>';
    
    users.forEach(user => {
        const option = document.createElement('option');
        option.value = user.id;
        option.textContent = user.name;
        select.appendChild(option);
    });
}

// ==================== TASK FUNCTIONS ====================

function saveTask() {
    const title = document.getElementById('taskTitle').value.trim();
    const description = document.getElementById('taskDesc').value.trim();
    const userId = parseInt(document.getElementById('taskUser').value);

    if (!title || !description || !userId) {
        alert('Por favor complete todos los campos');
        return;
    }

    const transaction = db.transaction(['tasks'], 'readwrite');
    const store = transaction.objectStore('tasks');

    const task = {
        title: title,
        description: description,
        userId: userId,
        createdAt: new Date().toISOString()
    };

    if (currentTaskId) {
        task.id = currentTaskId;
        const request = store.put(task);
        request.onsuccess = function() {
            alert('Tarea actualizada correctamente');
            resetTaskForm();
            loadTasks();
        };
    } else {
        const request = store.add(task);
        request.onsuccess = function() {
            alert('Tarea agregada correctamente');
            resetTaskForm();
            loadTasks();
        };
    }

    transaction.onerror = function(event) {
        console.error('Transaction error:', event.target.error);
        alert('Error al guardar la tarea');
    };
}

function loadTasks() {
    const taskTransaction = db.transaction(['tasks'], 'readonly');
    const taskStore = taskTransaction.objectStore('tasks');
    const taskRequest = taskStore.getAll();

    const userTransaction = db.transaction(['users'], 'readonly');
    const userStore = userTransaction.objectStore('users');
    const userRequest = userStore.getAll();

    Promise.all([
        new Promise(resolve => taskRequest.onsuccess = () => resolve(taskRequest.result)),
        new Promise(resolve => userRequest.onsuccess = () => resolve(userRequest.result))
    ]).then(([tasks, users]) => {
        displayTasks(tasks, users);
    });
}

function displayTasks(tasks, users) {
    const tbody = document.querySelector('#tasksTable tbody');
    tbody.innerHTML = '';

    tasks.forEach(task => {
        const user = users.find(u => u.id === task.userId);
        const row = tbody.insertRow();
        row.innerHTML = `
            <td>${task.title}</td>
            <td>${task.description}</td>
            <td>${user ? user.name : 'N/A'}</td>
            <td>
                <button class="btn btn-secondary btn-small" onclick="editTask(${task.id})">Editar</button>
                <button class="btn btn-delete btn-small" onclick="deleteTask(${task.id})">Eliminar</button>
            </td>
        `;
    });
}

function editTask(id) {
    const transaction = db.transaction(['tasks'], 'readonly');
    const store = transaction.objectStore('tasks');
    const request = store.get(id);

    request.onsuccess = function(event) {
        const task = event.target.result;
        document.getElementById('taskTitle').value = task.title;
        document.getElementById('taskDesc').value = task.description;
        document.getElementById('taskUser').value = task.userId;
        currentTaskId = id;
    };
}

function deleteTask(id) {
    if (!confirm('¿Está seguro de eliminar esta tarea?')) {
        return;
    }

    const transaction = db.transaction(['tasks'], 'readwrite');
    const store = transaction.objectStore('tasks');
    const request = store.delete(id);

    request.onsuccess = function() {
        alert('Tarea eliminada correctamente');
        loadTasks();
    };
}

function resetTaskForm() {
    document.getElementById('taskTitle').value = '';
    document.getElementById('taskDesc').value = '';
    document.getElementById('taskUser').value = '';
    currentTaskId = null;
}

// ==================== FAQ FUNCTIONS ====================

function toggleFAQ(element) {
    const answer = element.nextElementSibling;
    const icon = element.querySelector('span:last-child');
    
    if (answer && answer.style.display === 'block') {
        answer.style.display = 'none';
        icon.textContent = '∨';
    } else if (answer) {
        answer.style.display = 'block';
        icon.textContent = '∧';
    }
}

// ==================== INITIALIZE APP ====================

document.addEventListener('DOMContentLoaded', function() {
    initDB();
    
    // Prevent form submission
    document.getElementById('usuariosForm').addEventListener('submit', function(e) {
        e.preventDefault();
        if (currentUserId) {
            deleteUser(currentUserId);
        }
    });

    document.getElementById('tareasForm').addEventListener('submit', function(e) {
        e.preventDefault();
    });
});