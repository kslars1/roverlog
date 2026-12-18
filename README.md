# RoverLog local setup

The garage uses a Node.js server and MySQL. The server runs only on your computer;
this is not yet a multi-user application. It has no login or access control, and
everyone using the server shares the same garage. Do not expose it to the internet.
The signup page is still a demo.

## Requirements

- Node.js 22.9 or newer and npm.
- MySQL with a `jobs` database and an account that can create tables and read and
  write rows in it.

## Set up the database

From a terminal in this project folder, run:

```sh
mysql -u your_mysql_user -p jobs < schema.sql
```

Enter your MySQL password when prompted. To use a different database, replace
`jobs` in the command and set `DB_NAME` to the same name in `.env`. This creates `vehicles` and
`maintenance_jobs` if they do not already exist. It does not modify or import
your existing `oil_change` table; those rows remain there. Each new maintenance
job belongs to a vehicle. If either new table already exists with a different
structure, this script will not update it.

Each job has a date, mileage, and notes. Tools, parts, time in whole minutes,
and total cost in dollars are optional. The shared jobs table links each record
to its vehicle; it does not create a separate table for each car.

## Start the application

```sh
npm install
cp .env.example .env
```

Edit `.env` and set `DB_USER` and `DB_PASSWORD` to your MySQL credentials. Change
the host, port, or database name only if your setup differs. Quote values in
`.env` if they contain characters such as `#`. The `.env` file is
private configuration and is ignored by Git. Then run:

```sh
npm start
```

On Linux, if MySQL reports that `caching_sha2_password` requires an RSA public
key, use a local Unix socket instead. Run `SHOW VARIABLES LIKE 'socket';` in the
MySQL prompt, then set `DB_SOCKET` in `.env` to the displayed value. When
`DB_SOCKET` is set, the app uses it instead of `DB_HOST` and `DB_PORT`. This
avoids retrieving the server's public key over an unverified connection.

Open http://127.0.0.1:3000 and use **My Garage** to add a vehicle, log a job,
and view its records. Refresh the page to see the saved data. Keep the server
terminal open; errors are reported there and in the page.

Do not open `index.html` with VS Code Live Server, another static preview, or
directly from disk: those can show the page but do not run the `/api/vehicles`
endpoint. If the garage reports that it received HTML instead of JSON, open
http://127.0.0.1:3000 in your browser while `npm start` is running. If you
changed `PORT` in `.env`, use that port instead. If the page reports that it
cannot reach the server, check that `npm start` is still running and that its
terminal shows `RoverLog is running`. The database must also be available for
the server to start.

This server is separate from any existing static-site hosting. The hosted site
will not connect to your local MySQL database automatically. A public deployment
would require hosting the API and database, authentication and authorization,
HTTPS, and a production security review.

Run the API tests with `npm test`. The tests use a fake database and do not
change your MySQL data.
