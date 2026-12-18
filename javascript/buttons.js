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

let viewVersion = 0;

let viewGarage = async () => {
    const version = ++viewVersion;
    setActiveTab("viewGarage");
    let container = document.getElementById("newForm");
    let title = document.createElement("h1");
    title.textContent = "My Garage";
    let status = document.createElement("p");
    status.setAttribute("role", "status");
    status.textContent = "Loading garage...";
    container.replaceChildren(title, status);
    try {
        await garage.load();
    } catch (error) {
        if (version === viewVersion) status.textContent = `Could not load garage: ${error.message}`;
        return;
    }
    if (version !== viewVersion) return;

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
        details.textContent = `${car.odometer.toLocaleString()} miles · ${car.jobCount} jobs logged`;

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
    ++viewVersion;
    setActiveTab("addCar");
    let container = document.getElementById("newForm");
    container.innerHTML = `
        <h1>New Rover</h1>
        <form id="addCarForm" class="d-flex flex-column gap-3" novalidate>
            <div>
                <label for="make" class="form-label">Make</label>
                <input type="text" id="make" name="make" class="form-control" required maxlength="100" placeholder="e.g., Land Rover">
            </div>
            <div>
                <label for="model" class="form-label">Model</label>
                <input type="text" id="model" name="model" class="form-control" required maxlength="100" placeholder="e.g., LR4">
            </div>
            <div>
                <label for="year" class="form-label">Year</label>
                <input type="number" id="year" name="year" class="form-control" required min="1948" max="2100" placeholder="e.g., 2012">
            </div>
            <div>
                <label for="odometer" class="form-label">Odometer (miles)</label>
                <input type="number" id="odometer" name="odometer" class="form-control" min="0" max="4294967295" value="0">
            </div>
            <div><button type="submit" class="btn btn-primary">Add to Garage</button></div>
        </form>
        <div id="formMessage" class="mt-3" role="status"></div>`;

    document.getElementById("addCarForm").addEventListener("submit", submitCar);
}

let submitCar = async (event) => {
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
    const message = document.getElementById("formMessage");
    const submit = form.querySelector("button[type=submit]");
    submit.disabled = true;
    try {
        await garage.addCar(car);
    } catch (error) {
        message.textContent = `Could not save vehicle: ${error.message}`;
        message.className = "mt-3 alert alert-danger";
        submit.disabled = false;
        return;
    }
    submit.disabled = false;

    form.reset();
    form.classList.remove("was-validated");

    // textContent keeps user input from being interpreted as HTML
    message.textContent = `Added ${car} to your garage. `;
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
    ++viewVersion;
    let container = document.getElementById("newForm");
    let title = document.createElement("h1");
    title.textContent = `Log Job: ${car}`;

    let form = document.createElement("form");
    form.className = "d-flex flex-column gap-3";
    form.noValidate = true;
    form.innerHTML = `
        <div>
            <label for="jobDate" class="form-label">Date</label>
            <input type="date" id="jobDate" name="date" class="form-control" required min="1000-01-01" max="9999-12-31">
        </div>
        <div>
            <label for="jobMileage" class="form-label">Mileage</label>
            <input type="number" id="jobMileage" name="mileage" class="form-control" required min="0" max="4294967295">
        </div>
        <div>
            <label for="jobNotes" class="form-label">Job notes</label>
            <textarea id="jobNotes" name="notes" class="form-control" rows="3" required maxlength="10000" placeholder="e.g., Oil change or tire rotation"></textarea>
        </div>
        <div>
            <label for="jobTools" class="form-label">Tools used (optional)</label>
            <textarea id="jobTools" name="tools" class="form-control" rows="2" maxlength="10000"></textarea>
        </div>
        <div>
            <label for="jobParts" class="form-label">Parts used (optional)</label>
            <textarea id="jobParts" name="parts" class="form-control" rows="2" maxlength="10000"></textarea>
        </div>
        <div>
            <label for="jobTime" class="form-label">Time in minutes (optional)</label>
            <input type="number" id="jobTime" name="timeMinutes" class="form-control" min="0" max="4294967295" step="1">
        </div>
        <div>
            <label for="jobCost" class="form-label">Total cost in dollars (optional)</label>
            <input type="number" id="jobCost" name="totalCost" class="form-control" min="0" max="9999999999.99" step="0.01">
        </div>
        <div class="d-flex flex-wrap gap-2">
            <button type="submit" class="btn btn-rover">Save Job</button>
            <button type="button" id="cancelJob" class="btn btn-outline-secondary">Back to Garage</button>
        </div>`;

    let message = document.createElement("div");
    message.className = "mt-3";
    message.setAttribute("role", "status");

    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (!form.checkValidity()) {
            form.classList.add("was-validated");
            return;
        }
        let data = new FormData(form);
        const submit = form.querySelector("button[type=submit]");
        submit.disabled = true;
        try {
            await car.addJob({
                date: data.get("date"),
                mileage: Number(data.get("mileage")),
                notes: data.get("notes").trim(),
                tools: data.get("tools").trim(),
                parts: data.get("parts").trim(),
                timeMinutes: data.get("timeMinutes") === "" ? null : Number(data.get("timeMinutes")),
                totalCost: data.get("totalCost") === "" ? null : data.get("totalCost")
            });
        } catch (error) {
            message.textContent = `Could not save job: ${error.message}`;
            message.className = "mt-3 alert alert-danger";
            submit.disabled = false;
            return;
        }
        submit.disabled = false;
        form.reset();
        form.classList.remove("was-validated");
        message.textContent = `Job logged for ${car} (${car.jobCount} total). `;
        message.className = "mt-3 alert alert-success";

        let link = document.createElement("a");
        link.href = "#";
        link.textContent = "View records";
        link.addEventListener("click", (e) => {
            e.preventDefault();
            viewRecords(car);
        });
        message.append(link);
    });
    form.querySelector("#cancelJob").addEventListener("click", viewGarage);

    container.replaceChildren(title, form, message);
}

let viewRecords = async (car) => {
    const version = ++viewVersion;
    let container = document.getElementById("newForm");
    let title = document.createElement("h1");
    title.textContent = `Records: ${car}`;
    let status = document.createElement("p");
    status.setAttribute("role", "status");
    status.textContent = "Loading records...";
    container.replaceChildren(title, status);
    let jobs;
    try {
        jobs = await car.loadJobs();
    } catch (error) {
        if (version === viewVersion) status.textContent = `Could not load records: ${error.message}`;
        return;
    }
    if (version !== viewVersion) return;
    let nodes = [title];

    if (jobs.length === 0) {
        let none = document.createElement("p");
        none.textContent = "No jobs logged yet.";
        nodes.push(none);
    } else {
        let ul = document.createElement("ul");
        jobs.forEach((job) => {
            let li = document.createElement("li");
            let details = [
                `${job.date}: ${job.notes} (${job.mileage.toLocaleString()} miles)`,
                job.tools ? `Tools: ${job.tools}` : "",
                job.parts ? `Parts: ${job.parts}` : "",
                job.timeMinutes !== null ? `Time: ${job.timeMinutes} minutes` : "",
                job.totalCost !== null ? `Cost: $${job.totalCost}` : ""
            ];
            li.textContent = details.filter(Boolean).join(" - ");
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
