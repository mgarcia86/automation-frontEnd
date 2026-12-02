describe("destinos em destaque na home", () => {
  it("permite planejar uma viagem ou abrir as hospedagens do destino", () => {
    cy.mockGuestSession();
    cy.intercept("GET", "/api/routes/trending", {
      period: "week",
      destinations: [
        { municipalityState: "Rio de Janeiro/RJ", searches: 12 },
        { municipalityState: "Gramado/RS", searches: 8 },
        { municipalityState: "Ubatuba/SP", searches: 4 },
      ],
    });
    cy.visit("/");

    cy.contains("h2", "Destinos em destaque").scrollIntoView().should("be.visible");
    cy.contains("button", "Recusar opcionais").click();
    cy.contains("Mais pesquisados nesta semana").should("be.visible");
    cy.get("#destinos article").should("have.length", 3);
    cy.get("#destinos article").first().within(() => {
      cy.contains("1º lugar").should("be.visible");
      cy.contains("12 buscas").should("be.visible");
    });
    cy.get('a[aria-label="Ver hospedagens em Gramado (abre em nova aba)"]')
      .should("have.attr", "target", "_blank")
      .and("have.attr", "rel")
      .and("include", "sponsored");

    cy.get('a[aria-label="Planejar viagem para Rio de Janeiro"]').click();
    cy.location("pathname").should("eq", "/planejar");
    cy.get("#full-route-destination")
      .should("have.value", "Rio de Janeiro, RJ, Brasil");
  });

  it("usa o ranking mensal como alternativa quando não há buscas na semana", () => {
    cy.mockGuestSession();
    cy.intercept("GET", "/api/routes/trending", {
      period: "month",
      destinations: [{ municipalityState: "Campos do Jordão/SP", searches: 2 }],
    });
    cy.visit("/");

    cy.contains("Mais pesquisados neste mês").should("be.visible");
    cy.get("#destinos article").should("have.length", 1);
    cy.get('a[aria-label="Planejar viagem para Campos do Jordão"]')
      .should("be.visible");
  });

  it("atualiza o ranking depois de uma nova rota", () => {
    cy.mockGuestSession();
    let updated = false;
    cy.intercept("GET", "/api/routes/trending", (request) => {
      request.reply({
        period: "week",
        destinations: [{
          municipalityState: updated ? "Ubatuba/SP" : "Rio de Janeiro/RJ",
          searches: updated ? 2 : 1,
        }],
      });
    }).as("destinationRanking");
    cy.visit("/");
    cy.wait("@destinationRanking");
    cy.contains("Rio de Janeiro, RJ").should("be.visible");

    cy.window().then((window) => {
      updated = true;
      window.dispatchEvent(new Event("tripizzy:route-calculated"));
    });

    cy.wait("@destinationRanking");
    cy.contains("Ubatuba, SP").should("be.visible");
  });
});
