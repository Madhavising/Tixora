const crypto = require("crypto");
const auth = require("../services/auth.services");

const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:5173";
const REFRESH_MAX_AGE = 7 * 24 * 60 * 60 * 1000;

const cookie = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/api/auth",
};

function setRefreshCookie(res, refreshToken) {
  res.cookie("refreshToken", refreshToken, { ...cookie, maxAge: REFRESH_MAX_AGE });
}

// Sends the refresh token as an httpOnly cookie and the rest as JSON.
function send(res, { refreshToken, ...body }, status = 200) {
  setRefreshCookie(res, refreshToken);
  res.status(status).json(body);
}

exports.signup = async (req, res) =>
  send(res, await auth.signup(req.body), 201);

exports.login = async (req, res) =>
  send(res, await auth.login(req.body));

exports.refresh = async (req, res) =>
  send(res, await auth.refresh(req.cookies?.refreshToken));

exports.logout = async (req, res) => {
  const token = req.cookies?.refreshToken;
  if (token) await auth.logout(token).catch(() => {}); // already logged out is fine
  res.clearCookie("refreshToken", cookie).status(204).end();
};

exports.githubStart = (req, res) => {
  const state = crypto.randomBytes(16).toString("hex");
  res.cookie("oauthState", state, { ...cookie, maxAge: 10 * 60 * 1000 });
  res.redirect(auth.githubUrl(state));
};

// GitHub sends the browser back here. Always redirect to the frontend,
// so the user sees a message on the login page instead of raw JSON.
exports.githubCallback = async (req, res) => {
  const { code, state } = req.query;
  res.clearCookie("oauthState", cookie);

  if (!code || !state || state !== req.cookies?.oauthState)
    return res.redirect(`${FRONTEND_URL}/login?error=${encodeURIComponent("GitHub login expired. Please try again.")}`);

  try {
    const { refreshToken } = await auth.githubLogin(code);
    setRefreshCookie(res, refreshToken);
    res.redirect(FRONTEND_URL);
  } catch (err) {
    const message = err.status && err.status < 500 ? err.message : "GitHub login failed. Please try again.";
    if (!err.status) console.error(err);
    res.redirect(`${FRONTEND_URL}/login?error=${encodeURIComponent(message)}`);
  }
};
