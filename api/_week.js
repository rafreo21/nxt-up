const DAY = 864e5;
// The week starts on Monday in the UK. Its name is that Monday's date.
function weekStart(now = new Date()) {
  const uk = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(now);
  const day = new Date(uk + "T00:00:00Z");
  return new Date(day - ((day.getUTCDay() + 6) % 7) * DAY);
}
const name = date => date.toISOString().slice(0, 10);
module.exports = { DAY, weekStart, name };
