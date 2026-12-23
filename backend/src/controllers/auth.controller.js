const crypto = require("crypto");
const auth = require("../services/auth.services");

const cookie = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/api/auth",
};

function send(res, { refreshToken, ...body }, status = 200) {
  res.cookie("refreshToken", refreshToken, {
    ...cookie,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
  res.status(status).json(body);
}

exports.signup = async (req, res) =>
  send(res, await auth.signup(req.body), 201);
exports.login = async (req, res) => send(res, await auth.login(req.body));
exports.refresh = async (req, res) =>
  send(res, await auth.refresh(req.cookies.refreshToken));

exports.logout = async (req, res) => {
  await auth.logout(req.cookies.refreshToken);
  res.clearCookie("refreshToken", cookie).status(204).end();
};

exports.githubStart = (req, res) => {
  const state = crypto.randomBytes(16).toString("hex");
  res.cookie("oauthState", state, { ...cookie, maxAge: 10 * 60 * 1000 });
  res.redirect(auth.githubUrl(state));
};

exports.githubCallback = async (req, res) => {
  const { code, state } = req.query;
  if (!code || !state || state !== req.cookies.oauthState)
    return res.status(400).json({ message: "Invalid OAuth request" });
  res.clearCookie("oauthState", cookie);
  const { refreshToken } = await auth.githubLogin(code);
  res.cookie("refreshToken", refreshToken, {
    ...cookie,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
  res.redirect("http://localhost:5173");
};
