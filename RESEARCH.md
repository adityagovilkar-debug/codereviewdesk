# How good ABAP teams review code, and what belongs next to this tool

Research from December 2026 for an HR ABAP team of six or seven people: very old and very new code side by side, some work for other modules, and a move to S/4HANA ahead.

## In short

- **SAP has no standard tool for code reviews.** SAP and the German-speaking SAP user group (DSAG) each publish a guideline. A few free tools live inside SAP; none of them knows HR.
- **Good teams let a machine check first and a person second.** What ATC can find, nobody should have to look for.
- **Fixed questions work when a blank is not allowed.** Kubernetes asks every author one, accepts "none" as an answer, and holds the change until something is there.
- **In HR the danger is rarely the syntax.** It is the wrong country, a wrong payslip, personal data in the wrong place, and a rule that starts on a date.
- **From S/4HANA 2025 the new HR version is always on.** The old HR functions that go away are gone from the first day, not some time later.

## What good teams do, and what this tool made of it

| What they do | Who says so | In Code Review Desk |
|---|---|---|
| A second person looks at every change before it moves on | [SAP][sap-guide], [DSAG][dsag] | Nobody approves their own change (can be switched off) |
| Automatic checks first, then the person, then the release | [SAP][sap-guide], [DSAG][dsag] | A ready-made question about ATC. "Clean" fills in the checks marked ATC |
| Authors review their own work first and explain what it is for | [DSAG][dsag], [GitLab][gitlab] | Self-review, a description, and "where should the reviewer look hardest?" |
| Small changes, and nothing waits for long. SAP says about a day, Google one working day, DSAG two | [SAP][sap-guide], [Google][google], [DSAG][dsag] | A limit in working days (two, unless changed), marked in the queue, with a reminder to copy |
| The same question for everybody, and an answer is required | [Kubernetes][k8s], [abapOpenReview][openreview] | Standing questions |
| They say how serious a finding is, and what was done well | [Google][google], [Conventional Comments][cc] | Must fix, follow-up, nit, well done. Only "must fix" holds a change back |
| Approve when the code is better than before, not when it is perfect | [Google][google] | Follow-ups that stay on the developer's start page |
| In old code, look at what changed and leave the rest. Security problems are the exception | [DSAG][dsag] | House rules next to every review |
| Emergencies go live first and are reviewed properly afterwards | [Google][google] | "Already live" mark |
| One shared rule book, with somebody who looks after it | [DSAG][dsag] | Checklist owners, suggestions, versions with a note |

### Do checklists help at all?

Yes, within limits. In a [study with 67 developers][checklist-study], a checklist helped most on the most complex change, while being led through fixed steps got in the way on a large one. What people struggled with was understanding the change. That is why this tool shows the description and the answers first, suggests only the sections that fit, and lets reviewers go in any order.

A [study of 330,000 pull requests][order-study] found that files further down the list get less attention. That is why the developer can mark the main object. A much quoted rule, 200 to 400 lines in about an hour, comes from a tool vendor, so take it as a rule of thumb.

## What is different in HR

**Country.** SAP delivers HR country by country, and so do the changes in the law. HR support packages come every month, with [two synchronised ones a year, in May and November][hrsp]. SAP's app *Announcement of Legal Change* (me.sap.com/legalchangenotification) says what is coming.

**Payroll.** A payroll run without errors proves nothing about the amounts. The usual proof is to run the same employees and the same period before and after, and compare wage type by wage type. The [wage type reporter, PC00_M99_CWTR, with a saved variant][wtr] does that. For a move to a new system, SAP teaches [two or three parallel payroll cycles][parallel], with every difference explained and signed off.

**S/4HANA.** Three facts from SAP's own papers:

- From release 2025, business function H4S4_1 is always active ([Simplification List 2023][simpl], chapter 19). The old functions in that chapter can't be used after that.
- The right to use classic HR inside S/4HANA was planned to end on 31 December 2025 ([SAP slides from May 2024][compat], page 13). This is a licence question, so ask your SAP contact.
- E-Recruiting, Learning Solution and the talent functions are not part of the private cloud edition (same slides, page 15).

The *Handbook* has the whole HR chapter as a list of 33 topics, with the SAP Note, the replacement, and how to tell whether you use it.

## Tools that belong next to this one

### Before the review

| Tool | What it does | Cost | My view |
|---|---|---|---|
| **ATC** with one shared check variant | Syntax, performance, security, S/4HANA | Part of SAP | **The first thing to agree on.** Everyone runs the same variant before sending a review |
| [**ABAP Cleaner**][cleaner] | Tidies up code in Eclipse with more than 100 rules and a shared team profile | Free, from SAP | **Use it.** It ends every discussion about formatting |
| [**Code Pal**][codepal] | Adds clean code checks to ATC. Needs 7.40 SP8 or later | Free, from SAP | Good for new code. Too noisy for very old programs |
| [**hcmguard**][hcmguard] | 68 rules only for HR ABAP, in VS Code. Doesn't look at schemas, rules, features or wage types | Free to use, own licence | The only one I found for HR, but brand new: three installs when I looked. Try it on a few programs, and ask IT first |

