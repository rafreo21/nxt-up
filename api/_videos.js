// videos.js is written for the page. This lets the server read the same lists.
global.window ??= {};
global.location ??= { hostname: "" };
require("../videos.js");
module.exports = { CHANNEL: global.window.CHANNEL, ARTISTS: global.window.ARTISTS };
