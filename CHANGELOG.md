# Changelog

All notable changes to this project are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

Versions before 0.6.0 were not tagged; their dates are in the commit history.

## [0.6.0] - Unreleased

### Breaking Changes
- `fix-the-feel` is now called `auditor`. The old command `/web-design-kit:fix-the-feel` is gone.

### Added
- Eight large-motion scenes in `scenes/`: dust in light, a jug you turn, falling blocks, hanging pans, water, sun across a room, a sand picture and a coffee pot that comes apart. `ui-interactions` starts from them.
- Manbun, one page of design rules that loads when a Claude Code session starts.
- `/web-design-kit:manbun`, one command that knows every skill in the kit.
- `auditor` checks a page, a flow or a whole app, and works on phone and desktop apps.
- Guides for touch, keyboard and mouse, both together, the Mac trackpad, the desktop systems and 13 app frameworks.
- `ui-builder` covers native apps, and `a11y-audit` covers websites, phone apps and desktop apps.
- An engineering guide in `marketing-website` that fits the advice to the person asking.
- Install steps for agents other than Claude Code, and a small zip with each release.

### Changed
- `marketing-website` judges an existing setup first and asks before moving it.

### Fixed
- `ui-interactions` and `auditor` did not load in GitHub Copilot, because of a colon in their descriptions.
