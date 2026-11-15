+++
title = "Learning Prolog, programming by asking questions"
date = 2026-10-27
description = "What is Prolog, how does it think, and what is it good for? A beginner's walk through facts, rules, questions, and how Prolog finds answers on its own."
draft = true

[taxonomies]
tags = ["prolog", "logic-programming", "declarative"]

[extra]
toc = true
+++

For most of my career, I've written code that tells the computer *how* to do things. Loop over this list, check that condition, return the result. Recently I started learning Prolog, and it asks for something completely different.

In Prolog you don't tell the computer how to find an answer. You tell it what is true, and then you ask it questions. It figures out the answers by itself.

This post is everything I've learned so far, explained the way I wish someone had explained it to me. We'll cover:
* What Prolog is.
* How to tell Prolog what is true, using facts and rules.
* How to ask it questions.
* How Prolog actually finds its answers.
* Why you'd use it, and what it's used for in the real world.

Throughout the post we'll use one small example: a set of rules that decides who is allowed to approve which report. Almost every company has rules like this buried somewhere in its code, and it turns out Prolog is very good at them.

# 1. What is Prolog?
Prolog is a programming language created in 1972 by Alain Colmerauer and Phillipe Roussel in France. The name comes from the French *programmation en logique*, which means "programming in logic."

Most languages you've probably used, like Python, JavaScript, or C are **imperative**. That means you write a sequence of instructions, and the computer follows them step by step. You are in charge of *how* the answer is found.

Prolog is **declarative**. That means you describe *what* is true, and Prolog works out *how* to answer questions about it.

Here's a feel for the difference. Say the rule is: "a person can approve a report if they are a manager and they're in the same team as the report." In Python you might write:
```python
def can_approve(person, report):
    if person not in managers:
        return False
    return team_of_person[person] == team_of_report[report]
```
In Prolog, you write the rule itself, and that's it:
```prolog
can_approve(Person, Report) :-
    manager(Person),
    in_team(Person, Team),
    report_team(Report, Team).
```
Don't worry about the syntax yet. We'll build up to it piece by piece. The thing to notice is that the Prolog version reads almost like the sentence it came from.

A Prolog program is made of just three things:
* **Facts**: things that are simply true.
* **Rules**: things that are true *if* other things are true.
* **Queries**: questions you ask.

The facts and rules together are called a **knowledge base**. You load a knowledge base, then ask it queries.

# 2. Trying it out
To follow along, install **SWI-Prolog**, a free and widely used version of Prolog. You can get it from the SWI-Prolog website or from your system's package manager.

Save your Prolog code in a file ending with `.pl`, then load it from your terminal:
```bash
swipl approvals.pl
```
`swipl` is the SWI-Prolog program. Giving it a file name loads that file. You'll then see this prompt:
```bash
?-
```
This is where you type your questions. A few things you'll need at this prompt:
* Every query ends with a full stop `.`, then you press Enter.
* `make.` reloads your file after you edit it.
* `halt.` quits.

# 3. Facts: telling Prolog what is true
Let's write the first part of our knowledge base. Put this in `approvals.pl`:
```prolog
% Who is a manager
manager(alice).
manager(bob).

% Which team each person is in
in_team(alice, legal).
in_team(bob, hr).
in_team(carol, legal).

% Which team each report belongs to
report_team(report1, legal).
report_team(report2, hr).
```
(Anything after `%` is a **comment**. Prolog ignores it, just like `#` in Python.)

Each line here is a **fact**, a statement that is simply true. `manager(alice).` reads as "alice is a manager." `in_team(alice, legal).` reads as "alice is in the legal team."

A few terms, since they'll come up again and again:
* **Atom**: a plain name like `alice`, `legal`, or `report1`. Atoms must start with a **lowercase** letter. They can contain letters, digits, and underscores.
* **Predicate**: the name in front of the brackets, like `manager` or `in_team`. Think of it as a property (alice *is a manager*) or a relationship (alice *is in* legal).
* **Argument**: one item inside the brackets. `in_team(alice, legal)` has two arguments.
* **Arity**: how many arguments a predicate takes. `manager` has arity 1, `in_team` has arity 2.
* **Full stop**: every fact ends with `.`. It's required, a bit like `;` in JavaScript, except you can't leave it out.

Prolog identifies a predicate by its name *and* its arity, written as `name/arity`. So our file defines `manager/1`, `in_team/2`, and `report_team/2`. You'll see this notation in error messages. It also means `in_team/1` and `in_team/2` would be two completely unrelated predicates, even though they share a name.

Two more things worth knowing:

**The order of arguments matters**. `in_team(alice, legal)` and `in_team(legal, alice)` are different facts. Prolog doesn't know what "in team" means. *You* decide that the first position is the person and the second is the team, and you stay consistent.

