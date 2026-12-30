+++
title = "MFA and passkeys, from first principles"
date = 2026-12-30
description = "Why a password isn't enough, what those six-digit codes really do, and how a passkey beats a fake website."
draft = false

[taxonomies]
tags = ["authentication", "security", "first-principles"]
+++

In the [last post](https://fazeneo.in/posts/passwords-and-sessions-from-first-principles/) we built a decent login. The passwords were salted and hashed slowly, and the server remembered Alice with a session. Then a fake website asked Alice for her password, she typed it in, and none of that work mattered.

So that's where we start today:
> **How can Alice log in safely, even when someone else knows her password?**

We'll try the usual answer first, which is to ask for a second thing. We'll see how much that helps, and then watch the same fake website beat it. That will show us what a real fix has to look like.

# 1. Ask for a different kind of proof
A password is something Alice knows. The trouble with things you know is that they're easy to copy. Once someone else knows it too, the server can't tell the two of you apart.

We could ask for a second password, but that has the same weakness. If Alice can be tricked into giving away one, she can be tricked into giving away two. We need a different *kind* of proof. There are three kinds people usually talk about:
* Something you **know**, like a password or a PIN.
* Something you **have**, like your phone or a security key.
* Something you **are**, like your fingerprint or your face.

Each kind is called a **factor**. Asking for two or more different kinds is **multi-factor authentication**, or **MFA**. A bank card works this way: you need the card and the PIN, and finding a lost card on the street isn't enough to empty the account.

Alice already has her phone with her most of the time. How can a website check that?

# 2. First attempt: send a code to her phone
The simplest way is to send a text message to her number and ask her what it said.
```
Alice                                 Server
   │                                    │
   │── email + password ───────────────►│  correct!
   │                                    │  pick a random code
   │◄── text message: 402913 ───────────│
   │                                    │
   │── 402913 ─────────────────────────►│  is it the code I sent?
   │◄── welcome ────────────────────────│
   │                                    │
```
This is already a big improvement. If someone finds Alice's password in a leaked database, they get stuck at the second step, because the code goes to her phone and not to theirs.

But look at what the server is really checking. It isn't checking that Alice has her phone. It's checking that someone can read messages sent to her *phone number*, and a number can be moved. Attackers do this by calling the phone company, pretending to be the customer, and asking to move the number to a new SIM card. It's called **SIM swapping**. After that, Alice's codes arrive on the attacker's phone.

It would be better if the code never had to travel to her at all.

# 3. Second attempt: let the phone make the code
You've probably seen this one. An authenticator app shows six digits that change every 30 seconds. The strange part is that it works even with no signal. If nobody is sending the codes, where do they come from?

The answer is in the QR code you scan when you set it up. It contains a random secret. After you scan it, your phone and the server both have a copy of that same secret. They also both know what time it is. Put those two things through the same calculation, and both sides get the same six digits.
```
Alice's phone:   secret + current time ──► 735333
                                              │
                                        do they match?
                                              │
Server:          secret + current time ──► 735333
```
Here is one secret at four different moments:
```
time       code
-------------------
10:00:00   735333
10:00:29   735333
10:00:30   274538
10:01:00   367708
```
The code stays the same for 30 seconds and then jumps to something new. This is called a **time-based one-time password**, or **TOTP**.

## See it for yourself
If you use an authenticator app, put your phone in airplane mode and open it. The codes keep changing, and they're still correct. Your phone is working them out by itself.

Now there's no text message to intercept and no phone number to steal. A code someone wrote down an hour ago is useless too. So are we done?

# 4. The fake website is back
Alice gets an email saying there's a problem with her account. She clicks the link. Her bank is at `bank.example`, but this page is at `bamk.example`, and she doesn't notice the one wrong letter. It looks right, so she types in her password. It asks for her code, just like it always does, so she types that in too.
```
Alice              bamk.example            bank.example
  │                     │                       │
  │── password ────────►│── password ──────────►│
  │                     │                       │
  │── 735333 ──────────►│── 735333 ────────────►│  correct!
  │                     │◄── session ───────────│
  │◄── "please wait" ───│                       │
  │                     │                       │
```
The fake site didn't have to break anything. It passed everything along within a few seconds, while the code was still good. The bank saw the right password and the right code, so it handed over a session. As we saw last time, whoever holds the session is Alice.

Some apps skip the code and show a "Was this you? Yes / No" message instead. That can go wrong in the same way. Alice believes she is logging in, so of course she taps Yes.

MFA is still worth turning on. It stops everyone who only has the password, and that's a lot of attackers. But it doesn't stop this one, and it's worth asking why.

A password and a code have something in common: they're both things Alice can read and type. **If she can type it into the right website, she can type it into the wrong one.** The website can't fix that, and telling Alice to be more careful doesn't fix it either.

# 5. What if there's nothing to type?
Let's write down what we actually want:
* Alice proves she has a secret, but the secret itself never leaves her device.
* The proof only works once, so there's no point in copying it.
* The proof only works on the real website.

The first one sounds impossible. How do you prove you have a secret without showing it?

This is what a **key pair** is for. It's two keys that are made together, and they do different jobs. The **private key** can sign a message. The **public key** can check that signature, but it can't make one. So Alice can keep the private key to herself and hand the public key to anyone.

When she signs up, her device makes a new pair just for this website:
```
Alice's device                        bank.example
   │                                    │
   │  make a key pair                   │
   │── public key ─────────────────────►│  save it for alice
   │                                    │
```
When she logs in, the server sends a random value called a **challenge** and asks her device to sign it:
```
Alice's device                        bank.example
   │                                    │
   │◄── challenge: 8f3a... ─────────────│  random, used only once
   │                                    │
   │  sign it with the private key      │
   │── signature ──────────────────────►│  check it with the public key
   │◄── session ────────────────────────│
   │                                    │
```
That takes care of the first two. The private key stays on Alice's side, and the challenge is different every time, so an old signature is worthless.

There's a nice bonus here. In the last post we worked hard to protect the password table in case it leaked. With an authenticator app, the server also has to keep a copy of the secret, so that needs protecting too. But a public key can only check signatures. If someone steals a whole table of them, they still can't log in as anyone.

# 6. Passkeys: a key that knows where it belongs
We still have one wish left. What stops `bamk.example` from getting the challenge from the real bank and asking Alice to sign it?

This is where **passkeys** come in. A passkey is a key pair with one more thing attached: the name of the website it was made for. And the check isn't left to Alice. Her browser does it.
```
Alice              bamk.example            bank.example
  │                     │                       │
  │                     │◄── challenge ─────────│
  │◄── challenge ───────│                       │
  │                     │                       │
  │  browser: "any passkey for bamk.example?"   │
  │  no, only for bank.example                  │
  │                     │                       │
  │── nothing ─────────►│                       │
  │                     │                       │
```
Alice can miss the wrong letter. Her browser can't, because it isn't judging whether the page *looks* right. It compares the address with the one saved with the passkey, and they're not the same.

The browser also writes the address into the data that gets signed. This is roughly what it looks like, with the challenge cut short:
```json
{
  "type": "webauthn.get",
  "challenge": "8f3a...",
  "origin": "https://bank.example"
}
```
The server looks at `origin` before it accepts the login. So even if a signature for the wrong website somehow existed, the real one would turn it down.

## Where does the fingerprint go?
When you use a passkey, your phone or laptop usually asks for your fingerprint, your face, or your PIN. It looks like you're sending your fingerprint to the website, but you aren't. It never leaves your device. It only unlocks the private key, the same way it unlocks your phone.

That also means a passkey usually covers two factors in one step. You need the device, which is something you have, and you need to unlock it, which is something you are or something you know.

## See it for yourself
You can make a passkey without touching any of your real accounts. Go to [webauthn.io](https://webauthn.io), a site made for trying this out. Type a made-up username, register, and then log in with it. Notice that you never choose a password.

# 7. Try it: be the fake website
This time you're the attacker, and you run `bamk.example`. Pick how Alice logs in, then send her to your website and see what you get.

With the authenticator app, also try coming back an hour later with what you collected. That's the difference MFA makes.

{{ phishing_demo() }}

# 8. What's still broken?
Passkeys close the hole we started with. A fake website can't collect them, and a leaked table of public keys doesn't let anyone in. But they don't fix everything.

**The back door.** Many websites let you log in with a passkey *or* with your old password. If the password still works, the fake website just asks for that. The same goes for "I lost my device". An account is only as safe as the easiest way into it.

**Losing the device.** If the private key only lives on your phone, what happens when you drop it in a lake? Many passkeys are synced to your other devices, for example through your Apple or Google account. That solves the problem, but it makes that account very important. Others live on a physical security key and are never copied, so it's a good idea to have a second one.

**The ticket.** After a passkey login, the server still gives the browser a session cookie. Everything we said about stolen tickets in the last post is still true.

And there's one more problem, which has nothing to do with attackers. Alice has accounts on a hundred websites. Every one of them has to store something about her, check it properly, and help her when she gets locked out. What if a website could ask someone it trusts, "is this really Alice?" and not deal with any of that?

You've seen this before too. It's the "Sign in with Google" button, and it's where the next post starts.

For now, here is the piece to remember:
```
A password can be copied
        │
        ▼
A code goes stale, but it can be passed along
        │
        ▼
A passkey never leaves your side
        │
        ▼
And your browser won't use it on the wrong website
```
