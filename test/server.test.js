const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { createApp, databaseConfig } = require("../server");

test("database configuration selects a socket only when explicitly configured", () => {
    const tcp = databaseConfig({ DB_USER: "test", DB_HOST: "example", DB_PORT: "3307" });
    assert.equal(tcp.host, "example");
    assert.equal(tcp.port, 3307);
    assert.equal(tcp.socketPath, undefined);
    const socket = databaseConfig({ DB_USER: "test", DB_SOCKET: "test-socket", DB_HOST: "example" });
    assert.equal(socket.socketPath, "test-socket");
    assert.equal(socket.host, undefined);
});

function fakeDatabase() {
    const vehicles = [];
    const jobs = [];
    return {
        async execute(sql, params = []) {
            if (sql.includes("COUNT(j.id)")) {
                return [vehicles.map((vehicle) => ({
                    ...vehicle, jobCount: jobs.filter((job) => job.vehicleId === vehicle.id).length
                }))];
            }
            if (sql.startsWith("INSERT INTO vehicles")) {
                const [make, model, year, odometer] = params;
                vehicles.push({ id: vehicles.length + 1, make, model, year, odometer });
                return [{ insertId: vehicles.length }];
            }
            if (sql.startsWith("SELECT id FROM vehicles")) {
                return [vehicles.filter((vehicle) => vehicle.id === params[0])];
            }
            if (sql.startsWith("INSERT INTO maintenance_jobs")) {
                const [vehicleId, date, mileage, notes, tools, parts, timeMinutes, totalCost] = params;
                jobs.push({ id: jobs.length + 1, vehicleId, date, mileage, notes, tools, parts, timeMinutes, totalCost });
                return [{ insertId: jobs.length }];
            }
            if (sql.includes("FROM maintenance_jobs WHERE")) {
                return [jobs.filter((job) => job.vehicleId === params[0]).map(({ vehicleId, ...job }) => job)];
            }
            throw new Error(`Unexpected SQL: ${sql}`);
        }
    };
}

async function withServer(db, run) {
    const server = createApp(db).listen(0, "127.0.0.1");
    await new Promise((resolve) => server.once("listening", resolve));
    const base = `http://127.0.0.1:${server.address().port}`;
    try {
        await run(base);
    } finally {
        await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    }
}

async function post(base, path, body) {
    return fetch(base + path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
    });
}

test("vehicles and maintenance jobs can be saved and loaded by vehicle", async () => {
    const db = fakeDatabase();
    await withServer(db, async (base) => {
        let response = await post(base, "/api/vehicles", {
            make: " Land Rover ", model: "LR4", year: 2012, odometer: 119115
        });
        assert.equal(response.status, 201);
        assert.equal((await response.json()).make, "Land Rover");
        response = await post(base, "/api/vehicles", { make: "Land Rover", model: "LR3", year: 2008, odometer: 0 });
        assert.equal(response.status, 201);
        response = await post(base, "/api/vehicles/1/jobs", {
            date: "2026-12-14", mileage: 119115, notes: "Oil change", tools: "Wrench",
            parts: "Filter", timeMinutes: 45, totalCost: "118.50"
        });
        assert.equal(response.status, 201);
        assert.deepEqual(await response.json(), {
            id: 1, date: "2026-12-14", mileage: 119115, notes: "Oil change", tools: "Wrench",
            parts: "Filter", timeMinutes: 45, totalCost: "118.50"
        });
        const vehicles = await (await fetch(base + "/api/vehicles")).json();
        assert.deepEqual(vehicles.map((vehicle) => vehicle.jobCount), [1, 0]);
        const jobs = await (await fetch(base + "/api/vehicles/1/jobs")).json();
        assert.equal(jobs[0].date, "2026-12-14");
        assert.equal(jobs[0].totalCost, "118.50");
        assert.equal(jobs[0].tools, "Wrench");
        assert.equal(jobs[0].parts, "Filter");
        assert.equal(jobs[0].timeMinutes, 45);
        assert.deepEqual(await (await fetch(base + "/api/vehicles/2/jobs")).json(), []);
    });
    await withServer(db, async (base) => {
        assert.equal((await (await fetch(base + "/api/vehicles")).json()).length, 2);
    });
});