**Every line is a clause**. A **clause** is one complete statement ending with a full stop. A **predicate** is the group of all clauses that share the same name and arity. Our file has 7 clauses, but only 3 predicates. If you think in Python, a predicate is like a function, and its clauses are the different cases it handles. If you think in databases, a predicate full of facts is like a table, and each fact is a row.

# 4. Asking questions
Load the file with `swipl approvals.pl` and ask some yes/no questions:
```prolog
?- manager(alice).
true.

?- manager(carol).
false.
```
`manager(carol)` is `false` because nothing in the file says carol is a manager. Prolog only knows what you told it. If it isn't written down (or can't be worked out from what's written down), it's treated as not true. We'll come back to this idea, because it's more important than it looks.

Now try a predicate that doesn't exist at all:
```prolog
?- director(alice).
ERROR: Unknown procedure: director/1
```
This is an **error**, not `false`. The difference:
* `false` means: "I know this predicate, but this particular case isn't true."
* An error means: "I've never heard of this predicate."

# 5. Variables: asking "who?"
Yes/no questions are useful, but usually we want Prolog to *find* something: "who is in the legal team?"

For that, we use a **variable**: a placeholder for something we don't know yet. A variable starts with an **uppercase** letter, like `Person` or `Team`. This is why atoms must start lowercase: `alice` is a specific thing, but `Alice` would be a variable that can match anything.
```prolog
?- in_team(Person, legal).
Person = alice;
Person = carol.
```
Prolog gives you **one answer at a time** and waits. Press `;` to ask for the next answer, or Enter to stop. When there are no more answers, Prolog ends with a full stop, or sometimes prints `false`. Both mean the same thing: "I've looked, and there are no more."

A rough Python picture of that query:
```python
[person for (person, team) in in_team if team == "legal"]
```

## Combining questions with a comma
A query can have several parts, joined with a comma. The comma means **AND**:
```prolog
?- manager(Person), in_team(Person, legal).
Person = alice.
```
This asks "which person is a manager AND in legal?" The key detail is that `Person` appears in both parts. **Within one query, the same variable name always means the same value**, so both parts must be about the same person.

Change one name and the meaning changes completely:
```prolog
?- manager(Manager), in_team(Member, legal).
```
Now the two parts aren't connected. You get every manager paired with every legal team member: four combinations in total, like two nested loops.

## The "don't care" variable
Sometimes a position has a value you don't care about. For that, Prolog has `_`, **the anonymous variable**: 
```prolog
?- in_team(alice, _).
true.
```
This asks "is alice in *any* team?" without listing which one. Two things to know about `_`: Prolog doesn't show its value, and **every `_` is a separate variable**, so `pair(_, _)` doesn't require both values to be the same.

# 6. Rules: knowledge that depends on other knowledge
Facts are things that are simply true. But much of what we know is conditional: "a person can approve a report **if** they're a manager **and** they're in the report's team." That's a **rule**.

Add this to the bottom of `approvals.pl`:
```prolog
can_approve(Person, Report) :-
    manager(Person),
    in_team(Person, Team),
    report_team(Report, Team).
```
Read `:-` as the word **"if"**, and each comma as **"and"**:
> Person can approve Report **if** Person is a manager, **and** Person is in some Team, **and** Report belongs to that same Team.

The parts of a rule have names:
* **Head**: the part on the left of `:-`. It's what the rule concludes.
* **Body**: the part on the right. It's the condition that must hold.
* **Goal**: each item in the body, like `manager(Person)`. It's one thing Prolog has to prove.

Notice that the conclusion comes *first* and the condition comes after. It's the reverse of Python's `if condition: result`, and it takes a little getting used to.

Look at `Team`. It doesn't appear in the head at all. Its only job is to connect two goals: whatever team the person is in must also be the report's team. If you know SQL, this is a **join**, like `ON in_team.team = report_team.team`.

Run `make.` to reload, and try it:
```prolog
?- can_approve(alice, report1).
true.

?- can_approve(carol, report1).
false.

?- can_approve(Who, report2).
Who = bob.
```
carol is in legal, but she isn't a manager, so every goal in the body can't be satisfied, and the answer is `false`. Now ask it with two variables:
```prolog
?- can_approve(Person, Report).
```
This lists every person and every report they can approve. We wrote the rule **once**, and Prolog uses it to answer "is this allowed?", "who can approve this?", "what can this person approve?", and "list everything that's allowed." In most languages, each of those would be a separate function.

## "And" versus "or"
A comma inside a rule means AND. So how do we say OR?

