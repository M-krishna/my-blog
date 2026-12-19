+++
title = "A First Look at Unix Sockets"
date = 2026-12-19
description = "What Unix domain sockets are, why programs use them, and how they pass data locally."

[taxonomies]
tags = ["unix", "linux", "programming"]
+++

I recently learned about Unix sockets and tried a small example on my Ubuntu VM. I was curious about what a path like `/tmp/echo.sock` actually is, and how programs communicate through it.

# What is a Unix socket?
A Unix domain socket is a way for programs on the same computer to communicate through the operating system.

A pathname Unix socket, such as `/tmp/echo.sock`, has an entry in the filesystem. That path acts as an address the client can use to find the server. It does **not** contain the messages the programs exchange.

A useful way to think about it is: **the path helps the client find the server; the operating system carries the data.**

# How does it work?
The server creates a socket and gives it the address `/tmp/echo.sock` with `bind()`. It calls `listen()` to mark the socket as ready for connections. The client calls `connect()` with the same path, and the operating system connects the client and server sockets.

After they connect, the client's `sendall()` hands bytes to the operating system. The server's `recv()` gets those bytes from its connected socket. The reply travels back the same way:
```text
client program -> operating system/kernel -> server program
```

# How is that different from TCP?
Unix sockets and TCP can both let programs exchange a stream of bytes. The difference is how the client addresses the server and where the communication can go.

With a pathname Unix socket, the client uses a local filesystem path, such as `/tmp/echo.sock`. The socket is for communication on that computer.

With TCP, the client uses a network address and port, such as `127.0.0.1:9000` for a local connection or a remote machine's IP address and port. TCP/IP can carry data across a network to another computer.

Unix sockets are useful when two programs on the same machine need to talk - for example, a web server passing request to a local application server. They provide a local communication channel, and filesystem permissions can help control who is allowed to connect.

# A small Python example
Here's an echo server. It listens on `/tmp/echo.sock` and sends back whatever a client sends:
```python
import os
import socket

path = "/tmp/echo.sock"

if os.path.exists(path):
    os.remove(path)

server = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
server.bind(path)
server.listen()

print(f"Listening on {path}")

while True:
    connection, _ = server.accept()
    with connection:
        data = connection.recv(1024)
        connection.sendall(b"Echo: " + data)
```
Run the server in one terminal:
```bash
python3 server.py
```
Then connect from another terminal with this client:
```python
import socket

client = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
client.connect("/tmp/echo.sock")
client.sendall(b"Hello from the client")
print(client.recv(1024).decode())
client.close()
```
The client should print:
```
Echo: Hello from the client
```

In this example, `AF_UNIX` tells Python to create a Unix domain socket, and `SOCK_STREAM` selects a stream of bytes. The server uses `bind()` to claim the path and `listen()` to wait for clients. The client uses `connect()` to reach the server at that path.

# What I learned
A Unix socket is a local communication endpoint. Its filesystem path is an address the client uses to find the server; it isn't a regular file containing the conversation. Once connected, the operating system carries the data between the programs.

The simplest way I remember it is: **the paths finds the server; the kernel carries the bytes.**