test("invalid inputs and unknown vehicles are rejected", async () => {
    await withServer(fakeDatabase(), async (base) => {
        assert.equal((await post(base, "/api/vehicles", {
            make: " ", model: "LR4", year: 2012, odometer: 0
        })).status, 400);
        assert.equal((await post(base, "/api/vehicles/1/jobs", {
            date: "2026-02-30", mileage: 1, notes: "Oil change", tools: "", parts: "", timeMinutes: null, totalCost: null
        })).status, 400);
        assert.equal((await post(base, "/api/vehicles/1/jobs", {
            date: "2026-12-14", mileage: -1, notes: "Oil change", tools: "", parts: "", timeMinutes: null, totalCost: null
        })).status, 400);
        assert.equal((await post(base, "/api/vehicles/1/jobs", {
            date: "2026-12-14", mileage: 1, notes: "Oil change", tools: "", parts: "", timeMinutes: null, totalCost: "1.999"
        })).status, 400);
        assert.equal((await post(base, "/api/vehicles/1/jobs", {
            date: "2026-12-14", mileage: 1, notes: "Oil change", tools: "", parts: "", timeMinutes: null, totalCost: null
        })).status, 404);
        assert.equal((await fetch(base + "/api/vehicles/1/jobs")).status, 404);
    });
});

test("static access excludes database configuration and SQL schema", async () => {
    await withServer(fakeDatabase(), async (base) => {
        assert.equal((await fetch(base + "/")).status, 200);
        assert.equal((await fetch(base + "/html/app.html")).status, 200);
        assert.equal((await fetch(base + "/.env")).status, 404);
        assert.equal((await fetch(base + "/schema.sql")).status, 404);
    });
});

test("garage client saves and reloads vehicles and jobs through the API", async () => {
    await withServer(fakeDatabase(), async (base) => {
        const context = vm.createContext({
            fetch: (url, options) => fetch(base + url, options)
        });
        for (const filename of ["car.js", "garage.js"]) {
            const source = fs.readFileSync(path.join(__dirname, "..", "javascript", filename), "utf8");
            vm.runInContext(source, context);
        }
        await vm.runInContext(`(async () => {
            const car = await garage.addCar(new Car("Land Rover", "LR4", 2012, 119115));
            await car.addJob({
                date: "2026-12-14", mileage: 119115, notes: "Oil change",
                tools: "", parts: "", timeMinutes: null, totalCost: null
            });
            await garage.load();
            const loaded = garage.cars[0];
            const jobs = await loaded.loadJobs();
            if (loaded.id !== car.id || loaded.jobCount !== 1 ||
                jobs.length !== 1 || jobs[0].mileage !== 119115 || jobs[0].timeMinutes !== null) {
                throw new Error("Garage data did not survive reloading");
            }
        })()`, context);
    });
});

test("garage API explains HTML, invalid JSON, and unreachable servers without hiding API errors", async () => {
    let response;
    let failure;
    const context = vm.createContext({
        fetch: async () => {
            if (failure) throw failure;
            return response;
        }
    });
    const source = fs.readFileSync(path.join(__dirname, "..", "javascript", "garage.js"), "utf8");
    vm.runInContext(source, context);

    const request = () => vm.runInContext('api("/api/vehicles")', context);
    response = new Response("<!DOCTYPE html><title>Static preview</title>", {
        headers: { "Content-Type": "text/html; charset=utf-8" }
    });
    await assert.rejects(request(), {
        message: "Expected JSON from /api/vehicles, but received text/html (HTTP 200). Run npm start and open http://127.0.0.1:3000 instead of Live Server or a static preview."
    });

    response = new Response("<!DOCTYPE html>", { status: 404, headers: { "Content-Type": "text/html" } });
    await assert.rejects(request(), /RoverLog API is unavailable at \/api\/vehicles \(HTTP 404\)/);

    response = new Response("", { status: 405 });
    await assert.rejects(request(), /RoverLog API is unavailable at \/api\/vehicles \(HTTP 405\)/);

    response = new Response("not JSON", { headers: { "Content-Type": "application/json" } });
    await assert.rejects(request(), /returned invalid JSON from \/api\/vehicles \(HTTP 200\)/);

    response = new Response(JSON.stringify({ error: "Database unavailable" }), {
        status: 500, headers: { "Content-Type": "application/json; charset=utf-8" }
    });
    await assert.rejects(request(), { message: "Database unavailable" });

    response = new Response(JSON.stringify({ error: "Vehicle not found." }), {
        status: 404, headers: { "Content-Type": "application/json" }
    });
    await assert.rejects(request(), { message: "Vehicle not found." });

    response = new Response("[]", { headers: { "Content-Type": "application/vnd.roverlog+json" } });
    assert.equal(Array.isArray(await request()), true);

    failure = new TypeError("Failed to fetch");
    await assert.rejects(request(), /Cannot reach the RoverLog server\. Run npm start/);
});

