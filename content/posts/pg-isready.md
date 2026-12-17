+++
title = "TIL: pg_isready"
date = 2026-12-16
template = "post.html"

[taxonomies]
tags = ["database", "postgres", "psql"]
+++

I wanted a refresher on PostgreSQL from the ground up. As part of that, I uninstalled Postgres on my Mac and reinstalled it using the `brew` package manager. These are the exact steps I followed.

1. Check whether Postgres is running on my Mac (I was using ***postgresql@19***).
```
brew services info postgresql@19
```
This returned:
```
postgresql@19 (sh.brew.postgresql@19)
Running: ✘
Loaded: ✘
Schedulable: ✘
```

2. Once I confirmed that the Postgres server wasn't running, it was time to uninstall.
```
brew uninstall postgresql@19
```


3. Confirm it's uninstalled.
```
which postgres
```
This should exit with *status code 1*, which means our shell couldn't find `postgres` in its path.

4. Time to install the latest version of Postgres again.
```
brew install postgresql@19
```

5. Confirm it's installed.
```
brew list postgresql@19
```
This should print the installed path(s).

6. We have only installed the Postgres server, and it's not running yet. How do we know whether the service is running? We can use a brew command that inspects system services (daemons).
```
brew services list
```
This lists the services installed through Homebrew formulae. In our case, it will list Postgres.
```
Name          Status User File
postgresql@19 none        
```

To see a few more details about this service (like its status), we can use this command:
```
brew services info postgresql@19
```
This prints:
```
postgresql@19 (sh.brew.postgresql@19)
Running: ✘
Loaded: ✘
Schedulable: ✘
```
It means that our *postgresql@19* service is not running. Time to run the Postgres server.

7. Run the Postgres service.
```
brew services run postgresql@19
```
Then, to confirm whether the service is running, we can use the same `info` command again, which gives us:
```
postgresql@19 (sh.brew.postgresql@19)
Running: ✔
Loaded: ✔
Schedulable: ✘
User: 
PID: 95534
```
*PID might be different for you.*

> `brew services run` starts the service without registering it to start at login. That's why the output says `Schedulable: ✘`. If you want it to start at login, use `brew services start`.

As you can see from the output, our Postgres service is loaded and it's running. Now we can log in to the default database that Postgres created during installation, using the `psql` command.
```
psql -d postgres
```
This will land you inside the Postgres shell, where you can run SQL queries.

Now that we have successfully uninstalled and reinstalled Postgres and made sure the server is up and running, the next step is to look at `pg_isready`.

# What is `pg_isready`?
If you look back at the previous steps, right after starting the PostgreSQL service, we used `psql` to log in to our Postgres database just to confirm that everything was working.

`pg_isready` is another utility that comes with PostgreSQL. You can check whether `pg_isready` is installed on your machine by running `which pg_isready`. It will print the path of `pg_isready` if it's installed on your machine, or exit with *status code 1* if not.

The *man page* of `pg_isready` says that it is used to ***check the connection status of a PostgreSQL server***. But what does it mean by *"connection status"*?

As you know, PostgreSQL is a server that runs on a machine, which means that it has to listen on some port (the default port PostgreSQL uses is `5432`).

`pg_isready` probes the PostgreSQL server at a particular address. It does not send an HTTP request. It uses PostgreSQL's own connection protocol.

There are two common ways to reach a PostgreSQL server:
* **TCP:** connect to a host and port. For example, `localhost:5432` means "this Mac, on port 5432."
* **Unix socket:** connect through a local-only communication channel. On macOS, this is represented by a special socket file in a directory such as `/tmp`.

With no options, `pg_isready` uses libpq's default connection settings. On a typical local setup, that means a Unix socket on port `5432`. You can make the target explicit:
```sh
pg_isready -h localhost -p 5432
```

This asks `pg_isready` to use TCP. To use a Unix socket, give it the socket directory instead:
```sh
pg_isready -h /tmp -p 5432
```
The actual socket directory can vary. PostgreSQL reports its configured socket directory and port with:
```sql
SHOW unix_socket_directories;
SHOW port;
```
`pg_isready` then reports one of four outcomes:
* `accepting connections`: a PostgreSQL server responded and is accepting connection attempts.
* `rejecting connections`: a server responded but is temporarily not accepting connections, such as during startup.
* `no response`: it could not get a response from that address.
* `no attempt`: it could not make the check, for example because the parameters were invalid.

This is a readiness check, not a login test. It does not confirm that a specific user can authenticate or that a particular database exists. For that, connect with `psql` using the same host, port, user and database.