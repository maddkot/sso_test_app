const express = require("express");
const cookieParser = require("cookie-parser");
const bodyParser = require("body-parser");
const cors = require("cors");
const { v4: uuidv4 } = require("uuid");
const url = require("url");

const app = express();
const PORT = 4000;

const users = {
  alice: { username: "alice", password: "password", name: "Alice Example" },
};
const clients = {
  app1: {
    client_id: "app1",
    redirect_uris: ["http://app1.test:3001/callback"],
  },
  app2: {
    client_id: "app2",
    redirect_uris: ["http://app2.test:3002/callback"],
  },
};
const sessions = {};
const codes = {};
const tokens = {};

app.use(
  cors({
    origin: ["http://app1.test:3001", "http://app2.test:3002"],
    credentials: true,
  })
);
app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());
app.use(cookieParser());

function loginFormHtml(client_id, redirect_uri, state) {
  return `
    <html>
      <body>
        <h2>Auth Server — Login</h2>
        <form method="POST" action="/login">
          <input name="username" placeholder="username" value="alice"/><br/>
          <input name="password" placeholder="password" value="password"/><br/>
          <input type="hidden" name="client_id" value="${client_id}" />
          <input type="hidden" name="redirect_uri" value="${encodeURIComponent(
            redirect_uri
          )}" />
          <input type="hidden" name="state" value="${state || ""}" />
          <button type="submit">Login</button>
        </form>
      </body>
    </html>
  `;
}

app.get("/authorize", (req, res) => {
  const { client_id, redirect_uri, state } = req.query;
  const client = clients[client_id];
  if (!client) return res.status(400).send("Unknown client");

  if (!client.redirect_uris.includes(redirect_uri)) {
    return res.status(400).send("Invalid redirect_uri");
  }

  const sessionId = req.cookies["auth_session"];
  if (sessionId && sessions[sessionId]) {
    const username = sessions[sessionId];
    const code = uuidv4();
    codes[code] = {
      username,
      client_id,
      expiresAt: Date.now() + 5 * 60 * 1000,
    };
    const redirectUrl = new URL(redirect_uri);
    redirectUrl.searchParams.set("code", code);
    if (state) redirectUrl.searchParams.set("state", state);
    return res.redirect(redirectUrl.toString());
  }

  res.send(loginFormHtml(client_id, redirect_uri, state));
});

app.post("/login", (req, res) => {
  const { username, password, client_id, redirect_uri, state } = req.body;
  const client = clients[client_id];
  if (!client) return res.status(400).send("Unknown client");

  if (!client.redirect_uris.includes(decodeURIComponent(redirect_uri))) {
    return res.status(400).send("Invalid redirect_uri");
  }

  const user = users[username];
  if (!user || user.password !== password) {
    return res.status(401).send("Invalid credentials");
  }

  const sessionId = uuidv4();
  sessions[sessionId] = username;

  res.cookie("auth_session", sessionId, {
    httpOnly: true,

    sameSite: "lax",
    maxAge: 24 * 60 * 60 * 1000,
  });

  const code = uuidv4();
  codes[code] = { username, client_id, expiresAt: Date.now() + 5 * 60 * 1000 };
  const redirectUrl = new URL(decodeURIComponent(redirect_uri));
  redirectUrl.searchParams.set("code", code);
  if (state) redirectUrl.searchParams.set("state", state);
  res.redirect(redirectUrl.toString());
});

app.post("/token", (req, res) => {
  const { code, client_id } = req.body;
  if (!code || !client_id)
    return res.status(400).json({ error: "invalid_request" });

  const c = codes[code];
  if (!c) return res.status(400).json({ error: "invalid_grant" });
  if (c.client_id !== client_id)
    return res.status(400).json({ error: "invalid_client" });
  if (Date.now() > c.expiresAt) {
    delete codes[code];
    return res.status(400).json({ error: "code_expired" });
  }

  const accessToken = uuidv4();
  tokens[accessToken] = {
    username: c.username,
    client_id,
    expiresAt: Date.now() + 60 * 60 * 1000,
  };

  delete codes[code];

  res.json({
    access_token: accessToken,
    token_type: "bearer",
    expires_in: 60 * 60,
    username: tokens[accessToken].username,
  });
});

app.get("/userinfo", (req, res) => {
  const auth = req.headers["authorization"] || "";
  const m = auth.match(/^Bearer (.+)$/);
  if (!m) return res.status(401).json({ error: "no_token" });
  const token = m[1];
  const t = tokens[token];
  if (!t || Date.now() > t.expiresAt)
    return res.status(401).json({ error: "invalid_token" });
  res.json({ username: t.username });
});

app.get("/_debug", (req, res) => {
  res.json({ sessions, codes, tokens });
});

app.listen(PORT, () => {
  console.log(`Auth server listening at http://auth.test:${PORT}`);
});
