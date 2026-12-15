import banners from "./banners.ts";
import connection from "./connection.ts";
import send from "./send.ts";

// One file per feature domain; its name is the first key segment.
export default { banners, connection, send } as const;
