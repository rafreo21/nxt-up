// Says what is wrong with an email address, without sending anything to it. It can't tell if the inbox belongs to
// the person who typed it: only a code sent there can. When a check can't be made, the address is let through.
const { resolveMx, resolve4 } = require("dns").promises;
const throwaway = new Set(require("./_throwaway.json")); // github.com/disposable-email-domains, public domain
const MEANT = {
  "gmial.com": "gmail.com", "gmai.com": "gmail.com", "gmal.com": "gmail.com", "gamil.com": "gmail.com", "gnail.com": "gmail.com", "gmaill.com": "gmail.com", "gmail.co": "gmail.com", "gmail.con": "gmail.com", "gmail.cm": "gmail.com",
  "hotmial.com": "hotmail.com", "hotmal.com": "hotmail.com", "hotmail.con": "hotmail.com", "hotmai.com": "hotmail.com", "outlok.com": "outlook.com", "outlook.con": "outlook.com",
  "yaho.com": "yahoo.com", "yahooo.com": "yahoo.com", "yahoo.con": "yahoo.com", "iclod.com": "icloud.com", "icloud.con": "icloud.com", "icoud.com": "icloud.com"
};
const none = e => ["ENOTFOUND", "ENODATA"].includes(e.code);
async function getsMail(domain) {
  try { return (await resolveMx(domain)).some(m => m.exchange && m.exchange !== "."); }
  catch (e) { if (!none(e)) return true; }
  try { await resolve4(domain); return true; } catch (e) { return !none(e); } // without a mail address, mail goes to the site itself
}
module.exports = async address => {
  const domain = address.split("@")[1], parts = domain.split(".");
  if (Object.hasOwn(MEANT, domain)) return `Did you mean ${MEANT[domain]}?`;
  if (parts.some((_, i) => throwaway.has(parts.slice(i).join(".")))) return "Use your own email, not a throwaway one.";
  const wait = new Promise(r => setTimeout(r, 2500, true));
  if (process.env.VERCEL && !await Promise.race([getsMail(domain), wait])) return "That address can't get email. Check the part after the @.";
};