test("static previews use browser storage while the database-backed app uses the API", () => {
    const garageSource = fs.readFileSync(path.join(__dirname, "..", "javascript", "garage.js"), "utf8");
    const context = vm.createContext({ URL });
    vm.runInContext(garageSource, context);
    const usesStorage = (url) => {
        context.location = new URL(url);
        return vm.runInContext("usesBrowserStorage(location)", context);
    };

    assert.equal(usesStorage("http://127.0.0.1:5500/html/app.html#garage"), true);
    assert.equal(usesStorage("http://localhost:8080/html/app.html?from=preview"), true);
    assert.equal(usesStorage("http://[::1]:5173/html/app.html"), true);
    assert.equal(usesStorage("file:///project/html/app.html#garage"), true);
    assert.equal(usesStorage("http://127.0.0.1:3000/html/app.html"), false);
    assert.equal(usesStorage("http://localhost:3001/html/app.html"), false);
    assert.equal(usesStorage("https://roverlog.app/html/app.html"), true);
    assert.equal(usesStorage("https://example.com:5500/html/app.html"), true);

    const note = { hidden: true };
    context.window = { location: new URL("https://roverlog.app/html/app.html") };
    context.document = { getElementById: (id) => id === "demoGarageNote" ? note : { addEventListener() {} } };
    context.header = () => {};
    context.viewGarage = () => {};
    let addCarCalled = false;
    context.addCar = () => { addCarCalled = true; };
    const mainSource = fs.readFileSync(path.join(__dirname, "..", "javascript", "main.js"), "utf8");
    vm.runInContext(mainSource, context);
    vm.runInContext("window.onload()", context);
    assert.equal(note.hidden, false);
    assert.equal(addCarCalled, true);
    context.window.location = new URL("http://127.0.0.1:3000/html/app.html");
    vm.runInContext("window.onload()", context);
    assert.equal(note.hidden, true);
});

test("public garage works and persists cars and jobs per browser without calling the API", async () => {
    let requests = 0;
    const elements = new Map();
    const storage = new Map();
    const localStorage = {
        getItem: (key) => storage.get(key) ?? null,
        setItem: (key, value) => storage.set(key, value)
    };
    const getElement = (id) => {
        if (!elements.has(id)) {
            elements.set(id, {
                children: [],
                classList: { toggle() {} },
                setAttribute() {},
                addEventListener() {},
                append(...children) { this.children.push(...children); },
                replaceChildren(...children) { this.children = children; }
            });
        }
        return elements.get(id);
    };
    const createContext = (browserStorage = localStorage) => {
        const context = vm.createContext({
            URL,
            window: { location: new URL("https://roverlog.app/html/app.html"), localStorage: browserStorage },
            fetch: () => { requests++; throw new Error("Should not call the public API"); },
            document: {
                getElementById: getElement,
                createElement: () => ({
                    children: [],
                    setAttribute(name, value) { this[name] = value; },
                    addEventListener() {},
                    append(...children) { this.children.push(...children); },
                    replaceChildren(...children) { this.children = children; }
                })
            }
        });
        for (const filename of ["car.js", "garage.js", "buttons.js"]) {
            const source = fs.readFileSync(path.join(__dirname, "..", "javascript", filename), "utf8");
            vm.runInContext(source, context);
        }
        return context;
    };
    const context = createContext();
    const container = getElement("newForm");

    vm.runInContext("addCar()", context);
    assert.match(container.innerHTML, /<form id="addCarForm"/);
    await vm.runInContext("viewGarage()", context);
    assert.equal(container.children[0].textContent, "My Garage");
    assert.equal(container.children[1].children.length, 3);

    await vm.runInContext(`(async () => {
        const car = await garage.addCar(new Car("Land Rover", "Defender", 2020, 1234));
        await car.addJob({ date: "2026-12-18", mileage: 1234, notes: "Oil change", tools: "", parts: "", timeMinutes: null, totalCost: null });
        await car.addJob({ date: "2026-12-17", mileage: 1200, notes: "Tires", tools: "", parts: "", timeMinutes: null, totalCost: null });
    })()`, context);
    const refreshed = createContext();
    await vm.runInContext(`(async () => {
        await garage.load();
        const car = garage.cars.find((entry) => entry.model === "Defender");
        const jobs = await car.loadJobs();
        if (garage.cars.length !== 4 || car.id !== 4 || car.jobCount !== 2 ||
            jobs.map((job) => job.notes).join(",") !== "Oil change,Tires") {
            throw new Error("Browser garage did not survive a refresh");
        }
    })()`, refreshed);
    const separateBrowser = createContext({ getItem: () => null, setItem() {} });
    await vm.runInContext("garage.load()", separateBrowser);
    assert.equal(vm.runInContext("garage.cars.length", separateBrowser), 3);
    assert.equal(requests, 0);

    const html = fs.readFileSync(path.join(__dirname, "..", "html", "app.html"), "utf8");
    assert.match(html, /Demo garage: your cars and jobs are saved only in this browser/);
    assert.doesNotMatch(html, /localAppHint|npm start|127\.0\.0\.1/);
});

