# PokeFocus

A Pokémon-themed productivity app: focus sessions, tasks and daily goals, with Pokémon to collect and leagues to climb along the way.

> **Unofficial fan project.** PokeFocus is a non-commercial fan-made app. It is not affiliated with, endorsed by, or sponsored by Nintendo, Game Freak, Creatures Inc., or The Pokémon Company. Pokémon and all related names, characters, artwork and sounds are trademarks and copyrighted material of their respective owners. They are used here for fan and educational purposes only. If you are a rights holder and want something changed or removed, please open an issue.

## Use it

- **In your browser:** [pokefocus-85g.pages.dev](https://pokefocus-85g.pages.dev)
- **On Windows:** download the latest zip from [Releases](https://github.com/VG22OP/pokemon-productivity/releases/latest), unzip it and run `PokeFocus.exe`

Sign in with the same account everywhere: your timer, partner, tasks and progress stay in sync between the phone, the browser and the desktop app.

## Features

- **Focus timer:** run focus sessions with an alarm that rings reliably
- **Tasks and daily goals:** keep track of what you need to do
- **Pokédex:** collect Pokémon and view their entries
- **Ranks and leagues:** climb leagues and compare with friends
- **Friends:** add friends and see how they are doing
- **Profile:** achievements and avatar frames

## Tech stack

- **App:** Expo (SDK 57), React Native
- **API:** Hono, Drizzle ORM, Neon Postgres

## Getting started

```bash
npm install
npm start          # Expo dev server
npm run android    # build and run on Android
npm test           # unit tests
npm run web:deploy # ship the web app to Cloudflare Pages (see hosting/README.md)
```

The API needs a Postgres connection string in `.env.local`, which is not committed.

## Credits

Pokémon is the property of Nintendo, Game Freak and Creatures Inc. Built by [VG22OP](https://github.com/VG22OP) as a personal fan project.
