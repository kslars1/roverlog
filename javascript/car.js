class Car {
    constructor(make, model, year, odometer = 0, id = null, jobCount = 0) {
        if (!Number.isInteger(year)) {
            throw new TypeError("Car requires a year, e.g. new Car('Land Rover', 'LR4', 2012)");
        }
        this.make = make;
        this.model = model;
        this.year = year;
        this.odometer = odometer;
        this.id = id;
        this.jobCount = jobCount;
    }

    addJob = async (details) => {
        const job = await api(`/api/vehicles/${this.id}/jobs`, {
            method: "POST",
            body: JSON.stringify(details)
        });
        this.jobCount += 1;
        return job;
    }

    loadJobs = () => api(`/api/vehicles/${this.id}/jobs`);

    toString = () => `${this.year} ${this.make} ${this.model}`;
}
