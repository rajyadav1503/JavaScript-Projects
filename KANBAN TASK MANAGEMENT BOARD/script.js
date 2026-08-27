/* =============================================
   KANBAN TASK MANAGEMENT BOARD
   Vanilla JavaScript Application Logic
   ============================================= */

// ---- State ----
let tasks = [];
let editingTaskId = null;
let deleteTargetId = null;

// ---- DOM References ----
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

const DOM = {
  // Theme
  themeToggle: $('#themeToggle'),
  themeIcon: $('#themeIcon'),

  // Controls
  searchInput: $('#searchInput'),
  filterPriority: $('#filterPriority'),
  filterStatus: $('#filterStatus'),
  addTaskBtn: $('#addTaskBtn'),

  // Stats
  statTotal: $('#statTotal'),
  statTodo: $('#statTodo'),
  statProgress: $('#statProgress'),
  statCompleted: $('#statCompleted'),

  // Columns
  colTodo: $('#colTodo'),
  colProgress: $('#colProgress'),
  colCompleted: $('#colCompleted'),
  countTodo: $('#countTodo'),
  countProgress: $('#countProgress'),
  countCompleted: $('#countCompleted'),

  // Add/Edit Modal
  modalOverlay: $('#modalOverlay'),
  modalClose: $('#modalClose'),
  modalCancel: $('#modalCancel'),
  modalSubmit: $('#modalSubmit'),
  modalTitle: $('#modalTitle'),
  taskForm: $('#taskForm'),
  taskId: $('#taskId'),
  taskTitle: $('#taskTitle'),
  taskDescription: $('#taskDescription'),
  taskPriority: $('#taskPriority'),
  taskDueDate: $('#taskDueDate'),
  taskStatus: $('#taskStatus'),
  titleError: $('#titleError'),

  // Delete Confirmation
  confirmOverlay: $('#confirmOverlay'),
  confirmClose: $('#confirmClose'),
  confirmCancel: $('#confirmCancel'),
  confirmDelete: $('#confirmDelete'),
};

// ---- localStorage Helpers ----
function saveTasks() {
  localStorage.setItem('kanbanTasks', JSON.stringify(tasks));
}

function loadTasks() {
  try {
    const data = localStorage.getItem('kanbanTasks');
    tasks = data ? JSON.parse(data) : [];
  } catch {
    tasks = [];
  }
}

// ---- ID Generator ----
function generateId() {
  return 'task_' + Date.now() + '_' + Math.random().toString(36).slice(2, 9);
}

// ---- Date Formatting ----
function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function isOverdue(dateStr, status) {
  if (!dateStr || status === 'completed') return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(dateStr + 'T00:00:00');
  return due < today;
}

// ---- Theme ----
function initTheme() {
  const saved = localStorage.getItem('kanbanTheme') || 'light';
  document.documentElement.setAttribute('data-theme', saved);
  updateThemeIcon(saved);
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme');
  const next = current === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('kanbanTheme', next);
  updateThemeIcon(next);
}

function updateThemeIcon(theme) {
  DOM.themeIcon.textContent = theme === 'dark' ? '☾' : '☀';
}

// ---- Render Tasks ----
function renderTasks() {
  // Get filtered tasks
  const filtered = applyFilters();

  // Clear columns
  [DOM.colTodo, DOM.colProgress, DOM.colCompleted].forEach((col) => {
    col.innerHTML = '';
  });

  // Populate columns
  const todoTasks = filtered.filter((t) => t.status === 'todo');
  const progressTasks = filtered.filter((t) => t.status === 'progress');
  const completedTasks = filtered.filter((t) => t.status === 'completed');

  renderColumn(DOM.colTodo, todoTasks, 'todo');
  renderColumn(DOM.colProgress, progressTasks, 'progress');
  renderColumn(DOM.colCompleted, completedTasks, 'completed');

  // Update counts (based on all tasks, not filtered)
  const allTodo = tasks.filter((t) => t.status === 'todo').length;
  const allProgress = tasks.filter((t) => t.status === 'progress').length;
  const allCompleted = tasks.filter((t) => t.status === 'completed').length;

  DOM.countTodo.textContent = allTodo;
  DOM.countProgress.textContent = allProgress;
  DOM.countCompleted.textContent = allCompleted;

  // Update statistics
  updateStatistics();
}

function renderColumn(container, taskList, status) {
  if (taskList.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent = 'No tasks yet';
    container.appendChild(empty);
    return;
  }

  taskList.forEach((task) => {
    container.appendChild(createTaskCard(task));
  });
}

