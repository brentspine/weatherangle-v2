![WeatherAngle](./public/logo_white.png)

# WeatherAngle

A weather app with its own backend and user accounts, built by [brentspine](https://brentspine.de/r/github) as a student project at h_da (Hochschule Darmstadt). This repository is the Angular frontend; the backend lives in [weatherangle-backend](https://github.com/brentspine/weatherangle-backend).

## Goals

- **Clean architecture:** core services, routed features and reusable shared components.
- **Security:** JWT access tokens with rotating refresh tokens, email verification codes and route guards.
- **Caching:** place lookups are cached and requests already in flight are shared.

## Tech stack

Angular 21, TypeScript, RxJS, Signals, Bootstrap, Leaflet, Vitest

## Getting started

```shell
npm install
npm start
```

Expects the backend at `http://localhost:8080`.

## Credits

Weather data by [Open-Meteo](https://open-meteo.com/) (CC BY 4.0), place search and nearby places by Nominatim and Overpass API, map tiles © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) (ODbL), map by [Leaflet](https://leafletjs.com/), icons by [Material Symbols](https://fonts.google.com/icons) (Apache 2.0), error page images by [HTTP Dogs](https://http.dog/).
