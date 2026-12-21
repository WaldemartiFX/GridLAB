import { memo } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";
export const EquationBlock = memo(({ tex }: { tex: string }) => (
  <div
    className="equation"
    tabIndex={0}
    dangerouslySetInnerHTML={{
      __html: katex.renderToString(
        "\\begin{gathered}" + tex + "\\end{gathered}",
        { displayMode: true, throwOnError: true },
      ),
    }}
  />
));
