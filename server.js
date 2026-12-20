const express = require("express");
const path = require("path");
const { getCompany } = require("./lib/psx");
const { buildReader, answerQuestion } = require("./lib/analyst");

const app = express();
const PORT = process.env.PORT || 3780;

const PEERS = {
  TRANSPORT: ["PIBTL", "PNSC", "PICT", "SLGL", "BLUEX"]
};

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "khoj-psx", source: "https://dps.psx.com.pk/company/PIBTL" });
});

app.get("/api/company/:symbol", async (req, res) => {
  try {
    const company = await getCompany(req.params.symbol);
    res.json(company);
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

async function loadPeers(company) {
  const symbols = PEERS[company.sector] || [company.symbol];
  const unique = [...new Set([company.symbol, ...symbols])];
  const peers = [];
  for (const symbol of unique) {
    try {
      peers.push(await getCompany(symbol));
    } catch (_err) {
      // Skip a peer that the portal does not return.
    }
  }
  return peers;
}

app.get("/api/reader/:symbol", async (req, res) => {
  try {
    const company = await getCompany(req.params.symbol);
    const peers = await loadPeers(company);
    res.json({ company, reader: buildReader(company, peers) });
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

app.post("/api/ask", async (req, res) => {
  try {
    const symbol = String(req.body.symbol || "PIBTL").toUpperCase();
    const company = await getCompany(symbol);
    const peers = await loadPeers(company);
    const reader = buildReader(company, peers);
    res.json(answerQuestion(company, reader, req.body.question));
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`Khoj PSX is running at http://localhost:${PORT}`);
});
