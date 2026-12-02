describe("navegação principal", () => {
  it("abre a home, exibe a calculadora e navega para páginas institucionais", () => {
    cy.mockGuestSession();

    cy.visit("/");

    cy.contains("TripIzzy").should("be.visible");
    cy.contains("Descubra o custo real da sua próxima viagem.").should("be.visible");
    cy.get("#compact-route-origin").type("São Paulo");
    cy.get("#compact-route-destination").type("Rio de Janeiro");
    cy.get("#compact-route-origin").should("have.value", "São Paulo");
    cy.get("#compact-route-destination").should("have.value", "Rio de Janeiro");

    cy.get('header nav a[href="/blog"]').should("be.visible");
    cy.visit("/blog");
    cy.get("h1").should("be.visible");

    cy.get('header nav a[href="/perfil"]').should("be.visible");
    cy.visit("/perfil");
    cy.contains("Entre para salvar suas rotas").should("be.visible");
  });
});
