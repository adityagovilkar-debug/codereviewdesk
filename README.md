# Code Review Desk

A code review checklist for an SAP HR/ABAP team of about six or seven people. It is one HTML file: open `Code Review Desk.html` in Microsoft Edge or Chrome. There is nothing to install, no server, no internet connection and no ActiveX. Reviews are small JSON files in a folder the team shares.

It never connects to SAP and it never reads code. It holds what people type into it, and the finished document goes to Confluence.

[RESEARCH.md](RESEARCH.md) says why it works the way it does, and which SAP tools belong next to it.

![The reviewer's page: the developer answered No, but the title mentions India, so the tool suggests asking back](docs/reviewer.png)

## How a review goes

1. **Developer:** enters the change, the objects, the transports and the systems, answers the team's standing questions, ticks the checks that apply and reviews their own work first.
2. **Reviewer:** goes through the answers, ticks off each transport and each check, writes down findings, then approves or asks for changes.
3. **Rounds:** requested changes go back to the developer, who answers each finding. Every round is kept.
4. **Archive:** copy the finished document into Confluence (as it looks, or as wiki markup), print it to PDF, and keep the archive copy.

## Questions for every review

A fixed set of questions that is asked on every review, so nobody has to remember to ask. The first one is **"Is this change country-specific?"**

- The developer can't send a review while a question has no answer. "No" is an answer, a blank is not.
- The reviewer sees every answer and either **agrees** or **asks back**. A review can't be finished while a question is open.
- Asking back doesn't start a new round. The developer answers and the reviewer carries on.
- When an answer doesn't fit the rest, the reviewer is told. For example: the answer is "No", but the title mentions India.
- An answer can ask for more ("Which countries, and what keeps the others out?") and can tick the checks that go with it.

**To add one:** *Checklist setup* → *Questions for every review*, type it, press Enter, publish. A question is yes/no, pick one or free text. It can be asked always, or only for some object types or modules.
Nine more are ready to switch on: payroll or time results, personal data, dependencies, ATC, testing, who else uses it, the way back, S/4HANA, and mass changes.

**While reviewing:** *Ask something else* adds a question to one review. Tick one box there and it is asked on every review from then on.

## The checklist

134 checks in 16 sections. Next to general ABAP, data access, reports, dialogs, batch and forms there are sections for country-specific changes, infotypes, payroll, time management, organisational management, authorisations and personal data, S/4HANA and clean core, modern ABAP, testing, and transport. Nobody sees all of them: object types and the module decide which sections are suggested. ★ marks the essentials.

- **Add a check:** in *Checklist setup*, type one line and press Enter. *Add several…* takes a list pasted from Excel, Word or a mail.
- **Change, move or switch off a check:** the ⋯ button next to it. Old reviews keep the checks and the wording they were made with.
- **Suggest:** if the team has checklist owners, everyone else can suggest a check or a question, and an owner adds it with one click.
- **Publish:** you see what changed, add a short note, and the version goes up by itself. Colleagues see once what is new.
- **New in the tool:** when a new version of the tool brings new checks, it offers them. Nothing is added until you pick it, and your own wording stays.

## Findings

A finding that doesn't belong to a check has its own place, and says how serious it is:

| Kind | What it means |
|---|---|
| Must fix | It can't go live like this. The only kind that holds a change back. |
| Follow-up | Worth doing, but not now. It stays on the developer's start page until it is ticked off. |
| Nit | A detail or a matter of taste. |
| Well done | Worth saying, and worth copying. |

## For the team (with the shared folder)

- **Who has time?** Suggests reviewers by how much they have waiting and whether they know the object.
- **Own changes** have to be approved by someone else (can be switched off).
- **Second approval:** a question can ask for it, for example when payroll results change.
- **Emergency changes** are marked "Already live" in every list and in the document. They are reviewed afterwards like any other.
- **Reminders** for reviews that wait longer than you agreed (two working days, unless you change it).
- **Handbook:** what to reuse, how we do it, what we decided, and a list of 33 HR topics that change or go away with S/4HANA. An entry shows up by itself in a review that uses its words.
- **Seen before:** earlier reviews of the same object and what was flagged then, and a warning when another open review has the same object.
- **Insights:** what is flagged most, which questions change answers, how long reviews take, a year in review, and a CSV of everything.
- **Also:** team list, who has it open, claim, withdraw, reopen, saved comments.

## Setting it up

1. Put `Code Review Desk.html` in a Teams or SharePoint folder that everyone syncs with OneDrive.
2. Open it, set your SAP ID at the top right, and connect the shared folder on the start page. Everyone does this once.
3. On the *Team* page, add the people and say who looks after the checklist.
4. Under *Checklist setup*, enter your own system names, switch on the questions you want, and publish.

**Coming from version 2:** change over on the same day. Old reviews and your published checklist open as they are. But if somebody publishes the checklist from an old copy of the tool, the questions are lost from it.

| In the folder | What it is |
|---|---|
| `reviews/` | one file per review |
| `archive/` | the finished documents |
| `handbook/` | one small file per entry |
| `suggestions/` | suggested checks and questions |
| `locks/` | who has a review open (runs out after three minutes) |
| `checklist.json`, `team.json` | the published checklist and the team list |

Without a shared folder, reviews are saved as files and passed on by hand.

## Keys

`Ctrl K` or `/` search and actions · `N` new review · `O` open a file · `1`–`8` pages · `Ctrl S` save

In a review: `J` `K` next and previous check · `F` followed · `X` not followed · `A` not applicable · `C` comment

## Look

Light (Paper) and dark (Backlit), following Windows until you choose. The button is at the top right.

## Changing the tool

The HTML file is put together from `src/`. Edit there, never in the built file.

```
python build.py            join src/ into Code Review Desk.html
python build.py --check    is the built file up to date?
```

- `src/checklist.json` holds the built-in checklist, the standing questions and the house rules.
- `src/js/` and `src/css/` are joined in the order of their names.
- **After every change**, open `Code Review Desk.html?selftest`. It plays two people through whole reviews in a folder that exists only in memory, opens old files, changes and publishes a checklist, and draws every page in both looks. It never touches your reviews.

Reviews, team lists and archives never belong in this repository; `.gitignore` keeps them out. All examples in the source are made up (`CHG-10452`, `DEV.100`, `U12345`).
