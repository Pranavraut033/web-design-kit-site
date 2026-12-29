# Devlog: building a collection of UI interactions with a team of agents

21 to 25 December 2026. Numbers were counted on 25 December, 00:36 (Berlin time), after the last demo was reviewed.

## What this is

It started because I kept forgetting what interactions are called. The button that fills while you hold it. The scroll that stretches. So I set out to build a reference: every interaction gets its agreed name, a plain description, the actual numbers behind the motion, and a demo you can use.

Four days later it is a collection of 219 interactions, a showcase page, and a bundle of 16 skills that coding agents can use to build websites. I gave the direction and made the calls. Claude planned, ran the agents and did the checking.

## The numbers

| | |
|---|---|
| Interactions | 219 (145 in the first round, 74 added from well-known products) |
| Demo code | about 47,000 lines, one self-contained file per demo |
| Agents run | 220 |
| Agents by model | 131 on Opus, 81 on Sonnet, 8 without a recorded model |
| Agent runs grouped into workflows | 203 agents in 21 workflows |
| Web searches | about 1,100 |
| Web pages requested | 2,309 different pages on 646 sites |
| Actions taken (searches, page reads, commands, edits) | about 9,000, of which 91% by agents |
| Text written by the models | 5.7 million tokens |
| Text processed in total, repeats from cache included | 418 million tokens |
| Demos put through the final browser review | 82 (the 74 new ones and 8 older ones): 15 serious faults and 77 small ones found |
| Messages from me | about 65 |
| Time with work going on | about 8 hours, spread over four days |

"Time with work going on" leaves out every gap longer than ten minutes. I did not measure cost.

The sites read most often: Linear, Apple's developer site, GitHub, Telegram, Vercel, TechCrunch, Google Patents, Notion, Microsoft Learn, Android's developer site, W3C and Figma's help centre. Patents turned out to be useful: they give a date and describe the behaviour in detail.

## How it went

| Step | Agents | What came out |
|---|---|---|
| Master list | 9 | Names checked against official docs. 309 rows to pick from |
| First 16 demos | 6 reviewers | The format every later entry follows |
| The next 100 | 36 | Sonnet built, Opus reviewed and fixed |
| Standard iOS interactions | 8 | 28 more |
| Google's own Material components | 4 | Six demos moved to the official library |
| The skill bundle | 45 | 9 new skills, on top of the ones I already had |
| Showcase page | 10 | Accessibility, search and code reviews, plus three hero ideas |
| Interactions from famous products | 13 | 585 claims checked, 576 confirmed |
| How the originals behave | 8 | A behaviour sheet for each of the 74, written before any code |
| Who started each of the first 145 | 9 | See below |
| Building the 74 | 54 | Build, then a browser test, then fixes |

Another 18 agents did small one-off jobs.

## How one interaction gets made now

1. **Research.** An agent reads the maker's own pages, patents and press from the time, and writes down exactly what the original does.
2. **Refute.** A second agent opens the same links and tries to prove the first one wrong.
3. **Brief.** One sentence says what must be true. That sentence is the test.
4. **Build.** One agent, one folder, no outside libraries.
5. **Try to break it.** A different agent uses the demo in a real browser with mouse, touch and keyboard, in light and dark, at phone width.
6. **Fix and repeat.** Each fault is reproduced first, then fixed, then tested again.
7. **One more run.** The session in charge works every demo once more before it goes on the page.

## What went wrong

**The applause button that didn't applaud.** The first version was a star you switch on and off, with a badge saying it was seen in Medium. In Medium every press counts, up to 50. No review had caught it, because the reviewers checked the code and the badge but never compared the demo with the real thing. I spotted it. That is why steps 1 to 3 exist.

**"Seen in" was the wrong question.** Plenty of products have a tooltip. That says nothing about the tooltip. The badges now name a product only if it started the interaction or made it popular.

**First is hard to prove.** Of the first 145 interactions, 79 have no single origin anyone can point to. Of 40 "they were first" claims, only 27 survived the second reader. Twelve were lowered to "made popular by" and one was thrown out. Before going online I had all 76 badges checked once more, link by link: 14 lost their product name, 6 changed label and 6 got a better link.

**Passing the check is not working.** The edit-in-place demo passed the automatic check while clicking it did nothing. The browser test found it.

**The flip book.** For a while the showcase opened with a stack of demo sheets you flipped through by scrolling. I asked for it, tried it, and it felt forced however we changed it. It's gone, and the page is a plain gallery with search.

## After the count

The numbers above stop on 25 December, 00:36. Since then:

- **It went online** on 25 December. All 219 demos were opened on the live site first at desktop and then at phone size.
- **I changed what it is for.** The gallery was the product. Now the skills are: they should stop an agent from making generic UI. The gallery shows where the motion comes from.
- **I had that claim tested.** The same prompts were built with and without the kit, and three Claude judges compared screenshots without knowing which was which. 22 pages were built over four rounds.
  - Round 1, a long and detailed prompt: only slight differences.
  - Round 2, one short prompt: the kit's page was preferred 9 times out of 9, but the page without it was clearer in 7 of 9.
  - Round 3, after a new rule (look at the first screen as a stranger): preferred 14 times out of 15, and the page without the kit was clearer once.
  - Round 4, after a rule about pictures that stay on screen: preferred over round 3 in 7 of 9, and nothing covered the text on phones any more.
  - It is a small test. The products are made up and the judges are the same kind of model as the builders.
