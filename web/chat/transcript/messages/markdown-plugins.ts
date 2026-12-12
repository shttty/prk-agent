import remarkGfm from "remark-gfm";
import { remarkFormula } from "../../markdown/remark-formula.ts";
export const markdownPlugins = [remarkGfm, remarkFormula];
