





// Get saved tasks from Local Storage



let tasks = JSON.parse(localStorage.getItem("tasks")) || [];
let currentFilter = "all";

// Display tasks
function displayTasks() {

    let taskList = document.getElementById("taskList");

    taskList.innerHTML = "";

    // Calculate task statistics
    let total = tasks.length;

    let completed = tasks.filter(function(task) {
        return task.completed === true;
    }).length;

    let pending = total - completed;

    // Display statistics
    document.getElementById("totalTasks").textContent = total;
    document.getElementById("completedTasks").textContent = completed;
    document.getElementById("pendingTasks").textContent = pending;

    // Display tasks
    tasks.forEach(function(task, index) {

        // Apply task filter
        if (currentFilter === "pending" && task.completed) {
            return;
        }

        if (currentFilter === "completed" && !task.completed) {
            return;
        }

        let li = document.createElement("li");

        // Create checkbox
        let checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.checked = task.completed;

        // Create task text
        let taskText = document.createElement("span");
        taskText.textContent = task.name;

        if (task.completed) {
            taskText.style.textDecoration = "line-through";
            taskText.style.color = "gray";
        }

        // Display priority
        let priorityText = document.createElement("small");
        priorityText.textContent = "Priority: " + (task.priority || "Medium");

        if (task.priority === "High") {
            priorityText.style.color = "red";
        } 
        else if (task.priority === "Low") {
            priorityText.style.color = "green";
        } 
        else {
            priorityText.style.color = "orange";
        }

        // Display due date
        let dateText = document.createElement("small");

        if (task.dueDate) {
            dateText.textContent = "Due Date: " + task.dueDate;
        } 
        else {
            dateText.textContent = "No due date";
        }

        dateText.style.color = "#777";

        // Check overdue tasks
        if (task.dueDate && !task.completed) {

            let today = new Date();
            today.setHours(0, 0, 0, 0);

            let deadline = new Date(task.dueDate + "T00:00:00");

            if (deadline < today) {
                dateText.textContent += " ⚠️ OVERDUE!";
                dateText.style.color = "red";
                dateText.style.fontWeight = "bold";
            }
        }

        // Checkbox functionality
        checkbox.onchange = function() {
            tasks[index].completed = checkbox.checked;
            saveTasks();
            displayTasks();
        };

        // Edit button
        let editButton = document.createElement("button");
        editButton.textContent = "Edit";

        editButton.onclick = function() {

            let newTask = prompt("Edit task:", task.name);

            if (newTask !== null && newTask.trim() !== "") {
                tasks[index].name = newTask.trim();
                saveTasks();
                displayTasks();
            }
        };

        // Delete button
        let deleteButton = document.createElement("button");
        deleteButton.textContent = "Delete";

        deleteButton.onclick = function() {
            tasks.splice(index, 1);
            saveTasks();
            displayTasks();
        };

        // Add elements to task
        li.appendChild(checkbox);
        li.appendChild(taskText);
        li.appendChild(priorityText);
        li.appendChild(dateText);
        li.appendChild(editButton);
        li.appendChild(deleteButton);

        taskList.appendChild(li);

    });
}

// Add task
function addTask() {

    let priority = document.getElementById("taskPriority").value;
    let dueDate = document.getElementById("taskDate").value;

    let input = document.getElementById("taskInput");
    let task = input.value.trim();

    if (task === "") {
        alert("Please enter a task!");
        return;
    }

    tasks.push({
        name: task,
        completed: false,
        priority: priority,
        dueDate: dueDate
    });

    saveTasks();
    displayTasks();

    input.value = "";
    document.getElementById("taskDate").value = "";
}

// Save tasks
function saveTasks() {
    localStorage.setItem("tasks", JSON.stringify(tasks));
}

// Filter tasks
function filterTasks(filter) {

    currentFilter = filter;

    // Highlight selected filter button
    let buttons = document.querySelectorAll(".filter-section button");

    buttons.forEach(function(button) {
        button.style.opacity = "0.5";
    });

    if (filter === "all") {
        buttons[0].style.opacity = "1";
    }
    else if (filter === "pending") {
        buttons[1].style.opacity = "1";
    }
    else if (filter === "completed") {
        buttons[2].style.opacity = "1";
    }

    displayTasks();
}

// Clear all tasks
function clearAllTasks() {

    let confirmDelete = confirm("Are you sure you want to delete all tasks?");

    if (confirmDelete) {

        tasks = [];

        saveTasks();

        displayTasks();

        alert("All tasks deleted successfully!");
    }
}

// Display saved tasks when page opens
displayTasks();
