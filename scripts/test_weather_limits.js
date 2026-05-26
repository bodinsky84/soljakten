async function run() {
  const lats = Array(100).fill(52.52).join(',');
  const lons = Array(100).fill(13.41).join(',');
  const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}&current_weather=true`);
  console.log(res.status);
  const data = await res.json();
  console.log(Array.isArray(data) ? data.length : "not array");
}
run();
