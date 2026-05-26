async function run() {
  const res = await fetch('https://api.open-meteo.com/v1/forecast?latitude=52.52,48.85&longitude=13.41,2.35&current_weather=true');
  const data = await res.json();
  console.log(JSON.stringify(data).substring(0, 300));
}
run();