function createTaskCard(task) {
  const card = document.createElement('div');
  card.className = 'task-card';
  card.draggable = true;
  card.dataset.id = task.id;

  // Priority class
  const priorityClass =
    task.priority === 'High'
      ? 'priority-high'
      : task.priority === 'Medium'
      ? 'priority-medium'
      : 'priority-low';

  // Overdue check
  const overdue = isOverdue(task.dueDate, task.status);

  // Build inner HTML
  let html = `
    <div class="task-card-header">
      <span class="task-title">${escapeHtml(task.title)}</span>
    </div>
  `;

  if (task.description) {
    html += `<p class="task-description">${escapeHtml(task.description)}</p>`;
  }

  html += `<div class="task-meta">`;
  html += `<span class="priority-badge ${priorityClass}">${task.priority}</span>`;
  if (task.dueDate) {
    html += `<span class="task-due">${formatDate(task.dueDate)}</span>`;
  }
  if (overdue) {
    html += `<span class="task-overdue">Overdue</span>`;
  }
  html += `</div>`;

  html += `
    <div class="task-actions">
      <button class="btn-task btn-task-edit" data-action="edit" data-id="${task.id}">Edit</button>
      <button class="btn-task btn-task-delete" data-action="delete" data-id="${task.id}">Delete</button>
    </div>
  `;

  card.innerHTML = html;

  // Drag events
  card.addEventListener('dragstart', handleDragStart);
  card.addEventListener('dragend', handleDragEnd);

  // Button events
  card.querySelector('[data-action="edit"]').addEventListener('click', (e) => {
    e.stopPropagation();
    openEditModal(task.id);
  });

  card.querySelector('[data-action="delete"]').addEventListener('click', (e) => {
    e.stopPropagation();
    openConfirmDelete(task.id);
  });

  return card;
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// ---- Statistics ----
function updateStatistics() {
  const total = tasks.length;
  const todo = tasks.filter((t) => t.status === 'todo').length;
  const progress = tasks.filter((t) => t.status === 'progress').length;
  const completed = tasks.filter((t) => t.status === 'completed').length;

  DOM.statTotal.textContent = total;
  DOM.statTodo.textContent = todo;
  DOM.statProgress.textContent = progress;
  DOM.statCompleted.textContent = completed;
}

// ---- Filters & Search ----
function applyFilters() {
  const query = (DOM.searchInput.value || '').toLowerCase().trim();
  const priority = DOM.filterPriority.value;
  const status = DOM.filterStatus.value;

  return tasks.filter((task) => {
    // Search filter
    if (query) {
      const matchTitle = task.title.toLowerCase().includes(query);
      const matchDesc = (task.description || '').toLowerCase().includes(query);
      if (!matchTitle && !matchDesc) return false;
    }

    // Priority filter
    if (priority !== 'all' && task.priority !== priority) return false;

    // Status filter
    if (status !== 'all' && task.status !== status) return false;

    return true;
  });
}

// ---- Modal: Add ----
function openAddModal() {
  editingTaskId = null;
  DOM.modalTitle.textContent = 'Add Task';
  DOM.modalSubmit.textContent = 'Add Task';
  DOM.taskForm.reset();
  DOM.taskId.value = '';
  DOM.titleError.textContent = '';
  DOM.modalOverlay.classList.add('active');
  DOM.taskTitle.focus();
}

// ---- Modal: Edit ----
function openEditModal(id) {
  const task = tasks.find((t) => t.id === id);
  if (!task) return;

  editingTaskId = id;
  DOM.modalTitle.textContent = 'Edit Task';
  DOM.modalSubmit.textContent = 'Save Changes';
  DOM.taskId.value = task.id;
  DOM.taskTitle.value = task.title;
  DOM.taskDescription.value = task.description || '';
  DOM.taskPriority.value = task.priority;
  DOM.taskDueDate.value = task.dueDate || '';
  DOM.taskStatus.value = task.status;
  DOM.titleError.textContent = '';
  DOM.modalOverlay.classList.add('active');
  DOM.taskTitle.focus();
}

function closeModal() {
  DOM.modalOverlay.classList.remove('active');
  editingTaskId = null;
  DOM.taskForm.reset();
  DOM.titleError.textContent = '';
}

// ---- Modal: Confirm Delete ----
function openConfirmDelete(id) {
  deleteTargetId = id;
  DOM.confirmOverlay.classList.add('active');
}

function closeConfirm() {
  DOM.confirmOverlay.classList.remove('active');
  deleteTargetId = null;
}

// ---- Form Handling ----
function handleSubmit(e) {
  e.preventDefault();

  const title = DOM.taskTitle.value.trim();
  if (!title) {
    DOM.titleError.textContent = 'Task title is required.';
    DOM.taskTitle.focus();
    return;
  }

  const description = DOM.taskDescription.value.trim();
  const priority = DOM.taskPriority.value;
  const dueDate = DOM.taskDueDate.value;
  const status = DOM.taskStatus.value;

  if (editingTaskId) {
    // Update existing task
    updateTask(editingTaskId, { title, description, priority, dueDate, status });
  } else {
    // Add new task
    addTask({ title, description, priority, dueDate, status });
  }

  closeModal();
  saveTasks();
  renderTasks();
}

function addTask(data) {
  tasks.push({
    id: generateId(),
    title: data.title,
    description: data.description,
    priority: data.priority,
    dueDate: data.dueDate,
    status: data.status,
  });
}

function updateTask(id, data) {
  const task = tasks.find((t) => t.id === id);
  if (!task) return;
  task.title = data.title;
  task.description = data.description;
  task.priority = data.priority;
  task.dueDate = data.dueDate;
  task.status = data.status;
}

function deleteTask(id) {
  tasks = tasks.filter((t) => t.id !== id);
  saveTasks();
  renderTasks();
}

// ---- Drag and Drop ----
let draggedTaskId = null;

function handleDragStart(e) {
  const card = e.currentTarget;
  draggedTaskId = card.dataset.id;
  card.classList.add('dragging');
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', draggedTaskId);
}

function handleDragEnd(e) {
  e.currentTarget.classList.remove('dragging');
  draggedTaskId = null;
  // Remove all drag-over states
  $$('.column-body').forEach((col) => col.classList.remove('drag-over'));
}

function handleDragOver(e) {
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
  e.currentTarget.classList.add('drag-over');
}

function handleDragLeave(e) {
  // Only remove if leaving the column body, not entering a child
  if (!e.currentTarget.contains(e.relatedTarget)) {
    e.currentTarget.classList.remove('drag-over');
  }
}

function handleDrop(e) {
  e.preventDefault();
  e.currentTarget.classList.remove('drag-over');

  const taskId = e.dataTransfer.getData('text/plain');
  const newStatus = e.currentTarget.dataset.status;

  if (!taskId || !newStatus) return;

  const task = tasks.find((t) => t.id === taskId);
  if (!task || task.status === newStatus) return;

  task.status = newStatus;
  saveTasks();
  renderTasks();
}

// ---- Event Listeners ----
function init() {
  // Load tasks from localStorage
  loadTasks();

  // Initialize theme
  initTheme();

  // Render
  renderTasks();

  // Theme toggle
  DOM.themeToggle.addEventListener('click', toggleTheme);

  // Add task button
  DOM.addTaskBtn.addEventListener('click', openAddModal);

  // Modal controls
  DOM.modalClose.addEventListener('click', closeModal);
  DOM.modalCancel.addEventListener('click', closeModal);
  DOM.modalOverlay.addEventListener('click', (e) => {
    if (e.target === DOM.modalOverlay) closeModal();
  });

  // Form submit
  DOM.taskForm.addEventListener('submit', handleSubmit);

  // Confirm delete
  DOM.confirmClose.addEventListener('click', closeConfirm);
  DOM.confirmCancel.addEventListener('click', closeConfirm);
  DOM.confirmOverlay.addEventListener('click', (e) => {
    if (e.target === DOM.confirmOverlay) closeConfirm();
  });
  DOM.confirmDelete.addEventListener('click', () => {
    if (deleteTargetId) {
      deleteTask(deleteTargetId);
      closeConfirm();
    }
  });

  // Search and filter
  DOM.searchInput.addEventListener('input', renderTasks);
  DOM.filterPriority.addEventListener('change', renderTasks);
  DOM.filterStatus.addEventListener('change', renderTasks);

  // Drag and drop on columns
  [DOM.colTodo, DOM.colProgress, DOM.colCompleted].forEach((col) => {
    col.addEventListener('dragover', handleDragOver);
    col.addEventListener('dragleave', handleDragLeave);
    col.addEventListener('drop', handleDrop);
  });

  // Keyboard: Escape to close modals
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (DOM.confirmOverlay.classList.contains('active')) {
        closeConfirm();
      } else if (DOM.modalOverlay.classList.contains('active')) {
        closeModal();
      }
    }
  });
}

// ---- Start ----
document.addEventListener('DOMContentLoaded', init);