**We write more than one clause with the same head.** Prolog tries the first clause, and if it fails, it tries the next. Here's a new policy: "a user can view a report if they're an admin, **or** if they own the report."
```prolog
admin(alice).

report(report1).
report(report2).

owns(bob, report1).

can_view(User, Report) :-   % Option 1: an admin, viewing a real report
    admin(User),
    report(Report).

can_view(User, Report) :-   % Option 2: the owner of this report
    owns(User, Report).
```
In Python, it would be:
```python
def can_view(user, report):
    return (is_admin(user) and report_exists(report)) or owns(user, report)
```
So the rule of thumb is: **AND lives inside a clause, OR lives between clauses.**

# 7. How Prolog finds answers
So far Prolog has felt a bit magical. You ask, and answers come out. Under the hood, it only uses two ideas: **unification** to match things, and **backtracking** to search.

## Unification: how matching works
Everything in Prolog is a **term**. There are four kinds:
* **Atom**: a name, like `alice`.
* **Number**: like `42`.
* **Variable**: like `Person`.
* **Compound term**: a name followed by arguments in brackets, like `in_term(alice, legal)`. The name (`in_team`) is called the **functor**. Compound terms can be nested like `request(user(alice), report1).`

**Unification** is Prolog's one and only way of matching two terms. It asks: "Can I make these two terms exactly the same by filling in variables?" It follows three rules:
1. Two atoms or numbers match only if they're identical.
2. A variable matches anything, and gets filled in with it. Once filled in, it stays that way.
3. Two compound terms match if they have the same functor, the same number of arguments, and each pair of arguments matches, keeping the filled-in values consistent.

You can try unification directly with `=`, which in Prolog means "try to unify these two." It's not assignment like in Python, and it's not an equality check either.
```prolog
?- request(alice, approve, report1) = request(Who, Action, report1).
Who = alice,
Action = approve.

?- pair(Value, Value) = pair(a, b).
false.
```
The second one fails because `Value` gets filled in with `a` from the first argument, and then the second argument would need `a` to match `b`. And here's the one that surprises everyone:
```prolog
?- 2 + 3 = 5
false.
```
To unification, `2 + 3` isn't a calculation. It's just a compound term with functor `+` and the arguments `2` and `3`. That's not the same shape as the number `5`. Prolog only does maths when you explicitly ask it to, which is a topic for another post.

Every time Prolog checks for a fact or a rule head against a goal, unification is what it's doing.

## Backtracking: how searching works
Let's see how Prolog answers `can_approve(Who, report2)`. It works through the body goals **left to right**, and through the facts **top to bottom**:
1. `manager(Who)`: the first manager fact gives `Who = alice`.
2. `in_team(alice, Team)`: alice is in `legal`.
3. `report_team(report2, legal)`: report2 belongs to `hr`, not legal. This goal fails.

So what now? Prolog doesn't give up. It goes **back** to the most recent goal that still has untried options, and tries the next option. This is called **backtracking**.

Here, `manager(Who)` still had an untried option: bob. So:
4. `manager(Who)` again: `Who = bob`.
5. `in_team(bob, Team)`: bob is in `hr`.
6. `report_team(report2, hr)`: true. Answer: `Who = bob`. 

A saved spot that Prolog can come back to is called a **choice point**. Choice points work like a stack: the last one saved is the first one retried.

If you think in Python, backtracking behaves like nested loops, where a failure on the inside moves on to the next item of the loop above:
```python
for person in managers:                      # manager(Person)
    for team in teams_of(person):            # in_team(Person, Team)
        if team_of_report[report] == team:   # report_team(Report, Team)
            yield person
```

## Watching it happen
SWI-Prolog can show you every step it takes. Type `trace.` to turn on step-by-step mode, then run a query and press Enter to move forward one step at a time.
```
?- trace.
?- can_approve(Who, report2).
   Call: (12) can_approve(_2314, report2) ? creep
   Call: (13) manager(_2314) ? creep
   Exit: (13) manager(alice) ? creep
   Call: (13) in_team(alice, _5690) ? creep
   Exit: (13) in_team(alice, legal) ? creep
   Call: (13) report_team(report2, legal) ? creep
   Fail: (13) report_team(report2, legal) ? creep
   Redo: (13) manager(_2314) ? creep
   Exit: (13) manager(bob) ? creep
   Call: (13) in_team(bob, _11006) ? creep
   Exit: (13) in_team(bob, hr) ? creep
   Call: (13) report_team(report2, hr) ? creep
   Exit: (13) report_team(report2, hr) ? creep
   Exit: (12) can_approve(bob, report2) ? creep
Who = bob.
```
Each line starts with one of four words:
* **Call**: "I'm starting to try this goal."
* **Exit**: "This goal succeeded, with these values."
* **Fail**: "This goal has no (more) answers."
* **Redo**: "I'm coming back to this goal to try its next option." This is backtracking.

