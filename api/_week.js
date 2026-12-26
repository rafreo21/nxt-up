const DAY = 864e5;
// The week starts on Monday in the UK. Its name is that Monday's date.
const ukDay = (now = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(now);
function weekStart(now = new Date()) {
  const day = new Date(ukDay(now) + "T00:00:00Z");
  return new Date(day - ((day.getUTCDay() + 6) % 7) * DAY);
}
const name = date => date.toISOString().slice(0, 10);
module.exports = { DAY, ukDay, weekStart, name };
