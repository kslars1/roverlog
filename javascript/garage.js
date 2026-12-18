const usesBrowserStorage = (location = typeof window === "undefined" ? null : window.location) => {
    if (!location) return false;
    const previewPorts = ["5500", "5501", "8000", "8080", "8081", "5173", "4173", "4200"];
    const localHosts = ["localhost", "127.0.0.1", "[::1]"];
    if (location.protocol === "file:") return true;
    if (!location.hostname) return false;
    if (!localHosts.includes(location.hostname)) return true;
    return previewPorts.includes(location.port);
}

const browserGarageKey = "roverlog.garage.v1";

const readBrowserGarage = () => {
    let saved;
    try {
        saved = window.localStorage.getItem(browserGarageKey);
    } catch (error) {
        throw new Error("This browser could not read your demo garage. Check that browser storage is enabled.", { cause: error });
    }
    if (saved === null) {
        return [
            { id: 1, make: "Land Rover", model: "LR4", year: 2012, odometer: 0, jobs: [] },
            { id: 2, make: "Land Rover", model: "LR3", year: 2008, odometer: 0, jobs: [] },
            { id: 3, make: "Range Rover", model: "Sport", year: 2010, odometer: 0, jobs: [] }
        ];
    }
    try {
        const vehicles = JSON.parse(saved);
        if (!Array.isArray(vehicles) || vehicles.some((vehicle) =>
            !Number.isInteger(vehicle.id) || !Array.isArray(vehicle.jobs))) {
            throw new Error("Invalid garage data");
        }
        return vehicles;
    } catch (error) {
        throw new Error("This browser could not read your saved demo garage. Clear this site's browser storage to start again.", { cause: error });
    }
}

const saveBrowserGarage = (vehicles) => {
    try {
        window.localStorage.setItem(browserGarageKey, JSON.stringify(vehicles));
    } catch (error) {
        throw new Error("This browser could not save your demo garage. Check that browser storage is enabled and has space.", { cause: error });
    }
}

const browserApi = (url, options) => {
    const match = url.match(/^\/api\/vehicles(?:\/(\d+)\/jobs)?$/);
    if (!match) throw new Error("Garage page not found.");

    const vehicles = readBrowserGarage();
    const method = options.method || "GET";
    if (!match[1]) {
        if (method === "GET") {
            return vehicles.map(({ jobs, ...vehicle }) => ({ ...vehicle, jobCount: jobs.length }));
        }
        if (method === "POST") {
            const details = JSON.parse(options.body);
            const id = Math.max(0, ...vehicles.map((vehicle) => vehicle.id)) + 1;
            vehicles.push({ ...details, id, jobs: [] });
            saveBrowserGarage(vehicles);
            return { ...details, id, jobCount: 0 };
        }
    } else {
        const vehicle = vehicles.find((entry) => entry.id === Number(match[1]));
        if (!vehicle) throw new Error("Vehicle not found.");
        if (method === "GET") {
            return [...vehicle.jobs].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
        }
        if (method === "POST") {
            const details = JSON.parse(options.body);
            const id = Math.max(0, ...vehicle.jobs.map((job) => job.id)) + 1;
            const job = { ...details, id };
            vehicle.jobs.push(job);
            saveBrowserGarage(vehicles);
            return job;
        }
    }
    throw new Error("Garage action not found.");
}

const api = async (url, options = {}) => {
    if (usesBrowserStorage()) return browserApi(url, options);

    let response;
    try {
        response = await fetch(url, {
            ...options,
            headers: { "Content-Type": "application/json", ...options.headers }
        });
    } catch (error) {
        if (error.name === "TypeError") {
            throw new Error("Cannot reach the RoverLog server. Run npm start, then open http://127.0.0.1:3000 instead of a static preview.");
        }
        throw error;
    }

    const contentType = (response.headers?.get("content-type") || "").split(";")[0].trim().toLowerCase();
    const isJson = contentType === "application/json" || contentType.endsWith("+json");
    if ((response.status === 404 || response.status === 405) && !isJson) {
        throw new Error(`The RoverLog API is unavailable at ${url} (HTTP ${response.status}). Run npm start and open http://127.0.0.1:3000 instead of Live Server or a static preview.`);
    }
    if (contentType && !isJson) {
        throw new Error(`Expected JSON from ${url}, but received ${contentType} (HTTP ${response.status}). Run npm start and open http://127.0.0.1:3000 instead of Live Server or a static preview.`);
    }

    let result;
    try {
        result = await response.json();
    } catch (error) {
        if (error.name === "SyntaxError") {
            throw new Error(`The RoverLog server returned invalid JSON from ${url} (HTTP ${response.status}). Check the server terminal and make sure you opened http://127.0.0.1:3000 instead of a static preview.`);
        }
        throw error;
    }
    if (!response.ok) throw new Error(result?.error || `Request failed (${response.status}).`);
    return result;
}

class Garage {
    constructor() {
        this.cars = [];
    }

    load = async () => {
        const vehicles = await api("/api/vehicles");
        this.cars = vehicles.map(({ make, model, year, odometer, id, jobCount }) =>
            new Car(make, model, year, odometer, id, jobCount));
    }

    addCar = async (car) => {
        if (!(car instanceof Car)) {
            throw new TypeError("addCar expects a Car instance");
        }
        const saved = await api("/api/vehicles", {
            method: "POST",
            body: JSON.stringify({
                make: car.make, model: car.model, year: car.year, odometer: car.odometer
            })
        });
        car.id = saved.id;
        this.cars.push(car);
        return car;
    }

    findCar = (make, model) =>
        this.cars.find(c => c.make === make && c.model === model);

    get size() {
        return this.cars.length;
    }

    print = () => {
        console.table(this.cars.map(c => ({
            Make: c.make,
            Model: c.model,
            Year: c.year,
            Odometer: c.odometer,
            Jobs: c.jobCount
        })));
    }
}

const garage = new Garage();