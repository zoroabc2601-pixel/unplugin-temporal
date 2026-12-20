// Example app code written against the Temporal global, exactly as
// it would run natively in Chrome 144+ / Firefox 139+ / Node 26.
const due = Temporal.PlainDate.from("2026-03-12").add({ days: 30 });
const zone = Temporal.Now.timeZoneId();
console.log(`due=${due.toString()} zone=${zone}`);
export { due };
