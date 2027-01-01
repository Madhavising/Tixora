const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const users = require("../db/user.db");
const tokens = require("../db/token.db");

const fail = (status, message) => Object.assign(new Error(message), { status });

async function issueTokens(user) {
  if (!user || !user.is_active) throw fail(403, "Account is inactive or unavailable");
  const jti = crypto.randomUUID();
  await tokens.save(jti, user.id);
  return {
    accessToken: jwt.sign({ id: user.id, role: user.role }, process.env.ACCESS_SECRET, { expiresIn: "15m" }),
    refreshToken: jwt.sign({ id: user.id, jti }, process.env.REFRESH_SECRET, { expiresIn: "7d" }),
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  };
}

exports.signup = async ({ name, email, password } = {}) => {
  if (typeof name !== "string" || !name.trim() || name.length > 100)
    throw fail(400, "Name is required (max 100 characters)");
  if (typeof email !== "string" || email.length > 254 || !/^\S+@\S+\.\S+$/.test(email))
    throw fail(400, "Valid email is required");
  if (typeof password !== "string" || password.length < 8 || Buffer.byteLength(password) > 72)
    throw fail(400, "Password must be 8 to 72 characters");
  try {
    const user = await users.create({
      name: name.trim(),
      email: email.toLowerCase(),
      passwordHash: await bcrypt.hash(password, 12),
    });
    return issueTokens(user);
  } catch (err) {
    if (err.code === "23505") throw fail(409, "Email already registered");
    throw err;
  }
};

exports.login = async ({ email, password } = {}) => {
  if (typeof email !== "string" || typeof password !== "string")
    throw fail(400, "Email and password are required");
  const user = await users.findByEmail(email.toLowerCase());
  const ok = user?.password_hash && (await bcrypt.compare(password, user.password_hash));
  if (!ok) throw fail(401, "Email or password incorrect");
  return issueTokens(user);
};

const readRefresh = (token) => {
  try {
    return jwt.verify(token, process.env.REFRESH_SECRET);
  } catch {
    throw fail(401, "Please log in again");
  }
};

exports.refresh = async (token) => {
  const { id, jti } = readRefresh(token);
  if (!(await tokens.use(jti))) throw fail(401, "Please log in again");
  return issueTokens(await users.findById(id));
};

exports.logout = async (token) => {
  await tokens.use(readRefresh(token).jti);
};

exports.githubUrl = (state) =>
  "https://github.com/login/oauth/authorize?" +
  new URLSearchParams({
    client_id: process.env.GITHUB_CLIENT_ID,
    redirect_uri: process.env.GITHUB_CALLBACK_URL,
    scope: "read:user user:email",
    state,
  });

exports.githubLogin = async (code) => {
  // 1. swap the one-time code for a GitHub token
  const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: process.env.GITHUB_CLIENT_ID,
      client_secret: process.env.GITHUB_CLIENT_SECRET,
      code,
      redirect_uri: process.env.GITHUB_CALLBACK_URL,
    }),
  });
  const { access_token } = await tokenRes.json();
  if (!access_token) throw fail(401, "GitHub login failed");

  // 2. ask GitHub who this is
  const get = async (path) => {
    const res = await fetch("https://api.github.com" + path, {
      headers: { Authorization: `Bearer ${access_token}`, "User-Agent": "TicketHub" },
    });
    if (!res.ok) throw fail(502, "Could not read GitHub profile");
    return res.json();
  };
  const profile = await get("/user");
  const githubId = String(profile.id);

  let user = await users.findByGithubId(githubId);
  if (!user) {
    const emails = await get("/user/emails");
    const email = emails.find((e) => e.primary && e.verified)?.email.toLowerCase();
    if (!email) throw fail(400, "Verify your email on GitHub first");
    // no automatic linking: someone else may have signed up with this email
    if (await users.findByEmail(email))
      throw fail(409, "Email already registered. Log in with your password.");
    user = await users.create({ name: (profile.name || profile.login).slice(0, 100), email, githubId });
  }
  return issueTokens(user);
};
