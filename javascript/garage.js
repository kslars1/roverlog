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
    if (contentType && contentType !== "application/json" && !contentType.endsWith("+json")) {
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