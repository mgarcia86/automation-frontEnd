describe("cadastro com Google", () => {
  it("oferece cadastro com Google", () => {
    cy.mockLoggedInSession();
    cy.visit("/cadastro");

    cy.contains("button", "Cadastrar com Google")
      .should("be.visible")
      .and("have.attr", "type", "button");
  });
});
