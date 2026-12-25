# The Forest

**Script, draft 2. For review: the site still holds the earlier copy.**

The website is a walk through Vonnue's forest, and the forest is Vonnue's client base. Every tree is a client. The giants are enterprises, the saplings are startups, and the roots are the skills and people that support them all. Enterprise is the primary focus.

## The story in one line

**A lasting partnership can begin with a single piece of work.** The visitor sees one lit tree across a lake, walks into the forest it belongs to, learns how a tree grows there, and is invited to plant their own.

Each chapter answers the next question a buyer would ask:

| Chapter | The buyer's question |
| --- | --- |
| 1. The lake | Who are you? |
| 2. The trail | Who do you work with? |
| 3. The river | What are you like to work with? |
| 4. The giants | Do you understand my problem? |
| 5. The roots | What can you do? |
| 6. The climb | How would it run, and what do I control? |
| 7. The clearing | How do I start? |
| 8. The world | Where are you, and who trusts you? |

## The script

In each entry, the small label comes first, then the **title**, then the text beneath it.

### 1. The lake

*A still lake at night. One tree on the far shore is full of light; the others are dim. A dragonfly leads the way across.*

**We build what lasts.**
Advisory, design and engineering for enterprises and startups, from the first decision to the systems people rely on every day.

*Crossing the water, toward the lit tree:*

**It starts with one tree.**
A decision to make, or a system that has to change. A lasting partnership can begin with a single piece of work.

### 2. The trail

*The shore breaks into particles and forms again as a forest. The trail leads in under the trees.*

Our forest
**Every tree is a client.**
Some are newly planted. Others have grown with us for years, returning with the next piece of work.

Where we work
**The ground we know.**
Financial services and insurance. Mobility and logistics. Media, streaming and satellite communications. Video surveillance.

### 3. The river

*The drone skims the water toward the far bank.*

Care
**We learn before we build.**
How people use the system, what it connects to, and what has to keep working while it changes.

Own
**A named lead owns the work.**
They report progress, raise risks early and bring you the evidence you need to decide.

Stay
**We plan for life after launch.**
Your team gets the documentation and knowledge to run the system. Where you want us to, we stay to support and improve it.

### 4. The giants

*Three great trees on the far bank. Each one glows while its story is told. The growth rings show how that kind of work can grow.*

Enterprise
**What brings the giants here.**
When many people depend on a system, every change to it matters. Three problems come up often.

First giant
**A decision that needs a plan.**
We review what you have, speak with the people who rely on it and weigh the trade-offs. You get a clear recommendation and a first scope to evaluate.
Rings: Advisory · First scope · Delivery

Middle giant
**A system you can't switch off.**
Our Legacy Modernisation Framework maps it feature by feature. We check each replacement against what your business needs to keep.
Rings: Assessment · Modernisation · Support

Third giant
**An AI idea that needs proof.**
We prepare the data and test the idea in a scoped pilot. Together we agree who reviews the output before it goes into production.
Rings: Pilot · Integration · Monitoring

### 5. The roots

*The bank opens onto a glowing network that joins all three giants. Light travels between them.*

Below the surface
**One root system.**
Advisors, designers and engineers work as one team. The same standards support every tree.

What we do
**Seven ways we help.**

- **Technology advisory.** Decide what to change, where to start and how to sequence the work.
- **Software engineering.** Build, integrate and modernise products, platforms, cloud systems and APIs.
- **Data engineering.** Bring scattered data together for reporting, analytics and AI.
- **Applied AI.** Test AI on a defined task, then bring what works into your systems.
- **Customer experience.** Find where journeys break down, and test better ones with real users.
- **Product development.** Take a product from idea to launch, and keep improving it.
- **Managed services.** Run and improve live systems, with 24/7 monitoring for critical platforms.

### 6. The climb

*The camera rises up the middle giant to its crown. Every stage ends with the client's decision.*

01 Agree the plan
**Start with the outcome.**
We learn what the work must achieve and what limits it. **You approve the architecture.**

02 Build and test
**See it working early.**
We share working software in stages. Our Harness Engine links each requirement to its code and its review. **You approve changes to scope.**

03 Prepare the release
**See the evidence first.**
We bring together the test results, security checks and operational checks. **You decide when to go live.**

04 Move into operations
**Make it yours.**
We hand over the documentation and knowledge, with the support we agreed. **You accept the service.**

### 7. The clearing

*The camera pulls back over saplings, with the canopy beyond.*

Startups
**Room for new trees.**
Founders get senior judgement early, a product that is ready to grow, and a team that can stay with it.

Ways to start
**Plant the first one.**

- **Focused advisory.** Settle one decision before committing to delivery.
- **Defined project.** Agree the deliverables, milestones and acceptance criteria.
- **Dedicated team or specialists.** Hand us a workstream, or add an expert to your team.
- **Ongoing support.** Keep a live system healthy and improving.

### 8. The world

*Up out of the canopy, over Wayanad, out past India to the globe and away.*

11.61° N, 76.08° E
**Rooted in Wayanad.**
Our headquarters in the hills of Kerala runs entirely on solar power. We're here to build demanding technology careers close to home.

From Wayanad to the world
**Trusted far beyond it.**
SES, Grab, The Economist, GIC, Eagle Eye Networks, Manulife and Bosch. Offices in Singapore, Luxembourg and the United States.

*The Earth grows small against the dark.*

**What would you like to grow?**
Tell us what you want to change. We'll talk through the outcome, what is already in place and what limits you, then suggest a first step.
hello@vonnue.com

## What changed from the earlier copy

- **The lake has a part in the story.** Its single lit tree sets up the idea of starting with one piece of work, and the clearing and the ending return to it.
- **The giants tell of problems, not cases.** The earlier case studies read as real client histories but were not based on approved ones. These three come from the problems listed in the brief, and need no client's approval.
- **The delivery technology appears where it is used.** The Legacy Modernisation Framework is in the middle giant and the Harness Engine in the climb. They no longer have a panel of their own.
- **Each stage of the climb ends with the client's decision.**
- **The ending is shorter.** The general description of Vonnue moves to the opening, where visitors need it.

## To decide

1. **Giants: problems or named clients?** Suggested: launch with the problems, then replace them one at a time as case studies are approved.
2. **The client list.** Confirm approval to name the seven clients. Without it, the text can describe the industries and offices only.
3. **The opening line.** "Lasting partnerships grow like forests." belonged to the Enter screen, which is now off. Suggested: leave it out, as the lake makes the same point.
4. **Women at Vonnue.** The earlier copy said that 45% of engineers are women. Suggested: tell it properly on a careers page, in the words of the women themselves, as the brief asks.

## Where it lives

Once approved, the words go in `app/story-content.ts` and the opening headline in `app/forest-headline.tsx`. The timing of each stretch is in `app/story-timeline.js`.
