import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SubmitButtonView } from "./submit-button";

describe("SubmitButtonView", () => {
  it("renders the idle label as an enabled submit button", () => {
    const markup = renderToStaticMarkup(<SubmitButtonView pending={false} pendingLabel="Guardando…">Guardar</SubmitButtonView>);

    expect(markup).toMatch(/<button(?=[^>]*type="submit")[^>]*>/);
    expect(markup).not.toContain("disabled");
    expect(markup).not.toContain('aria-busy="true"');
    expect(markup).toContain("Guardar");
  });

  it("disables the button, marks it busy and shows the pending label while submitting", () => {
    const markup = renderToStaticMarkup(<SubmitButtonView pending pendingLabel="Guardando…">Guardar</SubmitButtonView>);

    expect(markup).toMatch(/<button(?=[^>]*disabled="")(?=[^>]*aria-busy="true")[^>]*>/);
    expect(markup).toContain('class="spinner"');
    expect(markup).toContain("Guardando…");
    expect(markup).not.toContain(">Guardar<");
  });

  it("keeps the original content when no pending label is given", () => {
    const markup = renderToStaticMarkup(<SubmitButtonView pending className="danger-action" aria-label="Eliminar">X</SubmitButtonView>);

    expect(markup).toContain('class="danger-action is-pending"');
    expect(markup).toContain('aria-label="Eliminar"');
    expect(markup).toContain("X");
  });
});
