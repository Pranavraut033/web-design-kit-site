# Web Design Kit: the website

The website, demos and research of [Web Design Kit](https://github.com/Pranavraut033/web-design-kit), online at
https://webdesignkit.pranavraut.dev. To install the kit, go to the plugin's repository.

| Folder | What it holds |
|---|---|
| `kit/` | The plugin, pinned to one commit (a git submodule): the skills, and the text of every entry, scene and look |
| `demos/` | Everything the website shows live: the demo of each interaction (`entries/`), the large moving scenes (`scenes/`), pages made with a free library (`looks/`), pages made with and without the kit (`examples/`), and other people's work with its licence (`fonts/`, `vendor/`) |
| `site/` | The website, its tests and its tools. [Its README](site/README.md) says how to work on it, test it and publish it |
| `research/` | The facts, counts and tests behind the skills, including what they did not show |

```bash
git clone --recurse-submodules https://github.com/Pranavraut033/web-design-kit-site.git
```

The site shows the version of the plugin that `kit/` points at. To move it to the newest one, then build and test:

```bash
git submodule update --remote kit
```

A new interaction needs both halves: `entry.md` in the plugin and `demo.html` here ([SPEC.md](demos/SPEC.md)). `python3 site/tools/check_demos.py` says when one is missing.

To change the plugin, work in `kit/`, commit and push there, then commit the new `kit` here.

`.claude-plugin/marketplace.json` only lets Claude Code on this computer load the plugin from `kit/`. Everybody else installs it from
its own repository.

## Licence

The website, its tools, the examples and the research: [PolyForm Shield 1.0.0](LICENSE). You may use, change and share them for
anything except a product that competes with this one. That makes the code readable by all, but not open source.

| Part | Licence |
|---|---|
| The demos: `entries/`, `scenes/` and `looks/` in `demos/` | [MIT](demos/LICENSE), so that their code can go into any project |
| The plugin: `kit/` | MIT |
| Fonts, libraries and other people's work | Their own, which lie beside them |

Copies from before 31 December 2026 came under MIT and stay so.
