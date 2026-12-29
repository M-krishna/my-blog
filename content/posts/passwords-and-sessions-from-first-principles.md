+++
title = "Passwords and sessions, from first principles"
date = 2026-12-29
description = "How a website checks who you are, and how it remembers you afterwards."

[taxonomies]
tags = ["authentication", "security", "first-principles"]
+++

You type your email and password, click a button, and you're in. You can click around for hours after that and the site still knows it's you. Most of us do this every day without thinking about it.

I wanted to understand what is really going on there. It comes down to two questions:
> **How does a website know it's me? And how does it still know a minute later?**

To answer them, we'll start with the simplest login that could possibly work, see how it breaks, and fix it. Then we'll break the fix. By the end we'll have something close to what many real websites do.

# 1. Who are you, and what can you do?
Two words get mixed up a lot here, so let's sort them out first.

**Authentication** is about who you are. When you log in to your email, you're proving that this account is yours.

**Authorization** is about what you're allowed to do. You can read your own inbox, but you can't read mine, even though we're both logged in.

This post is only about the first one.

# 2. The simplest login: save the password
Anyone can type `alice@example.com` into a login page. The site needs something that only Alice would know, so when she signs up, it asks her to pick a password and saves it. Next time, it compares what she types with what it saved.
```
Browser                               Server
   │                                    │
   │── email + password ───────────────►│  is it the same password
   │                                    │  I have saved?
   │◄── welcome ────────────────────────│
   │                                    │
```
This works. Here is what the server has saved:
```
user   password
---------------
alice  sunshine123
bob    sunshine123
```
Now imagine someone gets a copy of that table. Maybe a backup was left somewhere public, or an employee's laptop was stolen. They can read every password, with no effort at all.

It gets worse, because people reuse passwords. If Alice uses `sunshine123` for her email too, a leak at a small shopping site has just opened her inbox.

By the way, if you ever click "forgot password" and a site emails you your old password, this is a bad sign. It means they have it saved in a form they can read.

# 3. Save a hash instead
Here's the useful thing to notice: the server never needs to *know* the password. It only needs to check whether you typed the right one.

A **hash function** lets us do that. You give it some text and it gives you back a scrambled-looking value. Two things about it matter to us:
* The same input always gives the same output.
* There's no practical way to go backwards from the output to the input.

So the server hashes the password at sign up, saves the hash, and throws the password away. When you log in, it hashes what you typed and compares the two hashes.
```
Sign up:   password ──► hash ──► save the result

Log in:    password ──► hash ──► same as the saved result?
                                   │
                                   ├── yes ──► welcome
                                   └── no  ──► try again
```
The table now looks like this. I used a hash function called SHA-256 and cut the results short so they fit:
```
user   hash
-----------
alice  816a4092660e4e87...
bob    816a4092660e4e87...
```
Much better. But look at the two rows again. Can you spot the problem?

Alice and Bob have the same hash, which tells an attacker they have the same password. Crack one and you get the other for free.

The attacker can also prepare in advance. They take a list of a few million common passwords, hash all of them once, and look for matches in any table they get their hands on. They never have to run the hash backwards. They just guess, and `sunshine123` is a very easy guess.

# 4. Add some salt, and slow it down
We want Alice and Bob to have different hashes even when they pick the same password. So for each user, the server makes up a random value and mixes it into the password before hashing. That random value is called a **salt**.
```
password ──┐
           ├──► slow hash ──► save the salt and the result
salt ──────┘
```
Same two people, same password, but now with a salt:
```
user   salt       hash
----------------------
alice  16fc1a86   8e58fabae3b9e1c8...
bob    e77c2cfb   51f52f808b62330d...
```
You can't tell that they match anymore. (These salts are short so the table stays readable. Real ones are longer.)

You might be wondering why the salt is sitting right there in the table. Shouldn't it be secret? It doesn't have to be. The server needs it to check your password the next time you log in, so it's saved next to the hash. Its job is to make every user's hash different. The attacker's prepared list is now useless, and they have to start over for each person.

The other change is the word *slow* in the diagram. SHA-256 is built to be fast, and here that helps the attacker: a good graphics card can try billions of guesses per second. So for passwords we use hash functions that are slow on purpose, such as **Argon2id** or **bcrypt**.

Say one hash takes a tenth of a second. You won't notice that when you log in. But someone trying ten million guesses, one after another, now needs more than eleven days, and that's for a single user.

This doesn't save a terrible password. If yours is among the first hundred guesses, slow doesn't help much. That's why a long, unique password still matters, and why a password manager is worth using.

## Try it: steal the password table
Alice and Bob start with the same password here. Switch between the three ways of saving it, and steal the database each time. Then give Bob a better password and try again.

