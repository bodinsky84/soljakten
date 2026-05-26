import fetch from "node-fetch";
async function run() {
  const res = await (await fetch('https://sv.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=Bovallstrand&prop=pageimages&pithumbsize=800&format=json&origin=*')).json();
  console.log(JSON.stringify(res, null, 2));
}
run();
