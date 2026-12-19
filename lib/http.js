// Responses for the public endpoints the widget calls from any website.
export function cors() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  };
}

export function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json", ...cors() } });
}

export function preflight() {
  return new Response(null, { status: 204, headers: cors() });
}

// Inserts a row; if the December 2026 database upgrade has not been run yet,
// tries again with only the original columns so nothing is lost.
export async function insertTolerant(db, table, row, baseKeys) {
  let r = await db.from(table).insert(row).select().single();
  if (r.error && baseKeys) {
    const base = Object.fromEntries(Object.entries(row).filter(([k]) => baseKeys.includes(k)));
    r = await db.from(table).insert(base).select().single();
  }
  return r;
}