{{ password_demo() }}

# 5. The server has already forgotten you
Our password check is in good shape now. Alice logs in, the hash matches, and the server says welcome. Then she clicks on her photos:
```
Browser                               Server
   │                                    │
   │── email + password ───────────────►│  correct!
   │◄── welcome ────────────────────────│
   │                                    │
   │── GET /photos ────────────────────►│  who is this?
   │◄── please log in ──────────────────│
   │                                    │
```
What happened? Browsers and servers talk using HTTP, and in HTTP every request stands on its own. Nothing in the second request says "I'm the person who logged in a second ago." As far as the server can tell, it could be from anyone.

We could send the password along with every request. But then the browser has to keep the password around the whole time, and the server has to run that slow hash on every single click. The password is the last thing we want to be passing back and forth all day.

It would be nicer to show the password once and get something else to use for the rest of the visit.

# 6. The session
Think of a coat check. You hand over your coat and get a ticket with a number on it. When you come back, nobody asks for your name. They look at the number and find your coat.

A **session** works the same way. After checking Alice's password, the server makes up a long random ID, writes down that it belongs to Alice, and sends it to her browser in a **cookie**. A cookie is a small piece of data that the browser saves and then sends back to that site by itself with later requests.
```
Browser                               Server
   │                                    │
   │── email + password ───────────────►│  correct!
   │                                    │  save: abc123 = alice
   │◄── Set-Cookie: session=abc123 ─────│
   │                                    │
   │── GET /photos ────────────────────►│  look up abc123
   │   Cookie: session=abc123           │  this is alice
   │◄── alice's photos ─────────────────│
   │                                    │
```
The password was sent once. After that, the ticket does all the work.

I'm using `abc123` to keep the diagram small. A real session ID is long and random, because if you could guess someone's ID, you wouldn't need their password at all.

## See it for yourself
You can watch this happen in your own browser:
1. Log in to a site that you can easily log back in to.
2. Open the developer tools and find the cookies for that site. In Chrome, they're under **Application > Cookies**.
3. Delete all of them and refresh the page.

On most sites, you'll be logged out. Your password didn't change and your account is fine. Your browser just lost its ticket, so the server has no idea who you are.

# 7. What if someone steals the ticket?
At a coat check, whoever holds the ticket gets the coat. Sessions have the same weakness:
```
Alice's browser ── session=abc123 ───┐
                                     ├──► Server: "this is alice"
Attacker ───────── session=abc123 ───┘
```
The attacker never learned Alice's password, and they don't need it. To the server, both requests look like Alice.

So the cookie needs protecting. The server can add a few instructions for the browser when it hands the cookie over:
```
Set-Cookie: session=abc123; HttpOnly; Secure; SameSite=Lax; Max-Age=3600
```
* `HttpOnly` means JavaScript can't read the cookie. If someone manages to sneak a malicious script into the page, it can't just grab the ID.
* `Secure` means the browser only sends the cookie over HTTPS, so people on the same Wi-Fi can't read it on the way.
* `SameSite=Lax` means the browser leaves the cookie out of most requests that start from other websites.
* `Max-Age=3600` means the browser throws the cookie away after an hour. The server should stop accepting the ID after a while too.

This also tells us what the "log out" button has to do. Deleting the cookie from Alice's browser isn't enough, because a stolen copy would still work. The server has to cross `abc123` off its own list. After that, the ticket is worthless no matter who is holding it.

## Try it: steal the ticket
Try these two stories and see how each one ends:
1. Log in, steal the cookie, then log out as Alice. Can the attacker still open her photos?
2. Start over. Log in, steal the cookie, then only *delete* Alice's cookie. What about now?

In the second story, Alice no longer has the ID, so her browser can't tell the server which session to end. This is why many sites have a "log out everywhere" button. Log in again and try it.

{{ session_demo() }}

# 8. What's still broken?
We've come a long way from that first table. Passwords are salted and hashed slowly, the server remembers who we are, and the cookie has some protection.

But all of it assumes that Alice types her password into the right website. What if she gets an email with a link to a page that looks exactly like the real one?
```
You ── password ──► fake site ── password ──► real site
                                                 │
                    fake site ◄── session ───────┘
```
The fake site takes her password, logs in to the real site with it, and walks away with a session of its own. This is **phishing**, and nothing we built in this post stops it. The password was correct, so the real site did exactly what it was supposed to do.

To fix that, a password alone won't be enough. That's where the next post picks up, with MFA and passkeys.

For now, here is the piece to remember:
```
You prove who you are once, with a password
        │
        ▼
The server checks it against a salted, slow hash
        │
        ▼
It gives your browser a random session ID
        │
        ▼
The browser shows that ID on every request
```
