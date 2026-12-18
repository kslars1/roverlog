const express = require("express");
const mysql = require("mysql2/promise");
const path = require("node:path");

const maxMileage = 4294967295;

function isText(value, maxLength) {
    return typeof value === "string" && value.trim().length > 0 && value.trim().length <= maxLength;
}

function isMileage(value) {
    return Number.isInteger(value) && value >= 0 && value <= maxMileage;
}

function isDate(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value &&
        value >= "1000-01-01" && value <= "9999-12-31";
}

function createApp(db) {
    const app = express();
    app.use(express.json({ limit: "256kb" }));

    app.get("/api/vehicles", async (req, res, next) => {
        try {
            const [rows] = await db.execute(
                `SELECT v.id, v.make, v.model, v.year, v.odometer, COUNT(j.id) AS jobCount
                 FROM vehicles v LEFT JOIN maintenance_jobs j ON j.vehicle_id = v.id
                 GROUP BY v.id, v.make, v.model, v.year, v.odometer ORDER BY v.id`
            );
            res.json(rows);
        } catch (error) {
            next(error);
        }
    });

    app.post("/api/vehicles", async (req, res, next) => {
        const { make, model, year, odometer } = req.body || {};
        if (!isText(make, 100) || !isText(model, 100) ||
            !Number.isInteger(year) || year < 1948 || year > 2100 || !isMileage(odometer)) {
            return res.status(400).json({ error: "Enter a make, model, valid year, and non-negative odometer." });
        }
        try {
            const [result] = await db.execute(
                "INSERT INTO vehicles (make, model, year, odometer) VALUES (?, ?, ?, ?)",
                [make.trim(), model.trim(), year, odometer]
            );
            res.status(201).json({ id: result.insertId, make: make.trim(), model: model.trim(), year, odometer, jobCount: 0 });
        } catch (error) {
            next(error);
        }
    });

    app.get("/api/vehicles/:id/jobs", async (req, res, next) => {
        const id = Number(req.params.id);
        if (!Number.isSafeInteger(id) || id < 1 || id > maxMileage) {
            return res.status(400).json({ error: "Invalid vehicle ID." });
        }
        try {
            const [vehicles] = await db.execute("SELECT id FROM vehicles WHERE id = ?", [id]);
            if (vehicles.length === 0) return res.status(404).json({ error: "Vehicle not found." });
            const [rows] = await db.execute(
                `SELECT id, service_date AS date, mileage, notes, tools, parts,
                        time_minutes AS timeMinutes, total_cost AS totalCost
                 FROM maintenance_jobs WHERE vehicle_id = ? ORDER BY service_date DESC, id DESC`, [id]
            );
            res.json(rows);
        } catch (error) {
            next(error);
        }
    });

    app.post("/api/vehicles/:id/jobs", async (req, res, next) => {
        const id = Number(req.params.id);
        const { date, mileage, notes, tools, parts, timeMinutes, totalCost } = req.body || {};
        if (!Number.isSafeInteger(id) || id < 1 || id > maxMileage ||
            !isDate(date) || !isMileage(mileage) || !isText(notes, 10000) ||
            typeof tools !== "string" || tools.length > 10000 ||
            typeof parts !== "string" || parts.length > 10000 ||
            (timeMinutes !== null && !isMileage(timeMinutes)) ||
            (totalCost !== null && (typeof totalCost !== "string" || !/^\d{1,10}(\.\d{1,2})?$/.test(totalCost)))) {
            return res.status(400).json({ error: "Enter a valid date, mileage, and notes. Check tools, parts, time, and total cost." });
        }
        try {
            const [vehicles] = await db.execute("SELECT id FROM vehicles WHERE id = ?", [id]);
            if (vehicles.length === 0) return res.status(404).json({ error: "Vehicle not found." });
            const [result] = await db.execute(
                `INSERT INTO maintenance_jobs (vehicle_id, service_date, mileage, notes, tools, parts, time_minutes, total_cost)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                [id, date, mileage, notes.trim(), tools.trim(), parts.trim(), timeMinutes, totalCost]
            );
            res.status(201).json({
                id: result.insertId, date, mileage, notes: notes.trim(), tools: tools.trim(),
                parts: parts.trim(), timeMinutes, totalCost
            });
        } catch (error) {
            next(error);
        }
    });

    app.use("/api", (req, res) => res.status(404).json({ error: "API endpoint not found." }));
    app.use("/css", express.static(path.join(__dirname, "css")));
    app.use("/html", express.static(path.join(__dirname, "html")));
    app.use("/images", express.static(path.join(__dirname, "images")));
    app.use("/javascript", express.static(path.join(__dirname, "javascript")));
    app.get("/", (req, res) => res.sendFile(path.join(__dirname, "index.html")));
    app.get("/index.html", (req, res) => res.sendFile(path.join(__dirname, "index.html")));

    app.use((error, req, res, next) => {
        if (error.type === "entity.parse.failed") {
            return res.status(400).json({ error: "Invalid JSON." });
        }
        if (error.type === "entity.too.large") {
            return res.status(413).json({ error: "Request is too large." });
        }
        console.error(error);
        res.status(500).json({ error: "Server error. Check the server terminal." });
    });
    return app;
}

function databaseConfig(env) {
    return {
        ...(env.DB_SOCKET
            ? { socketPath: env.DB_SOCKET }
            : { host: env.DB_HOST || "127.0.0.1", port: Number(env.DB_PORT || 3306) }),
        user: env.DB_USER,
        password: env.DB_PASSWORD || "",
        database: env.DB_NAME || "jobs",
        dateStrings: true,
        connectionLimit: 10
    };
}

async function start() {
    if (!process.env.DB_USER) throw new Error("Set DB_USER in .env before starting the server.");
    const db = mysql.createPool(databaseConfig(process.env));
    try {
        await db.query("SELECT 1");
    } catch (error) {
        await db.end();
        throw error;
    }
    const port = Number(process.env.PORT || 3000);
    createApp(db).listen(port, "127.0.0.1", () => {
        console.log(`RoverLog is running at http://127.0.0.1:${port}`);
    });
}

if (require.main === module) {
    start().catch((error) => {
        console.error("Could not start RoverLog:", error.message);
        process.exitCode = 1;
    });
}

module.exports = { createApp, databaseConfig };