- **Two skills were added on 26 December.** `fix-the-feel` uses a finished page and repairs how it responds. `look-outside` finds ideas in the real world and pitches sketches before anything is built.
- **The examples are live pages now.** The home page has four: the plant shop and three products from the first test. Each shows the real page with a switch between without and with the kit, and a bigger view on the same page. Films with the browser's own controls came first and were dropped. For the plant shop, two judges slightly preferred the kit's page and found the other one clearer at first sight. The first try without the kit did not count, because that agent could see the list of installed skills. Details: `research/plant-shop-2026-12-26/`.
- **The kit was run on this site's own home page.** One agent did it in a separate session, with the full `marketing-website` skill. The new first screen has a brass switch that turns a small app from generic to made with the kit. Two judges clearly preferred it, but both guessed which page was newer, and they have not seen the version with their faults fixed. This site now uses the new look. Both versions are on the "How it was built" page, as live copies in `examples/kit-site/`. Details: `research/site-rebuild-2026-12-26/`.
- **The three older examples were made again on 27 December.** Same prompts, same model (Claude Sonnet 5.6), one run each, now with `look-outside` and `fix-the-feel`. One judge per product compared three pages: without the kit, the earlier kit and the current kit. Both kit pages came before the page without it every time, always slightly. The current kit won once. The earlier kit's page was slightly preferred for the book club and the habit tracker. I use the new ones: they are more their own and ask nothing from other hosts. The judge also found that swiping up from a habit's square ticked it, which `fix-the-feel` should have caught. That is fixed on the page, and the skill now has a rule and a test for it. Details: `research/kit-again-2026-12-27/`.
- **It got a new name.** The site was called UI Interactions. It is now Web Design Kit, like the thing you install. UI Interactions is the gallery inside it.

## 28 December: the kit gets a character, and a second library

None of this is online yet.

**Rules that don't wait to be called.** A skill only helps if the agent opens it. So the kit now starts each session with one page of design rules, whether or not anyone asks. In a small test, three ordinary requests were each built twice with the page and twice without it. All six pages made without it had a cream background. None of the six made with it did. Made-up statements, such as opening hours nobody had given, fell from 28 to 10. Serious faults fell from 8 to 2. The two that were left, a language button that blanked the page and a form that wouldn't go away, became new rules. One model built the pages and a related one judged them. Details: `research/always-on-2026-12-28/`.

**It got a character.** That page of rules is called Manbun. He's the pickiest in the room. I thought about renaming the whole kit after him and decided against it: the kit keeps its name, and Manbun lives inside it. Typing `/web-design-kit:manbun` shows a session what the kit can do.

**A desktop skill, built and dropped.** I wanted one for desktop apps. It was written and tested, then I dropped it. One set of guides now covers fingers, mouse, trackpad and the different desktop systems, and the agent reads only those that fit. The facts were checked against their sources a second time: 211 held up, 99 needed a correction and 1 was wrong. Nobody has tried the guides on a real device yet.

**Advice that fits the person.** The engineering guide treated everyone the same. Now the agent makes the choices for someone who has never built a website and keeps it short and technical for a developer. If an existing site has a poor setup, the agent says so and asks before moving it.

**Large motion.** The first library is about small things: a button, a switch, a list. The second one is about whole pictures that move. The first three are dust in a beam of light, a jug you turn by hand, and wooden blocks that fall and pile up.

**The dust that wasn't real.** The jug and the blocks looked real to me straight away. The dust didn't. An outside judge, also an agent, had given it 8 out of 10. Going through a recording frame by frame showed why: the flour cloud was 54 soft balls, so it looked like cotton wool, and the dust was 5,600 round dots spread evenly. No setting would have fixed that. The new cloud is about 115,000 grains, each almost invisible, carried by one moving air. Then it was right. What gave the first version away is now written in the guide that agents read before they build a scene.

**Three more, the same day.** Pans and spoons that hang on a rail and knock into each other, an old stone trough of water you can touch, and the sun crossing a room. This time an agent that hadn't built them tried to break them first. One hard pull made every pan vanish for good, because of a single division by zero. The water had what looked like a pane of glass lying in it: it was the reflection of a post, too sharp for real water. Both are fixed, and all three look real to me.

**Sand and a coffee pot.** The seventh is a picture made of 240,000 grains of coloured sand. You draw through it, and the same grains find their way back. The eighth is an old coffee pot you unscrew by hand, part by part. A few grains of sand sometimes stayed behind in the old picture. It happened in 6 of 300 changes, so hardly anyone would have caught it by looking. A test that counts did, and after the fix it was 0 of 300. Both look real to me.

**Still being made:** the website is moving to Astro and TypeScript.

## What I'd tell someone trying this

- Give the builder and the tester different agents. The tester has to use the thing, not read the code.
- Write down what "right" means before anything is built.
- Ask for proof links, then have someone else open them.
- Look at it yourself. The mistakes that mattered most were ones I noticed by using the page.
- If something looks wrong, ask whether the method is wrong before you change the numbers.

## How the numbers were counted

They come from the session logs, with repeated entries counted once. Agents whose log has no model name are listed separately. "Pages requested" means an agent asked for the page; some sites turned the request away. Demo code counts every line, blank ones included.