test("job success links to records for the same vehicle without showing a link on failure", async () => {
    class Element {
        constructor(tagName) {
            this.tagName = tagName;
            this.children = [];
            this.listeners = {};
            this.classList = { add() {}, remove() {} };
            this.attributes = {};
        }
        set textContent(value) {
            this.text = value;
            this.children = [];
        }
        get textContent() {
            return (this.text ?? "") + this.children.map((child) => child.textContent).join("");
        }
        setAttribute(name, value) { this.attributes[name] = value; }
        append(...children) { this.children.push(...children); }
        replaceChildren(...children) { this.text = ""; this.children = children; }
        addEventListener(name, listener) { this.listeners[name] = listener; }
        emit(name, event = {}) { return this.listeners[name](event); }
        checkValidity() { return true; }
        reset() {}
        querySelector(selector) {
            if (!this.controls) {
                this.controls = {
                    "button[type=submit]": new Element("button"),
                    "#cancelJob": new Element("button")
                };
            }
            return this.controls[selector];
        }
    }

    const container = new Element("div");
    const context = vm.createContext({
        document: {
            getElementById: () => container,
            createElement: (tagName) => new Element(tagName)
        },
        FormData: class {
            get(name) {
                return { date: "2026-12-14", mileage: "120000", notes: "Oil change" }[name] ?? "";
            }
        }
    });
    for (const filename of ["garage.js", "buttons.js"]) {
        const source = fs.readFileSync(path.join(__dirname, "..", "javascript", filename), "utf8");
        vm.runInContext(source, context);
    }

    let fail = true;
    let loads = 0;
    const car = {
        jobCount: 0,
        toString: () => "2012 Land Rover LR4",
        async addJob() {
            if (fail) throw new Error("Unavailable");
            this.jobCount++;
        },
        async loadJobs() {
            loads++;
            return [{ date: "2026-12-14", mileage: 120000, notes: "Oil change", timeMinutes: null, totalCost: null }];
        }
    };
    context.car = car;
    vm.runInContext("logJob(car)", context);
    const form = container.children[1];
    const message = container.children[2];
    const event = () => ({ target: form, preventDefault() { this.prevented = true; } });

    await form.emit("submit", event());
    assert.equal(message.textContent, "Could not save job: Unavailable");
    assert.equal(message.children.length, 0);

    fail = false;
    await form.emit("submit", event());
    assert.equal(message.textContent, "Job logged for 2012 Land Rover LR4 (1 total). View records");
    assert.equal(message.className, "mt-3 alert alert-success");
    assert.equal(message.children.length, 1);
    assert.equal(message.children[0].tagName, "a");
    assert.equal(message.children[0].href, "#");

    await form.emit("submit", event());
    assert.equal(message.textContent, "Job logged for 2012 Land Rover LR4 (2 total). View records");
    assert.equal(message.children.length, 1);
    const click = event();
    message.children[0].emit("click", click);
    assert.equal(click.prevented, true);
    assert.equal(loads, 1);
    await new Promise(setImmediate);
    assert.equal(container.children[0].textContent, "Records: 2012 Land Rover LR4");
    assert.equal(container.children[1].children[0].textContent, "2026-12-14: Oil change (120,000 miles)");
});
