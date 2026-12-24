// Returns the latest weekly cost summary.
// The read-only access link (SAS URL) lives in a server-side app setting,
// SUMMARY_URL, so it never reaches the browser or the GitHub repo.
module.exports = async function (context, req) {
  const url = process.env.SUMMARY_URL;
  if (!url) {
    context.res = { status: 500, body: { error: "Summary source is not configured." } };
    return;
  }

  try {
    const response = await fetch(url);
    if (!response.ok) {
      context.log.error("Blob request failed with status " + response.status);
      context.res = { status: 502, body: { error: "Summary is unavailable." } };
      return;
    }

    const summary = await response.json();
    context.res = {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "public, max-age=300"
      },
      body: summary
    };
  } catch (err) {
    context.log.error("Could not load summary: " + err.message);
    context.res = { status: 502, body: { error: "Summary is unavailable." } };
  }
};
