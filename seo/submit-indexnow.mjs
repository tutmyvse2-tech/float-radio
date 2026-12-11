// Submit key URLs to IndexNow (Bing, Yandex, Seznam, Naver).
const KEY = "ebe67c706e4351af4d6a9376eb0935cc";
const HOST = "float-radio.com";
const KEY_LOCATION = `https://${HOST}/${KEY}.txt`;

const urls = [
  "https://float-radio.com/",
  "https://float-radio.com/en/",
];

const res = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify({
    host: HOST,
    key: KEY,
    keyLocation: KEY_LOCATION,
    urlList: urls,
  }),
});

console.log("IndexNow status:", res.status, await res.text());
