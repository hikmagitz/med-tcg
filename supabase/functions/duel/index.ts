// The rules live in src/server and src/game. `npm run server` bundles them into rules.js.
import { withSupabase } from "npm:@supabase/server@1";
import { handle, RuleError } from "./rules.js";

export default {
  fetch: withSupabase({ auth: "user" }, async (req, ctx) => {
    try {
      return Response.json(await handle(ctx.supabaseAdmin, ctx.userClaims!.id, await req.json()));
    } catch (e) {
      if (e instanceof RuleError) return Response.json({ error: e.message }, { status: 400 });
      console.error(e);
      return Response.json({ error: "Something went wrong on the server. Try again." }, { status: 500 });
    }
  }),
};
