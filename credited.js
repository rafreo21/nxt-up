// Everyone credited on a song, so a vote for it counts for each of them.
window.credited = song => song.artist.split(/, | & | ft\. /).map(a => a === "RCee" ? "RCEE" : a);
