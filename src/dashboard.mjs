// MeterTab live dashboard: polls /stats and shows the tab growing chunk by
// chunk while streaming costs zero on-chain transactions.
export function dashboardHtml({ channel, pricePerChunkXlm }) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>MeterTab — pay per slice, settle once</title>
<style>
  body{font-family:system-ui,sans-serif;background:#0b1020;color:#e8ecf8;margin:0;
       min-height:100vh;display:grid;place-items:center}
  .card{background:#141b33;border:1px solid #26315c;border-radius:16px;padding:32px;
        max-width:520px;width:92%;box-shadow:0 20px 60px rgba(0,0,0,.45)}
  h1{margin:0 0 4px;font-size:28px} .tag{color:#9fb0dd;margin:0 0 24px}
  .grid{display:grid;grid-template-columns:1fr 1fr;gap:16px}
  .stat{background:#0e1530;border-radius:12px;padding:16px}
  .num{font-size:32px;font-weight:700;font-variant-numeric:tabular-nums}
  .lbl{color:#9fb0dd;font-size:13px;margin-top:4px}
  .chan{word-break:break-all;color:#7d8fc4;font-size:12px;margin-top:20px}
  .live{color:#4ade80;font-weight:600}
</style></head><body>
<div class="card">
  <h1>MeterTab</h1>
  <p class="tag">Pay per slice, settle once. <span class="live">● live</span></p>
  <div class="grid">
    <div class="stat"><div class="num" id="chunks">0</div><div class="lbl">chunks served</div></div>
    <div class="stat"><div class="num" id="tab">0.000</div><div class="lbl">XLM on the tab (off-chain)</div></div>
    <div class="stat"><div class="num">${pricePerChunkXlm}</div><div class="lbl">XLM per chunk</div></div>
    <div class="stat"><div class="num">0</div><div class="lbl">on-chain txs while streaming</div></div>
  </div>
  <p class="chan">Channel ${channel} · Stellar testnet · one close tx settles the whole tab, remainder refunded.</p>
</div>
<script>
  async function tick(){
    try{
      const s = await (await fetch('/stats')).json();
      document.getElementById('chunks').textContent = s.chunksServed;
      document.getElementById('tab').textContent = s.tabXlm.toFixed(3);
    }catch(e){}
  }
  tick(); setInterval(tick, 1000);
</script></body></html>`;
}
