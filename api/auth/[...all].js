import { toNodeHandler } from "better-auth/node";
import { auth } from "../../lib/auth.js";
import { withCors } from "../../lib/cors.js";

export default withCors(toNodeHandler(auth));
