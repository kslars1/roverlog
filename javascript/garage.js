const api = async (url, options = {}) => {
    const response = await fetch(url, {
        ...options,
        headers: { "Content-Type": "application/json", ...options.headers }
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || `Request failed (${response.status}).`);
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