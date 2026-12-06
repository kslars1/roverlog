// Highlights the top-bar button for the view currently shown
let setActiveTab = (id) => {
    ["addCar", "viewGarage"].forEach((tabId) => {
        let tab = document.getElementById(tabId);
        if (!tab) return;
        let isActive = tabId === id;
        tab.classList.toggle("active", isActive);
        tab.setAttribute("aria-pressed", String(isActive));
    });
}

let viewGarage = () => {
    setActiveTab("viewGarage");
    let container = document.getElementById("newForm");
    let title = document.createElement("h1");
    title.textContent = "My Garage";

    let list = document.createElement("div");
    list.className = "row g-3 mt-1";

    if (garage.size === 0) {
        let empty = document.createElement("p");
        empty.textContent = "Your garage is empty. Use Add Car to park your first Rover.";
        container.replaceChildren(title, empty);
        return;
    }

    garage.cars.forEach((car) => {
        let col = document.createElement("div");
        col.className = "col-12 col-md-6 col-lg-4";

        let card = document.createElement("div");
        card.className = "card-rover";

        let name = document.createElement("h3");
        name.className = "h5";
        name.textContent = String(car);

        let details = document.createElement("p");
        details.className = "mb-0";
        details.textContent = `${car.odometer.toLocaleString()} miles · ${car.jobs.length} jobs logged`;

        let logBtn = document.createElement("button");
        logBtn.type = "button";
        logBtn.className = "btn btn-rover mt-3";
        logBtn.textContent = "Log Job";
        logBtn.addEventListener("click", () => logJob(car));

        let recordsBtn = document.createElement("button");
        recordsBtn.type = "button";
        recordsBtn.className = "btn btn-garage mt-3";
        recordsBtn.textContent = "View Records";
        recordsBtn.addEventListener("click", () => viewRecords(car));

        let actions = document.createElement("div");
        actions.className = "d-flex flex-wrap gap-2";
        actions.append(logBtn, recordsBtn);

        card.append(name, details, actions);
        col.append(card);
        list.append(col);
    });

    container.replaceChildren(title, list);
}

let addCar = () => {
    setActiveTab("addCar");
    let container = document.getElementById("newForm");
    container.innerHTML = `
        <h1>New Rover</h1>
        <form id="addCarForm" class="d-flex flex-column gap-3" novalidate>
            <div>
                <label for="make" class="form-label">Make</label>
                <input type="text" id="make" name="make" class="form-control" required placeholder="e.g., Land Rover">
            </div>
            <div>
                <label for="model" class="form-label">Model</label>
                <input type="text" id="model" name="model" class="form-control" required placeholder="e.g., LR4">
            </div>
            <div>
                <label for="year" class="form-label">Year</label>
                <input type="number" id="year" name="year" class="form-control" required min="1948" max="2100" placeholder="e.g., 2012">
            </div>
            <div>
                <label for="odometer" class="form-label">Odometer (miles)</label>
                <input type="number" id="odometer" name="odometer" class="form-control" min="0" value="0">
            </div>
            <div><button type="submit" class="btn btn-primary">Add to Garage</button></div>
        </form>
        <div id="formMessage" class="mt-3" role="status"></div>`;

    document.getElementById("addCarForm").addEventListener("submit", submitCar);
}

let submitCar = (event) => {
    event.preventDefault();
    let form = event.target;

    if (!form.checkValidity()) {
        form.classList.add("was-validated");
        return;
    }

    let data = new FormData(form);
    let car = new Car(
        data.get("make").trim(),
        data.get("model").trim(),
        parseInt(data.get("year"), 10),
        parseInt(data.get("odometer"), 10) || 0
    );
    garage.addCar(car);
    garage.print();

    form.reset();
    form.classList.remove("was-validated");

    // textContent keeps user input from being interpreted as HTML
    let message = document.getElementById("formMessage");
    message.textContent = `Added ${car} to your garage (${garage.size} total). `;
    message.className = "mt-3 alert alert-success";

    let link = document.createElement("a");
    link.href = "#";
    link.textContent = "View my garage";
    link.addEventListener("click", (e) => {
        e.preventDefault();
        viewGarage();
    });
    message.append(link);
}

let logJob = (car) => {
    let container = document.getElementById("newForm");
    let title = document.createElement("h1");
    title.textContent = `Log Job: ${car}`;

    let form = document.createElement("form");
    form.className = "d-flex flex-column gap-3";
    form.noValidate = true;
    form.innerHTML = `
        <div>
            <label for="jobName" class="form-label">Job</label>
            <input type="text" id="jobName" name="job" class="form-control" required placeholder="e.g., Oil Change or Tire Rotation">
        </div>
        <div>
            <label for="jobDate" class="form-label">Date</label>
            <input type="date" id="jobDate" name="date" class="form-control" required>
        </div>
        <div>
            <label for="jobDescription" class="form-label">Description</label>
            <textarea id="jobDescription" name="description" class="form-control" rows="3"></textarea>
        </div>
        <div class="d-flex flex-wrap gap-2">
            <button type="submit" class="btn btn-rover">Save Job</button>
            <button type="button" id="cancelJob" class="btn btn-outline-secondary">Back to Garage</button>
        </div>`;

    let message = document.createElement("div");
    message.className = "mt-3";
    message.setAttribute("role", "status");

    form.addEventListener("submit", (event) => {
        event.preventDefault();
        if (!form.checkValidity()) {
            form.classList.add("was-validated");
            return;
        }
        let data = new FormData(form);
        car.addJob(data.get("job").trim(), data.get("date"), data.get("description").trim());
        form.reset();
        form.classList.remove("was-validated");
        message.textContent = `Job logged for ${car} (${car.jobs.length} total).`;
        message.className = "mt-3 alert alert-success";
    });
    form.querySelector("#cancelJob").addEventListener("click", viewGarage);

    container.replaceChildren(title, form, message);
}

let viewRecords = (car) => {
    let container = document.getElementById("newForm");
    let title = document.createElement("h1");
    title.textContent = `Records: ${car}`;
    let nodes = [title];

    if (car.jobs.length === 0) {
        let none = document.createElement("p");
        none.textContent = "No jobs logged yet.";
        nodes.push(none);
    } else {
        let ul = document.createElement("ul");
        car.jobs.forEach((job) => {
            let li = document.createElement("li");
            li.textContent = `${job.date}: ${job.name}${job.description ? " - " + job.description : ""}`;
            ul.append(li);
        });
        nodes.push(ul);
    }

    let actions = document.createElement("div");
    actions.className = "d-flex flex-wrap gap-2 mt-3";

    let logBtn = document.createElement("button");
    logBtn.type = "button";
    logBtn.className = "btn btn-rover";
    logBtn.textContent = "Log Job";
    logBtn.addEventListener("click", () => logJob(car));

    let backBtn = document.createElement("button");
    backBtn.type = "button";
    backBtn.className = "btn btn-outline-secondary";
    backBtn.textContent = "Back to Garage";
    backBtn.addEventListener("click", viewGarage);

    let exportBtn = document.createElement("button");
    exportBtn.type = "button";
    exportBtn.className = "btn btn-garage";
    exportBtn.textContent = "Export";
    // Placeholder until PDF/CSV export is built
    exportBtn.addEventListener("click", () => alert("This feature is still being built."));

    actions.append(logBtn, exportBtn, backBtn);
    nodes.push(actions);

    container.replaceChildren(...nodes);
}