Things like `_2314` are just Prolog's internal names for variables that haven't been filled yet. The number in brackets shows how deep in the chain Prolog is. Type `nodebug.` to go back to normal mode.

Notice that the Redo went back to `manager`, not to `in_team`. That's not because `manager` comes first. It's because `in_team(alice, Team)` had only one possible answer, so there was nothing left to retry there. Prolog skipped past it to the most recent goal that still had options. 

# 8. Recursion: following chains
Here's a question that's awkward in many languages: "Is alice above dave in the reporting chain, at any level?" Dave reports to carol, carol reports to bob, bob reports to alice.
```
   alice
     │
    bob
     │
   carol
     │
   dave
```
We can't write one rule for "direct boss", another for "boss's boss", another for "boss's boss's boss", because we don't know how deep a real org chart goes. Instead, we let a rule use **itself**. This is called **recursion**.
```prolog
reports_to(dave, carol).
reports_to(carol, bob).
reports_to(bob, alice).

above(Boss, Person) :-
    reports_to(Person, Boss).

above(Boss, Person) :-
    reports_to(Person, Middle),
    above(Boss, Middle).
```
The two clauses read as:
1. Boss is above Person **if** Person reports directly to Boss.
2. **Or**, Boss is above Person **if** Person reports to someone (Middle), **and** Boss is above Middle.

The first clause is the **base case**: it doesn't use itself, and it's where the chain stops. The second clause is the **recursive case**: it takes one step up the chain, then asks the same question again.

Here's how Prolog answers `above(alice, dave)`:
1. Does dave report directly to alice? No. Try the second clause: dave reports to carol, so now ask `above(alice, carol)`.
2. Does carol report directly to alice? No. Second clause: carol reports to bob, so ask `above(alice, bob)`.
3. Does bob report directly to alice? Yes. Done: `true`.

And once again, one definition answers questions in every direction:
```prolog
?- above(alice, dave).  % is alice above dave?
?- above(Who, dave).    % who is above dave?
?- above(alice, Who).   % who is below alice?
```
In a policy engine, this is exactly the kind of rule you need for things like "a manager can see reports from anyone below them."

# 9. What "false" really means
Back in section 4, `manager(carol)` returned `false`. It's worth being precise about what that means.

`false` doesn't mean "Prolog has proven that carol is not a manager." It means "Prolog could not prove, from what it knows, that carol is a manager." Anything Prolog can't prove is treated as false. This is called the **closed world assumption**: the knowledge base is assumed to contain everything that's true.

For access rules, this turns out to be a very nice property. If no rule says someone is allowed to do something, the answer is `false`. You get **deny by default** for free, without writing a single "deny" rule.

The flip side: if a fact is missing from your data by mistake, Prolog won't warn you. It'll just say `false`. So the answers are only as good as the facts you give it.

# 10. Why use Prolog?
After a short time with it, here's what stands out to me.

**You write the rule, not the procedure.** A Prolog rule reads almost like the policy document it came from. That makes rules easier to review, including by people who don't read code all day.

**One definition answers many questions.** `can_approve` answers "is this allowed?", "who can approve this?", and "what can this person approve?" from the same few lines. In most languages, each of those would be its own function.

**Search and matching are built in.** Unification and backtracking do the work that loops, lookups, and `if` statements would do elsewhere. You don't write the search. You describe what a correct answer looks like.

**Relationships and hierarchies are natural.** Joins are just shared variable names, and chains of any depth are a two-clause recursive rule.

**Rules stay separate from the rest of the app.** The rules live in a knowledge base, apart from the application code that asks questions. Changing a policy means changing a rule, not hunting through `if` statements spread across a codebase.

# 11. Things to watch out for
A few things that tripped me up, or nearly did:

**Uppercase versus lowercase.** `alice` is an atom. `Alice` is a variable that matches anything. Writing `can_approve(Bob, report2)` doesn't ask about bob. It asks "who can approve report2?"

**Same name means same value, and different names don't mean differnt values.** In one clause or one query, every `Person` must be the same person. But nothing stops two *different* variables from holding the same value. `manager(First), manager(Second)` happily returns alice paired with alice.

**`=` is not maths.** `2 + 3 = 5` is `false`, because `=` only matches shapes.

**Duplicate answers are normal.** If a person satisfies more than one clause of a rule (say, both the "admin" and the "owner" clause of `can_view`), Prolog will find them once per clause. It's not a bug. It's backtracking doing exactly what it's told.

**Order matters**. Prolog tries clauses top to bottom and goals left to right. The same knowledge written in a different order gives the same answer, but can do a lot more work. In some cases, a bad order can make Prolog search forever. That's the topic of the next post.