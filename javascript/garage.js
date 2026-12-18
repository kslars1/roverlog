const getStaticPreviewRedirect = (location) => {
    const previewPorts = ["5500", "5501", "8000", "8080", "8081", "5173", "4173", "4200"];
    const localHosts = ["localhost", "127.0.0.1", "[::1]"];
    const isPreview = (location.protocol === "http:" || location.protocol === "https:") &&
        localHosts.includes(location.hostname) && previewPorts.includes(location.port);
    if (!isPreview && location.protocol !== "file:") return null;

    const target = new URL("http://127.0.0.1:3000/html/app.html");
    target.search = location.search;
    target.hash = location.hash;
    return target.href;
}

const api = async (url, options = {}) => {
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