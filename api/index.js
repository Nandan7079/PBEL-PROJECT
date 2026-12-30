const { handleApi, ensureDataFiles, sendJson } = require("../server");

module.exports = async (req, res) => {
  try {
    ensureDataFiles();
    const host = req.headers.host || "localhost";
    const protocol = req.headers["x-forwarded-proto"] || "https";
    const url = new URL(req.url, `${protocol}://${host}`);
    await handleApi(req, res, url);
  } catch (err) {
    console.error("Vercel API error:", err);
    if (!res.headersSent) {
      sendJson(res, err.statusCode || 500, {
        error: err.message || "Internal server error",
      });
    }
  }
};
