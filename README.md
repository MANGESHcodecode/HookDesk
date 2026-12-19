# Webhook Inspector & Replay Tool

## Project structure

- `server/` contains the Express API foundation and Mongoose models.
- `client/` contains the Vite + React application.

## Getting started

Install dependencies:

```sh
npm install --prefix server
npm install --prefix client
```

Start the server and client in separate terminals:

```sh
npm --prefix server run dev
npm --prefix client run dev
```

The server reads `PORT` and `MONGODB_URI` from the environment; see
`server/.env.example` for local defaults.
Make sure a MongoDB instance is running at the configured URI before starting
the API.

Run the API test suites with:

```sh
npm --prefix server test
npm --prefix server run test:unit
```

## API

- `POST /api/bins` — create a bin with a `name` and optional URL-safe `slug`.
- `GET /api/bins` — list bins.
- `ALL /hook/:slug` — store the incoming method, headers, and body for a bin.
- `GET /api/bins/:slug/events?method=POST&search=text` — list events with
  optional method and case-insensitive body/header search filters.
- `POST /api/events/:id/replay` — replay an event to a JSON body containing
  `targetUrl`. Only HTTP(S) public destinations are allowed; redirects are not
  followed, and requests time out after five seconds.

Webhook request bodies are limited to 1 MB. Binary payloads are stored as
base64. Replay results, including unsuccessful attempts, are appended to the
event's replay history.
![alt text](image.png)
![alt text](image-1.png)
![alt text](image-2.png)
![alt text](image-3.png)
![alt text](image-4.png)