ATC has two blind spots that a reviewer has to cover: [it can't look into dynamic code][ccm], and an approved exemption hides a finding without solving it. Old findings can be put into a baseline so that only new ones show up. Security findings never belong in there.

### For the move to S/4HANA

From [SAP's guide for custom code, release 2025][ccm]:

1. **Find out what is still used.** Transactions SCMON and SUSG collect that in production, for at least a year. So this is the one to start now. Code that nobody uses doesn't have to be converted, tested or reviewed.
2. **Check the rest** with the ATC variant for your release, for example `S4HANA_READINESS_2025`. Start with priority 1 and 2.
3. **After the move,** transaction SRTCM finds at runtime what ATC can't: empty tables in FOR ALL ENTRIES, and reads that rely on an order nobody asked for.

Regular maintenance for the old ECC system [ends in 2027][lab0].

### Before the import

Transaction `/SDF/TRCHECK` looks for transports that depend on each other, so that no half change goes into production.

### Review tools I looked at and did not choose

| Tool | Why not now |
|---|---|
| [abap-transport-review][transportreview], [abapOpenReview][openreview], [AVE][ave] | Run inside SAP and show the code next to the comments, which this tool can't. They have to be installed in the system and looked after, and don't know HR. Worth a test if the Basis team agrees |
| Pull requests with abapGit | The most modern way, and described in [SAP's guide][sap-guide]. It needs a Git server that may hold your code. One developer who tried it found [a lot of manual work][copat], and changes can only be split by whole object. Look at it again for new code on the new system |
| AI reviews | SAP's Joule for Developers explains code and writes tests, for a fee; I found [no confirmed review function][joule]. A [demo with other AI services][arc] exists, but there the code leaves your system |

## What the team still lacks, and the best way to fill it

Next to Demand Desk (own work), Team Desk (the team), Monitoring Desk (jobs and dumps) and Effort Desk (hours).

| Gap | Best way to fill it | Something new to install? |
|---|---|---|
| Everyone runs different checks before a review | One ATC variant and one ABAP Cleaner profile for all | ABAP Cleaner |
| Payroll results are compared by eye | A fixed group of test employees and one saved variant of the wage type reporter | No |
| Nobody knows which old programs are still used | Switch on SCMON and SUSG now | No |
| Legal changes come as a surprise | One person per country watches SAP's schedule and app. The dates go into Team Desk | No |
| Half transports | `/SDF/TRCHECK` before every import | No |
| Old code has no tests | ABAP Unit for new logic, and one person who helps the others with it | No |
| Test systems hold real people's data | Software that makes copies anonymous (EPI-USE, Accenture and others sell it). I found no independent comparison, so ask for a trial | Yes, and it costs money |
| Knowledge sits in people's heads | The Handbook in this tool | Built |

## Where to start

1. **This week:** connect the folder, keep the country question on, add the payroll question if you change payroll, publish.
2. **This month:** agree on one ATC variant and one ABAP Cleaner profile. Then switch on the ATC question.
3. **Also this month:** ask Basis for SCMON and SUSG, because the data needs a year.
4. **Before the next payroll change:** choose the test employees and save the variant.
5. **Before the S/4HANA project starts:** go through the 33 topics in the Handbook together, and mark each one.

## Left out on purpose

- **Reading code or connecting to SAP.** Company code would leave the system, and ATC does it better.
- **A fixed order for the checks.** The study above speaks against it.
- **Stopping a transport by itself.** SAP's guide describes how a release can be refused without a review. That takes a small development in SAP. It can come later, if reminders are not enough.

## How sure is this?

- The pages of SAP, DSAG, Google, Kubernetes, GitLab and the tools were read directly.
- The studies are about software in general. I found none about ABAP.
- The payroll comparison comes from an expert article of which only the summary was open.
- The S/4HANA list is from SAP's 2023 edition of February 2025. The one for 2025 is only in SAP's catalogue (me.sap.com/sic), which needs a login. Check it before the project.
- Posts on SAP Community couldn't be opened, so none are used.

[sap-guide]: https://github.com/SAP/styleguides/blob/main/abap-code-review/ABAPCodeReview.md
[dsag]: https://1dsag.github.io/ABAP-Leitfaden/
[google]: https://google.github.io/eng-practices/review/
[gitlab]: https://about.gitlab.com/blog/tips-for-better-code-review/
[cc]: https://conventionalcomments.org/
[k8s]: https://www.kubernetes.dev/docs/guide/release-notes
[checklist-study]: https://doi.org/10.1007/s10664-022-10123-8
[order-study]: https://arxiv.org/abs/2609.22610
[hrsp]: https://support.sap.com/en/release-upgrade-maintenance/maintenance-information/schedules-for-maintenance-deliveries/hrsp-s4hcm.html
[wtr]: https://masteringsap.com/how-to-compare-payroll-results-before-and-after-a-major-schema-change/
[parallel]: https://learning.sap.com/courses/managing-human-capital-management-implementations-with-sap-activate/conducting-parallel-payroll-testing_f024400d-f0e5-4c71-87c8-ccad11133f87
[simpl]: https://help.sap.com/doc/c34b5ef72430484cb4d8895d5edd12af/2023/en-US/SIMPL_OP2023.pdf
[compat]: https://assets.dm.ux.sap.com/sap-user-groups/pdfs/sap_compatibility_packs_way_forward_240507.pdf
[ccm]: https://help.sap.com/doc/9dcbc5e47ba54a5cbb509afaa49dd5a1/2025.002/en-US/CustomCodeMigration_EndToEnd.pdf
[lab0]: https://lab0.ai/sap-abap-cloud-readiness-checks
[cleaner]: https://github.com/SAP/abap-cleaner
[codepal]: https://github.com/SAP/code-pal-for-abap
[hcmguard]: https://marketplace.visualstudio.com/items?itemName=hcmguard.hcmguard
[transportreview]: https://github.com/catafeidi/abap-transport-review
[openreview]: https://github.com/larshp/abapOpenReview
[ave]: https://github.com/ysichov/AVE
[copat]: https://eduardocopat.github.io/code-review-with-abapgit
[joule]: https://pages.community.sap.com/topics/abap/abap-ai-faq
[arc]: https://github.com/arc-mcp/arc-1-abap-cicd-review
