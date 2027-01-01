document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const todoForm = document.getElementById('todo-form');
    const todoInput = document.getElementById('todo-input');
    const todoList = document.getElementById('todo-list');
    const taskCounter = document.getElementById('task-counter');
    const filterButtons = document.querySelectorAll('.filter-btn');
    const emptyState = document.getElementById('empty-state');
    const dateDisplay = document.getElementById('date-display');

    // Custom Modal DOM Elements
    const confirmationModal = document.getElementById('confirmation-modal');
    const modalTaskText = document.getElementById('modal-task-text');
    const modalCancelBtn = document.getElementById('modal-cancel-btn');
    const modalConfirmBtn = document.getElementById('modal-confirm-btn');

    // App State - Default column view points to Active tasks
    let todos = JSON.parse(localStorage.getItem('todos')) || [];
    let currentFilter = 'active';
    
    // Safety Cache to hold onto the task item ID currently being reviewed in the modal layout
    let pendingTaskId = null;

    // Tracking variable to capture unique hourly intervals (e.g., "14:00") and prevent repeated triggers
    let lastNotifiedSlot = null;

    // Set Date Dynamic Values
    const options = { weekday: 'long', month: 'short', day: 'numeric' };
    dateDisplay.textContent = new Date().toLocaleDateString('en-US', options);

    // Save state to Local Storage
    const saveToLocalStorage = () => {
        localStorage.setItem('todos', JSON.stringify(todos));
    };

    // Update Counter Strings & Empty States
    const updateUIState = () => {
        const activeTasks = todos.filter(todo => !todo.completed).length;
        taskCounter.textContent = `${activeTasks} task${activeTasks !== 1 ? 's' : ''} left`;

        const filteredTodos = getFilteredTodos();
        if (filteredTodos.length === 0) {
            emptyState.style.display = 'block';
        } else {
            emptyState.style.display = 'none';
        }
    };

    // Smart Date-Aware Completion Formatter
    const getReadableCompletionTime = (isoString) => {
        if (!isoString) return '';
        
        const completedDate = new Date(isoString);
        const today = new Date();
        
        // Format the clock portion smoothly (e.g., 2:15 PM)
        const timeString = completedDate.toLocaleTimeString('en-US', {
            hour: 'numeric',
            minute: '2-digit',
            hour12: true
        });
        
        // Check if the calendar dates match perfectly
        const isToday = completedDate.getDate() === today.getDate() &&
                        completedDate.getMonth() === today.getMonth() &&
                        completedDate.getFullYear() === today.getFullYear();
                        
        if (isToday) {
            return `Today at ${timeString}`;
        } else {
            const dateString = completedDate.toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric'
            });
            return `${dateString} at ${timeString}`;
        }
    };

    // Filter Column & Sorting Router Logic
    const getFilteredTodos = () => {
        let result = [];
        
        switch (currentFilter) {
            case 'active':
                result = todos.filter(todo => !todo.completed);
                // PRODUCTION FIX: Sort by creation timestamp ID in ascending order (Oldest tasks stay at the top)
                result.sort((a, b) => Number(a.id) - Number(b.id));
                break;
            case 'completed':
                result = todos.filter(todo => todo.completed);
                // SORT MATRIX: Most recently completed tasks move to the top safely
                result.sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt));
                break;
            default:
                result = todos;
                break;
        }
        return result;
    };

    // Primary DOM Renderer Engine
    const renderTodos = () => {
        todoList.innerHTML = '';
        const filteredTodos = getFilteredTodos();

        filteredTodos.forEach(todo => {
            const li = document.createElement('li');
            li.className = `todo-item ${todo.completed ? 'completed' : ''}`;
            li.dataset.id = todo.id;

            // Render readable dates derived dynamically from stored ISO timestamps
            const timeTagHTML = todo.completedAt 
                ? `<span class="time-tag">Completed ${getReadableCompletionTime(todo.completedAt)}</span>` 
                : '';

            li.innerHTML = `
                <div class="todo-item-content">
                    <div class="checkbox-container">
                        <svg class="check-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>
                    </div>
                    <div class="todo-text-wrapper">
                        <span class="todo-text"></span>
                        ${timeTagHTML}
                    </div>
                </div>
            `;

            // Escapes string text variables cleanly to prevent malicious layout payloads
            li.querySelector('.todo-text').textContent = todo.text;
            todoList.appendChild(li);
        });

        updateUIState();
    };

    // Form Task Injection Event
    todoForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const taskText = todoInput.value.trim();
        if (!taskText) return;

        const newTodo = {
            id: Date.now().toString(),
            text: taskText,
            completed: false,
            completedAt: null
        };

        todos.unshift(newTodo);
        saveToLocalStorage();
        renderTodos();
        
        todoInput.value = '';
        todoInput.focus();
    });

    // Helper Action to Toggle Task Completion State safely
    const toggleTodoState = (id) => {
        todos = todos.map(todo => {
            if (todo.id === id) {
                const isNowCompleted = !todo.completed;
                return { 
                    ...todo, 
                    completed: isNowCompleted,
                    completedAt: isNowCompleted ? new Date().toISOString() : null
                };
            }
            return todo;
        });
        
        saveToLocalStorage();
        renderTodos();
    };

    // Touch Delegation Router - Upgraded with Modern HTML Modal Modal interceptor
    todoList.addEventListener('click', (e) => {
        const todoItem = e.target.closest('.todo-item');
        if (!todoItem) return;
        
        const id = todoItem.dataset.id;
        const targetTodo = todos.find(todo => todo.id === id);

        // MODAL INTERCEPT: If moving an Active task to Completed, reveal custom UI components instead of executing
        if (targetTodo && !targetTodo.completed) {
            pendingTaskId = id; // Store ID reference safely
            modalTaskText.textContent = `"${targetTodo.text}"`;
            confirmationModal.style.display = 'flex'; // Display modal overlay
        } else {
            // Unchecking completed tasks back to active happens instantly without prompting
            toggleTodoState(id);
        }
    });

    // Custom Modal Event Handlers
    modalConfirmBtn.addEventListener('click', () => {
        if (pendingTaskId) {
            toggleTodoState(pendingTaskId);
        }
        closeModal();
    });

    modalCancelBtn.addEventListener('click', () => {
        closeModal();
    });

    const closeModal = () => {
        confirmationModal.style.display = 'none';
        pendingTaskId = null; // Clean up state memory
    };

    // Handle Filter Buttons Action Layout Switches
    filterButtons.forEach(btn => {
        btn.addEventListener('click', (e) => {
            filterButtons.forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            currentFilter = e.target.dataset.filter;
            renderTodos();
        });
    });

    // --- System Level Notification Engine (Mobile & Desktop Compatible) ---
    
    // Register the Service Worker for Android background support
    if ('serviceWorker' in navigator) {
        window.addEventListener('load', () => {
            navigator.serviceWorker.register('./sw.js')
                .then(reg => console.log('Service Worker registered successfully!'))
                .catch(err => console.error('Service Worker registration failed:', err));
        });
    }

    const requestNotificationPermission = async () => {
        if (!('Notification' in window)) return;
        if (Notification.permission === 'default') {
            await Notification.requestPermission();
        }
    };

    // Request permissions on the user's very first interaction click frame
    document.body.addEventListener('click', () => {
        requestNotificationPermission();
    }, { once: true });

    // Inspect timestamps precisely every 10 seconds
    const checkAndNotify = () => {
        const now = new Date();
        const minutes = now.getMinutes();
        const currentHour = now.getHours();

        // Check if the clock matches the top of the hour (e.g., 1:00, 2:00, 3:00, etc.)
        const isTopOfHour = (minutes === 0);
        
        // Produce a composite tracking key for this unique hour block (e.g., "14:00")
        const currentSlotId = `${currentHour}:${minutes}`;

        if (isTopOfHour && lastNotifiedSlot !== currentSlotId) {
            const activeTasks = todos.filter(todo => !todo.completed).length;

            if (activeTasks > 0 && Notification.permission === 'granted') {
                const hourString = now.toLocaleTimeString('en-US', { 
                    hour: 'numeric', 
                    minute: '2-digit', 
                    hour12: true 
                });

                const title = "TaskFlow Reminder";
                const options = {
                    body: `It's ${hourString}! You have ${activeTasks} active task${activeTasks !== 1 ? 's' : ''} remaining to complete.`,
                    icon: 'icon-192.png',
                    badge: 'icon-192.png', 
                    vibrate: [200, 100, 200] 
                };

                // MOBILE FIX: Use service worker registration if available, fallback to standard desktop notification
                if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
                    navigator.serviceWorker.ready.then((registration) => {
                        registration.showNotification(title, options);
                    });
                } else {
                    new Notification(title, options);
                }

                // Explicitly lock this slot timeline to prevent looping during the remaining seconds of this minute
                lastNotifiedSlot = currentSlotId;
            }
        }
        
        // Safely clear the tracking lock as soon as the clock rolls onto the next minute
        if (!isTopOfHour) {
            lastNotifiedSlot = null;
        }
    };
    
    setInterval(checkAndNotify, 10000);

    // --- Backup & Restore ---
    const importFile = document.getElementById('import-file');
    const importModal = document.getElementById('import-modal');
    const backupStatus = document.getElementById('backup-status');
    let pendingImport = null;

    const showStatus = (message) => {
        backupStatus.textContent = message;
    };

    const countLabel = (n) => `${n} task${n !== 1 ? 's' : ''}`;

    document.getElementById('export-btn').addEventListener('click', () => {
        const backup = {
            app: 'TaskFlow',
            version: 1,
            exportedAt: new Date().toISOString(),
            todos
        };
        const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        const d = new Date();
        const pad = (n) => String(n).padStart(2, '0');
        link.href = url;
        link.download = `taskflow-backup-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.json`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        showStatus(`Exported ${countLabel(todos.length)}. Check your downloads.`);
    });

    // Validate and clean a backup file; throws if it isn't usable
    const parseBackup = (raw) => {
        const data = JSON.parse(raw);
        if (data?.app !== 'TaskFlow' || !Array.isArray(data.todos)) throw new Error('Not a backup');
        const seen = new Set();
        return data.todos.map(item => {
            if (!item || typeof item.text !== 'string' || !item.text.trim() || !/^\d+$/.test(String(item.id))) {
                throw new Error('Bad task');
            }
            const completed = item.completed === true;
            const validDate = !Number.isNaN(Date.parse(item.completedAt));
            return {
                id: String(item.id),
                text: item.text.trim(),
                completed,
                completedAt: completed && validDate ? item.completedAt : null
            };
        }).filter(item => !seen.has(item.id) && seen.add(item.id));
    };

    document.getElementById('import-btn').addEventListener('click', () => importFile.click());

    importFile.addEventListener('change', async () => {
        const file = importFile.files[0];
        importFile.value = ''; // allows picking the same file again
        if (!file) return;

        try {
            pendingImport = parseBackup(await file.text());
        } catch {
            showStatus("That file isn't a valid TaskFlow backup. Nothing was changed.");
            return;
        }

        showStatus('');
        document.getElementById('import-summary').textContent =
            `This backup has ${countLabel(pendingImport.length)}. Merge adds the ones you don't have. Replace deletes your current ${countLabel(todos.length)} first.`;
        importModal.style.display = 'flex';
    });

    const closeImport = () => {
        importModal.style.display = 'none';
        pendingImport = null;
    };

    const applyImport = (replace) => {
        if (!pendingImport) return;
        const existing = new Set(todos.map(todo => todo.id));
        const added = replace ? pendingImport : pendingImport.filter(todo => !existing.has(todo.id));
        const next = (replace ? added : [...todos, ...added]).slice()
            .sort((a, b) => Number(b.id) - Number(a.id));

        const previous = todos;
        todos = next;
        try {
            saveToLocalStorage();
            showStatus(replace ? `Restored ${countLabel(added.length)}.` : `Added ${countLabel(added.length)}.`);
        } catch {
            todos = previous;
            showStatus("Couldn't save the backup: storage is full or blocked. Nothing was changed.");
        }
        renderTodos();
        closeImport();
    };

    document.getElementById('import-merge-btn').addEventListener('click', () => applyImport(false));
    document.getElementById('import-replace-btn').addEventListener('click', () => applyImport(true));
    document.getElementById('import-cancel-btn').addEventListener('click', closeImport);

    // Keep the title link from leading to an error page when offline
    document.getElementById('home-link').addEventListener('click', (e) => {
        if (!navigator.onLine) e.preventDefault();
    });

    // Initial Render
    renderTodos();
});