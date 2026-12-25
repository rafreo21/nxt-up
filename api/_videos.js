// videos.js is written for the page. This lets the server read the same lists.
global.window ??= {};
global.location ??= { hostname: "" };
require("../videos.js");
require("../places.js");
const { CHANNEL, ARTISTS, TOP10, PLACES, credited } = global.window;
module.exports = { CHANNEL, ARTISTS, TOP10, PLACES, credited };
