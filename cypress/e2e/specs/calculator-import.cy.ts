describe("importação de rotas salvas na calculadora", () => {
  beforeEach(() => {
    cy.mockLoggedInSession();
  });

  it("carrega rota salva pelo dropdown da calculadora", () => {
    cy.visit("/planejar");

    cy.contains("Importar rota").should("be.visible");
    cy.contains("button", "Importar rota").click();
    cy.contains("button", "Viagem para o Rio").click();

    cy.get("#full-route-origin").should("have.value", "São Paulo, SP");
    cy.get("#full-route-destination").should(
      "have.value",
      "Rio de Janeiro, RJ",
    );
  });

  it("carrega rota salva ao abrir link do perfil com savedRoute", () => {
    cy.visit("/planejar?savedRoute=route-1#calculadora");

    cy.wait("@getRoutes");
    cy.get("#full-route-origin").should("have.value", "São Paulo, SP");
    cy.get("#full-route-destination").should(
      "have.value",
      "Rio de Janeiro, RJ",
    );
  });

  it("aplica o veículo salvo no perfil ao planejador", () => {
    cy.visit("/planejar");

    cy.wait("@getProfile");
    cy.get('[data-testid="vehicle-kind-select-option-car"]')
      .should("be.visible")
      .and("have.attr", "aria-checked", "true");
  });
});
