CREATE TABLE IF NOT EXISTS vehicles (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    make VARCHAR(100) NOT NULL,
    model VARCHAR(100) NOT NULL,
    year SMALLINT UNSIGNED NOT NULL,
    odometer INT UNSIGNED NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS maintenance_jobs (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    vehicle_id INT UNSIGNED NOT NULL,
    service_date DATE NOT NULL,
    mileage INT UNSIGNED NOT NULL,
    notes TEXT NOT NULL,
    tools TEXT NOT NULL,
    parts TEXT NOT NULL,
    time_minutes INT UNSIGNED,
    total_cost DECIMAL(12, 2),
    FOREIGN KEY (vehicle_id) REFERENCES vehicles(id)
);
